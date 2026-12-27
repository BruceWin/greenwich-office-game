import assert from 'node:assert/strict';
import test from 'node:test';
import { addPlayer, connect, controlDirect, createMatch, startDirect, step, stopDirect } from '../server/match.mjs';

function room() {
  const match = createMatch('DIRECT', 1, 0), p = addPlayer(match, 'AI', true);
  connect(p);
  startDirect(p);
  const receipts = [];
  let seq = 0;
  const command = (now, msg) => controlDirect(match, p, { type: 'control', seq: ++seq, ...msg }, now, r => receipts.push(r));
  return { match, p, command, receipts };
}

test('a ghost only moves for the requested interval and never binds by proximity', () => {
  const { match, p, command, receipts } = room();
  Object.assign(p, { x: -3.3, z: 18 });
  assert.ok(command(100, { forward: 1, durationMs: 100 }));
  for (let i = 0; i < 300; i++) step(match, 100 + i * 1000 / 60);
  assert.ok(Math.abs(p.z - 17) < 1e-6);
  assert.equal(p.body, null);
  assert.deepEqual(receipts.map(r => r.status), ['accepted', 'completed']);
  assert.ok(command(5200, { right: 1, durationMs: 1 }));
  step(match, 5202);
  assert.equal(receipts.at(-1).status, 'cancelled');
  assert.equal(p.x, -3.3);
  assert.ok(command(5300, { action: 'bind', id: 'b0' }));
  assert.equal(p.body, 'b0');
  assert.ok(!command(5400, { action: 'pickup', id: 'colt-saa' }));
  assert.ok(!command(5500, { up: 1 }));
  assert.equal(receipts.at(-1).status, 'rejected');
});

test('visible opponents do not trigger aiming, shooting or reloading; aim and trigger are independent', () => {
  const { match, p, receipts, command } = room();
  const rival = addPlayer(match, 'Rival');
  connect(rival);
  Object.assign(p, { x: 0, z: 25, body: 'b0', hp: 100, weapon: 'ak-47', mag: 9, reserve: 30 });
  Object.assign(rival, { x: 0, z: 19, body: 'b1', hp: 100 });
  for (let i = 0; i < 300; i++) step(match, i * 1000 / 60);
  assert.deepEqual([p.x, p.z, p.yaw, p.pitch, p.mag, rival.hp], [0, 25, 0, 0, 9, 100]);
  assert.ok(command(5100, { yaw: .74, pitch: .17 }));
  step(match, 5110);
  assert.deepEqual([p.yaw, p.pitch, p.mag], [.74, .17, 9]);
  assert.ok(command(5150, { fire: true, durationMs: 200 }));
  for (let i = 0; i < 180; i++) step(match, 5150 + i * 1000 / 60);
  const shot = match.events.find(e => e.type === 'fire');
  assert.ok(Math.abs(Math.atan2(-shot.vx, -shot.vz) - .74) < 1e-6);
  assert.deepEqual([p.mag, rival.hp, p.reloadAt], [7, 100, 0]);
  assert.deepEqual(receipts.map(r => r.status), ['accepted', 'cancelled', 'accepted', 'completed']);
  assert.equal(receipts.at(-1).shots, 2);
  assert.ok(command(8200, { action: 'reload' }));
  assert.ok(command(8250, { action: 'stop' }));
  step(match, 10300);
  assert.equal(p.mag, 7);
  assert.ok(command(10400, { action: 'reload' }));
  step(match, p.reloadAt);
  assert.deepEqual([p.mag, p.reserve, receipts.at(-1).status], [30, 7, 'completed']);
  assert.ok(command(12600, { fire: true, durationMs: 5000 }));
  stopDirect(p);
  step(match, 12610);
  assert.deepEqual([p.mag, receipts.at(-1).status], [30, 'cancelled']);
});

test('only a named collection takes supplies or dropped ammunition for a controller', () => {
  const { match, p, command } = room();
  Object.assign(p, { x: 0, z: 25, body: 'b0', hp: 70 });
  for (const q of [match.ammo[0], match.health[0]]) Object.assign(q, { x: 0, z: 25 });
  match.drops.push({ id: 'drop-1', x: 0, y: 0, z: 25, level: 0, weapon: 'colt-saa', rounds: 11 });
  step(match, 100);
  assert.deepEqual([p.weapon, p.hp, p.reserve], [null, 70, 0]);
  assert.ok(command(110, { action: 'collect', id: 'health-0-0' }));
  assert.deepEqual([p.hp, p.reserve], [100, 0]);
  assert.ok(command(120, { action: 'collect', id: 'cache-0-0' }));
  assert.equal(p.reserve, 15);
  assert.ok(command(130, { action: 'pickup', id: 'drop-1' }));
  step(match, 150);
  assert.deepEqual([p.mag, p.reserve, match.drops[0].rounds], [6, 15, 5]);
  assert.ok(command(160, { action: 'collect', id: 'drop-1' }));
  assert.equal(p.reserve, 20);
  assert.equal(match.drops.length, 0);
});
