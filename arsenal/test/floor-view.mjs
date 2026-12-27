import assert from 'node:assert/strict';
import test from 'node:test';
import { floorView } from '../server/bot-api.mjs';
import { act, addPlayer, connect, createMatch, input, step } from '../server/match.mjs';

test('only in-sight local players expose motion, never their inputs, aim or inventory', () => {
  const match = createMatch('SECRET', 1, 0);
  const me = addPlayer(match, 'Observer', true), other = addPlayer(match, 'Rival');
  connect(me);
  connect(other);
  Object.assign(me, { x: 0, z: 14, body: 'b0', hp: 100 });
  Object.assign(other, { x: 0, z: 10, y: .65, vx: -2, vy: 1.5, vz: .4, jumps: 1,
    body: 'b1', weapon: 'ak-47', hp: 80, mag: 17, reserve: 5 });
  const view = () => JSON.parse(JSON.stringify(floorView(match, me, 1000)));
  const roster = { id: other.id, name: 'Rival', online: true, score: 0 };
  const room = view();
  assert.deepEqual(room.players[1], { ...roster, x: 0, z: 10, y: .65, metres: 4, label: 'Bound player',
    vx: -2, vy: 1.5, vz: .4, bound: true, jumps: 1, weapon: 'ak-47' });
  for (const secret of [match.code, other.token]) assert.ok(!JSON.stringify(room).includes(secret));
  me.x = other.x = 6;
  assert.deepEqual(view().players[1], roster, 'glass hides the same rival immediately');
  Object.assign(other, { body: null, weapon: null, jumps: 0, z: 11.9 });
  assert.deepEqual(view().players[1], roster, 'ghost protruding through glass');
  other.z = 13;
  assert.equal(view().players[1].bound, false);
  Object.assign(other, { level: 1, y: 4.4 });
  assert.equal(view().players.length, 1);
});

test('nearby collision boxes and reach distinguish available items from legal claims', () => {
  const match = createMatch('REACTS', 1, 0);
  const me = addPlayer(match, 'Pilot', true);
  connect(me);
  const view = () => floorView(match, me, 1000);
  Object.assign(me, { x: -3.3, z: 17 });
  assert.equal(view().gun, undefined);
  assert.deepEqual(view().bodies.map(b => b.canBind), [true, false]);
  assert.ok(act(match, me, { type: 'bind', id: 'b0' }, 1000));
  Object.assign(me, { x: 6.9, z: 26.75 });
  const { cover, weapons } = view();
  assert.deepEqual([cover[0].x, cover[0].z, cover[0].w, cover[0].d, cover[0].top], [4.65, 26.75, .94, .34, 1.186]);
  assert.deepEqual(weapons.map(w => w.canTake), [false, true], 'long end of the rifle case');
  assert.ok(act(match, me, { type: 'pickup', id: weapons[1].id }, 1000));
  Object.assign(me, { x: 5, z: 12.6 });
  const drop = { id: 'drop-1', level: 0, x: 5, y: 0, z: 11.5, weapon: 'ak-47', rounds: 12 };
  match.drops = [drop];
  assert.equal(view().drops[0].canTake, false, 'glass blocks a nearby gun');
  drop.z = 13.7;
  assert.equal(view().drops[0].canTake, true);
  me.reloadAt = 1500;
  assert.equal(view().drops[0].canTake, false);
});

test('the equipped gun describes the actual shot even away from its gallery', () => {
  const match = createMatch('PELLET', 1, 0);
  const p = addPlayer(match, 'Pilot');
  connect(p);
  Object.assign(p, { body: 'b0', hp: 100, weapon: 'ak-47', mag: 30, z: 23 });
  const { gun, weapons } = floorView(match, p, 1000);
  assert.ok(!weapons.some(w => w.id === gun.id));
  assert.deepEqual(gun, { id: 'ak-47', mode: 'auto', capacity: 30, damage: 21, interval: 105,
    speed: 50, gravity: 1.4, rise: .019, settle: 350, eye: 2.06 });
  for (const fire of [false, true]) input(p, { seq: p.seq + 1, body: p.body, weapon: p.weapon,
    forward: 0, right: 0, up: 0, run: false, jump: false, yaw: 0, pitch: 0, fire }, 1000);
  step(match, 1000);
  const [shot] = match.shots;
  assert.equal(shot.vz, -gun.speed);
  assert.equal(shot.vy, -gun.gravity / 60);
  assert.equal(p.fireAt, 1000 + gun.interval);
  assert.equal(p.recoil, gun.rise);
});
