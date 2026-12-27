import assert from 'node:assert/strict';
import test from 'node:test';
import { clearBot, directBot, observeBot, supportBot, think } from '../server/bots.mjs';
import { act, addPlayer, connect, createMatch, deadlines, disconnect, input } from '../server/match.mjs';
import { simulate } from './fixtures/simulation.mjs';

function arena(armed = true) {
  const match = createMatch('INTENT', 1, 0);
  const p = addPlayer(match, 'Private bot name', true);
  connect(p);
  if (armed) {
    match.bodies[0].owner = p.id;
    Object.assign(p, { body: 'b0', hp: 100, x: 0, z: 25, weapon: 'winchester-1873', mag: 15, reserve: 15 });
  }
  let tick = 0;
  const now = () => 1000 + tick * 1000 / 60;
  function run(frames) {
    for (let i = 0; i < frames; i++, tick++) {
      deadlines(match, now());
      simulate(match, now());
    }
  }
  return { match, p, run, now, view: () => observeBot(match, p, now()),
    choose: choice => directBot(match, p, choice, now()) };
}

function duel() {
  const a = arena();
  const other = addPlayer(a.match, 'Private opponent name');
  connect(other);
  a.match.bodies[1].owner = other.id;
  Object.assign(other, { body: 'b1', hp: 100, x: 0, z: 19 });
  return { ...a, other };
}

test('only a visible contact gets a public id, name and bearing, never private or hidden state', () => {
  const { match, p, view, choose, other } = duel();
  const seen = view();
  assert.deepEqual(seen.contact, { id: other.id, name: other.name, direction: 'ahead', metres: 6 });
  assert.ok(seen.choices.includes('engage'));
  for (const secret of [match.code, p.name, other.token]) assert.ok(!JSON.stringify(seen).includes(secret));
  other.z = 28;
  const unseen = view();
  assert.equal(unseen.contact, undefined);
  assert.equal(choose('engage'), false, 'a previously offered choice must still apply');
  Object.assign(other, { x: 6, z: 8 }); // across the glass
  assert.deepEqual(view(), unseen);
  Object.assign(other, { level: 1, y: 4.4, z: 20, hp: 1 });
  Object.assign(match.ammo[2], { readyAt: 9000, x: 1 });
  assert.deepEqual(view(), unseen);
  assert.equal(directBot(match, other, 'jump', 1000), false);
  for (const bad of ['__proto__', 'patrol:4', 'advance:300m', { choice: 'jump' }, 'take:colt-saa']) {
    assert.equal(choose(bad), false);
  }
  const ghost = arena(false);
  const before = ghost.view();
  ghost.match.bodies[6].owner = 'hidden';
  assert.deepEqual(ghost.view(), before);
  ghost.match.bodies[0].owner = 'visible';
  assert.equal(ghost.choose('bind:b0'), false);
});

function walkRight({ other, now, run }, frames) {
  for (let i = 0; i < frames; i += 3) {
    input(other, { seq: other.seq + 1, body: other.body, yaw: 0, pitch: 0,
      right: 1, forward: 0, up: 0, run: true, jump: false, fire: false }, now());
    run(3);
  }
}

test('support cancels an existing target, follows with space through orders and clears per room', () => {
  const a = duel(), { match, p, other, choose, run, view } = a;
  assert.ok(choose('engage'));
  run(30);
  const saved = JSON.stringify(match);
  supportBot(p, other.id);
  assert.equal(JSON.stringify(match), saved);
  assert.equal(view().contact, undefined);
  assert.equal(choose('engage'), false);
  run(90);
  assert.ok(p.z < 23 && p.z - other.z > 2);
  assert.ok(choose('patrol:2'));
  walkRight(a, 105);
  run(240);
  clearBot(p);
  run(60);
  assert.ok(p.x > 2 && other.x - p.x > 2 && other.x - p.x < 4);
  assert.equal(p.mag, 15);
  assert.equal(view().contact, undefined);
  const independent = duel();
  independent.run(300);
  assert.equal(independent.p.score, 1, 'same seat ids in another room still fight');
  supportBot(p, null);
  assert.equal(view().contact.id, other.id);
  assert.ok(choose('engage'));
  run(360);
  assert.equal(p.score, 1);
});

function escort() {
  const a = duel(), { match, p, other } = a;
  const rival = addPlayer(match, other.name);
  connect(rival);
  match.bodies[2].owner = rival.id;
  Object.assign(rival, { body: 'b2', hp: 100, x: 0, z: 18 });
  Object.assign(other, { x: -2, z: 22 });
  supportBot(p, other.id);
  return { ...a, rival };
}

test('an ally crossing a firing lane blocks shots, not selection of a same-name rival', () => {
  const a = escort(), { match, p, other, rival, view, choose, run } = a;
  Object.assign(p, { weapon: 'ak-47', mag: 30 });
  assert.deepEqual(view().contact, { id: rival.id, name: rival.name, direction: 'ahead', metres: 7 });
  assert.ok(choose('engage'));
  run(18);
  walkRight(a, 30);
  run(36);
  assert.ok(Math.abs(other.x) < .7);
  assert.equal(p.mag, 30, 'hold even when reaction time has elapsed');
  walkRight(a, 30);
  run(360);
  assert.ok(match.events.some(e => e.type === 'kill' && e.killer === p.id && e.victim === rival.id));
  assert.ok(!match.events.some(e => e.type === 'hit' && e.target === other.id));
});

test('a rival disappearing behind glass between scans stops the next shot', () => {
  const open = escort(), hidden = escort();
  for (const scene of [open, hidden]) {
    scene.p.fireAt = 2100;
    scene.run(66);
    assert.equal(scene.view().contact.id, scene.rival.id);
  }
  Object.assign(hidden.rival, { x: 6, z: 8 });
  assert.equal(hidden.view().contact, undefined);
  open.run(6);
  hidden.run(120);
  assert.equal(open.p.mag, 14);
  assert.equal(hidden.p.mag, 15);
});

test('escort regroups through glass doors but needs directions to find an ally on another floor', () => {
  const { p, other, run, choose } = duel();
  Object.assign(p, { x: 6, z: 13 });
  Object.assign(other, { x: 6, z: 11 });
  supportBot(p, other.id);
  run(300);
  assert.ok(p.z < 12 && Math.hypot(p.x - other.x, p.z - other.z) < 4);
  Object.assign(other, { level: 3, y: 13.2, x: 0, z: 19 });
  for (let i = 0; i < 12; i++) {
    assert.ok(choose('patrol:0'));
    run(60);
    assert.equal(p.level, 0);
  }
  const floors = new Set();
  for (let i = 0; i < 40; i++) {
    assert.ok(choose('patrol:3'));
    run(60);
    floors.add(p.level);
  }
  assert.deepEqual([...floors], [0, 1, 2, 3]);
  assert.ok(Math.abs(p.y - other.y) < .01 && Math.hypot(p.x - other.x, p.z - other.z) < 4);
  assert.equal(p.mag, 15);
});

test('support survives both players dying and binding different bodies', () => {
  const { match, p, other, choose, run, now, view } = duel();
  supportBot(p, other.id);
  p.hp = other.hp = 20;
  for (const [victim, shooter] of [[p, other], [other, p]]) {
    match.shots.push({ id: victim.id, owner: shooter.id, weapon: p.weapon, expiresAt: 3000,
      x: 0, y: 1.5, z: victim.z - .7, vx: 0, vy: 0, vz: 49 });
  }
  run(1);
  assert.equal(view().phase, 'ghost');
  assert.equal(other.body, null);
  assert.ok(choose('fly:1'));
  run(60);
  assert.ok(choose('bind:b2'));
  run(270);
  assert.equal(p.body, 'b2');
  assert.equal(view().phase, 'armed');
  Object.assign(other, { x: 3.3, y: 5.4, z: 16, level: 1 });
  assert.ok(act(match, other, { type: 'bind', id: 'b3' }, now()));
  Object.assign(other, { x: p.x - 4 * Math.sin(p.yaw), z: p.z - 4 * Math.cos(p.yaw) });
  match.events.length = 0;
  run(180);
  assert.ok(!match.events.some(e => e.type === 'fire'));
  assert.equal(view().contact, undefined);
  supportBot(p, null);
  assert.equal(view().contact.id, other.id, 'friend really is visible');
});

test('a ghost can choose an upstairs statue and pass a nearer gun for the selected case', () => {
  const { match, p, view, choose, run } = arena(false);
  assert.equal(view().phase, 'ghost');
  const saved = JSON.stringify(match);
  assert.equal(choose('bind:b3'), false);
  assert.ok(choose('fly:1'));
  assert.equal(JSON.stringify(match), saved, 'no pending commands or state edits in checkpoints');
  run(45);
  assert.ok(choose('bind:b3'));
  assert.equal(p.body, null, 'binding still takes time');
  run(50);
  assert.equal(p.body, 'b3');
  assert.equal(view().phase, 'unarmed');
  const unarmed = view();
  match.weapons[0].readyAt = 20000;
  assert.deepEqual(view(), unarmed, 'remote rack cooldown is unknown');
  assert.ok(choose('take:colt-m1911'));
  run(240);
  assert.equal(p.weapon, 'colt-m1911');
  assert.equal(view().phase, 'armed');
  assert.equal(choose('take:m1-garand'), false);
  assert.equal(match.events.filter(e => e.type === 'pickup').length, 1);
});

test('engaging, retreating and flanking produce different movement and real fire', () => {
  for (const choice of ['engage', 'break-contact', 'flank-left', 'flank-right']) {
    const { match, p, choose, run } = duel();
    assert.ok(choose(choice));
    run(30);
    assert.equal(p.mag, 15, 'no instant shots');
    run(60);
    if (choice === 'break-contact') {
      assert.ok(p.z > 27.5);
      assert.equal(p.mag, 15);
    } else if (choice === 'engage') {
      assert.ok(p.z < 24.5 && p.mag < 15);
      run(210);
      assert.equal(p.score, 1);
      assert.ok(match.events.some(e => e.type === 'kill'));
    } else {
      assert.ok(choice === 'flank-left' ? p.x < -2 : p.x > 2);
    }
  }
});

test('short moves respect geometry, jump releases, and patrol uses stairs', () => {
  const a = arena();
  a.p.z = 13;
  a.p.x = 6;
  assert.equal(a.choose('advance:3m'), false, 'glass blocks the lane');
  Object.assign(a.p, { x: 0, z: 25 });
  assert.ok(a.choose('advance:3m'));
  a.run(100);
  assert.ok(Math.abs(a.p.z - 22) < .35);
  assert.ok(a.choose('jump'));
  a.run(15);
  assert.ok(a.p.y > .5 && a.p.jumps === 1);
  assert.equal(a.choose('jump'), false);
  a.run(48);
  assert.equal(a.p.jumps, 0);
  const b = arena();
  Object.assign(b.p, { x: 9.6, z: 20 });
  assert.ok(b.choose('patrol:1'));
  b.run(90);
  assert.ok(b.p.x > 8.5 && b.p.y > 0 && b.p.y < 2.2);
  b.run(210);
  assert.equal(b.p.level, 1);
});

test('renewing a patrol every second crosses the doorway and sweeps both rooms', () => {
  const { p, choose, run } = arena();
  let reachedOffice = false;
  for (let i = 0; i < 20; i++) {
    assert.ok(choose('patrol:0'));
    run(60);
    if (p.z < 1) reachedOffice = true;
    if (reachedOffice && p.z > 18) return;
  }
  assert.fail('expected a full sweep to the office and back');
});

test('a bot can seek more supplies after 30 rounds but stops at the shared reserve limit', () => {
  for (const [reserve, expected, canSeek] of [[15, 30, true], [115, 120, false]]) {
    const { p, match, view, choose, run } = arena();
    Object.assign(p, { z: 21.5, yaw: Math.PI / 2, reserve });
    assert.deepEqual(view().supply, { metres: 8, direction: 'ahead' });
    assert.ok(choose('seek-supplies'));
    run(155);
    assert.equal(p.reserve, expected);
    assert.ok(match.ammo[0].readyAt > 3500);
    assert.equal(choose('seek-supplies'), canSeek);
  }
});

test('death cancels a patrol so the next life can rebind and arm before it would expire', () => {
  const { match, p, other, choose, run, view } = duel();
  assert.ok(choose('patrol:3'));
  p.hp = 20;
  match.shots.push({ id: '1', owner: other.id, weapon: p.weapon, expiresAt: 3000,
    x: 0, y: 1.5, z: 24.3, vx: 0, vy: 0, vz: 49 });
  run(1);
  assert.equal(view().phase, 'ghost');
  assert.equal(choose('patrol:3'), false);
  run(270);
  assert.equal(view().phase, 'armed');
  assert.notEqual(p.body, 'b0');
});

test('named floor supplies use real movement and stop being offered after collection', () => {
  const { p, choose, run, view } = arena();
  assert.ok(view().choices.includes('collect:health-0-0'));
  p.hp = 190;
  assert.equal(choose('collect:health-1-0'), false);
  assert.ok(choose('collect:health-0-0'));
  run(200);
  assert.equal(p.hp, 200);
  assert.ok(!view().choices.some(choice => choice.startsWith('collect:health-')));
  assert.ok(choose('collect:cache-0-0'));
  run(295);
  assert.equal(p.reserve, 30);
});

test('a drop offers its remaining parts independently, only to bound players on its floor', () => {
  const { match, p, choose, now, view } = arena();
  const drop = { id: 'drop-1', weapon: 'ak-47', rounds: 7, x: 0, y: 0, z: 26.9, level: 0 };
  match.drops = [drop, { ...drop, id: 'drop-2', level: 1, y: 4.4 }];
  const choices = () => view().choices.filter(c => c.includes('drop-'));
  assert.deepEqual(choices(), ['take:drop-1', 'collect:drop-1']);
  assert.equal(choose('take:drop-2'), false);
  assert.ok(choose('take:drop-1'));
  assert.equal(think(match, p, now()).action, undefined, 'too far');
  drop.z = 26.8;
  drop.rounds = 0;
  assert.deepEqual(choices(), ['take:drop-1']);
  assert.deepEqual(think(match, p, now()).action, { type: 'pickup', id: drop.id }, 'within reach behind us');
  match.drops.shift();
  assert.equal(think(match, p, now()).action, undefined, 'lost the race');
  match.drops.push({ ...drop, id: 'drop-3', weapon: null, rounds: 5 });
  assert.deepEqual(choices(), ['collect:drop-3']);
  p.reserve = 120;
  assert.deepEqual(choices(), []);
  Object.assign(p, { body: null, weapon: null, reserve: 0 });
  match.drops.push(drop);
  assert.deepEqual(choices(), []);
});

test('ordinary bots notice nearby gear in sight; a named order can direct them behind', () => {
  const { match, p, now, view, run } = arena();
  const drop = { id: 'drop-1', weapon: 'ak-47', rounds: 7, x: 0, y: 0, z: 26.5, level: 0 };
  match.drops = [drop];
  Object.assign(p, { weapon: null, mag: 0, reserve: 0 });
  assert.equal(think(match, p, now()).action, undefined);
  drop.z = 23.5;
  assert.deepEqual(think(match, p, now()).action, { type: 'pickup', id: drop.id });
  p.weapon = 'colt-saa';
  drop.z = 21;
  assert.deepEqual(view().supply, { metres: 4, direction: 'ahead' });
  for (let i = 0; i < 90 && p.z > 22.1; i++) run(1);
  assert.ok(Math.hypot(p.x, p.z - drop.z) <= 1.1 && p.weapon === 'colt-saa');
  assert.equal(p.mag + p.reserve, 7);
  const other = arena();
  other.match.drops = [{ ...drop, z: 28, weapon: null, rounds: 4 }];
  assert.ok(other.choose('collect:drop-1'));
  for (let i = 0; i < 90 && other.p.z < 26.9; i++) other.run(1);
  assert.ok(Math.hypot(other.p.x, other.p.z - 28) <= 1.1);
  assert.equal(other.p.reserve, 19);
  assert.equal(other.match.drops.length, 0);
});

test('clearing, expiry and ghost seat replacement all restore the ordinary race', () => {
  for (const reset of ['clear', 'expire', 'reconnect']) {
    const { match, p, choose, run } = arena(false);
    assert.ok(choose('fly:3'));
    if (reset === 'clear') clearBot(p);
    if (reset === 'reconnect') {
      disconnect(match, p, 1000, true);
      assert.equal(choose('fly:3'), false);
      connect(p);
    }
    if (reset === 'expire') simulate(match, 6000);
    else run(1);
    assert.ok(p.vx < 0 && p.vy < 2, reset);
  }
});
