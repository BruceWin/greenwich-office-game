import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { on, once } from 'node:events';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { WebSocketServer } from 'ws';
import { serve } from '../server/http.mjs';

async function controller(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'controller-'));
  const http = createServer(serve), sockets = new WebSocketServer({ server: http, path: '/assistant' });
  t.after(async () => {
    for (const ws of sockets.clients) ws.terminate();
    sockets.close();
    http.close();
    await rm(cwd, { recursive: true, force: true });
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const host = `127.0.0.1:${http.address().port}`;
  const guide = await (await fetch(`http://${host}/llms.txt`)).text();
  const url = new URL(guide.match(/https:\/\/\S+\/play\.mjs/)[0]);
  const bridge = await (await fetch(`http://${host}${url.pathname}`)).text();
  assert.equal(guide, await readFile('client/llms.txt', 'utf8'));
  assert.equal(bridge, await readFile('client/play.mjs', 'utf8'));
  // Route the public download to the test socket only, never a real game.
  const local = bridge.replace(`wss://${url.host}`, `ws://${host}`);
  assert.ok(!local.includes('wss://'));
  await symlink(resolve('node_modules'), join(cwd, 'node_modules'), 'dir');
  await writeFile(join(cwd, 'play.mjs'), local);
  const pass = 'a'.repeat(32);
  await writeFile(join(cwd, 'pass.txt'), `${url.origin}/ai#join=${pass}`);
  const state = join(cwd, 'state.json');
  const inspect = flag => execFileSync(process.execPath, ['play.mjs', flag], { cwd, timeout: 2000, encoding: 'utf8' });
  async function start() {
    const child = spawn(process.execPath, ['play.mjs'], { cwd });
    t.after(() => { if (child.exitCode === null) child.kill(); });
    const exited = once(child, 'exit');
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    const errors = createInterface({ input: child.stderr })[Symbol.asyncIterator]();
    const [ws] = await once(sockets, 'connection');
    const messages = on(ws, 'message', { signal: t.signal });
    const next = async () => JSON.parse((await messages.next()).value[0]);
    return { ws, next, lines, errors, exited };
  }
  const waiting = JSON.parse(guide.split('\n').find(line => line.startsWith('{') && line.includes('"waiting"')));
  return { cwd, http, sockets, state, pass, inspect, start, waiting };
}

test('direct bridge sends only fresh, separate controls and reports each receipt transition', { timeout: 8000 }, async t => {
  const { cwd, pass, start, inspect, waiting } = await controller(t);
  const order = input => writeFile(join(cwd, 'order.txt'), JSON.stringify(input));
  await order({ fire: true }); // An old order must not fire on admission.
  for (const args of [['--support', 'Bruce'], ['--autonomous']]) {
    assert.throws(() => execFileSync(process.execPath, ['play.mjs', ...args], { cwd, stdio: 'pipe', timeout: 2000 }), { status: 1 });
  }
  const { ws, next, lines, errors, exited } = await start();
  assert.deepEqual(await next(), { type: 'join', pass });
  ws.send(JSON.stringify(waiting));
  assert.match((await lines.next()).value, /Waiting for host/);
  // A write after the final lobby update must not become an input on round start.
  await order({ forward: 1 });
  const observation = { mode: 'direct', phase: 'ghost', floor: 0, self: '2', choices: [],
    room: { players: [{ id: '2', x: 1, y: 0, z: 4, yaw: 0.23, pitch: -0.1, hp: 0, mag: 0, reserve: 0, score: 0 }],
      bodies: [{ id: 'b1', metres: 3, turnDegrees: 15, available: true }] } };
  const state = seq => ws.send(JSON.stringify({ type: 'state', seq, observation }));
  state(50);
  assert.match((await lines.next()).value, /Playing .*direct/);
  const help = inspect('--actions');
  assert.match(help, /yaw 0.23 .*pitch -0.1/);
  assert.match(help, /bodies: b1/);
  assert.doesNotMatch(help, /No choices|a{32}/);
  const move = { forward: -1, right: 0.25, up: 1, yaw: 1.2, pitch: -0.4, jump: true, run: false, fire: true, durationMs: 5000 };
  await order(move);
  state(51);
  assert.deepEqual(await next(), { type: 'control', seq: 51, ...move });
  assert.match((await lines.next()).value, /Sent #51/);
  observation.lastDecision = { seq: 51, status: 'accepted' };
  ws.send(JSON.stringify({ type: 'receipt', ...observation.lastDecision }));
  assert.match((await lines.next()).value, /Receipt #51: accepted/);
  state(52);
  state(53);
  observation.lastDecision.status = 'completed';
  state(54);
  assert.match((await lines.next()).value, /Receipt #51: completed/);
  await order(move); // An intentional second write may repeat the same input.
  state(55);
  assert.deepEqual(await next(), { type: 'control', seq: 55, ...move });
  assert.match((await lines.next()).value, /Sent #55/);
  ws.send(JSON.stringify({ type: 'receipt', seq: 55, status: 'cancelled', reason: 'replaced' }));
  assert.match((await lines.next()).value, /#55: cancelled.*replaced/);
  let seq = 55;
  delete observation.lastDecision;
  for (const bad of ['bind:b1', { type: 'choose', seq: 99, choice: 'jump' }, { action: 'reload', fire: true },
    { action: 'bind' }, { action: 'floor', floor: 4 }, { up: 1.1 }, { durationMs: 5001 }, { jump: 1 }]) {
    await order(bad);
    state(++seq);
    assert.match((await errors.next()).value, /Invalid direct control/);
  }
  for (const command of [{ action: 'bind', id: 'b1' }, { action: 'pickup', id: 'drop-4' },
    { action: 'collect', id: 'drop-4' }, { action: 'floor', floor: 0 }, { action: 'call' }, { action: 'reload' }, { action: 'stop' }]) {
    await order(command);
    state(++seq);
    assert.deepEqual(await next(), { type: 'control', seq, ...command });
    assert.match((await lines.next()).value, /Sent/);
  }
  ws.send(JSON.stringify({ type: 'receipt', seq, status: 'rejected', reason: 'stale' }));
  assert.match((await lines.next()).value, /rejected.*stale/);
  ws.close(1000);
  assert.equal((await exited)[0], 0);
});

test('downloaded bridge probes without a pass, tracks lobby host changes and saves results', { timeout: 8000 }, async t => {
  const { cwd, http, sockets, state, pass, inspect, start, waiting } = await controller(t);
  await writeFile(state, 'existing session');
  let connections = 0;
  sockets.on('connection', () => connections++);
  assert.match(inspect('--help'), /--actions/);
  const probe = spawn(process.execPath, ['play.mjs', '--check'], { cwd, signal: t.signal });
  const checked = once(probe, 'exit');
  const [socket] = await once(sockets, 'connection');
  let sent = false;
  socket.on('message', () => { sent = true; });
  await once(socket, 'close');
  assert.equal((await checked)[0], 0);
  assert.equal(sent, false);
  assert.equal(await readFile(state, 'utf8'), 'existing session');
  const { ws, next, lines, exited } = await start();
  assert.deepEqual(await next(), { type: 'join', pass });
  ws.send(JSON.stringify(waiting));
  assert.match((await lines.next()).value, /Waiting for host #1/);
  assert.match(inspect('--actions'), /No actions/);
  assert.deepEqual(JSON.parse(await readFile(state)), waiting);
  const ally = { id: '3', name: 'Bruce', bot: false, controlled: false };
  waiting.observation.lobby.players[0] = ally;
  waiting.seq++;
  ws.send(JSON.stringify(waiting));
  assert.match((await lines.next()).value, /Host #1 reconnecting/);
  waiting.observation.lobby.host = ally.id;
  waiting.seq++;
  ws.send(JSON.stringify(waiting));
  assert.match((await lines.next()).value, /Waiting for host #3/);
  assert.deepEqual(JSON.parse(await readFile(state)), waiting);
  const observation = { phase: 'armed', floor: 0, self: '2', aimed: { id: '3' },
    room: { players: [ally, { id: '2', body: 'b1', hp: 94, weapon: 'colt-saa', mag: 4, reserve: 12, score: 2,
      x: 3, y: 0, z: 19, yaw: -0.5, pitch: 0.1 }] }, recent: [{ at: 100, type: 'jumped' }, { at: 800, type: 'landed' }] };
  ws.send(JSON.stringify({ type: 'state', seq: 50, observation }));
  assert.match((await lines.next()).value, /Playing/);
  const result = inspect('--actions');
  assert.match(result, /body b1 .*HP 94 .*weapon colt-saa .*ammo 4\/12 .*score 2/);
  assert.match(result, /aimed at #3/);
  assert.match(result, /Recent: jumped, landed/);
  assert.equal(connections, 2, 'only the probe and bridge connected');
  const final = { type: 'result', self: '2', players: [
    { id: '1', name: 'Pat', score: 1, deaths: 2, hits: 3, shots: 9 },
    { id: '2', name: 'Pat', score: 2, deaths: 1, hits: 7, shots: 10 },
  ], timeline: [{ ms: 5000, killer: '2', victim: '1' }, { ms: 12000, killer: '1', victim: '2' },
    { ms: 24000, killer: '2', victim: '1' }] };
  ws.send(JSON.stringify(final));
  ws.close(1000, 'Seat released');
  assert.equal((await exited)[0], 0);
  await assert.rejects(readFile(state), { code: 'ENOENT' });
  assert.deepEqual(JSON.parse(await readFile(join(cwd, 'result.json'))), final);
  await new Promise(resolve => http.close(resolve));
  const offline = spawn(process.execPath, ['play.mjs', '--check'], { cwd, signal: t.signal });
  assert.equal((await once(offline, 'exit'))[0], 1);
});
