import assert from 'node:assert/strict';
import test from 'node:test';
import { steer } from '../server/navigation.mjs';
import { addPlayer, connect, createMatch, deadlines, input } from '../server/match.mjs';
import { simulate } from './fixtures/simulation.mjs';
import { bindPosition, canTake, STANDS, move } from '../shared/world.mjs';
import { WEAPONS } from '../shared/arms.mjs';

function player(stand = STANDS[0]) {
  return { ...bindPosition(stand), body: stand.id, hp: 100 };
}

test('running straight from every statue puts a stocked case within reach', () => {
  const racks = WEAPONS.map(w => ({ ...w, readyAt: 0 }));
  for (const stand of STANDS) {
    const p = player(stand);
    for (let i = 0; i < 180 && !racks.some(r => canTake(p, r, 0)); i++) {
      move(p, { forward: 1, run: true }, 1 / 60);
    }
    assert.ok(racks.some(r => canTake(p, r, 0)), stand.id);
  }
});

// Only move() writes the pose. Bot steering runs at 10 Hz; the server physics
// runs at 60 Hz, including inertia, axis sliding, furniture and stair heights.
function travel(p, goal, limit = 90, begin = 0, changing = false) {
  let input, turns = 0;
  for (let tick = 0; tick < limit * 60; tick++) {
    if (tick % 6 === 0) {
      if (changing) goal = { ...goal, x: tick % 12 ? 4 : 4.05 };
      const before = { ...p };
      const direction = steer(p, goal, begin + tick * 1000 / 60);
      assert.deepEqual(p, before, 'steer must not change player physics');
      assert.ok(Number.isFinite(direction.x) && Number.isFinite(direction.z));
      assert.ok(Math.hypot(direction.x, direction.z) <= 1 + 1e-12);
      if (!direction.x && !direction.z && p.level === goal.level &&
          Math.hypot(p.x - goal.x, p.z - goal.z) <= (goal.radius ?? .6)) return tick / 60;
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      input = { yaw: p.yaw, right: c * direction.x - s * direction.z,
        forward: -s * direction.x - c * direction.z, run: true };
    }
    const level = p.level, y = p.y;
    move(p, input, 1 / 60);
    if (p.level !== level) {
      turns++;
      assert.equal(Math.abs(p.level - level), 1);
      assert.ok(p.x >= 8.5 && p.x <= 12.5 && p.z >= 12.65 && p.z <= 14.27);
      assert.ok(Math.abs(p.y - y) < .2, 'floor transitions preserve world height');
    }
    assert.equal(p.jumps, 0, 'routes stay grounded');
  }
  assert.fail(`Route timed out: ${JSON.stringify({ p, goal, turns })}`);
}

test('all stands reach every rack through grounded physics', () => {
  let routes = 0, longest = 0;
  for (const stand of STANDS) for (const rack of WEAPONS) {
    const p = player(stand);
    p.yaw = .73;
    longest = Math.max(longest, travel(p, { ...rack, radius: 1.5 }));
    assert.ok(Math.abs(p.y - rack.y) < .1);
    routes++;
  }
  console.log(`rack routes=${routes}, longest=${longest.toFixed(1)}s`);
});

test('office, gallery and moving supply positions on every floor', () => {
  const spots = [[-8, 21.5], [8, 22], [0, 18.5], [0, 28], [-11.5, 26], [11, 27],
    [6, 0], [-6, 0], [0, 6.5], [0, -6.5], [-10, 6.5], [10, 6.5]];
  let routes = 0, longest = 0;
  for (let level = 0; level < 4; level++) {
    const p = player(STANDS[level * 2]);
    for (const [x, z] of spots) {
      longest = Math.max(longest, travel(p, { x, z, level }, 90, routes * 100_000));
      routes++;
    }
  }
  console.log(`supply/patrol routes=${routes}, longest=${longest.toFixed(1)}s`);
});

test('the promenade connects both doors, all sides of the building and the stairs', () => {
  const p = player();
  for (const [x, z] of [[-19, 22], [-19, -16], [19, -16], [19, 22], [0, 22], [19, 24], [0, 35], [-19, 24]]) {
    travel(p, { x, z, level: 0 }, 24);
    assert.equal(p.y, 0);
  }
  travel(p, { ...WEAPONS[8], radius: 1.4 });
  assert.ok(canTake(p, { ...WEAPONS[8], readyAt: 0 }, 0));
  travel(p, { x: 19, z: 15, level: 0 });
  assert.equal(p.y, 0);
});

test('a blocked bench goal does not prevent routing around it or the closed facade', () => {
  const p = { ...player(), x: 20.45, z: 8 };
  assert.deepEqual(steer(p, { x: 20.45, z: 12, level: 0, radius: .1 }, 0), { x: 0, z: 0 });
  travel(p, { x: 20.45, z: 16, level: 0 }, 5);
  travel(p, { x: 7, z: 10, level: 0 }, 16);
});

test('a bot pursues a moving player out the east door and around the back corner', () => {
  const match = createMatch('PURSU1', 1, 0);
  const bot = addPlayer(match, 'Bot', true), runner = addPlayer(match, 'Runner');
  Object.assign(bot, player(), { x: 6, z: 24, yaw: -Math.PI / 2,
    weapon: 'winchester-1873', mag: 15, reserve: 120 });
  // Keep the runner alive long enough to test pursuit through the turn.
  Object.assign(runner, player(STANDS[1]), { x: 17, z: 24, yaw: 0, hp: 100000 });
  match.bodies[0].owner = bot.id;
  match.bodies[1].owner = runner.id;
  connect(bot);
  connect(runner);
  let exited = false;
  for (let tick = 1; tick <= 45 * 60; tick++) {
    const now = tick * 1000 / 60;
    if (tick % 6 === 1) input(runner, { seq: tick, body: runner.body,
      forward: runner.z > -16 ? .83 : 0, right: runner.z <= -16 && runner.x > -17 ? -.83 : 0,
      up: 0, yaw: 0, pitch: 0, run: false, jump: false, fire: false }, now);
    deadlines(match, now);
    simulate(match, now);
    if (bot.x >= 14 && bot.z > 20 && bot.z < 28) exited = true;
    if (exited && bot.z < -12 && bot.x < 0 && match.events.some(e => e.type === 'hit' && e.target === runner.id)) return;
    match.events.length = 0;
  }
  assert.fail(`No hit around the corner: ${bot.x}, ${bot.z}`);
});

test('a bot outside returns through a door for a weapon or ammunition', () => {
  for (const weapon of [null, 'colt-saa']) {
    const match = createMatch('RETURN', 1, 0);
    const bot = addPlayer(match, 'Bot', true);
    Object.assign(bot, player(), { x: weapon ? -19 : 19, z: -16, weapon });
    connect(bot);
    match.bodies[0].owner = bot.id;
    for (let tick = 1; tick <= 45 * 60 && !bot.mag; tick++) {
      const now = tick * 1000 / 60;
      deadlines(match, now);
      simulate(match, now);
    }
    assert.ok(bot.mag > 0 && Math.abs(bot.x) < 14, `return with ${weapon}: ${bot.x}, ${bot.z}`);
    if (weapon) assert.equal(bot.weapon, weapon);
  }
});

test('arrival, invalid goals, unbound players and unreachable solid targets', () => {
  const p = player();
  assert.deepEqual(steer(p, { x: p.x + .59, z: p.z, level: p.level }, 0), { x: 0, z: 0 });
  assert.deepEqual(steer({ ...p, body: null }, { x: 0, z: 0, level: 0 }, 0), { x: 0, z: 0 });
  for (const goal of [null, { x: NaN, z: 0, level: 0 }, { x: 0, z: 0, level: 4 },
    { x: 0, z: 0, level: 0, radius: -1 }, { x: 100, z: 100, level: 0 },
    { x: 19, z: 22, level: 1 }, { x: 14, z: 18, level: 0, radius: .1 },
    { x: 24, z: 22, level: 0, radius: .1 }, { ...WEAPONS[0], radius: .1 }]) {
    assert.deepEqual(steer(p, goal, 100), { x: 0, z: 0 });
  }
});

test('changing goals on every decision keeps ascending and descending stair routes usable', () => {
  const p = player();
  travel(p, { x: 4, z: 25, level: 3 }, 90, 0, true);
  assert.ok(Math.abs(p.y - 13.2) < .01);
  travel(p, { x: 4, z: 25, level: 0 }, 90, 100_000, true);
  assert.ok(Math.abs(p.y) < .01);
});

test('goals can reverse on either flight and finish at a small off-grid radius', () => {
  for (const height of [1, 3]) {
    const p = player();
    p.yaw = 0;
    for (let tick = 0; p.y < height && tick < 1800; tick++) {
      const v = steer(p, { x: 4, z: 25, level: 3 }, tick * 100);
      for (let step = 0; step < 6; step++) move(p, { right: v.x, forward: -v.z, run: true }, 1 / 60);
    }
    assert.ok(p.y >= height && p.y < height + .5);
    travel(p, { x: .17, z: 24.13, level: 0, radius: .08 }, 90, 200_000);
    assert.ok(Math.abs(p.y) < .01);
  }
});
