// Real clients and a disposable production server. Run: node --test test/network.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream } from 'node:fs';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const scratch = resolve(root, '.amp/in/network');
const neutral = { forward: 0, right: 0, up: 0, run: false, jump: false, yaw: 0, pitch: 0, fire: false };

async function until(check, label, timeout = 4000) {
  const end = Date.now() + timeout;
  do {
    const value = check();
    if (value) return value;
    await delay(20);
  } while (Date.now() < end);
  assert.fail(`Timed out: ${label}`);
}

class Peer {
  constructor(url, label, record) {
    this.label = label;
    this.record = record;
    this.seq = 0;
    this.controls = { ...neutral };
    this.messages = [];
    this.states = [];
    this.events = [];
    this.ws = new WebSocket(url);
    this.ws.addEventListener('error', () => {});
    this.ws.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      this.messages.push(message);
      if (message.type === 'state') {
        const before = this.me;
        if (message.sameItems) {
          const { bodies, weapons, ammo, health, drops } = this.state;
          const { sameItems, ...update } = message;
          this.state = { ...update, bodies, weapons, ammo, health, ...(drops && { drops }) };
        } else this.state = message;
        this.states.push(this.state);
        this.events.push(...message.events);
        if (this.me && (!before || before.body !== this.me.body || before.weapon !== this.me.weapon)) {
          this.input({ fire: false });
        }
      } else if (message.type === 'welcome') {
        this.identity = message;
        this.seq = 0;
      }
      // Resume tokens and private persistence records never enter the evidence log.
      record({ client: label, received: message.type === 'welcome' ? { ...message, token: '[redacted]' } : message });
    });
  }

  get me() { return this.state?.players.find(p => p.id === this.identity?.id); }

  async connect() {
    await until(() => this.ws.readyState === WebSocket.OPEN, `${this.label} connection opens`);
    return this;
  }

  send(message) {
    this.record({ client: this.label, sent: message.type === 'resume' ? { ...message, token: '[redacted]' } : message });
    this.ws.send(JSON.stringify(message));
  }

  async enter(message) {
    this.send(message);
    await until(() => this.identity && this.me, `${this.label} receives welcome and own state`);
    this.heartbeat = setInterval(() => this.input(), 40);
    return this;
  }

  input(changes = {}) {
    Object.assign(this.controls, changes);
    if (this.ws.readyState === WebSocket.OPEN && this.identity) {
      this.send({ type: 'input', seq: ++this.seq, ...this.controls, body: this.me?.body ?? null, weapon: this.me?.weapon ?? null });
    }
  }

  async errorFor(message) {
    const mark = this.messages.length;
    this.send(message);
    return until(() => this.messages.slice(mark).find(m => m.type === 'error'), `${this.label} rejects ${message.type}`);
  }

  async ignored(message, invariant) {
    this.send(message);
    await this.fresh();
    await this.fresh();
    assert.ok(invariant(), `${this.label} must ignore invalid ${message.type}`);
  }

  async fresh() {
    const mark = this.states.length;
    return until(() => this.states[mark], `${this.label} receives next snapshot`);
  }

  async go(target, ghost = false) {
    const end = Date.now() + 12000;
    try {
      while (Date.now() < end) {
        const p = this.me;
        const dx = target.x - p.x, dz = target.z - p.z;
        const dy = ghost ? target.y - p.y : 0;
        if (Math.hypot(dx, dz) < .3 && Math.abs(dy) < .3) return;
        const length = Math.max(.5, Math.hypot(dx, dz, dy));
        this.input({ ...neutral, yaw: 0, right: dx / length, forward: -dz / length, up: dy / length, run: true });
        await this.fresh();
      }
      assert.fail(`${this.label} cannot reach ${JSON.stringify(target)}; actual ${JSON.stringify(this.me)}`);
    } finally {
      this.input({ ...neutral });
    }
  }

  async close() {
    clearInterval(this.heartbeat);
    if (this.ws.readyState === WebSocket.CLOSED) return;
    const closed = once(this.ws, 'close');
    this.ws.close();
    await closed;
  }
}

test('authoritative multiplayer over real WebSockets', { timeout: 180000 }, async t => {
  await access(resolve(root, 'server/index.mjs')).catch(() => assert.fail('Server not ready: server/index.mjs is missing'));
  await mkdir(scratch, { recursive: true });
  const run = await mkdtemp(resolve(scratch, 'run-'));
  const dataDir = resolve(run, 'data');
  await mkdir(dataDir);
  const evidence = createWriteStream(resolve(run, 'messages.jsonl'), { mode: 0o600 });
  const serverLog = createWriteStream(resolve(run, 'server.log'));
  const started = Date.now();
  const milestones = [];
  const record = value => evidence.write(`${JSON.stringify({ elapsedMs: Date.now() - started, ...value })}\n`);
  const passed = (name, facts = {}) => {
    milestones.push({ name, elapsedMs: Date.now() - started, ...facts });
    record({ passed: name, ...facts });
    t.diagnostic(`PASS ${name}: ${JSON.stringify(facts)}`);
  };
  t.diagnostic(`Evidence: ${run}`);
  const reservation = net.createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise((done, reject) => reservation.close(error => error ? reject(error) : done()));
  const url = `ws://127.0.0.1:${port}/ws`;
  let child;
  const peers = [];
  const peer = async label => {
    const p = new Peer(url, label, record);
    peers.push(p);
    return p.connect();
  };
  async function start() {
    child = spawn(process.execPath, ['server/index.mjs'], {
      cwd: root,
      env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), DATA_DIR: dataDir },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.pipe(serverLog, { end: false });
    child.stderr.pipe(serverLog, { end: false });
    const end = Date.now() + 6000;
    while (Date.now() < end) {
      assert.equal(child.exitCode, null, `Server exited during startup; see ${run}/server.log`);
      try {
        await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(400) });
        return;
      } catch { await delay(40); }
    }
    assert.fail(`Server did not listen; see ${run}/server.log`);
  }
  async function stop(signal = 'SIGTERM') {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill(signal);
    await exited;
  }
  t.after(async () => {
    await Promise.allSettled(peers.map(p => p.close()));
    await stop();
    await writeFile(resolve(run, 'summary.json'), JSON.stringify({ milestones, elapsedMs: Date.now() - started }, null, 2));
    await rm(dataDir, { recursive: true, force: true });
    await Promise.all([new Promise(done => evidence.end(done)), new Promise(done => serverLog.end(done))]);
  });
  await start();

  const creator = await peer('creator'), guest = await peer('guest');
  await creator.enter({ type: 'create', name: 'Alex', waiting: true, minutes: 2 });
  assert.equal(creator.state.players.length, 1);
  const startRound = { type: 'start', code: creator.state.code };
  await guest.enter({ type: 'join', name: 'Sam', code: creator.state.code });
  guest.input({ forward: 1 });
  await guest.ignored(startRound, () => guest.state.waiting && guest.state.host === creator.me.id);
  assert.deepEqual(guest.state.players, guest.states[0].players, 'Guests cannot move before start');
  creator.send({ type: 'leave' });
  await until(() => guest.state.host === guest.me.id, 'Guest inherits lobby');
  await creator.close();
  guest.input(neutral);
  guest.send(startRound);
  const startedFrame = await until(() => guest.states.find(s => !s.waiting), 'New host starts the round');
  assert.equal(startedFrame.endsAt - startedFrame.now, 120000);
  assert.ok(!startedFrame.players.some(p => p.id === creator.identity.id));
  const late = await peer('late');
  await late.enter({ type: 'join', name: 'Lee', code: startRound.code });
  assert.equal(new Set(late.state.players.map(p => p.id)).size, 2);
  await late.close();
  await guest.ignored(startRound, () => guest.state.endsAt === startedFrame.endsAt);
  await guest.close();
  passed('lobby holds play, hands over the host and starts the clock exactly once');

  const outsider = await peer('invalid-client');
  await outsider.errorFor({ type: 'join', name: 'Missing', code: 'ZZZZZZ' });
  await outsider.errorFor({ type: 'resume', code: 'ZZZZZZ', token: 'invalid' });
  await outsider.errorFor({ type: 'create', name: 'Invalid duration', minutes: 0 });
  await outsider.errorFor({ type: 'create', name: 'Invalid duration', minutes: 31 });
  for (const bots of [-1, 1, 7, 8, 1.5, '2', null]) {
    await outsider.errorFor({ type: 'create', name: 'Invalid count', minutes: 1, bots });
  }
  const host = await peer('practice');
  await host.enter({ type: 'create', name: 'Host', minutes: 1, bots: 0, difficulty: 'hard' });
  assert.equal(host.state.players.length, 1);
  const friend = await peer('friend');
  await friend.enter({ type: 'join', name: 'Friend', code: host.state.code });
  assert.equal(friend.state.players.filter(p => p.online).length, 2);
  assert.equal(friend.me.body, null);
  assert.equal(friend.me.score, 0);

  const humans = await Promise.all(Array.from({ length: 8 }, (_, i) => peer(`human-${i}`)));
  await humans[0].enter({ type: 'create', name: 'First', minutes: 1 });
  const invite = { type: 'join', name: 'Friend', code: humans[0].identity.code };
  await Promise.all(humans.slice(1).map(p => p.enter(invite)));
  assert.equal((await outsider.errorFor(invite)).message, 'Game full');
  await humans[1].close();
  await until(() => humans[0].state.players.some(p => !p.online), 'Seat reserved');
  assert.equal((await outsider.errorFor(invite)).message, 'Game full');
  await Promise.all(humans.map(p => p.close()));
  passed('a friend cannot displace a human or a reserved seat');
  const duo = [await peer('duel-a'), await peer('duel-b')];
  await duo[0].enter({ type: 'create', name: 'First', minutes: 1, bots: 0, difficulty: 'normal' });
  const duelCode = duo[0].identity.code;
  await duo[1].enter({ type: 'join', name: 'Second', code: duelCode });
  await Promise.all(duo.map(p => p.close()));
  const one = await peer('one');
  await one.enter({ type: 'create', name: 'Network One', minutes: 1, castSize: 6, reuseItems: true });
  const code = one.identity.code;
  const deadline = one.state.endsAt;
  assert.ok(deadline - one.state.now > 55000 && deadline - one.state.now <= 60000, 'Real one-minute deadline');
  const two = await peer('two');
  await two.enter({ type: 'join', code, name: 'Network Two', castSize: 6, reuseItems: 2 });
  await until(() => one.state.players.length === 2 && two.state.players.length === 2, 'Both players visible');
  await outsider.errorFor({ type: 'resume', code, token: 'invalid' });
  outsider.ws.send('{broken JSON');
  await one.fresh();
  assert.equal(one.me.body, null);
  assert.equal(two.me.body, null);
  assert.notEqual(one.identity.id, two.identity.id);
  assert.ok(one.state.bodies.filter(b => b.level === 0).length >= 2);
  await one.ignored({ type: 'pickup', id: one.state.weapons[0].id }, () => one.me.weapon === null);
  await one.ignored({ type: 'bind', id: 'does-not-exist' }, () => one.me.body === null);
  await one.ignored({ type: 'bind', id: one.state.bodies.find(b => b.level === 3).id }, () => one.me.body === null);
  const isolated = await peer('isolated-room');
  await isolated.enter({ type: 'create', name: 'Other room', minutes: 1 });
  assert.notEqual(isolated.identity.code, code);
  assert.equal(isolated.state.players.length, 1);
  assert.equal(one.state.players.length, 2);
  const ghostRack = isolated.state.weapons.find(w => w.level === 0);
  await isolated.go({ x: ghostRack.x, y: ghostRack.y, z: ghostRack.z - 1.15 }, true);
  await isolated.ignored({ type: 'pickup', id: ghostRack.id }, () => isolated.me.weapon === null);
  isolated.input({ fire: true });
  await isolated.fresh();
  assert.equal(isolated.state.shots.length, 0, 'An unbound ghost cannot fire');
  isolated.input({ fire: false });
  passed('room isolation, malformed input survival, ghost restrictions and distant bind rejection', { code });

  const stands = one.state.bodies.filter(b => b.level === 0).sort((a, b) => a.x - b.x);
  const claimed = stands[0], target = stands[1];
  const claimSpot = { x: claimed.x, y: claimed.y + 1, z: claimed.z + .9 };
  await Promise.all([one.go(claimSpot, true), two.go(claimSpot, true)]);
  one.send({ type: 'bind', id: claimed.id });
  two.send({ type: 'bind', id: claimed.id });
  await until(() => one.state.bodies.find(b => b.id === claimed.id).owner, 'One client wins conflicting claim');
  await Promise.all([one.fresh(), two.fresh()]);
  const shooter = one.me.body === claimed.id ? one : two;
  let victim = shooter === one ? two : one;
  const shooterID = shooter.identity.id;
  const victimID = victim.identity.id;
  for (const client of [one, two]) {
    assert.equal(client.state.bodies.find(b => b.id === claimed.id).owner, shooterID);
    assert.equal(client.state.players.filter(p => p.body === claimed.id).length, 1);
  }
  assert.equal(victim.me.body, null);
  await shooter.ignored({ type: 'pickup', id: shooter.state.weapons.find(w => w.level === 0).id }, () => shooter.me.weapon === null);
  passed('simultaneous bind has exactly one winner', { shooterID, victimID });

  await victim.go({ x: target.x, y: target.y + 1, z: target.z + .8 }, true);
  const original = { x: shooter.me.x, z: shooter.me.z };
  await shooter.go({ x: 0, z: 21 });
  assert.ok(Math.hypot(shooter.me.x - original.x, shooter.me.z - original.z) > 2, 'Bound body really moves');
  const seen = await victim.fresh();
  const remote = seen.players.find(p => p.id === shooterID);
  assert.ok(Math.hypot(remote.x - shooter.me.x, remote.z - shooter.me.z) < .6, 'Remote client sees movement');
  shooter.input({ ...neutral, x: 99999, y: 99999, hp: 99999, score: 99999 });
  await shooter.fresh();
  assert.ok(Math.abs(shooter.me.x) < 1 && shooter.me.y < 1, 'Client coordinates cannot teleport');
  assert.equal(shooter.me.hp, 100);
  assert.equal(shooter.me.score, 0);
  shooter.controls = { ...neutral };
  await shooter.go({ x: target.x, z: target.z + 1.7 });
  assert.ok(Math.hypot(shooter.me.x - target.x, shooter.me.y - (target.y + 1), shooter.me.z - target.z) < 2.6, 'Switch attempt is within binding range');
  await shooter.ignored({ type: 'bind', id: target.id }, () => shooter.me.body === claimed.id);
  assert.equal(shooter.state.bodies.find(b => b.id === target.id).owner, null);
  await shooter.go({ x: 0, z: 21 });

  const rifle = shooter.state.weapons.find(w => w.level === 0 && w.x > 0);
  assert.ok(rifle, 'Ground rifle exists');
  await shooter.go({ x: rifle.x, z: rifle.z - 1.15 });
  shooter.send({ type: 'pickup', id: rifle.id });
  await until(() => shooter.me.weapon === rifle.id, 'Rifle is picked up');
  assert.equal(shooter.me.mag, 15);
  assert.equal(shooter.me.reserve, 0);
  passed('authoritative bound movement, remote position, injection rejection and real gallery pickup');

  let sawProjectile = false;
  async function fireAt(point) {
    // A lever action needs a new released trigger and at least 680 ms
    // between presses. Do not treat Winchester as a held automatic.
    shooter.input({ fire: false });
    await shooter.fresh();
    const p = shooter.me;
    const dx = point.x - p.x, dz = point.z - p.z;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(point.y - (p.y + 2.06), Math.hypot(dx, dz));
    const before = p.mag;
    const mark = shooter.states.length;
    shooter.input({ ...neutral, yaw, pitch, fire: true });
    await until(() => shooter.me.mag < before, 'Shot consumes server-owned ammunition');
    shooter.input({ fire: false });
    await delay(180);
    sawProjectile ||= shooter.states.slice(mark).some(s => s.shots.some(shot => shot.owner === shooterID));
    assert.equal(shooter.me.mag, before - 1, 'A short trigger press fires exactly once');
    await delay(550);
  }
  const body = () => shooter.state.bodies.find(b => b.id === target.id);
  const statueAim = { x: target.x, y: target.y + 2.07, z: target.z };
  await fireAt(statueAim);
  await until(() => body().hp === 53, 'First 47 damage hits unbound statue');
  await fireAt(statueAim);
  await until(() => body().hp === 20, 'Unbound body clamps at 20% after overkill');
  await fireAt(statueAim);
  assert.equal(body().hp, 20, 'Further bullets cannot kill an unbound body');
  assert.equal(shooter.me.score, 0, 'Unbound statue damage gives no kill score');
  assert.equal(body().owner, null);
  assert.ok(sawProjectile, 'Real projectiles appear in network snapshots');
  victim.send({ type: 'bind', id: target.id });
  await until(() => victim.me.body === target.id, 'Damaged statue can be bound');
  assert.equal(victim.me.hp, 20, 'Binding retains damage');
  passed('real projectiles deal 47 damage and stop unbound body at 20hp', { damage: [100, 53, 20, 20] });

  // Skip the private join snapshot and compare the common broadcasts in order.
  const full = one.states.filter(s => s.players.length === 2);
  const shared = Math.min(full.length, two.states.length - 1);
  assert.ok(!one.messages.some(m => m.sameItems));
  assert.ok(two.states[0].health && two.messages.some(m => m.sameItems && !m.bodies && !m.weapons && !m.ammo && !m.health));
  assert.deepEqual(two.states.slice(1, shared + 1), full.slice(0, shared));
  passed('mixed clients see identical claims, damage and rack timers', { shared });

  const identity = { ...victim.identity };
  const beforeDisconnect = { ...victim.me };
  await victim.close();
  await until(() => shooter.state.players.find(p => p.id === victimID).online === false, 'Disconnect is visible');
  assert.equal(body().owner, victimID, 'Disconnect grace keeps the body');
  victim = await peer('victim-resumed');
  await victim.enter({ type: 'resume', code, token: identity.token, castSize: 6, reuseItems: 2 });
  assert.ok(victim.states[0].health && !victim.states[0].sameItems);
  assert.equal(victim.identity.id, victimID);
  assert.equal(victim.me.body, target.id);
  assert.equal(victim.me.hp, 20);
  assert.ok(Math.hypot(victim.me.x - beforeDisconnect.x, victim.me.z - beforeDisconnect.z) < .1);
  passed('disconnect/reconnect retains identity, body, position and damage');

  const victimPosition = { x: victim.me.x, y: victim.me.y + 1.25, z: victim.me.z };
  const beforeKill = shooter.state.now;
  await fireAt(victimPosition);
  await until(() => victim.me.body === null && shooter.me.score === 1, 'Lethal shot ghosts victim and credits shooter');
  const afterKill = shooter.state.now;
  assert.equal(shooter.me.score, 1);
  assert.equal(body().owner, null);
  assert.ok(body().readyAt > shooter.state.now, 'Dead body enters cooldown');
  await until(() => shooter.events.some(e => e.type === 'kill' && e.killer === shooterID && e.victim === victimID), 'Kill broadcast');
  assert.equal(shooter.events.filter(e => e.type === 'kill' && e.killer === shooterID && e.victim === victimID).length, 1);
  assert.equal(victim.me.weapon, null);
  await victim.ignored({ type: 'bind', id: target.id }, () => victim.me.body === null);
  const higher = shooter.state.bodies.find(b => b.level === 1);
  await victim.go({ x: higher.x, y: higher.y + 1, z: higher.z + .8 }, true);
  victim.send({ type: 'bind', id: higher.id });
  await until(() => victim.me.body === higher.id, 'Dead player rebinds another body on another floor');
  assert.equal(victim.me.hp, 100);
  assert.equal(victim.me.level, 1);
  passed('bound death scores exactly once, ghosts victim and permits cross-floor rebinding');

  const ammo = shooter.state.ammo.find(a => a.level === 0 && a.z > 15 && a.readyAt <= shooter.state.now);
  assert.ok(ammo, 'Ground lobby ammo is available');
  await shooter.go({ x: 0, z: 23 });
  await shooter.go({ x: ammo.x, z: ammo.z });
  await until(() => shooter.me.reserve > 0, 'Walking over ammo adds reserve');
  const beforeReload = shooter.me.mag;
  shooter.send({ type: 'reload' });
  await until(() => shooter.me.reloadAt > shooter.state.now, 'Reload has a future completion time');
  assert.equal(shooter.me.mag, beforeReload, 'Reload is not instantaneous');
  await until(() => shooter.me.reloadAt === 0 && shooter.me.mag === 15, 'Reload completes with full magazine');
  passed('walk-over ammunition and timed reload', { magazine: shooter.me.mag, reserve: shooter.me.reserve });

  const saved = { shooter: { ...shooter.identity }, victim: { ...victim.identity }, shooterState: { ...shooter.me } };
  assert.ok(!host.events.some(e => e.type === 'pickup' || e.type === 'fire'));
  await Promise.all([shooter.close(), victim.close(), host.close(), friend.close()]);
  await stop();
  const persisted = JSON.parse(await readFile(resolve(dataDir, `${code}.json`), 'utf8'));
  assert.equal(persisted.endsAt, deadline);
  // Restore the old gallery's three duplicate Kestrels, one still occupied.
  for (const body of persisted.bodies) if (body.x < 0) body.model = 0;
  persisted.bodies.find(b => b.id === 'b4').hp = 37;
  const readyAt = Date.now() + 8000;
  Object.assign(persisted.bodies.find(b => b.id === 'b6'), { hp: 0, readyAt });
  // A moved kit and a cooling kit must not be replaced by initial positions.
  Object.assign(persisted.health[0], { x: 11, z: 27 });
  // Expire them independently of each other and the statue.
  persisted.health[1].readyAt = readyAt - 2000;
  persisted.ammo[1].readyAt = readyAt + 2000;
  await writeFile(resolve(dataDir, `${code}.json`), JSON.stringify(persisted));
  const oldPath = resolve(dataDir, `${host.identity.code}.json`);
  const old = JSON.parse(await readFile(oldPath));
  for (const online of [true, false]) {
    const { token, ...ghost } = old.players[0];
    old.players.push({ ...ghost, id: String(old.players.length + 1), bot: true, online, score: 3, releaseAt: 0 });
  }
  await writeFile(oldPath, JSON.stringify(old));
  await start();
  const practice = await peer('practice-restarted');
  await practice.enter({ type: 'resume', code: host.identity.code, token: host.identity.token });
  assert.equal(practice.state.endsAt, host.state.endsAt);
  assert.deepEqual(practice.state.players.filter(p => p.bot).map(p => [p.online, p.score]), [[false, 3], [false, 3]]);
  const back = await peer('friend-restarted');
  await back.enter({ type: 'resume', code: host.identity.code, token: friend.identity.token });
  assert.equal(back.me.id, friend.identity.id);
  assert.equal(back.state.players.filter(p => p.online).length, 2);
  clearInterval(back.heartbeat);
  back.send({ type: 'leave' });
  await until(() => practice.state.players.every(p => p.id === practice.me.id || !p.online), 'No bot returns on leave');
  passed('a restart preserves old bot scores without returning the bots to play');
  const recovered = await peer('shooter-restarted');
  await recovered.enter({ type: 'resume', code, token: saved.shooter.token, castSize: 6, reuseItems: 2 });
  victim = await peer('victim-restarted');
  await victim.enter({ type: 'resume', code, token: saved.victim.token });
  assert.equal(recovered.identity.id, shooterID);
  assert.equal(recovered.state.endsAt, deadline, 'Restart cannot reset the match clock');
  assert.equal(recovered.me.body, claimed.id);
  assert.equal(recovered.me.score, 1);
  assert.equal(recovered.me.weapon, rifle.id);
  assert.equal(recovered.me.mag, saved.shooterState.mag);
  assert.equal(victim.me.body, higher.id);
  // An old tab still sees Kestrels on b2, b4 and b6 after the switch.
  await Promise.all([recovered.fresh(), victim.fresh()]);
  await until(() => recovered.messages.some(m => m.sameItems), 'Reuse after restoring modified save');
  assert.ok(!victim.messages.some(m => m.sameItems));
  for (const peer of [recovered, victim]) {
    assert.deepEqual(peer.state.health, persisted.health);
    assert.deepEqual(peer.state.ammo[1], persisted.ammo[1]);
    assert.ok(!peer.events.some(e => e.type === 'health' || e.type === 'ammo'));
    const bodies = peer.state.bodies;
    assert.deepEqual(bodies.map(b => b.model), peer === recovered ? [0, 1, 3, 2, 4, 1, 5, 2] : [0, 1, 0, 2, 0, 1, 0, 2]);
    assert.equal(bodies[2].owner, victimID);
    assert.equal(bodies[4].hp, 37);
    assert.equal(bodies[6].readyAt, readyAt);
  }
  assert.ok(Math.hypot(recovered.me.x - saved.shooterState.x, recovered.me.z - saved.shooterState.z) < .1);
  passed('server restart restores both identities, bodies, score, weapon, ammunition, position and original deadline');

  clearInterval(victim.heartbeat);
  victim.send({ type: 'leave' });
  await until(() => recovered.state.bodies.find(b => b.id === higher.id).owner === null, 'Explicit leave releases immediately');
  assert.ok(recovered.state.players.some(p => p.id === victimID && p.score === 0), 'Leaver remains on scoreboard');
  await until(() => recovered.state.ended, 'Unmodified one-minute match expires', Math.max(4000, deadline - Date.now() + 4000));
  for (const kind of ['health', 'ammo']) {
    const item = persisted[kind][1];
    const after = recovered.states.find(s => s.now >= item.readyAt && !s.ended)[kind][1];
    assert.equal(after.readyAt, 0);
    assert.notDeepEqual([after.x, after.z], [item.x, item.z]);
  }
  assert.equal(recovered.state.endsAt, deadline);
  assert.equal(recovered.me.score, 1);
  assert.equal(recovered.state.players.length, 2);
  for (const client of peers) {
    assert.ok(client.states.every(s => s.ended || s.players.every(p => !('stats' in p))), client.label);
    assert.ok(client.states.every(s => s.ended || !('timeline' in s)), client.label);
  }
  const [{ ms }] = recovered.state.timeline;
  const killedAt = deadline - 60_000 + ms;
  assert.ok(beforeKill <= killedAt && killedAt <= afterKill);
  assert.deepEqual(recovered.state.timeline, [{ ms, killer: shooterID, victim: victimID }]);
  // Three shots at the empty statue, one at the bound player. Neither
  // leaving after rebinding nor the round expiring costs another death.
  assert.deepEqual(recovered.me.stats, { shots: 4, hits: 1, deaths: 0 });
  assert.deepEqual(recovered.state.players.find(p => p.id === victimID).stats, { shots: 0, hits: 0, deaths: 1 });
  assert.ok(recovered.state.now >= deadline);
  const finalPosition = { x: recovered.me.x, y: recovered.me.y, z: recovered.me.z };
  recovered.input({ forward: 1, right: 1, up: 1, fire: true, jump: true, run: true });
  recovered.send({ type: 'bind', id: higher.id });
  recovered.send({ type: 'pickup', id: rifle.id });
  await delay(250);
  const totals = await peer('ended-resume');
  await totals.enter({ type: 'resume', code, token: saved.shooter.token });
  assert.equal(totals.state.ended, true);
  assert.equal(totals.state.players.find(p => p.id === shooterID).score, 1);
  assert.deepEqual(totals.state.players.map(p => p.stats), recovered.state.players.map(p => p.stats));
  assert.deepEqual(totals.state.timeline, recovered.state.timeline);
  assert.deepEqual({ x: totals.me.x, y: totals.me.y, z: totals.me.z }, finalPosition, 'Expired controls cannot move player');
  assert.equal(totals.me.body, null, 'Expired bind cannot reclaim a body');
  assert.equal(totals.me.weapon, null, 'Expired pickup cannot grant a weapon');
  passed('real-time expiry freezes controls and preserves all totals through resume', { elapsedMs: Date.now() - started });

  const [a, b] = await Promise.all(duo.map(async (p, i) => {
    const client = await peer(`rematch-${i}`);
    return client.enter({ type: 'resume', code: duelCode, token: p.identity.token, rematch: true });
  }));
  const vote = { type: 'rematch', code: duelCode, ready: true };
  a.send(vote);
  a.send(vote);
  await until(() => b.messages.at(-1)?.invited, 'Other player invited');
  a.send({ ...vote, ready: false });
  await until(() => b.messages.at(-1)?.invited === false, 'Invitation withdrawn');
  b.send(vote);
  await until(() => a.messages.at(-1)?.invited, 'Still waiting for two votes');
  assert.ok(a.state.ended && b.state.ended);
  assert.ok(!('timeline' in a.state), 'Scoreless duel has no timeline');
  a.send(vote);
  await until(() => !a.state.ended && !b.state.ended, 'Both enter rematch');
  assert.notEqual(a.state.code, duelCode);
  assert.equal(a.state.code, b.state.code);
  assert.equal(a.state.endsAt, b.state.endsAt);
  assert.ok(a.state.endsAt - a.state.now > 55000 && a.state.endsAt - a.state.now <= 60000);
  assert.deepEqual(a.state.players.map(p => p.name), ['First', 'Second']);
  assert.ok(a.state.players.every(p => p.online && !p.body && !p.weapon && p.level === 0 && p.score === 0));
  assert.equal(JSON.parse(await readFile(resolve(dataDir, `${duelCode}.json`))).ended, true);
  passed('a duel rematch needs two live votes and preserves the old result');

  // Reuse the full room from the admission test, now past its original deadline.
  const group = await Promise.all(humans.map(async (p, i) => {
    const client = await peer(`group-${i}`);
    return client.enter({ type: 'resume', code: invite.code, token: p.identity.token, rematch: true });
  }));
  const last = group.at(-1);
  const accept = { ...vote, code: invite.code };
  for (const client of group.slice(0, -1)) client.send(accept);
  await until(() => last.messages.at(-1)?.votes === 7, 'Seven votes leave the last player free to decline');
  assert.ok(group.every(client => client.state.ended));
  group[0].send({ ...accept, ready: false });
  await until(() => last.messages.at(-1)?.votes === 6, 'Withdraw one vote');
  last.send(accept);
  await until(() => group[0].messages.at(-1)?.votes === 7, 'Withdrawal still blocks the rematch');
  group[0].send(accept);
  await until(() => group.every(client => !client.state.ended), 'All eight enter one fresh round');
  assert.notEqual(last.state.code, invite.code);
  assert.ok(group.every(client => client.state.code === last.state.code && client.state.players.length === 8));
  passed('group replay requires every player, even after a cancellation');
});
