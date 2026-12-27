import assert from 'node:assert/strict';
import test from 'node:test';
import { createMatch, addPlayer, connect, disconnect, act, deadlines, step, snapshot } from '../server/match.mjs';
import { cover, impactMaterial, inCabin } from '../shared/world.mjs';
import { simulate } from './fixtures/simulation.mjs';

function room() {
  const match = createMatch('CABINS', 5, 0);
  for (const [i, level] of [0, 0, 2].entries()) {
    const p = addPlayer(match, `Rider ${i}`);
    connect(p);
    match.bodies[i].owner = p.id;
    Object.assign(p, { x: i ? -8.55 : -9.45, z: 16.5, y: level * 4.4, level, body: `b${i}`, hp: 100 });
  }
  return match;
}

function use(m, p, floor) {
  return act(m, p, { body: p.body, type: floor === undefined ? 'call' : 'floor', floor }, 0);
}

function ticks(m, n, advance = step) {
  for (let i = 0; i < n; i++) {
    m.tick = (m.tick ?? 0) + 1;
    const now = m.tick * 1000 / 60;
    deadlines(m, now);
    const previous = m.lift.at;
    advance(m, now);
    assert.ok(Math.abs(m.lift.at - previous) <= .013001, 'no floor skips');
    if (m.lift.to !== null) assert.equal(m.lift.open, 0);
    for (const p of m.players) if (inCabin(p)) {
      assert.ok(Math.abs(p.y - m.lift.at * 4.4 - .032) < 1e-8);
      assert.equal(p.level, Math.round(m.lift.at));
    }
  }
}

test('one car serves two passengers and a waiting floor, even across recovery', () => {
  let m = room(), [a,b,waiting] = m.players;
  assert.equal(use(m, a, 3), false, 'cannot select from hall');
  assert.equal(use(m, a), true);
  assert.equal(use(m, b), false, 'same call coalesces');
  ticks(m, 40);
  a.input.forward = b.input.forward = 1;
  ticks(m, 96);
  a.input.forward = b.input.forward = 0;
  assert.ok(inCabin(a) && inCabin(b));
  for (const bad of [-1, 4, 1.2, '2', null]) assert.equal(use(m, b, bad), false);
  assert.ok(use(m, a, 3));
  assert.ok(use(m, b, 1));
  assert.ok(use(m, waiting));
  assert.equal(use(m, waiting), false);
  assert.deepEqual(m.lift.queue, [3, 1, 2]);
  ticks(m, 180);
  assert.ok(m.lift.at > 1 && m.lift.at < 2);
  disconnect(m, b, 5300);
  m = JSON.parse(JSON.stringify(m));
  [a,b,waiting] = m.players;
  ticks(m, 45);
  assert.equal(a.y, b.y);
  connect(b);
  assert.deepEqual(JSON.parse(snapshot(m, 6100, [], 6)).lift, m.lift);
  ticks(m, 170);
  assert.equal(m.lift.at, 3); assert.equal(m.lift.open, 1);
  a.input.forward = b.input.forward = -1;
  ticks(m, 120);
  assert.ok([a,b].every(p => p.z > 16 && p.level === 3 && p.y === 3 * 4.4));
  a.input.forward = b.input.forward = 0;
  ticks(m, 425);
  assert.equal(m.lift.at, 1);
  ticks(m, 440);
  assert.equal(m.lift.at, 2); assert.equal(m.lift.open, 1);
  assert.equal(waiting.z, 16.5, 'calling never boards the caller');
  assert.deepEqual(m.events.filter(e => e.cue === 'arrival').map(e => e.level), [3, 1, 2]);
});

test('door beam, disconnect grace, empty car recovery and ghost passage', () => {
  const m = room(), [a,b,c] = m.players;
  b.body = null; b.x = -9;
  assert.equal(use(m, b), false);
  b.input.forward = a.input.forward = 1;
  ticks(m, 60);
  assert.ok(a.z >= 15.5 && b.z < 12);
  b.input.forward = 0; b.input.up = 1;
  assert.ok(use(m, a));
  ticks(m, 55);
  a.input.forward = 0;
  ticks(m, 60);
  assert.ok(a.z > 14.5 && a.z < 15.5);
  assert.equal(b.level, 3);
  assert.ok(use(m, c));
  disconnect(m, a, m.tick * 1000 / 60);
  ticks(m, 890);
  assert.equal(m.lift.open, 1); assert.equal(m.lift.at, 0);
  ticks(m, 285);
  assert.equal(a.body, null); assert.equal(m.lift.at, 2); assert.equal(m.lift.open, 1);
});

test('a bot that overshot the hall clears the door beam and resumes walking', () => {
  const m = room(), [rider, bot] = m.players;
  assert.ok(use(m, rider));
  ticks(m, 40);
  rider.input.forward = 1;
  ticks(m, 96);
  rider.input.forward = 0;
  assert.ok(use(m, rider, 2));
  // A sprint during a catch-up tick can end just inside the open doorway.
  Object.assign(bot, { bot: true, x: -9, z: 15.32, vz: -3.5 });
  ticks(m, 360, simulate);
  assert.equal(m.lift.at, 2);
  assert.equal(rider.level, 2);
  assert.equal(bot.level, 0);
  assert.ok(bot.z > 15.5 && bot.weapon, 'returned to the gallery and reached a rack');
});

test('closed leaves intercept rounds both ways; only the docked aperture passes shots', () => {
  const m = room(), [a,b] = m.players;
  const ray = (x,y) => cover({x,y,z:16.5}, {x,y,z:13.5}, m.lift);
  assert.ok(ray(-9,2) > 0);
  assert.ok(use(m, a));
  ticks(m, 19);
  assert.equal(ray(-9,2), null);
  assert.notEqual(ray(-8.15,2), null);
  assert.notEqual(ray(-9,6.4), null);
  ticks(m, 21);
  a.input.forward = 1; ticks(m, 96); a.input.forward = 0;
  b.x = a.x;
  function shoot(from, to) {
    m.shots.push({ id: 'shot', owner: from.id, x: from.x, y: 1.6, z: from.z,
      vx: 0, vy: 0, vz: 36 * Math.sign(to.z - from.z), weapon: 'colt-saa', expiresAt: 30000 });
    ticks(m, 7);
  }
  shoot(b,a); assert.equal(a.hp, 58);
  ticks(m, 300); assert.equal(m.lift.open, 0);
  shoot(a,b); shoot(b,a);
  assert.equal(b.hp, 100); assert.equal(a.hp, 58);
  assert.deepEqual(m.events.filter(e => e.type === 'impact').map(e => e.z), [14.95,15.05]);
  assert.ok(use(m, a, 0), 'a passenger can reopen closed doors');
  ticks(m, 40);
  assert.deepEqual(m.events.filter(e => e.type === 'impact').map(impactMaterial), ['metal', 'metal']);
  shoot(a,b); assert.equal(b.hp, 58);
});
