import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once, on } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import WebSocket from 'ws';
import { addPlayer, connect, createMatch, disconnect } from '../server/match.mjs';

const host = 'game.storyloop.co.uk';
const keys = { alpha: randomBytes(32).toString('base64url'), beta: randomBytes(32).toString('hex') };
const auth = (id = 'alpha') => ({ host, 'X-Bot-Id': id, Authorization: `Bearer ${keys[id]}` });
const send = (ws, msg) => ws.send(JSON.stringify(msg));
const timeout = 15000;

async function next(ws, predicate = () => true) {
  for await (const [data] of on(ws, 'message', { close: ['close'], signal: AbortSignal.timeout(4000) })) {
    const msg = JSON.parse(data);
    if (predicate(msg)) return msg;
  }
  assert.fail('Socket closed before expected message');
}

const receipt = (ws, seq, status) => next(ws, m => m.type === 'receipt' && m.seq === seq && m.status === status);

async function released(ws) {
  const frames = [];
  ws.on('message', data => frames.push(JSON.parse(data)));
  const [code, reason] = await once(ws, 'close');
  assert.equal(code, 1000);
  assert.equal(reason.toString(), 'Seat released');
  const results = frames.filter(m => m.type === 'result');
  if (results.length) assert.equal(frames.at(-1), results[0]);
  return results;
}

async function start(t, { enabled = true, fixture, clock = false } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'bot-api-'));
  const file = join(dir, 'keys.json');
  const env = { PORT: '0', SENTINEL_ACCESS: 'public', DATA_DIR: join(dir, 'rooms') };
  await mkdir(env.DATA_DIR);
  if (enabled) {
    await writeFile(file, JSON.stringify(keys), { mode: 0o600 });
    env.BOT_KEYS_FILE = file;
  }
  if (fixture) await writeFile(join(env.DATA_DIR, `${fixture.code}.json`), JSON.stringify(fixture));
  const args = ['server/index.mjs'];
  // Advance only this server's wall clock, not heartbeat or socket timers.
  if (clock) args.unshift('--import', 'data:text/javascript,' + encodeURIComponent(`
    let now = Date.now();
    Date.now = () => now;
    process.on('message', ms => process.send(now += ms));
  `));
  const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe', clock ? 'ipc' : 'ignore'] });
  const sockets = [];
  const secrets = Object.values(keys);
  let logs = '';
  for (const pipe of [child.stdout, child.stderr]) pipe.on('data', chunk => { logs += chunk; });
  t.after(async () => {
    for (const ws of sockets) ws.terminate();
    if (child.exitCode === null && !child.signalCode) { child.kill(); await once(child, 'exit'); }
    await rm(dir, { recursive: true, force: true });
    for (const key of secrets) assert.ok(!logs.includes(key));
  });
  const [line] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(3000) });
  const base = line.toString().trim().split(' ').at(-1);
  async function open(path, headers) {
    const ws = new WebSocket(base + path, { headers });
    sockets.push(ws);
    await once(ws, 'open');
    return ws;
  }
  async function human(msg) {
    const ws = await open('/ws', { host, Origin: `https://${host}` });
    send(ws, msg);
    const welcome = await next(ws);
    assert.equal(welcome.type, 'welcome');
    return { ws, ...welcome };
  }
  return {
    base, open, human, create: bots => human({ type: 'create', name: 'Host', minutes: 1, bots }),
    async advance(ms) { child.send(ms); return (await once(child, 'message'))[0]; },
    async invite(ws) {
      send(ws, { type: 'inviteAI' });
      const reply = await next(ws, m => m.type !== 'state');
      assert.equal(reply.type, 'aiInvite');
      if (reply.pass) secrets.push(reply.pass);
      return reply;
    },
    assistant: (headers = { host }) => open('/assistant', headers),
    async redeem(pass, mode) {
      const ws = await open('/assistant', { host });
      send(ws, { type: 'join', pass, mode });
      const frame = await next(ws);
      assert.equal(frame.type, 'state');
      return { ws, ...frame };
    },
    async refused(pass) {
      const ws = await open('/assistant', { host });
      send(ws, { type: 'join', pass });
      assert.equal((await once(ws, 'close'))[0], 1008);
    },
    bot: id => open('/bot', auth(id)),
    denied: (headers, path = '/bot') => assert.rejects(open(path, headers), /Unexpected server response: 403/),
    save: code => readFile(join(env.DATA_DIR, `${code}.json`), 'utf8'),
  };
}

test('a default invited guest stays idle, moves only for its requested duration and leaves on disconnect', { timeout }, async t => {
  const { create, invite, redeem, save } = await start(t);
  const room = await create(0);
  const { ws, observation, seq } = await redeem((await invite(room.ws)).pass);
  assert.equal(observation.mode, 'direct');
  assert.equal(observation.phase, 'ghost');
  assert.deepEqual(observation.choices, []);
  for (const key of ['supporting', 'floors', 'visible', 'supply', 'contact']) assert.ok(!(key in observation));
  const me = view => view.room.players.find(p => p.id === observation.self);
  const initial = me(observation);
  const startAt = performance.now();
  for (let i = 0; i < 5; i++) assert.deepEqual(me((await next(ws)).observation), initial);
  assert.ok(performance.now() - startAt < 1000, 'Direct play should stream at about 10 Hz');
  // A more recent observation alone does not supersede a delayed response.
  send(ws, { type: 'control', seq, forward: 1, durationMs: 300 });
  const accepted = await receipt(ws, seq, 'accepted');
  assert.ok(accepted.until > observation.room.now);
  const { type, ...done } = await receipt(ws, seq, 'completed');
  const stopped = (await next(ws)).observation;
  assert.deepEqual(stopped.lastDecision, done);
  assert.ok(me(stopped).z < initial.z - 1);
  const fresh = await next(ws);
  assert.equal(me(fresh.observation).z, me(stopped).z);
  send(ws, { type: 'control', seq: fresh.seq, up: 1, durationMs: 5000 });
  await receipt(ws, fresh.seq, 'accepted');
  const moving = await next(room.ws, m => m.players?.[1]?.y > 0);
  assert.doesNotMatch(JSON.stringify(moving), /lastDecision|receipt|durationMs/);
  ws.terminate();
  const left = await next(room.ws, m => m.players?.[1]?.online === false);
  assert.equal((await next(room.ws)).players[1].y, left.players[1].y);
  assert.doesNotMatch(await save(room.code), /lastDecision|receipt|durationMs/);
});

test('direct actions return private lifecycle receipts and invalidate earlier bodies and weapons', { timeout }, async t => {
  const fixture = createMatch('DIRECT', 1, Date.now(), true);
  const host = addPlayer(fixture, 'Host');
  connect(host);
  fixture.drops = [{ id: 'drop-1', x: -3.3, y: 0, z: 17.25, level: 0, weapon: 'colt-m1911', rounds: 12 }];
  const { bot, human, advance } = await start(t, { fixture, clock: true });
  const { code, ws: spectator } = await human({ type: 'resume', code: fixture.code, token: host.token });
  const ws = await bot();
  send(ws, { type: 'join', code });
  const lobby = await next(ws);
  assert.equal(lobby.observation.mode, 'direct');
  send(spectator, { type: 'start', code });
  const ghost = await next(ws, m => m.observation?.phase === 'ghost');
  send(ws, { type: 'control', seq: lobby.seq, action: 'bind', id: 'b0' });
  await receipt(ws, lobby.seq, 'rejected');
  send(ws, { type: 'control', seq: ghost.seq, forward: 1, yaw: .61, durationMs: 1500 });
  await receipt(ws, ghost.seq, 'accepted');
  const action = async (seq, action, id) => {
    const both = Promise.all([receipt(ws, seq, 'accepted'), receipt(ws, seq, 'completed')]);
    send(ws, { type: 'control', seq, action, id });
    await both;
  };
  const near = await next(ws, m => m.observation?.room.bodies[0].metres < 1.6);
  await action(near.seq, 'stop');
  const readyToBind = await next(ws), preBind = await next(ws);
  await action(readyToBind.seq, 'bind', 'b0');
  send(ws, { type: 'control', seq: preBind.seq, fire: true });
  assert.match((await receipt(ws, preBind.seq, 'rejected')).reason, /body/i);
  const bound = await next(ws, m => m.observation?.phase === 'unarmed');
  await action(bound.seq, 'collect', 'drop-1');
  const ready = await next(ws), prePickup = await next(ws);
  await action(ready.seq, 'pickup', 'drop-1');
  send(ws, { type: 'control', seq: prePickup.seq, fire: true });
  assert.match((await receipt(ws, prePickup.seq, 'rejected')).reason, /weapon/i);
  const armed = await next(ws, m => m.observation?.phase === 'armed');
  assert.deepEqual(armed.observation.choices, []);
  assert.equal(armed.observation.room.players.find(p => p.id === ghost.observation.self).mag, 7);
  send(ws, { type: 'control', seq: armed.seq, fire: true });
  await receipt(ws, armed.seq, 'accepted');
  await next(spectator, m => m.players?.[1].mag === 6);
  const fired = receipt(ws, armed.seq, 'completed');
  await advance(100);
  assert.equal((await fired).shots, 1);
  const reload = await next(ws);
  send(ws, { type: 'control', seq: reload.seq, action: 'reload' });
  await receipt(ws, reload.seq, 'accepted');
  const cancelled = receipt(ws, reload.seq, 'cancelled');
  await action((await next(ws)).seq, 'stop');
  assert.equal((await cancelled).reason, 'stopped');
  const live = await next(spectator, m => !m.players[1].reloadAt);
  assert.equal(live.players[1].mag, 6);
  assert.doesNotMatch(JSON.stringify(live), /lastDecision|receipt/);
});

test('direct sequence windows, mode errors and metrics are scoped to the claiming socket', { timeout }, async t => {
  const { create, bot, assistant, invite, redeem, advance } = await start(t, { clock: true });
  const room = await create(0);
  const { pass } = await invite(room.ws);
  for (const mode of [null, 'autonomous', 'auto', ['direct']]) {
    const invalid = await assistant();
    send(invalid, { type: 'join', mode, pass });
    assert.equal((await once(invalid, 'close'))[0], 1008);
  }
  const ws = await bot();
  send(ws, { type: 'join', code: room.code });
  const other = await next(ws);
  assert.equal(other.observation.mode, 'direct');
  const ai = await redeem(pass, 'direct');
  const reject = async msg => {
    send(ai.ws, { type: 'control', ...msg });
    const response = await receipt(ai.ws, msg.seq ?? null, 'rejected');
    assert.ok(response.reason);
    return response.reason;
  };
  await reject({ seq: other.seq, action: 'stop' });
  await reject({ forward: 1 });
  await reject({ type: 'choose', seq: ai.seq, choice: 'fly:3' });
  const invalid = await next(ai.ws);
  await reject({ seq: invalid.seq, action: 'bind', id: 'b0', forward: 1 });
  await reject({ seq: invalid.seq, up: 1 });
  const old = await next(ai.ws), current = await next(ai.ws);
  await advance(1499);
  send(ai.ws, { type: 'control', seq: current.seq, action: 'stop' });
  await receipt(ai.ws, current.seq, 'completed');
  await reject({ seq: old.seq, action: 'stop' });
  const expired = await next(ai.ws);
  await advance(1500);
  await reject({ seq: expired.seq, action: 'stop' });
  const fresh = await next(ai.ws);
  assert.equal(fresh.observation.lastDecision.status, 'rejected');
  assert.ok(!('lastDecision' in (await next(ws)).observation));
  await advance(101);
  send(ai.ws, { type: 'control', seq: fresh.seq, action: 'stop' });
  await receipt(ai.ws, fresh.seq, 'completed');
  const closed = released(ai.ws);
  await advance(60_000);
  const [result] = await closed;
  assert.equal(result.mode, 'direct');
  assert.deepEqual(result.orders, { accepted: 2, rejected: 7, repeats: 1, meanReplyMs: 800 });
});

test('a displaced key can join afresh but cannot resume its old seat or controls', { timeout }, async t => {
  const { create, human, bot, denied } = await start(t);
  const { ws: host, code } = await create(0);
  const ws = await bot();
  send(ws, { type: 'join', code });
  const { observation, seq } = await next(ws);
  await denied(auth());
  send(ws, { type: 'control', seq, up: 1, durationMs: 5000 });
  await receipt(ws, seq, 'accepted');
  const old = frame => frame.players.find(p => p.id === observation.self);
  await next(host, m => old(m).y > 0);
  for (let i = 0; i < 6; i++) await human({ type: 'join', code, name: `Guest ${i}` });
  const unused = await next(ws);
  const closed = released(ws);
  const last = await human({ type: 'join', code, name: 'Last' });
  assert.deepEqual(await closed, []);
  const full = await next(host, m => !old(m).online);
  assert.equal(full.players.filter(p => p.online && !p.bot).length, 8);
  send(last.ws, { type: 'leave' });
  const free = await next(host, m => !m.players.find(p => p.id === last.id).online);
  assert.equal(free.players.some(p => p.bot && p.online), false);
  const fresh = await bot();
  send(fresh, { type: 'join', code, mode: 'direct' });
  const joined = await next(fresh);
  assert.notEqual(joined.observation.self, observation.self);
  assert.ok(!('lastDecision' in joined.observation));
  send(fresh, { type: 'control', seq: unused.seq, up: 1 });
  await receipt(fresh, unused.seq, 'rejected');
  const after = await next(host);
  assert.equal(old(after).y, old(full).y);
  assert.equal(old(after).online, false);
  assert.deepEqual(after.players.filter(p => p.bot && p.online).map(p => p.id), [joined.observation.self]);
});

test('zero presets: a guest can invite multiple assistants without reserving seats; leaving releases all', { timeout }, async t => {
  const { create, human, invite, redeem, refused, save } = await start(t, { enabled: false });
  const { ws, code } = await create(0);
  const guest = await human({ type: 'join', code, name: 'Guest' });
  const first = await invite(guest.ws), second = await invite(guest.ws);
  assert.ok(first.pass && second.pass && first.pass !== second.pass);
  assert.equal((await next(ws)).players.length, 2);
  const a = await redeem(second.pass);
  await refused(second.pass);
  const b = await redeem(first.pass);
  assert.notEqual(a.observation.self, b.observation.self);
  const pending = await invite(guest.ws);
  assert.ok(pending.pass);
  const frame = await next(ws, m => m.players?.length === 4);
  assert.deepEqual(frame.players.filter(p => p.bot && p.online).map(p => p.id), [a.observation.self, b.observation.self]);
  const closed = [once(a.ws, 'close'), once(b.ws, 'close')];
  send(guest.ws, { type: 'leave' });
  for (const done of closed) assert.equal((await done)[0], 1000);
  await refused(pending.pass);
  await refused(first.pass);
  const after = await next(ws);
  assert.equal(after.players.filter(p => p.online).length, 1);
  const checkpoint = await save(code);
  for (const token of [first.pass, second.pass, pending.pass, '"controlled"']) assert.ok(!checkpoint.includes(token));
});

test('lobby frames show attached seats without gameplay and start promptly with fresh offers', { timeout }, async t => {
  const { human, invite, redeem, bot, save } = await start(t);
  const room = await human({ type: 'create', name: 'Host', bots: 0, minutes: 3, waiting: true });
  const { code, ws } = room;
  const guest = await human({ type: 'join', code, name: 'Guest' });
  const link = await invite(guest.ws);
  const raw = await bot();
  send(raw, { type: 'join', code });
  const house = await next(raw);
  assert.equal(house.observation.phase, 'waiting');
  assert.equal(house.observation.mode, 'direct');
  send(raw, { type: 'control', seq: house.seq, forward: 1 });
  assert.deepEqual(await next(raw), { type: 'receipt', seq: house.seq, status: 'rejected', reason: 'Waiting for start' });
  const ai = await redeem(link.pass);
  const { lobby, self } = ai.observation;
  assert.equal(ai.observation.phase, 'waiting');
  assert.equal(ai.observation.mode, 'direct');
  assert.deepEqual(ai.observation.choices, []);
  assert.ok(!('lastDecision' in ai.observation));
  assert.equal(ai.observation.room, undefined);
  assert.equal(lobby.minutes, 3);
  assert.equal(lobby.host, room.id);
  assert.equal(lobby.endsAt, JSON.parse(await save(code)).endsAt);
  assert.deepEqual(lobby.players.map(p => [p.id, p.bot, p.controlled]), [
    [room.id, false, false], [guest.id, false, false], [house.observation.self, true, true], [self, true, true],
  ]);
  assert.ok(lobby.players.every(p => p.name && !('x' in p) && !('token' in p)));
  const humanFrame = await next(ws, m => m.players?.length === 4);
  assert.equal(humanFrame.players.filter(p => p.controlled).length, 2);
  const started = next(ai.ws, m => m.observation?.phase === 'ghost');
  const before = performance.now();
  send(ws, { type: 'start', code });
  const live = await started;
  assert.ok(performance.now() - before < 800, 'Do not wait for the 1s interval');
  assert.ok(!('lastDecision' in live.observation));
  assert.deepEqual(live.observation.choices, []);
  assert.equal(live.observation.lobby, undefined);
  send(ai.ws, { type: 'control', seq: ai.seq, up: 1 });
  await receipt(ai.ws, ai.seq, 'rejected');
  ai.ws.terminate();
  await next(ws, m => m.players?.some(p => p.id === self && !p.online));
});

test('active controllers share room capacity, not a separate global player count', { timeout }, async t => {
  const { create, invite, redeem, refused, human } = await start(t);
  for (let i = 0; i < 3; i++) {
    const room = await create(0);
    const spare = await invite(room.ws);
    const joined = [];
    for (let j = 0; j < 7; j++) joined.push(await redeem((await invite(room.ws)).pass));
    await refused(spare.pass);
    assert.match((await invite(room.ws)).message, /game full/i);
    const closed = Promise.race(joined.map(ai => once(ai.ws, 'close')));
    await human({ type: 'join', code: room.code, name: 'Friend' });
    assert.equal((await closed)[0], 1000);
    const frame = await next(room.ws, m => m.players?.some(p => p.name === 'Friend'));
    assert.equal(frame.players.filter(p => p.online).length, 8);
    assert.equal(frame.players.filter(p => p.online && p.bot).length, 6);
  }
});

test('a pending pass cannot exceed the lifetime roster even with open seats', { timeout }, async t => {
  const fixture = createMatch('ABCDEF', 2, Date.now());
  for (let i = 0; i < 30; i++) {
    const p = addPlayer(fixture, `Gone ${i}`);
    connect(p);
    disconnect(fixture, p, Date.now(), true);
  }
  const { human, invite, refused } = await start(t, { fixture });
  const join = name => human({ type: 'join', name, code: fixture.code });
  const { ws } = await join('Host');
  const { pass } = await invite(ws);
  assert.ok(pass);
  await join('Last');
  await refused(pass);
  assert.match((await invite(ws)).message, /roster full/i);
});

test('pending assistant sockets are bounded without blocking raw keys or human admission', { timeout }, async t => {
  const { assistant, denied, create, bot } = await start(t);
  for (let i = 0; i < 16; i++) await assistant();
  await denied({ host }, '/assistant');
  const { code } = await create(0);
  const ws = await bot();
  send(ws, { type: 'join', code });
  assert.equal((await next(ws)).type, 'state');
});

test('assistant requires a trusted origin or shell and a pass in the first frame', { timeout }, async t => {
  const { create, assistant, denied, open, invite } = await start(t);
  for (const Origin of ['null', `http://${host}`, 'https://b.game.storyloop.co.uk']) await denied({ host, Origin }, '/assistant');
  await denied({ host: 'b.game.storyloop.co.uk' }, '/assistant');
  await denied({ host }, '/assistant?pass=invalid');
  const unjoined = await open('/ws', { host, Origin: `https://${host}` });
  assert.match((await invite(unjoined)).message, /join/i);
  const room = await create(0);
  const { pass } = await invite(room.ws);
  for (const frame of [{ type: 'join', code: room.code }, { type: 'join', pass: keys.alpha },
    { type: 'join', pass: [pass] }, { type: 'choose', pass }]) {
    const ws = await assistant();
    send(ws, frame);
    assert.equal((await once(ws, 'close'))[0], 1008);
  }
  const valid = await assistant();
  send(valid, { type: 'join', pass });
  assert.equal((await next(valid)).type, 'state');
});

test('passes expire five minutes from issue or at game over; active controllers last until game over', { timeout }, async t => {
  const { human, invite, assistant, refused, advance } = await start(t, { clock: true });
  const { ws: hostSocket, code } = await human({ type: 'create', name: 'Host', bots: 0, minutes: 6 });
  const { ws } = await human({ type: 'join', name: 'Guest', code });
  const { pass, until } = await invite(ws);
  // The host precedes the bots in the roster, so game over releases by inviter first.
  const active = await assistant();
  send(active, { type: 'join', pass: (await invite(hostSocket)).pass });
  assert.equal((await next(active)).type, 'state');
  const now = await advance(299_999);
  assert.equal(until, now + 1);
  await advance(1);
  await refused(pass);
  assert.equal(active.readyState, WebSocket.OPEN);
  const fresh = await invite(ws);
  assert.ok(fresh.pass && fresh.pass !== pass);
  assert.equal(fresh.until, now + 60_001);
  const closed = once(active, 'close');
  await advance(60_000);
  assert.equal((await closed)[0], 1000);
  await refused(fresh.pass);
  assert.match((await invite(ws)).message, /game over/i);
});

test('links respect human reconnect grace and do not displace anyone at redemption', { timeout }, async t => {
  const { create, human, redeem, invite, refused, advance } = await start(t, { clock: true });
  const { ws, code } = await create(0);
  const join = name => human({ type: 'join', code, name });
  const pending = await invite(ws);
  assert.ok(pending.pass);
  for (let i = 0; i < 6; i++) await join(`Player ${i}`);
  const last = await join('Last');
  last.ws.terminate();
  await next(ws, m => m.players?.some(p => p.id === last.id && !p.online));
  await refused(pending.pass);
  assert.match((await invite(ws)).message, /game full/i);
  await advance(15_000);
  await next(ws, m => m.type === 'state');
  await redeem(pending.pass);
  await refused(pending.pass);
});

test('an invited assistant sees its floor without private orders or credentials', { timeout }, async t => {
  const { human, invite, redeem, create } = await start(t, { enabled: false });
  const host = await create(0), { code } = host;
  const guest = await human({ type: 'join', code, name: 'Host' });
  const { pass } = await invite(guest.ws);
  const { observation } = await redeem(pass);
  const { room, self, choices } = observation;
  assert.deepEqual(room.players.filter(p => p.name === 'Host').map(p => p.id), [host.id, guest.id]);
  const me = room.players.find(p => p.bot);
  assert.equal(me.id, self);
  assert.ok([me.x,me.y,me.z,me.level,me.hp,me.score,me.reserve].every(Number.isFinite));
  for (const other of room.players.filter(p => p.id !== self)) {
    assert.ok(!('hp' in other || 'reserve' in other || 'mag' in other || 'yaw' in other));
    assert.ok(Number.isFinite(other.score));
  }
  assert.deepEqual(room.bodies.map(b => b.id), ['b0', 'b1']);
  assert.deepEqual(room.weapons.map(w => w.id), ['colt-saa', 'winchester-1873']);
  assert.ok(room.landmarks.find(l => l.to === 1).turnDegrees > 0);
  assert.ok(room.lift.turnDegrees < 0);
  assert.equal(room.landmarks.filter(l => l.label.includes('promenade')).length, 2);
  assert.deepEqual(room.lift.directory, ['Operations', 'Design studio', 'Engineering', 'Executive suite']);
  assert.equal(room.lift.queue, undefined);
  assert.ok(room.health.length && room.ammo.length && room.lift && room.shots && room.endsAt > room.now);
  for (const secret of [code, host.token, guest.token, pass]) assert.ok(!JSON.stringify(observation).includes(secret));
  assert.deepEqual(choices, []);
});

test('flying changes the floor feed, not the human HUD or another floor’s visibility', { timeout }, async t => {
  const { create, bot } = await start(t);
  const { code, ws: host } = await create(0);
  const ws = await bot();
  send(ws, { type: 'join', code });
  const ground = await next(ws);
  send(ws, { type: 'control', seq: ground.seq, up: 1, durationMs: 3000 });
  const { type, ...accepted } = await receipt(ws, ground.seq, 'accepted');
  const flying = await next(ws, m => m.observation?.lastDecision);
  assert.deepEqual(flying.observation.lastDecision, accepted);
  assert.notEqual(flying.observation.floor, 3, 'The order was accepted before arrival');
  const top = await next(ws, m => m.observation?.floor === 3);
  assert.deepEqual(top.observation.lastDecision, flying.observation.lastDecision);
  const { room, choices } = top.observation;
  assert.ok(!JSON.stringify(top).includes('Host'));
  assert.deepEqual(room.stairContacts, []);
  assert.deepEqual(room.building, ground.observation.room.building);
  assert.deepEqual(room.building.floors.map(f => [f.floor, !!f.up, !!f.down, !!f.exits, f.stands.length]), [
    [0, true, false, true, 2], [1, true, true, false, 2], [2, true, true, false, 2], [3, false, true, false, 3],
  ]);
  assert.deepEqual(room.building.floors[0].stands[0], { name: 'Colt Single Action Army', x: -4.65, z: 26.75 });
  assert.doesNotMatch(JSON.stringify(room.building), /available|readyAt|owner|players|health|ammo/);
  assert.deepEqual(choices, []);
  assert.deepEqual(room.bodies.map(b => b.id), ['b6', 'b7']);
  assert.deepEqual(room.landmarks.filter(l => l.to != null).map(l => l.to), [2]);
  assert.ok(!room.landmarks.some(l => l.label.includes('promenade')));
  assert.deepEqual(room.weapons.map(w => w.id), ['sa-r1', 'ak-47', 'm16a1']);
  assert.ok(room.health.length === 2 && room.ammo.length === 2);
  assert.ok([...room.health, ...room.ammo].every(q => q.id.includes('-3-')));
  const human = await next(host, m => m.players?.[1].level === 3);
  assert.equal(human.players.length, 2);
  assert.equal(human.landmarks, undefined);
  send(ws, { type: 'control', seq: top.seq, up: -1, durationMs: 1500 });
  const middle = await next(ws, m => m.observation?.floor === 1);
  assert.deepEqual(middle.observation.room.landmarks.filter(l => l.to != null).map(l => l.to), [2, 0]);
});

test('bot HTTP limits return a retry delay without spending browser joins', { timeout }, async t => {
  const { base, denied, create } = await start(t);
  await denied({ host, Origin: 'null' }, '/assistant');
  for (let i = 1; i < 120; i++) await denied({ host });
  const attempt = new WebSocket(base + '/bot', { headers: auth() });
  const [, upgrade] = await once(attempt, 'unexpected-response');
  upgrade.destroy();
  assert.equal(upgrade.statusCode, 429);
  assert.ok(+upgrade.headers['retry-after'] >= 1 && +upgrade.headers['retry-after'] <= 60);
  await create(0);
  for (let i = 1; i <= 241; i++) {
    const [response] = await once(get(base + '/llms.txt', { headers: { host } }), 'response');
    response.resume();
    assert.equal(response.statusCode, i <= 240 ? 200 : 429);
    if (i > 240) assert.ok(+response.headers['retry-after'] >= 1 && +response.headers['retry-after'] <= 60);
  }
});

test('a burst on an open bot socket gets one 429, then a fresh order works without reconnecting', { timeout }, async t => {
  const { create, bot } = await start(t);
  const { code } = await create(0);
  const ws = await bot();
  send(ws, { type: 'join', code });
  await next(ws);
  const messages = [];
  ws.on('message', raw => messages.push(JSON.parse(raw)));
  for (let i = 0; i < 36; i++) send(ws, { type: 'control', seq: -1, up: 1 });
  const limited = await next(ws, m => m.status === 429);
  assert.equal(limited.retryAfter, 1);
  assert.equal(messages.filter(m => m.type === 'receipt' && m.status === 'rejected').length, 29);
  await new Promise(resolve => setTimeout(resolve, limited.retryAfter * 1000));
  assert.equal(messages.filter(m => m.status === 429).length, 1);
  const frame = await next(ws, m => m.type === 'state');
  send(ws, { type: 'control', seq: frame.seq, up: 1 });
  await receipt(ws, frame.seq, 'accepted');
});

test('unset keys disable permanent controllers; invalid or reused secrets fail closed without logging them', { timeout }, async t => {
  const server = await start(t, { enabled: false });
  await server.denied(auth());
  await server.create(0);
  const dir = await mkdtemp(join(tmpdir(), 'bad-keys-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'keys.json');
  for (const text of [JSON.stringify({ a: keys.alpha, b: keys.alpha }), '{"a":"short"}', `{"a":${keys.beta}}`]) {
    await writeFile(file, text, { mode: 0o600 });
    const { status, stdout, stderr } = spawnSync(process.execPath, ['server/index.mjs'], {
      env: { PORT: '0', DATA_DIR: dir, BOT_KEYS_FILE: file }, encoding: 'utf8', timeout: 2000,
    });
    assert.equal(status, 1);
    for (const key of Object.values(keys)) assert.ok(!(stdout + stderr).includes(key));
    assert.match(stderr, /Invalid BOT_KEYS_FILE/);
  }
});

test('only authenticated headless controllers can join /bot and none can create a room', { timeout }, async t => {
  const { create, bot, denied } = await start(t);
  for (const headers of [{ host }, { host, 'X-Bot-Id': 'alpha' }, { ...auth(), 'X-Bot-Id': 'beta' },
    { ...auth(), host: 'b.game.storyloop.co.uk' }, { ...auth(), Origin: `https://${host}` },
    { ...auth(), Authorization: `Basic ${keys.alpha}` }]) await denied(headers);
  await denied(auth(), '/bot?code=ABCDEF');
  await denied(auth(), '/ws');
  const { code } = await create(0);
  for (const message of [{ type: 'create', name: 'No' }, { type: 'join', code, mode: 'autonomous' }, { type: 'join', code: 'XXXXXX' }]) {
    const ws = await bot();
    send(ws, message);
    assert.equal((await once(ws, 'close'))[0], 1008);
  }
  const large = await bot();
  large.send('x'.repeat(2049));
  assert.equal((await once(large, 'close'))[0], 1009);
  const flood = await bot();
  for (let i = 0; i < 12; i++) flood.ping();
  assert.equal((await once(flood, 'close'))[0], 1006);
});

test('the floor feed identifies loose gear without rack timers or other floors', { timeout }, async t => {
  const fixture = createMatch('GEARAB', 1, Date.now());
  const drop = { id: 'drop-1', weapon: 'ak-47', rounds: 11, x: 0, y: 0, z: 18, level: 0 };
  fixture.drops = [drop, { ...drop, id: 'drop-2', level: 1, y: 4.4 }];
  const { bot } = await start(t, { fixture });
  const ws = await bot();
  send(ws, { type: 'join', code: fixture.code });
  const { observation: { room, choices } } = await next(ws);
  assert.equal(room.drops.length, 1);
  const [item] = room.drops;
  assert.deepEqual([item.id, item.weapon, item.rounds, item.x, item.y, item.z], ['drop-1', 'ak-47', 11, 0, 0, 18]);
  assert.ok(!('readyAt' in item) && Number.isFinite(item.turnDegrees) && item.metres > 0);
  assert.deepEqual(choices, []);
});

test('humans and assistants get scoring kills only at expiry, timed from lobby start', { timeout }, async t => {
  const fixture = createMatch('POINTS', 1, Date.now(), true);
  const { code } = fixture;
  for (const [i, z] of [25, 19, 16].entries()) {
    const p = addPlayer(fixture, 'Alex');
    connect(p);
    Object.assign(p, { x: 0, y: 0, z, body: fixture.bodies[i].id, hp: 20 });
    fixture.bodies[i].owner = p.id;
  }
  Object.assign(fixture.players[0], { weapon: 'colt-m1911', mag: 7 });
  const { human, advance, invite, redeem } = await start(t, { fixture, clock: true });
  const resume = p => human({ type: 'resume', code, token: p.token });
  const [shooter, first, observer] = await Promise.all(fixture.players.map(resume));
  await advance(83_000);
  send(shooter.ws, { type: 'start', code });
  await next(observer.ws, m => !m.waiting);
  for (const score of [1, 2]) {
    await advance(score === 1 ? 1250 : 3000);
    for (const fire of [false, true]) send(shooter.ws, { type: 'input', body: 'b0', weapon: 'colt-m1911',
      forward: 0, right: 0, up: 0, run: false, jump: false, yaw: 0, pitch: -.1, seq: 2 * score + Number(fire), fire });
    const live = await next(observer.ws, m => m.players[0].score === score);
    assert.ok(!('timeline' in live));
  }
  send(first.ws, { type: 'leave' });
  await next(observer.ws, m => !m.players[1].online);
  const ai = await redeem((await invite(shooter.ws)).pass);
  assert.doesNotMatch(JSON.stringify(ai), /"timeline"/);
  const closed = released(ai.ws), final = next(observer.ws, m => m.ended);
  await advance(60_000 - 4250);
  const timeline = [{ ms: 1250, killer: '1', victim: '2' }, { ms: 4250, killer: '1', victim: '3' }];
  assert.deepEqual((await final).timeline, timeline);
  assert.deepEqual((await closed)[0].timeline, timeline);
});

test('only attached controllers get the human scoreboard at the round deadline', { timeout }, async t => {
  const fixture = createMatch('FINALE', 1, Date.now());
  const host = addPlayer(fixture, 'Host');
  connect(host);
  const gone = addPlayer(fixture, 'Gone');
  connect(gone);
  disconnect(fixture, gone, Date.now(), true);
  host.score = 3;
  host.stats = { deaths: 1, hits: 5, shots: 12 };
  gone.score = 1;
  gone.stats = { deaths: 3, hits: 2, shots: 8 };
  const { human, invite, redeem, bot, advance } = await start(t, { fixture, clock: true });
  const { code, ws } = await human({ type: 'resume', token: host.token, code: fixture.code });
  const raw = await bot();
  send(raw, { type: 'join', code });
  const { self } = (await next(raw)).observation;
  const ai = await redeem((await invite(ws)).pass);
  const guest = await human({ type: 'join', code, name: 'Guest' });
  const early = await redeem((await invite(guest.ws)).pass);
  const observer = await human({ type: 'join', code, name: 'Observer' });
  const earlyClosed = released(early.ws), rawClosed = released(raw), aiClosed = released(ai.ws);
  await advance(fixture.endsAt - ai.observation.room.now - 1);
  guest.ws.close();
  assert.deepEqual(await earlyClosed, []);
  const last = await next(ai.ws, m => m.observation?.room.now === fixture.endsAt - 1);
  assert.equal(last.observation.room.now, fixture.endsAt - 1);
  const final = next(observer.ws, m => m.ended);
  await advance(1);
  send(ws, { type: 'leave' });
  send(ai.ws, { type: 'control', seq: last.seq, up: 1 });
  const standings = await final;
  assert.doesNotMatch(JSON.stringify(standings), /orders|meanReplyMs/);
  const players = standings.players.map(({ id, name, score, stats }) => ({ id, name, score, ...stats }));
  assert.deepEqual(players[1], { id: gone.id, name: 'Gone', score: 1, deaths: 3, hits: 2, shots: 8 });
  assert.deepEqual(await rawClosed, [{ type: 'result', mode: 'direct', self, players,
    orders: { accepted: 0, rejected: 0, repeats: 0, meanReplyMs: null } }]);
  assert.deepEqual(await aiClosed, [{ type: 'result', mode: 'direct', self: ai.observation.self, players,
    orders: { accepted: 0, rejected: 0, repeats: 0, meanReplyMs: null } }]);
});

test('an expired waiting lobby closes assistants without results', { timeout }, async t => {
  const { human, invite, redeem, advance } = await start(t, { clock: true });
  const { ws } = await human({ type: 'create', name: 'Host', minutes: 1, waiting: true });
  const ai = await redeem((await invite(ws)).pass);
  const closed = released(ai.ws);
  await advance(30 * 60_000);
  assert.deepEqual(await closed, []);
});

test('room expiry closes the controller and blocks reclaim of the ended match', { timeout }, async t => {
  const fixture = createMatch('ENDNOW', 1, Date.now());
  fixture.endsAt = Date.now() + 1500;
  const { bot } = await start(t, { fixture });
  const ws = await bot();
  send(ws, { type: 'join', code: fixture.code });
  assert.equal((await next(ws)).type, 'state');
  assert.deepEqual(await released(ws), [{ type: 'result', mode: 'direct', self: '1',
    orders: { accepted: 0, rejected: 0, repeats: 0, meanReplyMs: null }, players: [
    { id: '1', name: 'AI 1', score: 0, deaths: 0, hits: 0, shots: 0 },
  ] }]);
  const again = await bot();
  send(again, { type: 'join', code: fixture.code });
  assert.equal((await once(again, 'close'))[0], 1008);
});
