import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { on, once } from 'node:events';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { WebSocketServer } from 'ws';
import { endpoint, observation } from '../agent/model.mjs';
import { observeBot } from '../server/bots.mjs';
import { addPlayer, connect, createMatch } from '../server/match.mjs';

const bot = { BOT_ID: 'local-driver', BOT_KEY: 'private-bot-key', BOT_ROOM: 'X4Y5Z6' };
const model = { MODEL_NAME: 'test-model', MODEL_KEY: 'private-model-key' };
const privateValues = [...Object.values(bot), model.MODEL_KEY, 'private-player'];
const timeout = 8000;

test('only secure or local game sockets and local inference endpoints are allowed', () => {
  for (const url of ['wss://game.example/bot', 'ws://[::1]/bot', 'ws://localhost:80/bot']) endpoint(url, true);
  for (const url of ['ws://game.example/bot', 'ws://localhost.example/bot', 'wss://user:pass@game.example/bot',
    'ws://localhost/bot?', 'ws://localhost/bot?room=1', 'wss://game.example/ws', 'http://localhost/bot']) {
    assert.throws(() => endpoint(url, true));
  }
  assert.throws(() => endpoint('https://model.example/v1/chat/completions'));
  assert.throws(() => endpoint('http://127.0.0.1@model.example/'));
  for (const BOT_TIMEOUT_MS of ['0', '5001', 'NaN']) {
    const { status } = spawnSync(process.execPath, ['agent/replay.mjs'], {
      env: { ...model, MODEL_URL: 'http://127.0.0.1/', BOT_TIMEOUT_MS }, input: '',
    });
    assert.equal(status, 1);
  }
});

async function fixture(t) {
  const server = createServer(), game = new WebSocketServer({ server });
  const requests = on(server, 'request', { signal: t.signal });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const host = `127.0.0.1:${server.address().port}`;
  t.after(() => {
    for (const ws of game.clients) ws.terminate();
    game.close();
    server.closeAllConnections();
    server.close();
  });
  function run(script, env, input) {
    const child = spawn(process.execPath, [`agent/${script}.mjs`], {
      env: { ...model, MODEL_URL: `http://${host}/v1/chat/completions`, ...env },
    });
    t.after(() => { if (child.exitCode === null) child.kill(); });
    child.stdin.end(input);
    let errors = '';
    child.stderr.on('data', data => { errors += data; });
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    const done = once(child, 'close');
    return {
      async next() {
        const { value } = await lines.next();
        assert.ok(value && !privateValues.some(s => value.includes(s)));
        return JSON.parse(value);
      },
      async finish() {
        assert.equal((await done)[0], 0);
        assert.equal(errors, '');
      },
    };
  }
  async function request(expected) {
    const { value: [req, res] } = await requests.next();
    assert.equal(req.url, '/v1/chat/completions');
    assert.equal(req.method, 'POST');
    assert.equal(req.headers.authorization, `Bearer ${model.MODEL_KEY}`);
    assert.equal(req.headers['x-bot-id'], undefined);
    let body = '';
    for await (const chunk of req) body += chunk;
    assert.ok(!privateValues.some(s => body.includes(s)));
    const payload = JSON.parse(body);
    assert.deepEqual(payload.structured_outputs.choice, expected.choices);
    assert.deepEqual(JSON.parse(payload.messages[1].content), expected);
    assert.deepEqual([payload.model, payload.temperature, payload.max_tokens, payload.stream,
      payload.chat_template_kwargs.enable_thinking], [model.MODEL_NAME, 0, 16, false, false]);
    return res;
  }
  async function play(env) {
    const output = run('play', { ...bot, BOT_URL: `ws://${host}/bot`, ...env });
    const [socket, req] = await once(game, 'connection', { signal: t.signal });
    assert.equal(req.url, '/bot');
    assert.equal(req.headers.origin, undefined);
    assert.equal(req.headers.authorization, `Bearer ${bot.BOT_KEY}`);
    assert.equal(req.headers['x-bot-id'], bot.BOT_ID);
    const messages = on(socket, 'message', { signal: t.signal });
    const receive = async () => JSON.parse((await messages.next()).value[0]);
    assert.deepEqual(await receive(), { type: 'join', code: bot.BOT_ROOM });
    const state = (seq, observation) => socket.send(JSON.stringify({ type: 'state', seq, observation }));
    return { output, socket, state, receive };
  }
  return { play, run, request };
}

const reply = (res, content) => res.end(JSON.stringify({ choices: [{ message: { content } }] }));

test('real game menus survive recording and replay without identity or credential fields', { timeout }, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'agent-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'frames');
  const { play, request, run } = await fixture(t);
  const { output, socket, state, receive } = await play({ BOT_RECORD: file });
  const match = createMatch(bot.BOT_ROOM, 1, 0), p = addPlayer(match, 'private-player', true);
  connect(p);
  match.bodies[1].owner = '2';
  const frames = [observeBot(match, p, 0)];
  Object.assign(p, { body: 'b0', hp: 75, yaw: Math.PI });
  frames.push(observeBot(match, p, 0));
  const rival = addPlayer(match, 'Rival');
  connect(rival);
  Object.assign(rival, { body: 'b1', hp: 100, x: 0, z: 19 });
  Object.assign(p, { weapon: 'colt-saa', mag: 4, reserve: 7, yaw: 0, z: 25 });
  frames.push(observeBot(match, p, 0));
  assert.ok(frames[2].contact && frames[2].supply);
  const { direction, metres } = frames[2].contact;
  frames[2].contact = { direction, metres };
  for (const [i, frame] of frames.entries()) {
    const seq = 7 + i, choice = frame.choices.at(-1);
    const data = { ...frame, choices: [...frame.choices, frame.choices[0]], name: p.name, id: bot.BOT_ID,
      room: bot.BOT_ROOM, key: bot.BOT_KEY };
    if (frame.contact) data.contact = { ...frame.contact, id: rival.id, name: rival.name };
    if (frame.floors) data.floors = { ...frame.floors, [p.name]: 2 };
    state(seq, data);
    state(seq, data);
    state(seq - 1, data);
    reply(await request(frame), choice);
    assert.deepEqual(await receive(), { type: 'choose', seq, choice });
    assert.equal((await output.next()).result, 'sent');
    if (!i) {
      socket.send(JSON.stringify({ type: 'error', message: bot.BOT_KEY }));
      assert.equal((await output.next()).result, 'rejected');
    }
  }
  socket.close(1000, bot.BOT_ROOM);
  assert.deepEqual((await output.next()).counts, { sent: 3, rejected: 1 });
  await output.finish();
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  const recorded = await readFile(file, 'utf8');
  assert.deepEqual(recorded.trim().split('\n').map(JSON.parse), frames);
  const replay = run('replay', {}, recorded);
  for (const frame of frames) {
    reply(await request(frame), frame.choices[0]);
    assert.equal((await replay.next()).choice, frame.choices[0]);
  }
  const summary = await replay.next();
  assert.deepEqual(summary.counts, { valid: 3 });
  assert.ok(summary.p95Ms >= summary.p50Ms && summary.p50Ms >= 0);
  await replay.finish();
});

test('slow inference keeps only the latest pending menu and skips withdrawn choices', { timeout }, async t => {
  const { play, request } = await fixture(t);
  const { output, socket, state, receive } = await play({ BOT_TIMEOUT_MS: '5000' });
  const first = { phase: 'armed', choices: ['jump', 'engage'] }, last = { phase: 'armed', choices: ['jump'] };
  state(1, first);
  const held = await request(first);
  state(2, first);
  state(3, last);
  assert.equal((await output.next()).result, 'skipped');
  reply(held, 'engage');
  assert.equal((await output.next()).result, 'stale');
  reply(await request(last), 'jump');
  assert.deepEqual(await receive(), { type: 'choose', seq: 3, choice: 'jump' });
  socket.close(1000);
  await output.finish();
});

test('crowded floors keep combat and the closest recoverable weapons in the model menu', () => {
  const drops = Array.from({ length: 30 }, (_, i) => ({ id: `drop-${i + 1}`, metres: 30 - i }));
  const choices = [...drops.map(q => `take:${q.id}`), 'engage', 'jump'];
  const menu = observation({ phase: 'armed', choices, room: { drops } }).choices;
  assert.equal(menu.length, 26);
  assert.ok(menu.includes('engage') && menu.includes('jump') && menu.includes('take:drop-30'));
  assert.ok(!menu.includes('take:drop-1'));
});

test('invalid, excessive and slow responses never become player commands', { timeout }, async t => {
  const { play, request } = await fixture(t);
  const { output, socket, state, receive } = await play({ BOT_TIMEOUT_MS: '300' });
  const frame = { phase: 'ghost', choices: ['bind:b0', 'bind:b1'] };
  assert.equal(observation({ ...frame, choices: Array.from({ length: 27 }, (_, i) => `item:${i}`) }), undefined);
  let seq = 0;
  for (const content of ['bind:b0 because ' + bot.BOT_KEY, 'jump', 'bind:b1' + ' '.repeat(17000)]) {
    state(++seq, frame);
    reply(await request(frame), content);
    assert.equal((await output.next()).result, 'invalid');
  }
  state(++seq, frame);
  const late = await request(frame);
  late.write('{');
  assert.equal((await output.next()).result, 'timeout');
  late.end();
  state(++seq, frame);
  reply(await request(frame), 'bind:b1');
  assert.deepEqual(await receive(), { type: 'choose', seq, choice: 'bind:b1' });
  socket.close(1000);
  await output.finish();
});
