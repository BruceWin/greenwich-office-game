import assert from 'node:assert/strict';
import test from 'node:test';
import { addPlayer, connect, createMatch, publicPlayers } from '../server/match.mjs';
import { inSight, stairContacts } from '../server/sightline.mjs';
import { move } from '../shared/world.mjs';

function pair(start, end) {
  const match = createMatch('STAIRS', 2, 0);
  const [a, b] = [start, end].map(([x, z, level], index) => {
    const p = addPlayer(match, index ? 'Bruce' : 'Robin');
    connect(p);
    const body = match.bodies[6 + index];
    body.owner = p.id;
    Object.assign(p, { x, z, level, y: 4.4 * level, body: body.id, hp: 100 });
    // Let the actual stair physics place each actor on the slope or landing.
    move(p, {}, 1 / 60, match.lift);
    return p;
  });
  for (const [viewer, target] of [[a, b], [b, a]]) {
    viewer.yaw = Math.atan2(viewer.x - target.x, viewer.z - target.z);
    viewer.pitch = Math.atan2(target.y - viewer.y, Math.hypot(a.x - b.x, a.z - b.z));
  }
  return { match, a, b };
}

test('open flights in both directions reveal only a coarse contact, even with only the head exposed', () => {
  for (const level of [0, 1, 2]) for (const z of [14, 15.5, 16]) {
    const { match, a, b } = pair([9.5, z, level], [11.5, z, level + 1]);
    const before = JSON.stringify(match);
    assert.deepEqual(stairContacts(match, a), [{ name: b.name, direction: 'ahead', metres: 2, floor: b.level }]);
    assert.deepEqual(stairContacts(match, b), [{ name: a.name, direction: 'ahead', metres: 2, floor: a.level }]);
    assert.equal(inSight(match, a, b), false);
    assert.equal(inSight(match, b, a), false);
    assert.equal(JSON.stringify(match), before);
  }
});

test('turning aside, turning away and looking above or below the opposing landing', () => {
  const { match, a, b } = pair([9.5, 14, 0], [11.5, 14, 1]);
  for (const viewer of [a, b]) {
    const facing = viewer.yaw;
    for (const [offset, direction] of [[-.5, 'left'], [.5, 'right']]) {
      viewer.yaw = facing + offset;
      assert.equal(stairContacts(match, viewer)[0].direction, direction);
    }
    for (const [yaw, pitch] of [[1.1, 0], [Math.PI, 0], [0, 1.3], [0, -1.3]]) {
      viewer.yaw = facing + yaw;
      viewer.pitch = pitch;
      assert.deepEqual(stairContacts(match, viewer), []);
    }
  }
});

test('no radar through stair rails, stair treads, slabs, walls or the lift shaft', () => {
  for (const [start, end] of [
    [[9.5, 17, 0], [11.5, 17, 1]], // one metre down from the open sightline
    [[9, 18, 0], [9, 18, 1]],
    [[9.6, 24, 0], [11.6, 18, 1]],
    [[9.5, 14, 0], [6, 14, 1]],
    [[9.5, 14, 0], [11, 8, 1]],
    [[-9, 13.5, 0], [-9, 13.5, 1]],
    [[9.5, 14, 0], [11.5, 14, 2]],
  ]) {
    const { match, a, b } = pair(start, end);
    for (const viewer of [a, b]) assert.deepEqual(stairContacts(match, viewer), [], `${start} / ${end}`);
  }
});

test('a gallery viewer cannot spot a player the client no longer draws beyond the landing', () => {
  for (const z of [15.1, 15.25]) {
    const { match, a, b } = pair([9.5, z, 0], [11.5, 19.6, 1]);
    assert.equal(stairContacts(match, a).length, 1);
    assert.equal(stairContacts(match, b).length, z === 15.1 ? 1 : 0);
  }
});

test('local public rows are visible all around, but not through office glass or the facade', () => {
  for (const [start, end, visible] of [
    [[0, 14, 0], [0, 10, 0], true], [[6, 14, 0], [6, 10, 0], false],
    [[13, 22, 0], [16, 22, 0], true], [[12, 29, 0], [16, 29, 0], false],
  ]) {
    const { match, a, b } = pair(start, end);
    a.yaw += Math.PI;
    b.yaw += Math.PI;
    const [one, two] = publicPlayers(match, 1000);
    assert.equal(inSight(match, a, two), visible);
    assert.equal(inSight(match, b, one), visible);
    assert.deepEqual(stairContacts(match, a), []);
  }
});

test('neither a ghost clipping through glass nor a statue reveals who is behind it', () => {
  const { match, a, b } = pair([5, 15, 0], [5, 10, 0]);
  b.body = null;
  b.z = 11.9;
  assert.equal(inSight(match, a, b), false);
  assert.equal(inSight(match, b, a), false);
  b.z = 12.5;
  assert.equal(inSight(match, a, b), true);
  assert.equal(inSight(match, b, a), true);
  a.x = b.x = 3.3;
  a.z = 18;
  b.z = 14;
  assert.equal(inSight(match, a, b), false);
  assert.equal(inSight(match, b, a), false);
  match.bodies[1].readyAt = 8000;
  assert.equal(inSight(match, a, b), true);
  assert.equal(inSight(match, b, a), true);
});

test('the live door aperture controls both views of the cabin', () => {
  const { match, a, b } = pair([-9, 17, 0], [-9, 13.5, 0]);
  for (const [open, visible] of [[0, false], [.5, true], [1, true], [0, false]]) {
    match.lift.open = open;
    assert.equal(inSight(match, a, b), visible);
    assert.equal(inSight(match, b, a), visible);
  }
  match.lift.open = .5;
  a.x = b.x = -8.15;
  assert.equal(inSight(match, a, b), false, 'the remaining leaf still blocks an off-centre view');
  assert.equal(inSight(match, b, a), false);
});

test('a nearer player masks the stair contact; departing ghosts cannot give away a name', () => {
  const { match, a, b } = pair([9.5, 14, 0], [11.5, 14, 1]);
  const blocker = addPlayer(match, 'Visitor');
  connect(blocker);
  Object.assign(blocker, { x: 10.4, y: a.y, z: 14, level: 0, body: 'b5', hp: 100 });
  assert.deepEqual(stairContacts(match, a), []);
  blocker.z = 13;
  b.body = null;
  assert.equal(stairContacts(match, a)[0].name, b.name);
  b.online = false;
  assert.deepEqual(stairContacts(match, a), []);
});
