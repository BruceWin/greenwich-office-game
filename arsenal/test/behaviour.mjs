import assert from 'node:assert/strict';
import test from 'node:test';
import { think } from '../server/bots.mjs';
import { simulate } from './fixtures/simulation.mjs';
import { initCombat } from '../server/combat.mjs';
import { act, addPlayer, connect, createMatch, step, deadlines, disconnect, input, snapshot } from '../server/match.mjs';
import { cover, impactMaterial, move, sightedPlayer } from '../shared/world.mjs';
import { WEAPONS } from '../shared/arms.mjs';

test('the walnut stands stop low shots but the open space above them does not', () => {
  for (const { x, y, z, name } of WEAPONS) {
    const shot = height => cover({ x, y: y + height, z: z - 1 }, { x, y: y + height, z: z + 1 });
    assert.equal(shot(1.2), null, name);
    const t = shot(1.17);
    assert.notEqual(t, null, name);
    assert.equal(impactMaterial({ x, y: y + 1.17, z: z - 1 + 2 * t }), 'wood', name);
  }
});

test('the reticle identifies the first visible player, never someone behind cover or a statue', () => {
  const me = { id: '1', x: 0, y: 0, z: 24, body: 'b0', online: true };
  const near = { ...me, id: '2', z: 21, body: 'b1' }, far = { ...me, id: '3', z: 18, body: 'b2' };
  const match = { players: [me, far, near], bodies: [] };
  const aim = () => sightedPlayer(match, me, { x: 0, y: 1.6, z: 24 }, { x: 0, y: 0, z: -1 });
  assert.equal(aim(), near);
  near.x = .5;
  assert.equal(aim(), far);
  match.bodies.push({ x: 0, y: 0, z: 20 });
  assert.equal(aim(), undefined);
  match.bodies[0].owner = '2';
  far.y = 4.4;
  assert.equal(aim(), undefined);
  Object.assign(far, { y: 0, z: 10 });
  assert.equal(aim(), far, 'open office doorway');
  me.x = far.x = 4;
  assert.equal(sightedPlayer(match, me, { x: 4, y: 1.6, z: 24 }, { x: 0, y: 0, z: -1 }), undefined, 'glass wall');
});

test('the quay connects both ground-floor openings but the rest of the facade still stops players and shots', () => {
  const p = { body: 'b0', x: -12, y: 0, z: 22, level: 0, vy: 0, yaw: 0 };
  for (const [x, z] of [[-17, 22], [-17, 33], [17, 33], [17, 22], [12, 22]]) {
    for (let tick = 0; tick < 660 && Math.hypot(x - p.x, z - p.z) > .12; tick++) {
      move(p, { right: x - p.x, forward: p.z - z, run: true }, 1 / 60);
    }
    assert.ok(Math.hypot(x - p.x, z - p.z) <= .12, `reach ${x}, ${z}`);
    assert.equal(p.y, 0);
    assert.equal(p.level, 0);
  }
  for (const [side, z, level, open] of [[-1, 18, 0, true], [1, 18, 0, false], [1, 22, 0, true],
    [-1, 22, 1, false], [1, 22, 3, false], [-1, 29, 0, false]]) {
    Object.assign(p, { x: 16 * side, z, y: level * 4.4, level, vx: 0, vz: 0 });
    const ray = x => ({ x: side * x, y: p.y + 2, z });
    assert.equal(cover(ray(16), ray(13.5)) == null, open);
    if (!level) {
      for (let i = 0; i < 90; i++) move(p, { right: -side }, 1 / 60);
      assert.equal(Math.abs(p.x) < 14, open);
    } else {
      p.x = 12 * side;
      for (let i = 0; i < 90; i++) move(p, { right: side }, 1 / 60);
      assert.ok(Math.abs(p.x) < 14);
    }
  }
});

test('a mid-air release and press between ticks boosts once, holding Space does not', () => {
  const match = createMatch('SPRING', 1, 0);
  const p = addPlayer(match, 'Jumper');
  connect(p);
  Object.assign(p, { x: -3.3, z: 17 });
  assert.ok(act(match, p, { type: 'bind', id: 'b0' }, 0));
  let seq = 0;
  const space = (jump, now) => input(p, { seq: ++seq, body: p.body, forward: 0, right: 0,
    up: Number(jump), run: false, jump, fire: false, yaw: Math.PI, pitch: 0 }, now);
  for (let tick = 1; tick <= 12; tick++) {
    space(true, tick * 1000 / 60);
    step(match, tick * 1000 / 60);
    assert.equal(p.jumps, 1);
  }
  space(false, 201);
  space(true, 202);
  space(false, 203);
  step(match, 217);
  assert.equal(p.jumps, 2);
  for (let tick = 14; tick <= 32; tick++) step(match, tick * 1000 / 60);
  assert.ok(p.y > 1.5, 'the boost clears the height of a single jump');
});

function arena(weapon = 'colt-m1911') {
  const match = createMatch('BOTEST', 10, 0);
  const p = addPlayer(match, 'Bot');
  connect(p);
  Object.assign(p, { bot: true, x: 0, y: 0, z: 25, level: 0, yaw: 0, pitch: 0,
    body: 'b0', hp: 100, weapon, mag: 7, reserve: 30, fireBlocked: false });
  match.bodies[0].owner = p.id;
  const t = addPlayer(match, 'Target');
  Object.assign(t, { online: true, body: 'b1', hp: 100, x: 0, y: 0, z: 19, level: 0 });
  match.bodies[1].owner = t.id;
  return { match, p, t };
}

for (const first of ['tick', 'packet']) test(`held Space survives a 320 ms input gap (${first} first)`, () => {
  const { match, p, t } = arena();
  p.bot = false;
  connect(t);
  const space = (jump, now) => input(p, { seq: p.seq + 1, body: p.body, weapon: p.weapon, forward: 0, right: 0,
    up: Number(jump), run: false, jump, fire: false, yaw: 0, pitch: 0 }, now);
  space(true, 1000);
  for (let i = 0; i <= 15; i++) step(match, 1000 + i * 1000 / 60);
  if (first === 'tick') step(match, 1267);
  assert.equal(p.jumps, 1);
  space(true, 1320);
  // A release before physics must not turn the heartbeat into a queued tap.
  if (first === 'packet') space(false, 1321);
  step(match, 1333);
  assert.equal(p.jumps, 1);
  space(false, 1334);
  space(true, 1335);
  step(match, 1350);
  assert.equal(p.jumps, 2);
});

test('turning after a click only steers later rounds of a held burst', () => {
  for (const weapon of ['colt-m1911', 'ak-47']) {
    const { match, p, t } = arena(weapon);
    p.bot = false;
    connect(t);
    const press = { body: p.body, weapon, forward: 0, right: 0, up: 0, run: false,
      jump: false, yaw: 0, pitch: -.1, fire: true };
    input(p, { ...press, seq: 1 }, 1001);
    input(p, { ...press, seq: 2, yaw: .1, pitch: .05, fire: weapon === 'ak-47' }, 1006);
    for (let i = 1; i <= 12; i++) step(match, 1000 + i * 1000 / 60);
    assert.deepEqual([p.yaw, p.pitch], [.1, .05]);
    assert.equal(t.hp, weapon === 'ak-47' ? 79 : 65, 'first round hits the original target');
    const shots = match.events.filter(e => e.type === 'fire');
    assert.equal(shots.length, weapon === 'ak-47' ? 2 : 1);
    assert.deepEqual(p.stats, { shots: weapon === 'ak-47' ? 2 : 1, hits: 1, deaths: 0 });
    if (shots.length === 2) {
      assert.ok(shots[1].vx < 0 && shots[1].vy > 50 * Math.sin(.05), 'new aim plus recoil');
    }
  }
});

test('a click followed by reload between ticks fires once before counting missing rounds', () => {
  for (const mag of [1, 6]) {
    const { match, p, t } = arena('colt-saa');
    connect(t);
    Object.assign(p, { bot: false, mag, reserve: 8 });
    const press = { body: p.body, weapon: p.weapon, forward: 0, right: 0, up: 0, run: false,
      jump: false, yaw: 0, pitch: -.1, fire: true };
    input(p, { ...press, seq: 1 }, 1001);
    input(p, { ...press, seq: 2, fire: false, yaw: 1 }, 1002);
    assert.ok(act(match, p, { type: 'reload', weapon: p.weapon, body: p.body }, 1003));
    for (let i = 1; i <= 15; i++) step(match, 1000 + i * 1000 / 60);
    assert.deepEqual(match.events.map(e => e.type), ['fire', 'reload', 'hit']);
    assert.equal(t.hp, 58);
    assert.equal(p.mag, mag - 1);
    step(match, p.reloadAt);
    assert.deepEqual([p.mag, p.reserve], [6, mag + 1]);
    assert.deepEqual(p.stats, { shots: 1, hits: 1, deaths: 0 });
  }
});

test('legacy rounds count surviving shots once and keep same-name players separate', () => {
  const { match, p, t } = arena();
  connect(t);
  t.name = p.name;
  p.score = 2;
  for (const player of match.players) delete player.stats;
  match.shots.push({ id: '1', owner: p.id, weapon: p.weapon, expiresAt: 3000,
    x: 0, y: 1.5, z: 19.8, vx: 0, vy: 0, vz: -38 });
  const restored = JSON.parse(JSON.stringify(match));
  initCombat(restored);
  initCombat(restored);
  step(restored, 1100);
  deadlines(restored, restored.endsAt);
  const { players } = JSON.parse(snapshot(restored, restored.endsAt, [], 6));
  assert.equal(players[0].score, 2);
  assert.deepEqual(players.map(row => row.stats), [
    { shots: 1, hits: 1, deaths: 0 }, { shots: 0, hits: 0, deaths: 0 },
  ]);
});

test('a fatal hit drops the remaining load once, even during reload, and only one player can claim the gun', () => {
  const { match, p, t } = arena();
  p.bot = false;
  connect(t);
  Object.assign(t, { hp: 20, weapon: 'sa-r1', mag: 3, reserve: 22, z: 21 });
  assert.ok(act(match, t, { type: 'reload' }, 1000));
  match.shots.push({ id: '1', owner: p.id, weapon: p.weapon, expiresAt: 3000,
    x: 0, y: 1.5, z: 21.8, vx: 0, vy: 0, vz: -38 });
  step(match, 1100);
  assert.deepEqual([t.body, t.weapon, t.mag, t.reserve], [null, null, 0, 0]);
  const saved = JSON.parse(JSON.stringify(match));
  initCombat(saved);
  const [shooter, ghost] = saved.players;
  const loot = () => JSON.parse(snapshot(saved, 1200, [], 6)).drops;
  const [{ id }] = loot();
  assert.deepEqual(loot(), [{ id, weapon: 'sa-r1', rounds: 25, level: 0, x: 0, y: 0, z: 21 }]);
  const take = who => act(saved, who, { type: 'pickup', id }, 1300);
  assert.equal(take(ghost), false);
  assert.equal(take(shooter), false);
  Object.assign(shooter, { z: 22, reserve: 117, fireAt: 1800 });
  step(saved, 1200);
  assert.equal(shooter.reserve, 120);
  assert.equal(loot()[0].rounds, 22);
  const rival = addPlayer(saved, 'Rival');
  connect(rival);
  Object.assign(rival, { body: 'b2', hp: 100, x: 0, y: 0, z: 21, level: 0 });
  assert.ok(take(shooter));
  assert.equal(take(rival), false);
  assert.deepEqual([shooter.weapon, shooter.mag, shooter.reserve, shooter.fireAt], ['sa-r1', 7, 120, 1800]);
  step(saved, 1400);
  assert.equal(rival.reserve, 22);
  assert.equal(loot(), undefined);
  disconnect(saved, shooter, 1500, true);
  deadlines(saved, saved.endsAt);
  assert.equal(loot(), undefined);
});

test('empty weapons and loose rounds survive separately without free reloads or pickup through glass', () => {
  for (const [weapon, reserve] of [['colt-saa', 0], [null, 9], [null, 0]]) {
    const { match, p, t } = arena();
    Object.assign(p, { bot: false, weapon: null, mag: 0, reserve: 0, x: 4, z: 11.5 });
    connect(t);
    Object.assign(t, { weapon, reserve, hp: 10, x: 4, z: 12.5, y: .6, jumps: 1 });
    match.shots.push({ id: '1', owner: p.id, weapon: 'colt-m1911', expiresAt: 3000,
      x: 4, y: 1.5, z: 13.3, vx: 0, vy: 0, vz: -38 });
    step(match, 1100);
    step(match, 1150);
    assert.equal(p.score, 1);
    assert.equal(match.drops.length, weapon || reserve ? 1 : 0);
    assert.equal(p.reserve, 0);
    if (!match.drops.length) continue;
    assert.equal(match.drops[0].y, 0);
    const take = { type: 'pickup', id: match.drops[0].id };
    assert.equal(act(match, p, take, 1200), false);
    p.z = 13;
    step(match, 1250);
    if (weapon) assert.ok(act(match, p, take, 1300));
    assert.deepEqual([p.weapon, p.mag, p.reserve], [weapon, 0, reserve]);
    assert.equal(match.drops.length, 0);
  }
});

test('a kill during reconnect grace releases the statue but not the human seat', () => {
  const { match, p, t } = arena();
  const waiting = addPlayer(match, 'Waiting', true);
  connect(waiting);
  waiting.score = 3;
  waiting.stats = { shots: 12, hits: 9, deaths: 2 };
  disconnect(match, waiting, 500, true);
  for (let i = 0; i < 6; i++) connect(addPlayer(match, `Guest ${i}`));
  t.hp = 20;
  disconnect(match, t, 1000);
  match.shots.push({ id: '1', owner: p.id, weapon: p.weapon, expiresAt: 3000,
    x: 0, y: 1.5, z: 19.8, vx: 0, vy: 0, vz: -38 });
  step(match, 1100);
  assert.equal(t.body, null);
  assert.equal(p.score, 1);
  assert.equal(t.stats.deaths, 1);
  deadlines(match, 15999);
  assert.equal(t.releaseAt, 16000);
  assert.equal(waiting.online, false);
  deadlines(match, 16000);
  assert.equal(t.releaseAt, 0);
  assert.equal(waiting.online, false);
  assert.equal(waiting.body, null);
  assert.equal(waiting.score, 3);
  assert.deepEqual(waiting.stats, { shots: 12, hits: 9, deaths: 2 });
  deadlines(match, match.endsAt);
  // The waiting bot's earlier three points predate the recorded kill.
  assert.ok(!('timeline' in JSON.parse(snapshot(match, match.endsAt, [], 6))));
});

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

test('decisions accept frozen state and return valid protocol controls without mutation', () => {
  const { match, p } = arena();
  freeze(match);
  const before = JSON.stringify(match);
  for (let now = 1000; now <= 4000; now += 100) {
    const { controls: c } = think(match, p, now);
    for (const key of ['forward', 'right', 'up']) assert.ok(Number.isFinite(c[key]) && Math.abs(c[key]) <= 1);
    for (const key of ['run', 'jump', 'fire']) assert.equal(typeof c[key], 'boolean');
    assert.ok(Number.isFinite(c.yaw) && Math.abs(c.pitch) <= Math.PI / 2);
  }
  assert.equal(JSON.stringify(match), before);
});

test('opening shots vary across rooms but sustained fire still kills an exposed target', () => {
  const rooms = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let firstHits = 0, kills = 0;
  for (const suffix of rooms) {
    const { match, p, t } = arena();
    match.code = `DUELS${suffix}`;
    connect(t);
    let firstShot;
    for (let tick = 0; tick < 8 * 60 && t.body; tick++) {
      simulate(match, 1000 + tick * 1000 / 60);
      for (const e of match.events.splice(0)) {
        if (e.type === 'fire') firstShot ??= e.id;
        if (e.type === 'hit' && e.target === t.id && e.id === firstShot) firstHits++;
      }
    }
    kills += p.score;
  }
  assert.ok(firstHits > 0 && firstHits < rooms.length, `opening hits: ${firstHits}`);
  assert.ok(kills >= rooms.length * .75, `kills against a stationary target: ${kills}`);
});

test('easier bots open fire later, move less and deal less early damage; old rooms play as Hard', () => {
  function measure(difficulty) {
    let first = 0, damage = 0, travel = 0;
    for (const suffix of 'ABCDEFGHJKLMNPQRSTUVWXYZ') {
      const { match, p, t } = arena();
      match.code = `DUELS${suffix}`;
      if (difficulty) match.difficulty = difficulty;
      connect(t);
      let fired = false;
      for (let frame = 0; frame < 180 && t.body; frame++) {
        const x = p.x;
        simulate(match, 1000 + frame * 1000 / 60);
        travel += Math.abs(p.x - x);
        if (!fired && p.mag < 7) { first += frame; fired = true; }
      }
      assert.ok(fired);
      damage += 100 - t.hp;
    }
    return { first, damage, travel };
  }
  const easy = measure('easy'), normal = measure('normal'), hard = measure('hard');
  assert.deepEqual(measure(), hard);
  assert.ok(easy.first > normal.first && normal.first > hard.first);
  assert.ok(easy.travel < normal.travel && normal.travel < hard.travel);
  assert.ok(easy.damage < normal.damage && normal.damage < hard.damage);
});

test('manual guns react late, release between shots, and honour empty/reload/gap resets', () => {
  const { match, p } = arena();
  const fires = [];
  let previous = false;
  for (let now = 1000; now <= 4000; now += 100) {
    const { controls } = think(match, p, now);
    assert.ok(!(previous && controls.fire), 'manual trigger must release');
    if (controls.fire) fires.push(now);
    previous = controls.fire;
  }
  assert.ok(fires.length >= 3);
  assert.ok(fires[0] >= 1400, `reaction began too soon: ${fires}`);
  for (const change of [{ mag: 0 }, { mag: 7, reloadAt: 6000 }, { reloadAt: 0, fireBlocked: true }]) {
    Object.assign(p, change);
    assert.equal(think(match, p, 4100).controls.fire, false);
  }
  p.fireBlocked = false;
  assert.equal(think(match, p, 5000).controls.fire, false, 'long gap must release');
});

test('automatic guns fire finite bursts with pauses', () => {
  const { match, p } = arena('ak-47');
  const samples = [];
  for (let now = 1000; now < 6000; now += 100) samples.push(think(match, p, now).controls.fire);
  assert.ok(samples.some((v, i) => v && samples[i + 1]), 'automatic fire can be held');
  assert.ok(samples.slice(10).includes(false), 'bursts leave pauses');
});

test('unseen players and remote resource availability cannot change decisions', () => {
  const a = arena(), b = arena();
  for (const f of [a, b]) Object.assign(f.t, { level: 1, y: 4.4 });
  b.t.x = 12;
  b.t.z = -8;
  for (const rack of b.match.weapons) if (rack.level > 0) rack.readyAt = 999999;
  for (const body of b.match.bodies) if (body.level > 0) body.owner = 'hidden';
  for (const cache of b.match.ammo) if (cache.level > 0) Object.assign(cache, { x: 12, z: -7, readyAt: 999999 });
  for (let now = 1000; now <= 3500; now += 100) {
    const one = think(a.match, a.p, now), two = think(b.match, b.p, now);
    assert.deepEqual(one, two);
    assert.equal(one.controls.fire, false);
  }
});

test('pursuit follows an observation rather than subsequent hidden movement', () => {
  const a = arena(), b = arena();
  for (let now = 1000; now < 2000; now += 100) {
    assert.deepEqual(think(a.match, a.p, now), think(b.match, b.p, now));
  }
  Object.assign(a.t, { level: 1, y: 4.4, x: -10, z: -8, vx: 10 });
  Object.assign(b.t, { level: 2, y: 8.8, x: 10, z: 28, vx: -10 });
  for (let now = 2000; now < 5000; now += 100) {
    assert.deepEqual(think(a.match, a.p, now), think(b.match, b.p, now));
  }
});

test('walls and the field of view block acquisition on the selected floor', () => {
  const wall = arena();
  Object.assign(wall.t, { x: 6, z: 8 });
  for (let now = 1000; now <= 4000; now += 100) {
    assert.equal(think(wall.match, wall.p, now).controls.fire, false);
  }
  const rear = arena();
  rear.t.z = 28;
  for (let now = 1000; now <= 1600; now += 100) {
    assert.equal(think(rear.match, rear.p, now).controls.fire, false);
  }
});

test('aim compensates the server recoil offset exactly once', () => {
  const plain = arena(), kicked = arena();
  for (let now = 1000; now <= 2000; now += 100) {
    Object.assign(kicked.p, { recoil: .05, recoilAt: now });
    const a = think(plain.match, plain.p, now).controls;
    const b = think(kicked.match, kicked.p, now).controls;
    if (now >= 1200) assert.ok(Math.abs(a.pitch - b.pitch - .05) < 1e-8);
    plain.p.pitch = a.pitch;
    kicked.p.pitch = b.pitch;
  }
});

test('a ghost between two stacked statues can claim only the displayed floor', () => {
  const match = createMatch('LEVELS', 5, 0);
  const p = addPlayer(match, 'Ghost');
  connect(p);
  Object.assign(p, { x: -3.3, z: 16 });
  for (let tick = 0; tick < 20; tick++) move(p, { forward: 0, right: 0, up: 1, yaw: 0, pitch: 0 }, 1 / 60);
  assert.equal(p.level, 1);
  assert.equal(act(match, p, { type: 'bind', id: 'b0' }, 400), false);
  assert.equal(act(match, p, { type: 'bind', id: 'b2' }, 410), true);
  assert.equal(p.level, 1);
});

test('seven ghosts compete and claim all seven bodies beside a living human, then rebind', () => {
  const match = createMatch('CLAIMS', 10, 0);
  const human = addPlayer(match, 'Human');
  connect(human);
  Object.assign(human, { x: -3.3, y: 1, z: 16 });
  assert.ok(act(match, human, { type: 'bind', id: 'b0' }, 0));
  const bots = Array.from({ length: 7 }, (_, i) => {
    const p = addPlayer(match, `Bot ${i}`);
    connect(p); p.bot = true; return p;
  });
  function advance(start, end) {
    for (let now = start; now <= end; now += 100) {
      deadlines(match, now);
      for (const p of bots) {
        const decision = think(match, p, now);
        if (!p.body) {
          move(p, decision.controls, .1);
          if (decision.action?.type === 'bind') act(match, p, decision.action, now);
        }
      }
    }
  }
  advance(100, 20000);
  assert.ok(bots.every(p => p.body), JSON.stringify(bots.map(p => [p.id, p.body, p.x, p.y, p.z])));
  assert.equal(new Set(match.bodies.map(b => b.owner)).size, 8);
  const p = bots[0];
  disconnect(match, p, 20100, true);
  connect(p);
  advance(20200, 40000);
  assert.ok(p.body, 'released bot must rebind after body recovery');
});

test('supplies stay put until one eligible collector takes them and respawn clear of each other', () => {
  const match = createMatch('PICKUP', 10, 0);
  const items = [...match.ammo, ...match.health];
  const positions = () => items.map(q => [q.level, q.x, q.z].join(':'));
  const initial = positions();
  assert.equal(new Set(initial).size, 16);
  step(match, 1);
  step(match, 30001);
  step(match, 90000);
  assert.deepEqual(positions(), initial);
  const pair = [match.ammo[0], match.health[0]];
  function standOn({ x, z }, body, hp, reserve) {
    const p = addPlayer(match, 'Collector');
    connect(p);
    return Object.assign(p, { x, z, body, hp, reserve });
  }
  for (const [i, item] of pair.entries()) {
    standOn(item, null, 0, 0);
    standOn(item, `b${i}`, 200, 120);
  }
  step(match, 90001);
  assert.ok(pair.every(q => !q.readyAt));
  const [a, b] = pair.map((item, i) => standOn(item, `b${i + 2}`, 100, 113));
  const late = pair.map((item, i) => standOn(item, `b${i + 4}`, 91, 113));
  assert.ok(step(match, 90002));
  assert.ok(pair.every(q => q.readyAt === 94502));
  assert.deepEqual([a.hp, a.reserve, b.hp, b.reserve], [100, 120, 130, 113]);
  for (const p of late) assert.deepEqual([p.hp, p.reserve], [91, 113]);
  assert.deepEqual(match.events, [{ type: 'ammo', owner: a.id, weapon: null }, { type: 'health', owner: b.id }]);
  step(match, 94501);
  assert.deepEqual(positions(), initial);
  assert.ok(step(match, 94502));
  const moved = positions();
  assert.ok(pair.every(q => !q.readyAt && moved[items.indexOf(q)] !== initial[items.indexOf(q)]));
  assert.equal(new Set(moved).size, 16);
  step(match, 150000);
  assert.deepEqual(positions(), moved);
  const kit = pair[1];
  Object.assign(b, { x: kit.x, z: kit.z, hp: 190 });
  step(match, 150001);
  assert.equal(b.hp, 200);
});

test('reloads seat only the available rounds, one stroke per gate, charger or replacement', () => {
  for (const w of WEAPONS) {
    for (const [mag, reserve] of [[w.mag, 7], [0, 0], [w.mag-1, 32], [0, 32], [1, 2], [0, 7]]) {
      const { match, p, t } = arena(w.id);
      connect(t);
      Object.assign(p, { bot: false, mag, reserve });
      const count = Math.min(w.mag-mag, reserve);
      const r = { type: 'reload', count: 999 };
      assert.equal(act(match, p, r, 100), !!count);
      if (!count) {
        assert.equal(p.reloadAt, 0);
        assert.deepEqual(match.events, []);
        continue;
      }
      const end = p.reloadAt;
      assert.equal(act(match, p, r, 200), false);
      assert.equal(match.events.length, 1);
      assert.equal(p.reloadAt, end);
      const gate = w.id === 'colt-saa' || w.id === 'winchester-1873';
      if (gate && mag === w.mag-1) assert.ok(end-100 < w.reload/2);
      if (!mag && reserve >= w.mag) assert.equal(end-100, w.reload);
      const batch = gate ? 1 : w.id === 'lee-enfield-no4' ? 5 : count;
      let last = mag;
      for (let now = 100; now < end; now += 20) {
        step(match, now);
        assert.equal(p.mag+p.reserve, mag+reserve);
        assert.equal(p.reloadAt, end);
        if (p.mag !== last) {
          assert.ok(now > 350, w.id);
          assert.equal(p.mag-last, Math.min(batch, mag+count-last), w.id);
          last = p.mag;
        }
      }
      assert.equal(last, mag+count);
      step(match, end);
      assert.deepEqual([p.mag, p.reserve, p.reloadAt], [mag+count, reserve-count, 0]);
    }
  }
});

test('a reconnect resumes the same reload; a new cache cannot lengthen it or a new life inherit it', () => {
  const { match, p, t } = arena('colt-saa');
  connect(t);
  Object.assign(p, { bot: false, mag: 1, reserve: 2 });
  assert.ok(!act(match, p, { type: 'reload', weapon: 'ak-47' }, 10));
  assert.ok(act(match, p, { type: 'reload' }, 100));
  const end = p.reloadAt;
  step(match, 950);
  assert.deepEqual([p.mag, p.reserve], [2, 1]);
  disconnect(match, p, 960);
  const saved = JSON.parse(JSON.stringify(match)), resumed = saved.players[0];
  connect(resumed);
  Object.assign(saved.ammo[0], { x:p.x, z:p.z });
  step(saved, 990);
  assert.deepEqual([resumed.mag, resumed.reserve, resumed.reloadAt], [2, 16, end]);
  step(saved, end+20);
  assert.deepEqual([resumed.mag, resumed.reserve, resumed.reloadAt], [3, 15, 0]);
  assert.ok(act(saved, resumed, { type: 'reload' }, end+30));
  disconnect(saved, resumed, end+40, true);
  assert.deepEqual([resumed.mag, resumed.reserve, resumed.reloadAt, resumed.loading], [0, 0, 0, undefined]);
});

test('real input/action/physics loop acquires a single gun, collects ammunition and reloads', () => {
  const match = createMatch('SUPPLY', 10, 0);
  const p = addPlayer(match, 'Bot', true);
  connect(p);
  let firstWeapon;
  const events = new Set();
  for (let tick = 1; tick <= 60 * 100; tick++) {
    const now = tick * 1000 / 60;
    deadlines(match, now);
    simulate(match, now);
    for (const event of match.events.splice(0)) events.add(event.type);
    if (p.weapon) {
      firstWeapon ??= p.weapon;
      assert.equal(p.weapon, firstWeapon, 'a life never swaps guns for ammunition');
      if (events.has('ammo') && !events.has('reload')) p.mag = 0;
    }
    if (events.has('reload') && p.mag > 0 && !p.reloadAt) break;
  }
  assert.ok(firstWeapon, 'must reach a rack and equip');
  assert.ok(events.has('ammo'), 'must discover and collect a supply');
  assert.ok(events.has('reload'), 'must request reload');
  assert.ok(p.mag > 0 && !p.reloadAt, 'real combat tick must finish reload');
});

test('a bot moves on when a supply relocates out of view before arrival', () => {
  const match = createMatch('VACANT', 1, 0);
  const p = addPlayer(match, 'Bot', true);
  connect(p);
  Object.assign(p, { x: 1, y: 8.8, z: 0, level: 2, yaw: -Math.PI / 2,
    body: 'b4', hp: 100, weapon: 'browning-hi-power', mag: 13 });
  match.bodies[4].owner = p.id;
  const cache = match.ammo.find(a => a.level === 2 && a.route === 1);
  Object.assign(cache, { x: 6, z: 0 });
  let approached = false;
  for (let tick = 0; tick < 300; tick++) {
    if (tick === 30) cache.x = -6;
    simulate(match, 1000 + tick * 1000 / 60);
    if (Math.hypot(p.x - 6, p.z) < 1.1) approached = true;
  }
  assert.ok(approached, 'follow the observed location, not the hidden replacement');
  assert.ok(Math.hypot(p.x - 6, p.z) > 2, 'resume searching instead of circling the vacant spot');
});

test('a dry bot searches its room and reloads even when the supply starts out of view', () => {
  for (const [route, x, z] of [[0, -11.5, 26], [1, 0, 6.5]]) {
    const match = createMatch('SEARCH', 1, 0);
    const p = addPlayer(match, 'Bot', true);
    connect(p);
    Object.assign(p, { x: -.4, z: route ? 0 : 24, yaw: Math.PI / 2,
      body: 'b0', hp: 100, weapon: 'colt-m1911' });
    match.bodies[0].owner = p.id;
    Object.assign(match.ammo.find(a => a.level === 0 && a.route === route), { x, z });
    for (let tick = 0; tick < 12 * 60 && (!p.mag || p.reloadAt); tick++) {
      simulate(match, 1000 + tick * 1000 / 60);
      assert.equal(p.z < 12, route === 1, 'stay in the room while searching');
    }
    assert.ok(p.mag > 0 && !p.reloadAt);
    assert.equal(p.weapon, 'colt-m1911');
  }
});

test('upper-floor patrols can climb as well as descend on their first trip', () => {
  const destinations = new Set();
  for (let seat = 0; seat < 8; seat++) {
    const match = createMatch('TOURER', 1, 0);
    for (let i = 0; i < seat; i++) connect(addPlayer(match, 'Idle ghost'));
    const p = addPlayer(match, 'Bot', true);
    connect(p);
    Object.assign(p, { x: -3.3, y: 5.4, z: 16, level: 1 });
    assert.ok(act(match, p, { type: 'bind', id: 'b2' }, 0));
    Object.assign(p, { weapon: 'colt-m1911', mag: 7, reserve: 30 });
    for (let tick = 0; tick < 55 * 60 && p.level === 1; tick++) simulate(match, 1000 + tick * 1000 / 60);
    destinations.add(p.level);
  }
  assert.deepEqual(destinations, new Set([0, 2]));
});

test('a lone bot explores ground floor, encounters a human and resupplies after going dry', () => {
  const match = createMatch('LONEBT', 10, 0);
  const h = addPlayer(match, 'Human');
  connect(h);
  Object.assign(h, { x: -3.3, y: 1, z: 16 });
  assert.ok(act(match, h, { type: 'bind', id: 'b0' }, 0));
  // A durable stationary target permits a long supply-cycle check without
  // scripted aim, extra controllers or repeatedly resurrecting the human.
  Object.assign(h, { x: 0, z: 2, hp: 100000 });
  const p = addPlayer(match, 'Bot', true);
  connect(p);
  let firstHit, shots = 0, ammo = 0;
  for (let tick = 1; tick <= 60 * 180; tick++) {
    const now = tick * 1000 / 60;
    deadlines(match, now);
    simulate(match, now);
    for (const e of match.events.splice(0)) {
      if (e.type === 'hit' && e.target === h.id) firstHit ??= now;
      if (e.type === 'fire') shots++;
      if (e.type === 'ammo') ammo++;
    }
  }
  assert.ok(firstHit < 60000, 'exploration must encounter the ground-floor human');
  assert.ok(shots > 30 && ammo > 1, 'an empty bot must explore for more supplies and resume fighting');
});
