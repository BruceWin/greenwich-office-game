// No production hooks: persisted fixtures live only in a private, disposable DATA_DIR.
// Run: node --test test/arsenal-network.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { createMatch, addPlayer } from '../server/match.mjs';
import { WEAPONS } from '../shared/arms.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const neutral = { forward: 0, right: 0, up: 0, run: false, jump: false, yaw: Math.PI, pitch: 0, fire: false };
// Expectations come from the acceptance contract, not the combat implementation.
const guns = [
  ['colt-saa', 6, 42, 610, false], ['winchester-1873', 15, 47, 680, false],
  ['colt-m1911', 7, 35, 225, false], ['m1-garand', 8, 40, 310, false],
  ['browning-hi-power', 13, 26, 180, false], ['lee-enfield-no4', 10, 58, 880, false],
  ['sa-r1', 20, 26, 135, true], ['ak-47', 30, 21, 105, true], ['m16a1', 20, 18, 85, true],
].map(([id, capacity, damage, interval, automatic], i) => ({
  id, capacity, damage, interval, automatic, code: `GUNAA${String.fromCharCode(65 + i)}`,
  rack: WEAPONS.find(w => w.id === id),
}));

async function until(check, label, timeout = 5000) {
  const end = Date.now() + timeout;
  do {
    if (check()) return;
    await delay(10);
  } while (Date.now() < end);
  assert.fail(`Timed out: ${label}`);
}

class LagPeer {
  constructor(url, label, record, profile = 0, autoRelease = true) {
    Object.assign(this, { url, label, record, profile, autoRelease, seq: 0, controls: { ...neutral } });
    this.events = [];
    this.confirmations = [];
    this.pending = new Map();
    this.samples = { outgoing: [], incoming: [], ack: [] };
    this.due = { outgoing: 0, incoming: 0 };
    this.delivery = { outgoing: Promise.resolve(), incoming: Promise.resolve() };
    this.counts = { outgoing: 0, incoming: 0 };
    this.ws = new WebSocket(url);
    this.ws.addEventListener('error', () => {});
    this.ws.addEventListener('message', ({ data }) => {
      this.later('incoming', () => {
        if (this.closed) return;
        const message = JSON.parse(data);
        this.record({ client: label, received: message.type === 'welcome' ? { ...message, token: '[redacted]' } : message });
        if (message.type === 'welcome') this.identity = message;
        if (message.type === 'shot') this.confirmations.push({ ...message, mark: this.events.length });
        if (message.type !== 'state') return;
        const before = this.me;
        this.state = message;
        this.events.push(...message.events);
        const sent = this.pending.get(this.me?.seq);
        if (sent !== undefined) {
          this.samples.ack.push(performance.now() - sent);
          for (const seq of this.pending.keys()) if (seq <= this.me.seq) this.pending.delete(seq);
        }
        if (this.autoRelease && this.me && (!before || before.body !== this.me.body || before.weapon !== this.me.weapon)) {
          this.input({ fire: false });
        }
      });
    });
  }

  get me() { return this.state?.players.find(p => p.id === this.identity?.id); }

  async later(direction, action) {
    const start = performance.now();
    const n = ++this.counts[direction];
    // Independent asymmetric 45–125 ms one-way application delays, ordered
    // as TCP would deliver them. Jitter is deterministic for repeatability.
    const base = direction === 'outgoing' ? (this.profile ? 95 : 55) : (this.profile ? 80 : 45);
    const jitter = n * 17 % (this.profile ? 31 : 26);
    const due = this.due[direction] = Math.max(start + base + jitter, this.due[direction] + 1);
    return this.delivery[direction] = this.delivery[direction].then(async () => {
      const remaining = due - performance.now();
      if (remaining > 0) await delay(remaining);
      this.samples[direction].push(performance.now() - start);
      return action();
    });
  }

  send(message) {
    return this.later('outgoing', () => {
      if (this.closed || this.ws.readyState !== WebSocket.OPEN) return;
      this.record({ client: this.label, sent: message.type === 'resume' ? { ...message, token: '[redacted]' } : message });
      this.ws.send(JSON.stringify(message));
    });
  }

  input(changes = {}, tags = {}) {
    Object.assign(this.controls, changes);
    if (!this.me || this.closed) return this.seq;
    const seq = ++this.seq;
    this.pending.set(seq, performance.now());
    this.send({ type: 'input', seq, ...this.controls, body: this.me.body, weapon: this.me.weapon, ...tags });
    return seq;
  }

  async ack(seq) {
    await until(() => this.me.seq >= seq, `${this.label} acknowledges seq ${seq}`);
  }

  async settle(changes = {}) { await this.ack(this.input(changes)); }

  async enter(identity, held = false) {
    await until(() => this.ws.readyState === WebSocket.OPEN, `${this.label} connects`);
    await this.send({ type: 'resume', code: identity.code, token: identity.token, quickShots: identity.quickShots });
    await until(() => this.me, `${this.label} resumes`);
    this.controls.fire = held;
    this.beat();
    await this.settle({ fire: held });
    return this;
  }

  beat() {
    clearInterval(this.heartbeat);
    this.heartbeat = setInterval(() => this.input(), 40);
  }

  async tap(aim = {}) {
    await this.settle({ ...aim, fire: false });
    // Deliberately short edge, often both packets arrive in one server tick.
    const before = this.me.mag;
    this.input({ fire: true });
    const released = this.input({ fire: false });
    await this.ack(released);
    await until(() => this.me.mag < before, `${this.label} fires a short trigger edge`);
    assert.equal(this.me.mag, before - 1, 'A short press consumes exactly one round');
  }

  async pickup(id) {
    await this.send({ type: 'pickup', id });
    await until(() => this.me.weapon === id, `${this.label} picks up ${id}`);
    await this.settle({ fire: false });
  }

  async go(target) {
    const end = Date.now() + 12000;
    while (Date.now() < end) {
      const dx = target.x - this.me.x, dz = target.z - this.me.z;
      const distance = Math.hypot(dx, dz);
      if (distance < .35) {
        await this.settle({ ...neutral });
        return;
      }
      const scale = Math.max(2.5, distance);
      this.input({ ...neutral, yaw: 0, right: dx / scale, forward: -dz / scale, run: true });
      const now = this.state.now;
      await until(() => this.state.now > now, `${this.label} moving snapshot`);
    }
    assert.fail(`${this.label} navigation failed: ${JSON.stringify({ target, x: this.me.x, z: this.me.z })}`);
  }

  async close() {
    clearInterval(this.heartbeat);
    this.closed = true;
    if (this.ws.readyState === WebSocket.CLOSED) return;
    const done = once(this.ws, 'close');
    this.ws.close();
    await done;
  }
}

function distribution(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = fraction => +(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0).toFixed(1);
  return { count: sorted.length, min: at(0), median: at(.5), p95: at(.95), max: at(1) };
}

test('latency directions stay FIFO through timer-registration stalls', async t => {
  const peer = Object.assign(Object.create(LagPeer.prototype), {
    profile: 1,
    counts: { outgoing: 0, incoming: 0 },
    due: { outgoing: 0, incoming: 0 },
    delivery: { outgoing: Promise.resolve(), incoming: Promise.resolve() },
    samples: { outgoing: [], incoming: [] },
  });
  for (const direction of ['outgoing', 'incoming']) {
    await t.test(direction, async t => {
      const now = performance.now.bind(performance);
      let reads = 0;
      t.mock.method(performance, 'now', () => {
        const at = now();
        // A stall after reading the clock but before registering the first
        // timeout makes its relative timer expire after the second packet's.
        if (++reads === 2) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150);
        return at;
      });
      const delivered = [];
      await Promise.all([
        peer.later(direction, () => delivered.push(184)),
        peer.later(direction, () => delivered.push(185)),
      ]);
      assert.deepEqual(delivered, [184, 185], 'A release cannot overtake its fire press');
    });
  }
  peer.due.incoming = performance.now() + 250;
  const delivered = [];
  const incoming = peer.later('incoming', () => delivered.push('incoming'));
  await peer.later('outgoing', () => delivered.push('outgoing'));
  assert.deepEqual(delivered, ['outgoing'], 'A delayed receive cannot block the send direction');
  await incoming;
  assert.deepEqual(delivered, ['outgoing', 'incoming']);
});

test('nine-gun contracts over simultaneous latency-injected WebSockets', { timeout: 180000, concurrency: true }, async t => {
  const scratch = resolve(root, '.amp/in/network');
  await mkdir(scratch, { recursive: true });
  const run = await mkdtemp(resolve(scratch, 'arsenal-'));
  const data = resolve(run, 'data');
  await mkdir(data, { mode: 0o700 });
  const log = createWriteStream(resolve(run, 'messages.jsonl'), { mode: 0o600 });
  const serverLog = createWriteStream(resolve(run, 'server.log'));
  const began = Date.now();
  const record = value => log.write(`${JSON.stringify({ elapsedMs: Date.now() - began, ...value })}\n`);
  const facts = [];
  const passed = (name, detail = {}) => { facts.push({ name, ...detail }); record({ passed: name, ...detail }); t.diagnostic(`PASS ${name}: ${JSON.stringify(detail)}`); };
  const peers = [];
  let child;
  let url;
  const peer = async (label, identity, profile = 0, autoRelease = true, held = false) => {
    const p = new LagPeer(url, label, record, profile, autoRelease);
    peers.push(p);
    return p.enter(identity, held);
  };
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise(done => server.close(done));
  url = `ws://127.0.0.1:${port}/ws`;
  async function start() {
    const env = { ...process.env, PORT: String(port), DATA_DIR: data };
    delete env.SENTINEL_ACCESS; // Only this disposable loopback child; no access service is changed.
    child = spawn(process.execPath, ['server/index.mjs'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.pipe(serverLog, { end: false });
    child.stderr.pipe(serverLog, { end: false });
    for (let i = 0; i < 100; i++) {
      assert.equal(child.exitCode, null, 'Disposable server stays up');
      try { await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(200) }); return; }
      catch { await delay(30); }
    }
    assert.fail(`Server did not listen: ${run}/server.log`);
  }
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const done = once(child, 'exit');
    child.kill('SIGTERM');
    await done;
  }
  t.diagnostic(`Private evidence: ${run}`);
  t.after(async () => {
    await Promise.allSettled(peers.map(p => p.close()));
    await stop();
    const latency = peers.map(p => ({ client: p.label, profile: p.profile, outgoingMs: distribution(p.samples.outgoing), incomingMs: distribution(p.samples.incoming), inputToSnapshotMs: distribution(p.samples.ack) }));
    await writeFile(resolve(run, 'summary.json'), JSON.stringify({ elapsedMs: Date.now() - began, facts, latency }, null, 2));
    await rm(data, { recursive: true, force: true });
    await Promise.all([new Promise(done => log.end(done)), new Promise(done => serverLog.end(done))]);
  });

  // Only fixture preparation uses constructors. Assertions below observe the
  // actual child server exclusively through WebSocket messages.
  const rooms = new Map();
  function fixture(code) {
    const m = createMatch(code, 5, Date.now());
    rooms.set(code, m);
    return m;
  }
  function player(match, { level = 0, x = 0, z = 22, weapon = null, mag = 0, reserve = 0, side = 0 } = {}) {
    const p = addPlayer(match, `Fixture ${match.players.length + 1}`);
    const body = match.bodies.find(b => b.level === level && b.x * (side ? 1 : -1) > 0);
    Object.assign(p, { x, y: level * 4.4, z, level, body: body.id, hp: 100, online: false, input: { ...neutral }, weapon, mag, reserve });
    body.owner = p.id;
    return { code: match.code, id: p.id, token: p.token };
  }
  for (const w of guns) {
    assert.ok(w.rack, `${w.id} exists`);
    const m = fixture(w.code);
    w.a = player(m, { level: w.rack.level, x: w.rack.x, z: 25.45 });
    w.b = player(m, { level: w.rack.level, x: w.rack.x, z: 21.5, side: 1, weapon: w.id, mag: w.capacity });
  }
  const ammoRoom = fixture('AMMOTH');
  const ammoIDs = [
    player(ammoRoom, { x: -8, z: 21.5, weapon: 'colt-saa' }),
    player(ammoRoom, { level: 1, x: 8, z: 22, weapon: 'colt-m1911', reserve: 112 }),
    player(ammoRoom, { level: 2, x: 0, z: 18.5, weapon: 'browning-hi-power', mag: 1, reserve: 130 }),
  ];
  const legacy = fixture('LEGACY');
  delete legacy.health;
  Object.assign(legacy.ammo[0], { x: 8, z: 22, moveAt: 1 });
  const unarmed = player(legacy, { x: 8, z: 22 });
  legacy.players[0].hp = 48;
  const swapRoom = fixture('SWAPAA');
  const swapIDs = [player(swapRoom, { x: -4.65, z: 25.45, weapon: 'ak-47', mag: 27, reserve: 119 }), player(swapRoom, { side: 1 })];
  const edgeRoom = fixture('EDGEAA');
  const edgeIDs = [player(edgeRoom, { level: 3, x: -3.65, z: 25.45, weapon: 'sa-r1', mag: 2, reserve: 20 }), player(edgeRoom, { level: 3, side: 1 })];
  const near = player(fixture('NEARAA'), { x: -4.65, z: 24.85 });
  const far = player(fixture('FARAAA'), { x: -4.65, z: 24.2 });
  for (const [code, match] of rooms) await writeFile(resolve(data, `${code}.json`), JSON.stringify(match), { mode: 0o600 });
  await start();

  const approach = t.test('a brief early pickup counts only after entering reach and expires on a longer approach', async () => {
    const [close, distant] = await Promise.all([peer('near', near), peer('far', far)]);
    for (const p of [close, distant]) {
      p.input({ forward: 1, run: true });
      p.send({ type: 'pickup', id: 'colt-saa' });
    }
    await until(() => close.me.weapon || close.me.z > 25, 'The nearer player reached the case');
    assert.equal(close.me.weapon, 'colt-saa');
    assert.ok(close.me.z >= 24.9, 'No pickup before crossing into reach');
    await until(() => distant.me.z > 25, 'The farther player also reached the case');
    assert.equal(close.events.filter(e => e.type === 'pickup').length, 1);
    assert.equal(distant.me.weapon, null);
    await Promise.all([close.close(), distant.close()]);
  });

  const matrix = guns.map(w => t.test(w.id, async () => {
    const [a, b] = await Promise.all([peer(`${w.id}-fast`, { ...w.a, quickShots: true }), peer(`${w.id}-slow`, w.b, 1)]);
    await a.pickup(w.id);
    assert.equal(a.me.mag, w.capacity, 'First gun per life starts full');
    assert.equal(a.me.reserve, 0, 'First gun per life has no reserve');
    await Promise.all([a.settle({ yaw: Math.PI, fire: true }), b.settle({ yaw: Math.PI / 2, fire: true })]);
    await delay(w.interval * (w.automatic ? 3 : 2) + 160);
    await Promise.all([a.settle({ fire: false }), b.settle({ fire: false })]);
    await delay(300);
    const fired = p => p.events.filter(e => e.type === 'fire' && e.owner === a.identity.id);
    const heldCount = fired(a).length;
    if (w.automatic) assert.ok(heldCount >= 3, 'Held automatic repeats');
    else assert.equal(heldCount, 1, 'Held single-action/semi trigger fires only once');
    assert.ok(Math.abs(fired(a)[0].vy) < 1e-8, 'First shot follows the unmodified aim');
    if (w.automatic) assert.ok(fired(a).slice(1).some(shot => shot.vy > 0), 'Held automatic has authoritative recoil climb');
    assert.equal(a.me.pitch, 0, 'Recoil does not permanently mutate input aim');
    assert.equal(a.me.mag, w.capacity - heldCount);
    assert.ok(b.events.some(e => e.type === 'fire' && e.owner === b.identity.id), 'Independent opponent also fired');
    assert.equal(b.me.hp, 100);
    await delay(w.interval + 500);
    const dx = b.me.x - a.me.x, dz = b.me.z - a.me.z;
    const pitch = Math.atan2(b.me.y + 1.25 - (a.me.y + 2.06), Math.hypot(dx, dz));
    await a.tap({ yaw: Math.atan2(-dx, -dz), pitch });
    await until(() => b.me.hp === 100 - w.damage, `${w.id} deals ${w.damage} damage`);
    const hit = a.events.find(e => e.type === 'hit' && e.owner === a.identity.id && !e.statue);
    await until(() => a.events.some(e => e.type === 'hit' && e.owner === a.identity.id && !e.statue), `${w.id} hit event`);
    const actualHit = hit ?? a.events.find(e => e.type === 'hit' && e.owner === a.identity.id && !e.statue);
    assert.equal(actualHit.weapon, w.id);
    assert.equal(actualHit.damage, w.damage);
    assert.ok(fired(a).some(e => e.id === actualHit.id), 'Hit agrees with an authoritative fire ID');
    const aimedShot = fired(a).find(e => e.id === actualHit.id);
    assert.ok(Math.abs(Math.atan2(aimedShot.vy, Math.hypot(aimedShot.vx, aimedShot.vz)) - pitch) < 1e-6, 'Recoil returns to the requested aim');
    if (w.interval >= 600) {
      const remaining = a.me.mag;
      a.input({ fire: true });
      await a.ack(a.input({ fire: false }));
      await delay(w.interval + 100);
      assert.equal(a.me.mag, remaining, 'An early manual-action press is dropped, never buffered');
    }
    if (w.id === 'colt-saa' || w.id === 'm16a1') {
      while (b.me.body !== null) {
        await delay(w.interval + 500);
        await a.tap();
        await delay(150);
      }
      assert.equal(a.me.score, 1, 'Kill scores once');
      assert.equal(b.me.weapon, null, 'Death clears opponent weapon');
      assert.equal(a.events.filter(e => e.type === 'kill' && e.killer === a.identity.id).length, 1);
    }
    await a.settle({ yaw: Math.PI, pitch: 0, fire: false });
    if (w.automatic) {
      await a.settle({ fire: true });
      await until(() => a.me.mag === 0, `${w.id} held automatic depletes`, w.capacity * w.interval + 3000);
    } else {
      while (a.me.mag > 0) { await delay(w.interval + 80); await a.tap(); }
    }
    await a.settle({ fire: false });
    const countAtEmpty = fired(a).length;
    assert.equal(countAtEmpty, w.capacity, 'Every initial round corresponds to exactly one fire event');
    await a.settle({ fire: true });
    await delay(w.interval + 180);
    assert.equal(a.me.mag, 0, 'Empty gun never goes negative');
    assert.equal(fired(a).length, countAtEmpty, 'Empty gun cannot emit a shot');
    await a.settle({ fire: false });
    await a.send({ type: 'reload' });
    await delay(250);
    assert.equal(a.me.mag, 0, 'No reserve means no free reload');
    assert.equal(a.me.reloadAt, 0);
    await delay(400);
    if (w.id === 'ak-47') {
      // The same 15-round cache must partially fill a 30-round automatic.
      await a.go({ x: 0, z: 23 });
      await a.go({ x: 0, z: 28 });
      await until(() => a.me.reserve === 15, 'AK collects 15 common rounds');
      await a.send({ type: 'reload' });
      await until(() => a.me.reloadAt > a.state.now, 'Partial AK reload starts');
      await a.settle({ fire: false });
      await until(() => a.me.reloadAt === 0, 'Partial AK reload completes', w.rack.reload + 1500);
      assert.deepEqual([a.me.mag, a.me.reserve], [15, 0], 'Common ammo never invents the missing half magazine');
      await a.tap();
      assert.equal(a.me.mag, 14, 'A valid release during reload permits the next press');
      passed('partial automatic reload from common ammo', { loaded: 15, reserve: 0, nextPressWorks: true });
    }
    const significant = p => p.events.filter(e => ['fire', 'impact', 'hit', 'kill'].includes(e.type));
    await until(() => JSON.stringify(significant(a)) === JSON.stringify(significant(b)), `${w.id} fire/impact/hit/kill streams agree`);
    const shots = a.events.filter(e => e.type === 'fire');
    assert.equal(new Set(shots.map(e => e.id)).size, shots.length, 'Shot IDs are unique within a room');
    assert.equal(b.confirmations.length, 0, 'Older clients receive only the room event stream');
    assert.equal(new Set(a.confirmations.map(c => c.shot.id)).size, a.confirmations.length);
    for (const { shot, mark, feedback } of a.confirmations) {
      assert.equal(shot.owner, a.identity.id);
      assert.equal(feedback.fireAt - feedback.recoilAt, w.interval, 'Early sight feedback respects the firing interval');
      assert.deepEqual(a.events.slice(mark).find(e => e.type === 'fire' && e.id === shot.id), shot);
    }
    for (const event of a.events.filter(e => e.type === 'impact' || e.type === 'hit')) {
      assert.ok(shots.some(shot => shot.id === event.id && shot.owner === event.owner && shot.weapon === event.weapon), 'Terminal event agrees with its fire ID, owner and weapon');
    }
    passed(w.id, { heldShots: heldCount, damage: w.damage, fired: countAtEmpty, score: a.me.score });
    w.saved = { ...a.me };
    await Promise.all([a.close(), b.close()]);
  }));

  const ammo = t.test('common reserve increments, cap and existing overflow', async () => {
    const [a, b, c] = await Promise.all(ammoIDs.map((id, i) => peer(`ammo-${i}`, id, i % 2)));
    await until(() => a.me.reserve === 15 && b.me.reserve === 120, 'Cache adds 15, capped at 120 independently of magazine capacity');
    assert.equal(c.me.reserve, 130, 'Cache never discards reserve already above 120');
    assert.equal(c.state.ammo.find(cache => cache.level === 2 && cache.route === 0).readyAt, 0, 'Full-reserve player does not consume cache');
    await a.send({ type: 'reload' });
    await until(() => a.me.reloadAt > a.state.now, 'Common ammo reload starts');
    await until(() => a.me.reloadAt === 0 && a.me.mag === 6, 'Six-round Colt loads from 15 universal reserve');
    assert.equal(a.me.reserve, 9);
    await a.settle({ fire: false });
    passed('universal ammo', { cacheReserves: [15, 120, 130], coltAfterReload: [a.me.mag, a.me.reserve] });
    await Promise.all([a.close(), b.close(), c.close()]);
  });

  const supplies = t.test('old rooms retain relocated ammo and gain health; both work before the first gun', async () => {
    const a = await peer('unarmed', unarmed);
    await until(() => a.me.reserve === 15, 'Legacy cache remains in place despite expired moveAt');
    assert.equal(a.me.weapon, null);
    assert.equal(a.state.health.length, 8);
    const kit = a.state.health.find(q => q.level === 0 && q.route === 0);
    assert.notDeepEqual([kit.x, kit.z], [8, 22]);
    await a.go(kit);
    await until(() => a.me.hp === 78, 'Health restores 30');
    assert.equal(a.events.filter(e => e.type === 'health' && e.owner === a.me.id).length, 1);
    assert.ok(a.state.health.find(q => q.id === kit.id).readyAt > a.state.now);
    await a.go({ x: -4.65, z: 25.45 });
    await a.pickup('colt-saa');
    assert.deepEqual([a.me.mag, a.me.reserve], [6, 15]);
    await a.close();
  });

  let swapSaved;
  const swaps = t.test('capacity swaps conserve every round including overflow and swapping back', async () => {
    const [a, b] = await Promise.all([peer('swap-fast', swapIDs[0]), peer('swap-observer', swapIDs[1], 1)]);
    await a.pickup('colt-saa');
    assert.deepEqual([a.me.mag, a.me.reserve], [6, 140], '27 loaded + 119 reserve becomes 6 loaded + 140 reserve');
    await a.send({ type: 'pickup', id: 'colt-saa' });
    await delay(350);
    assert.deepEqual([a.me.mag, a.me.reserve], [6, 140], 'Same gun cannot refill itself');
    await a.tap();
    await a.go({ x: 4.65, z: 25.45 });
    await a.pickup('winchester-1873');
    assert.deepEqual([a.me.mag, a.me.reserve], [5, 140], 'Larger weapon carries loaded rounds without filling');
    await a.go({ x: -8, z: 21.5 });
    await delay(300);
    assert.equal(a.me.reserve, 140, 'Walking over a cache preserves overflow above 120');
    await a.go({ x: -4.65, z: 25.45 });
    await until(() => a.state.weapons.find(w => w.id === 'colt-saa').readyAt <= a.state.now, 'Colt rack returns');
    await a.pickup('colt-saa');
    assert.deepEqual([a.me.mag, a.me.reserve], [5, 140], 'Swapping back grants no free round');
    await a.send({ type: 'reload' });
    const duration = WEAPONS.find(w => w.id === 'colt-saa').reload;
    await until(() => a.me.reloadAt > a.state.now, 'Overflow reload starts');
    await until(() => a.me.reloadAt === 0 && a.me.mag === 6, 'Overflow reload completes', duration + 2000);
    await a.settle({ fire: false });
    assert.equal(a.me.reserve, 139, 'Reload consumes one overflow round');
    await until(() => b.state.players.find(p => p.id === a.identity.id).reserve === 139, 'Other client agrees on overflow');
    swapSaved = { ...a.me };
    passed('round-conserving swaps', { stages: [[27, 119], [6, 140], [5, 140], [5, 140], [6, 139]], totalAfterOneShot: 145 });
    await Promise.all([a.close(), b.close()]);
  });

  const edges = t.test('reload, stale tags, stale controls and reconnect require a valid release', async () => {
    let a = await peer('gates-fast', edgeIDs[0], 0, false);
    const b = await peer('gates-observer', edgeIDs[1], 1);
    await a.send({ type: 'reload' });
    await until(() => a.me.reloadAt > a.state.now, 'R1 reload starts');
    const ends = a.me.reloadAt;
    await a.settle({ fire: true });
    await a.send({ type: 'pickup', id: 'ak-47' });
    await delay(250);
    assert.equal(a.me.weapon, 'sa-r1', 'E swap is blocked during active reload while in pickup range');
    assert.equal(a.me.mag, 2, 'Reload blocks fire without granting rounds early');
    await until(() => a.me.reloadAt === 0, 'Reload ends', WEAPONS.find(w => w.id === 'sa-r1').reload + 1500);
    assert.ok(a.state.now >= ends);
    await delay(400);
    assert.equal(a.me.mag, 20, 'Held trigger across reload stays blocked after completion');
    a.input({ fire: false }, { weapon: 'ak-47' });
    a.controls.fire = true;
    a.input({ fire: false }, { body: 'b0' });
    a.controls.fire = true;
    await a.send({ type: 'input', ...neutral, seq: a.me.seq, body: a.me.body, weapon: a.me.weapon });
    await a.settle({ fire: true });
    await delay(350);
    assert.equal(a.me.mag, 20, 'Wrong body/weapon tags and repeated seq cannot rearm');
    await a.settle({ fire: false });
    await a.settle({ fire: true });
    await until(() => a.me.mag <= 18, 'Valid release rearms held automatic');
    await a.settle({ fire: false });
    // Keep the heartbeat held before the new-weapon snapshot arrives, so
    // it cannot accidentally send a genuine release while this awaits it.
    a.controls.fire = true;
    await a.send({ type: 'pickup', id: 'ak-47' });
    await until(() => a.me.weapon === 'ak-47', 'AK swap occurs while no release is sent');
    const swappedMag = a.me.mag;
    await a.settle({ fire: true });
    await delay(350);
    assert.equal(a.me.mag, swappedMag, 'Current new-gun held input remains blocked until release');
    a.input({ fire: true }, { weapon: 'sa-r1' });
    a.controls.fire = false;
    await delay(350);
    assert.equal(a.me.mag, swappedMag, 'In-flight old-weapon fire cannot fire the new gun');
    await a.settle({ fire: false });
    await a.settle({ fire: true });
    clearInterval(a.heartbeat);
    await delay(750);
    const staleMag = a.me.mag;
    a.beat();
    await a.settle({ fire: true });
    await delay(450);
    assert.equal(a.me.mag, staleMag, 'Stale held input cannot restart without a new release');
    await a.settle({ fire: false });
    await a.tap();
    const beforeReconnect = a.me.mag;
    await a.close();
    a = await peer('gates-resumed-held', edgeIDs[0], 0, false, true);
    await delay(400);
    assert.equal(a.me.mag, beforeReconnect, 'Reconnect with held fire cannot shoot before release');
    assert.equal(a.events.filter(e => e.type === 'fire').length, 0, 'Old fire events never replay on resume');
    await a.settle({ fire: false });
    await a.tap();
    assert.equal(a.me.mag, beforeReconnect - 1);
    passed('trigger handover gates', { reloadBlocked: true, staleBodyAndWeaponTagsBlocked: true, staleSeqBlocked: true, swapHeldBlocked: true, staleHoldBlocked: true, reconnectHeldBlocked: true });
    await Promise.all([a.close(), b.close()]);
  });

  await Promise.all([...matrix, ammo, supplies, swaps, edges, approach]);
  assert.ok(peers.some(p => p.confirmations.length), 'At least one shot arrived between room updates');
  await stop();
  await start();
  await t.test('server restart retains conserved overflow, score and consumed magazines without replay', async () => {
    assert.ok(swapSaved, 'Swap case completed before recovery');
    const [a, b] = await Promise.all([peer('restart-overflow', swapIDs[0]), peer('restart-scored', guns[0].a, 1)]);
    assert.deepEqual([a.me.weapon, a.me.mag, a.me.reserve, a.me.body], ['colt-saa', 6, 139, swapSaved.body]);
    assert.equal(b.me.score, 1);
    assert.equal(b.me.mag, 0, 'Depleted magazine stays empty after restart');
    assert.equal(a.events.filter(e => ['fire', 'hit', 'kill'].includes(e.type)).length, 0);
    assert.equal(b.events.filter(e => ['fire', 'hit', 'kill'].includes(e.type)).length, 0);
    assert.ok(a.samples.ack.some(ms => ms >= 100), 'Measured round-trip acknowledgement includes injected delay');
    passed('server recovery', { overflow: [a.me.mag, a.me.reserve], score: b.me.score, emptyMagazine: b.me.mag });
    await Promise.all([a.close(), b.close()]);
  });
});
