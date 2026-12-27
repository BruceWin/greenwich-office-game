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
    async redeem(pass) {
      const ws = await open('/assistant', { host });
      send(ws, { type: 'join', pass });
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
    invited: ({ id, key }) => open('/bot', { host, 'X-Bot-Id': id, Authorization: `Bearer ${key}` }),
    denied: (headers, path = '/bot') => assert.rejects(open(path, headers), /Unexpected server response: 403/),
    save: code => readFile(join(env.DATA_DIR, `${code}.json`), 'utf8'),
  };
}

test('private links claim house bots before adding seats and restore their behaviour on release', { timeout }, async t => {
  const { create, human, invite, assistant, refused, save } = await start(t, { enabled: false });
  const room = await create(2), { code } = room;
  const guest = await human({ type: 'join', code, name: 'Guest' });
  const bystander = [];
  const record = data => bystander.push(data.toString());
  room.ws.on('message', record);
  const first = await invite(guest.ws);
  assert.match(first.pass, /^[\w-]{22,}$/);
  await next(room.ws, m => m.type === 'state');
  room.ws.off('message', record);
  assert.ok(!bystander.join('').includes(first.pass));
  const second = await invite(room.ws);
  assert.ok(second.pass && second.pass !== first.pass);
  const { ws: third, ...welcome } = await human({ type: 'join', code, name: 'Third' });
  assert.ok((await invite(third)).pass);
  const checkpoint = await save(code);
  const browser = await assistant({ host, Origin: `https://${host}` });
  send(browser, { type: 'join', pass: first.pass });
  const state = await next(browser);
  assert.equal(state.type, 'state');
  assert.deepEqual(state.observation.room.bodies.map(b => b.id), ['b0', 'b1']);
  send(browser, { type: 'choose', seq: state.seq, choice: `support:${guest.id}` });
  assert.ok((await invite(guest.ws)).pass);
  await refused(first.pass);
  const shell = await assistant();
  send(shell, { type: 'join', pass: second.pass });
  const other = await next(shell);
  assert.notEqual(other.observation.self, state.observation.self);
  const snapshot = await next(room.ws);
  assert.equal(snapshot.players.length, 5);
  for (const secret of [first.pass, second.pass]) {
    for (const data of [JSON.stringify([state, other, snapshot, welcome]), checkpoint]) assert.ok(!data.includes(secret));
  }
  assert.equal((await next(browser)).observation.supporting, guest.id);
  browser.close();
  await once(browser, 'close');
  await refused(first.pass);
  const replacement = await invite(guest.ws);
  assert.ok(replacement.pass && replacement.pass !== first.pass);
  const again = await assistant();
  send(again, { type: 'join', pass: replacement.pass });
  const fresh = await next(again);
  assert.equal(fresh.observation.self, state.observation.self);
  assert.equal(fresh.observation.supporting, null);
  const closed = once(again, 'close');
  guest.ws.terminate();
  assert.equal((await closed)[0], 1000);
  assert.ok((await invite(third)).pass);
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
  const { human, invite, redeem, invited, save } = await start(t);
  const room = await human({ type: 'create', name: 'Host', bots: 1, minutes: 3, waiting: true });
  const { code, ws } = room;
  const guest = await human({ type: 'join', code, name: 'Guest' });
  const link = await invite(guest.ws);
  const raw = await invited(room.botInvites[0]);
  send(raw, { type: 'join', code });
  const house = await next(raw);
  assert.equal(house.observation.phase, 'waiting');
  const ai = await redeem(link.pass);
  const { lobby, self } = ai.observation;
  assert.equal(ai.observation.phase, 'waiting');
  assert.deepEqual(ai.observation.choices, []);
  assert.equal(ai.observation.room, undefined);
  assert.equal(lobby.minutes, 3);
  assert.equal(lobby.host, room.id);
  assert.equal(lobby.endsAt, JSON.parse(await save(code)).endsAt);
  assert.deepEqual(lobby.players.map(p => [p.id, p.bot, p.controlled]), [
    [room.id, false, false], [house.observation.self, true, true], [guest.id, false, false], [self, true, true],
  ]);
  assert.ok(lobby.players.every(p => p.name && !('x' in p) && !('token' in p)));
  const humanFrame = await next(ws, m => m.players?.length === 4);
  assert.equal(humanFrame.players.filter(p => p.controlled).length, 2);
  for (const choice of [`support:${guest.id}`, 'fly:3']) {
    send(ai.ws, { type: 'choose', seq: ai.seq, choice });
    assert.equal((await next(ai.ws)).type, 'error');
  }
  const started = next(ai.ws, m => m.observation?.phase === 'ghost');
  const before = performance.now();
  send(ws, { type: 'start', code });
  const live = await started;
  assert.ok(performance.now() - before < 800, 'Do not wait for the 1s interval');
  assert.equal(live.observation.supporting, null);
  assert.ok(live.observation.choices.includes('fly:3'));
  assert.equal(live.observation.lobby, undefined);
  send(ai.ws, { type: 'choose', seq: ai.seq, choice: 'fly:3' });
  assert.equal((await next(ai.ws)).type, 'error');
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
  const { code } = await create(1);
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
  const room = await create(1);
  const { pass } = await invite(room.ws);
  for (const frame of [{ type: 'join', code: room.code }, { type: 'join', pass: room.botInvites[0].key },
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
  const { ws: hostSocket, code } = await human({ type: 'create', name: 'Host', bots: 2, minutes: 6 });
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

test('only the host receives private invitations, each limited to its room and bot', { timeout }, async t => {
  const { create, human, invited, save } = await start(t, { enabled: false });
  const room = await create(2), other = await create(1);
  const [a, b] = room.botInvites;
  const guest = await human({ type: 'join', name: 'Guest', code: room.code });
  assert.equal(guest.botInvites, undefined);
  assert.equal((await create(0)).botInvites, undefined);
  const frame = await next(guest.ws, m => m.type === 'state');
  for (const secret of [a.key, b.key]) {
    assert.ok(!JSON.stringify(frame).includes(secret));
    assert.ok(!(await save(room.code)).includes(secret));
  }
  await assert.rejects(invited({ ...a, key: b.key }), /403/);
  const wrong = await invited(b);
  send(wrong, { type: 'join', code: other.code });
  assert.equal((await once(wrong, 'close'))[0], 1008);
  for (const invite of [a, b]) {
    const ws = await invited(invite);
    send(ws, { type: 'join', code: room.code });
    assert.equal((await next(ws)).type, 'state');
    await assert.rejects(invited(invite), /403/);
  }
});

test('an invited assistant sees its floor and supports an exact human seat until cancelled', { timeout }, async t => {
  const { human, invited, create } = await start(t, { enabled: false });
  const host = await create(1), { code } = host;
  const guest = await human({ type: 'join', code, name: 'Host' });
  const [invite] = host.botInvites;
  const ws = await invited(invite);
  send(ws, { type: 'join', code });
  const first = await next(ws);
  const { room, self, choices } = first.observation;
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
  for (const secret of [code, host.token, guest.token, invite.key]) assert.ok(!JSON.stringify(first).includes(secret));
  assert.ok(!choices.includes(`support:${self}`));
  assert.ok(choices.includes(`support:${host.id}`) && choices.includes(`support:${guest.id}`));
  send(ws, { type: 'choose', seq: first.seq, choice: `support:${guest.id}` });
  const assigned = await next(ws);
  assert.equal(assigned.observation.supporting, guest.id);
  assert.ok(assigned.observation.choices.includes('support:off'));
  const bound = await next(ws, m => m.observation?.phase === 'armed');
  assert.equal(bound.observation.supporting, guest.id);
  send(ws, { type: 'choose', seq: bound.seq, choice: 'support:off' });
  const cancelled = await next(ws);
  assert.equal(cancelled.type, 'state');
  assert.equal(cancelled.observation.supporting, null);
});

test('flying changes the floor feed, not the human HUD or another floor’s visibility', { timeout }, async t => {
  const { create, invited } = await start(t);
  const { code, id, botInvites, ws: host } = await create(1);
  const ws = await invited(botInvites[0]);
  send(ws, { type: 'join', code });
  const ground = await next(ws);
  assert.ok(!ground.observation.choices.includes('bind:b6'));
  send(ws, { type: 'choose', seq: ground.seq, choice: 'fly:3' });
  const top = await next(ws, m => m.observation?.floor === 3);
  const { room, choices, floors } = top.observation;
  assert.ok(!JSON.stringify(top).includes('Host'));
  assert.deepEqual(room.stairContacts, []);
  assert.deepEqual(room.building, ground.observation.room.building);
  assert.deepEqual(room.building.floors.map(f => [f.floor, !!f.up, !!f.down, !!f.exits, f.stands.length]), [
    [0, true, false, true, 2], [1, true, true, false, 2], [2, true, true, false, 2], [3, false, true, false, 3],
  ]);
  assert.deepEqual(room.building.floors[0].stands[0], { name: 'Colt Single Action Army', x: -4.65, z: 26.75 });
  assert.doesNotMatch(JSON.stringify(room.building), /available|readyAt|owner|players|health|ammo/);
  assert.ok(!choices.includes(`support:${id}`));
  assert.deepEqual(floors, { b6: 3, b7: 3 });
  assert.deepEqual(room.landmarks.filter(l => l.to != null).map(l => l.to), [2]);
  assert.ok(!room.landmarks.some(l => l.label.includes('promenade')));
  assert.deepEqual(room.weapons.map(w => w.id), ['sa-r1', 'ak-47', 'm16a1']);
  assert.ok(room.health.length === 2 && room.ammo.length === 2);
  assert.ok([...room.health, ...room.ammo].every(q => q.id.includes('-3-')));
  assert.ok(choices.includes('bind:b6'));
  const human = await next(host, m => m.players?.[1].level === 3);
  assert.equal(human.players.length, 2);
  assert.equal(human.landmarks, undefined);
  send(ws, { type: 'choose', seq: top.seq, choice: 'fly:1' });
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
  await create(1);
  for (let i = 1; i <= 241; i++) {
    const [response] = await once(get(base + '/llms.txt', { headers: { host } }), 'response');
    response.resume();
    assert.equal(response.statusCode, i <= 240 ? 200 : 429);
    if (i > 240) assert.ok(+response.headers['retry-after'] >= 1 && +response.headers['retry-after'] <= 60);
  }
});

test('a burst on an open bot socket gets one 429, then a fresh order works without reconnecting', { timeout }, async t => {
  const { create, bot } = await start(t);
  const { code } = await create(1);
  const ws = await bot();
  send(ws, { type: 'join', code });
  await next(ws);
  const messages = [];
  ws.on('message', raw => messages.push(JSON.parse(raw)));
  for (let i = 0; i < 36; i++) send(ws, { type: 'choose', seq: -1, choice: 'jump' });
  const limited = await next(ws, m => m.status === 429);
  assert.equal(limited.retryAfter, 1);
  assert.equal(messages.filter(m => m.type === 'error' && !m.status).length, 29);
  await new Promise(resolve => setTimeout(resolve, limited.retryAfter * 1000));
  assert.equal(messages.filter(m => m.status === 429).length, 1);
  const frame = await next(ws, m => m.observation?.phase === 'armed');
  send(ws, { type: 'choose', seq: frame.seq, choice: 'support:1' });
  assert.equal((await next(ws)).observation.supporting, '1');
});

test('unset keys disable permanent controllers; invalid or reused secrets fail closed without logging them', { timeout }, async t => {
  const server = await start(t, { enabled: false });
  await server.denied(auth());
  await server.create(1);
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

test('only headless, authenticated, bounded connections can join; no controller can create a seat', { timeout }, async t => {
  const { create, bot, denied } = await start(t);
  for (const headers of [{ host }, { host, 'X-Bot-Id': 'alpha' }, { ...auth(), 'X-Bot-Id': 'beta' },
    { ...auth(), host: 'b.game.storyloop.co.uk' }, { ...auth(), Origin: `https://${host}` },
    { ...auth(), Authorization: `Basic ${keys.alpha}` }]) await denied(headers);
  await denied(auth(), '/bot?code=ABCDEF');
  await denied(auth(), '/ws');
  const { code } = await create(0);
  for (const message of [{ type: 'create', name: 'No', bots: 1 }, { type: 'join', code }, { type: 'join', code: 'XXXXXX' }]) {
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

test('a choice moves only the original bot; losing the controller leaves autonomous play and allows reclaim', { timeout }, async t => {
  const { create, bot, denied, save } = await start(t);
  const { ws: human, code, token } = await create(1);
  const ws = await bot();
  await denied(auth());
  send(ws, { type: 'join', code });
  const state = await next(ws);
  assert.equal(state.type, 'state');
  assert.equal(state.observation.phase, 'ghost');
  assert.ok(state.observation.choices.includes('fly:3'));
  assert.ok(!JSON.stringify(state).includes(token));
  const other = await bot('beta');
  send(other, { type: 'join', code });
  assert.equal((await once(other, 'close'))[0], 1008);
  send(ws, { type: 'choose', seq: state.seq, choice: 'fly:3' });
  const frame = await next(human, m => m.players?.[1].y > 4);
  assert.equal(frame.players.length, 2);
  assert.equal(frame.players[0].y, 0);
  assert.ok(frame.players[1].bot);
  const closed = once(ws, 'close');
  ws.terminate();
  await closed;
  await next(human, m => m.players?.[1].seq > frame.players[1].seq + 2);
  const replacement = await bot();
  send(replacement, { type: 'join', code });
  const ghost = await next(replacement);
  assert.equal(ghost.observation.phase, 'ghost');
  send(replacement, { type: 'choose', seq: state.seq, choice: 'fly:3' });
  assert.equal((await next(replacement)).type, 'error');
  const bound = await next(human, m => m.players?.[1].body);
  assert.notEqual(bound.players[1].level, 3, 'Disconnect cleared the flight order');
  send(replacement, { type: 'choose', seq: ghost.seq, choice: ghost.observation.choices[0] });
  assert.equal((await next(replacement)).type, 'error');
  send(replacement, { type: 'input', forward: 1 });
  assert.equal((await once(replacement, 'close'))[0], 1008);
  const checkpoint = await save(code);
  for (const text of [checkpoint, JSON.stringify(frame), JSON.stringify(state)]) {
    assert.ok(!text.includes(keys.alpha) && !text.includes('alpha'));
  }
});

test('a friend replaces an ordinary bot before an invited assistant, then the assistant before a human', { timeout }, async t => {
  const { create, human, invited } = await start(t);
  const { ws: host, code, botInvites } = await create(2);
  const ws = await invited(botInvites[0]);
  send(ws, { type: 'join', code });
  const { observation: { self } } = await next(ws);
  for (let i = 0; i < 6; i++) await human({ type: 'join', name: `Guest ${i}`, code });
  const full = await next(host, m => m.players?.length === 9);
  assert.deepEqual(full.players.filter(p => p.bot && p.online).map(p => p.id), [self]);
  assert.equal((await next(ws)).type, 'state');
  const closed = once(ws, 'close');
  const friend = await human({ type: 'join', name: 'Friend', code });
  assert.equal((await closed)[0], 1000);
  const frame = await next(host, m => m.players?.length === 10);
  assert.equal(frame.players.filter(p => p.online).length, 8);
  assert.ok(frame.players.every(p => p.bot !== p.online));
  assert.ok(frame.players.find(p => p.id === friend.id).online);
  send(friend.ws, { type: 'leave' });
  await next(host, m => m.players?.some(p => p.id === self && p.online && p.seq > 0));
  const again = await invited(botInvites[0]);
  send(again, { type: 'join', code });
  assert.equal((await next(again)).observation.self, self);
});

test('delayed choices take effect once; older, invalid and expired decisions cannot override them', { timeout }, async t => {
  const fixture = createMatch('ARMEDB', 1, Date.now());
  const p = addPlayer(fixture, 'Armed', true);
  connect(p);
  Object.assign(p, { x: 0, z: 22, body: 'b0', hp: 100, weapon: 'colt-saa', mag: 6, reserve: 30 });
  fixture.bodies[0].owner = p.id;
  const { bot, human } = await start(t, { fixture });
  const { ws: spectator } = await human({ type: 'join', name: 'Observer', code: fixture.code });
  const ws = await bot();
  send(ws, { type: 'join', code: fixture.code });
  const first = await next(ws), second = await next(ws);
  assert.ok(second.seq > first.seq);
  assert.ok(first.observation.choices.includes('jump') && second.observation.choices.includes('jump'));
  const choose = (seq, choice) => send(ws, { type: 'choose', seq, choice });
  choose(first.seq, 'jump');
  await next(spectator, m => m.players?.[0].jumps === 1);
  choose(first.seq, 'patrol:1');
  assert.equal((await next(ws)).type, 'error');
  const third = await next(ws);
  assert.deepEqual(third.observation.recent.map(e => e.type), ['jumped', 'landed']);
  choose(third.seq, 'patrol:0');
  choose(second.seq, 'patrol:1');
  assert.equal((await next(ws)).type, 'error');
  const fourth = await next(ws);
  assert.equal(fourth.type, 'state');
  choose(fourth.seq, 'teleport');
  assert.equal((await next(ws)).type, 'error');
  const old = await next(ws);
  for (let i = 0; i < 6; i++) assert.equal((await next(ws)).type, 'state');
  choose(old.seq, 'patrol:0');
  assert.equal((await next(ws)).type, 'error');
});

test('room expiry closes the controller and blocks reclaim of the ended match', { timeout }, async t => {
  const fixture = createMatch('ENDNOW', 1, Date.now());
  connect(addPlayer(fixture, 'Bot', true));
  fixture.endsAt = Date.now() + 1500;
  const { bot } = await start(t, { fixture });
  const ws = await bot();
  send(ws, { type: 'join', code: fixture.code });
  assert.equal((await next(ws)).type, 'state');
  assert.equal((await once(ws, 'close'))[0], 1000);
  const again = await bot();
  send(again, { type: 'join', code: fixture.code });
  assert.equal((await once(again, 'close'))[0], 1008);
});
