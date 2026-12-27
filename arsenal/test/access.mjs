import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { get } from 'node:http';
import test from 'node:test';
import WebSocket from 'ws';

test('public origin admits only the game host and same-origin sockets, with private bounded rooms', { timeout: 15000 }, async t => {
  await mkdir('.amp/in', { recursive: true });
  const dir = await mkdtemp('.amp/in/origin-');
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: '0', SENTINEL_ACCESS: 'public', DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  const sockets = [];
  t.after(async () => {
    for (const socket of sockets) socket.terminate();
    if (child.exitCode === null) { child.kill(); await once(child, 'exit'); }
    await rm(dir, { recursive: true });
  });
  const [line] = await once(child.stdout, 'data');
  const base = line.toString().trim().split(' ').at(-1);
  const host = 'game.storyloop.co.uk', origin = `https://${host}`;
  async function status(path, headers) {
    const [res] = await once(get(base + path, { headers }), 'response');
    res.resume();
    return res.statusCode;
  }
  assert.equal(await status('/', { host }), 200);
  assert.equal(await status('/', { host: 'b.game.storyloop.co.uk' }), 403);
  assert.equal(await status('/', { host: 'other.invalid' }), 403);
  // Changing the game must not invalidate the player's cached audio or engine.
  for (const [library, importer] of [['sound.mjs', 'game.mjs'], ['three.min.js', 'index.html']]) {
    const bytes = await readFile(`public/${library}`);
    const id = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
    const path = `/assets/${id}/${library.replace(/\.mjs$/, '.js')}`;
    assert.ok((await readFile(`public/${importer}`, 'utf8')).includes(path));
    const [res] = await once(get(base + path, { headers: { host } }), 'response');
    assert.equal(res.statusCode, 200);
    assert.match(res.headers['cache-control'], /immutable/);
    const chunks = [];
    for await (const chunk of res) chunks.push(chunk);
    assert.ok(Buffer.concat(chunks).equals(bytes));
    assert.equal(await status(path.replace(id, '0'.repeat(24)), { host }), 404);
  }
  for (const value of [undefined, 'null', 'https://b.game.storyloop.co.uk', `http://${host}`]) {
    const socket = new WebSocket(base + '/ws', { headers: { host }, origin: value });
    const [, response] = await once(socket, 'unexpected-response');
    response.destroy();
    assert.equal(response.statusCode, 403);
  }
  async function open() {
    const ws = new WebSocket(base + '/ws', { headers: { host }, origin });
    sockets.push(ws);
    await once(ws, 'open');
    assert.equal(ws.extensions, '');
    return ws;
  }
  async function request(ws, message) {
    ws.send(JSON.stringify(message));
    return JSON.parse((await once(ws, 'message'))[0]);
  }
  const start = { type: 'create', name: 'First', minutes: 1 };
  const a = await open();
  const identity = await request(a, start);
  assert.match(identity.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(await status(`/data-public/${identity.code}.json`, { host }), 404);
  const b = await open();
  assert.equal((await request(b, { type: 'resume', code: identity.code, token: 'wrong' })).type, 'error');
  const joined = once(a, 'message');
  const other = await request(b, { type: 'join', name: 'Second', code: identity.code });
  assert.equal(other.type, 'welcome');
  assert.notEqual(other.token, identity.token);
  const state = JSON.parse((await joined)[0]);
  assert.equal(state.type, 'state');
  assert.ok(!JSON.stringify(state).includes('token'));
  for (let i = 1; i < 6; i++) assert.equal((await request(await open(), start)).type, 'welcome');
  assert.equal((await request(await open(), start)).type, 'error');
  assert.equal((await readdir(dir)).filter(file => file.endsWith('.json')).length, 6);
  const large = await open();
  large.send('x'.repeat(2049));
  assert.equal((await once(large, 'close'))[0], 1009);
  const flooded = once(a, 'close');
  for (let i = 0; i < 125; i++) a.send('{"type":"input"}');
  await flooded;
  assert.equal(await status('/', { host }), 200);
});
