import { randomBytes } from 'node:crypto';
import { STANDS, spawn, bindPosition, canBind, move, atCallButton, inCabin, rideLift } from '../shared/world.mjs';
import { initCombat, pickup, collect, reload, combatStep } from './combat.mjs';

const unarmed = { weapon: null, mag: 0, reserve: 0, reloadAt: 0, loading: undefined, fireAt: 0, recoil: 0, recoilAt: 0 };

// Room checkpoints include the entire car, including any unserved calls.
export function newLift() {
  return { at: 0, to: null, open: 0, hold: 0, queue: [] };
}

export function createMatch(code, minutes, now, waiting = false) {
  const match = {
    code, minutes, endsAt: now + (waiting ? 30 : minutes) * 60_000, ended: false, players: [],
    ...(waiting && { waiting: true }),
    lift: newLift(),
    bodies: STANDS.map(stand => ({ ...stand, hp: 100, owner: null, readyAt: 0 })),
    shots: [], events: [],
  };
  initCombat(match);
  return match;
}

export function addPlayer(match, name, bot = false) {
  const index = Number(match.players.at(-1)?.id ?? 0);
  const p = {
    id: String(index + 1), name, ...(bot ? { bot: true } : { token: randomBytes(24).toString('base64url') }),
    ...spawn(index), body: null, hp: 0, ...unarmed, score: 0,
    stats: { shots: 0, hits: 0, deaths: 0 },
  };
  match.players.push(p);
  if (match.waiting && !match.host && !bot) match.host = p.id;
  return p;
}

function blockTrigger(p) {
  // A server reset is not a release. Wait for a neutral input from this gun.
  p.fireBlocked = true;
  p.input.fire = false;
  p.triggerAim = null;
}

function stop(p) {
  p.input = { forward: 0, right: 0, up: 0, run: false, jump: false, yaw: p.yaw, pitch: p.pitch };
  blockTrigger(p);
  p.jumpDown = p.jumpPressed = false;
  p.inputAt = 0;
}

function expireInput(p, now) {
  if (!p.inputAt || now - p.inputAt <= 250) return;
  // Silence isn't a keyup. Keep the held edge for both packets and prediction.
  const { jumpDown } = p;
  stop(p);
  p.jumpDown = p.jumpHeld = jumpDown;
}

export function connect(p) {
  p.online = true;
  p.releaseAt = 0;
  p.seq = -1;
  stop(p);
}

function release(match, p, now) {
  if (p.direct) cancelDirect(p, match.ended ? 'game over' : 'body released');
  const body = match.bodies.find(b => b.owner === p.id);
  if (body) {
    body.owner = null;
    body.hp = 0;
    body.readyAt = now + 8000;
  }
  Object.assign(p, unarmed, { body: null, hp: 0, vx: 0, vy: 0, vz: 0, jumps: 0, jumpHeld: false, releaseAt: 0 });
  stop(p);
}

export function disconnect(match, p, now, leave = false) {
  p.online = false;
  stop(p);
  if (leave) release(match, p, now);
  else if (!match.ended) p.releaseAt = now + 15_000;
}

// Also called before handling a packet so neither a late action nor a resume
// can slip between a wall-clock deadline and the next physics tick.
export function deadlines(match, now) {
  if (match.ended) return;
  if (match.waiting) {
    const host = match.players.find(p => p.id === match.host);
    if (!host?.online && !(host?.releaseAt > now)) {
      const humans = match.players.filter(p => !p.bot);
      match.host = humans.find(p => p.online)?.id ?? humans.find(p => p.releaseAt > now)?.id;
      if (!match.host) match.endsAt = now;
    }
  }
  if (now >= match.endsAt) {
    match.ended = true;
    match.shots.length = 0;
    for (const p of match.players) release(match, p, now);
    return;
  }
  for (const p of match.players) {
    if (p.releaseAt && now >= p.releaseAt) release(match, p, p.releaseAt);
  }
  for (const b of match.bodies) {
    if (b.readyAt && now >= b.readyAt) {
      b.readyAt = 0;
      b.hp = 100;
    }
  }
}

export function input(p, msg, now) {
  // A packet from the previous body or gun must not rearm the new one.
  if ((msg.body !== undefined || p.weapon) && msg.body !== p.body) return;
  if ((msg.weapon ?? null) !== p.weapon) return;
  const { seq, forward, right, up, run, jump, yaw, pitch, fire } = msg;
  if (!Number.isSafeInteger(seq) || seq <= p.seq ||
      ![forward, right, up].every(v => Number.isFinite(v) && Math.abs(v) <= 1) ||
      ![run, jump, fire].every(v => typeof v === 'boolean') ||
      !Number.isFinite(yaw) || !Number.isFinite(pitch) || Math.abs(pitch) > Math.PI / 2) return;
  expireInput(p, now);
  p.seq = seq;
  p.inputAt = now;
  if (!fire) p.fireBlocked = false;
  else if (!p.mag || p.reloadAt) p.fireBlocked = true;
  const firing = fire && !p.fireBlocked;
  // Later packets in this tick can turn the player, but not the first round.
  if (firing && !p.input.fire) p.triggerAim ??= { yaw, pitch };
  // A release and the next press can both arrive before move() runs.
  if (!jump) p.jumpHeld = false;
  p.jumpPressed ||= jump && !p.jumpDown;
  p.input = { forward, right, up, run, yaw, pitch, fire: firing, jump: jump || p.jumpPressed };
  p.jumpDown = jump;
}

function requestLift(match, p, msg) {
  const car = match.lift, panel = msg.type === 'floor';
  if (!p.online || p.jumps || msg.body !== p.body || (panel ? !inCabin(p) : !atCallButton(p))) return false;
  const floor = panel ? msg.floor : p.level;
  if (!Number.isInteger(floor) || floor < 0 || floor > 3 || floor === car.to || car.queue.includes(floor)) return false;
  if (car.to === null && car.at === floor) {
    if (car.hold > 0) return false;
    car.hold = 5;
  } else {
    car.queue.push(floor);
    // Allow a second passenger to board, but don't wait out an idle dwell.
    if (panel) car.hold = Math.min(car.hold, 1);
  }
  match.events.push({ type: 'lift', cue: panel ? 'select' : 'call', level: p.level });
  return true;
}

function advanceLift({ lift: car, players, events }) {
  const cue = name => events.push({ type: 'lift', cue: name, level: car.at });
  if (car.to !== null) {
    const delta = car.to - car.at;
    if (Math.abs(delta) > .78 / 60) {
      car.at += Math.sign(delta) * .78 / 60;
      return;
    }
    car.at = car.to;
    car.to = null;
    car.hold = 5;
    cue('stop'); cue('arrival');
  }
  // A body on the sill holds the beam, even during disconnect grace. A
  // ghost, a released seat or someone on the landing cannot pin the car.
  if (car.open >= .96 && players.some(p => p.body && p.level === car.at &&
      Math.abs(p.x + 9) <= .72 && p.z > 14.5 && p.z < 15.5)) car.hold = Math.max(car.hold, .5);
  if (car.hold > 0) {
    if (car.open === 0 || car.closing) cue('open');
    car.closing = false;
    if (car.open < 1) car.open = Math.min(1, car.open + 1 / (60 * .62));
    else car.hold = Math.max(0, car.hold - 1 / 60);
  } else if (car.open > 0) {
    if (!car.closing) cue('close');
    car.closing = true;
    car.open = Math.max(0, car.open - 1 / (60 * .62));
  } else if (car.queue.length) {
    car.to = car.queue.shift();
    cue('start');
  }
}

export function act(match, p, msg, now) {
  if (msg.type === 'bind' && !p.body) {
    const b = match.bodies.find(b => b.id === msg.id);
    if (!b || !canBind(p, b)) return false;
    // Test and claim in one synchronous turn. A weakened statue stays weakened.
    b.owner = p.id;
    Object.assign(p, bindPosition(b), { body: b.id, hp: b.hp });
    stop(p);
    return true;
  }
  if (!p.body) return false;
  if (msg.type === 'call' || msg.type === 'floor') return requestLift(match, p, msg);
  const changed = msg.type === 'pickup' && typeof msg.id === 'string' ? pickup(match, p, msg.id, now)
    : msg.type === 'reload' && (msg.weapon === undefined || msg.weapon === p.weapon) &&
      (msg.body === undefined || msg.body === p.body) && reload(match, p, now);
  if (changed) blockTrigger(p);
  return changed;
}

// Keep socket callbacks and timers out of room checkpoints. A connected but
// idle controller still owns the seat, including after its character dies.
export function startDirect(p) {
  Object.defineProperty(p, 'direct', { value: {}, configurable: true });
  cancelDirect(p, 'takeover');
}

function finishInput(p, reason) {
  const command = p.direct.input;
  delete p.direct.input;
  stop(p);
  if (command) command.report({ seq: command.seq, status: reason ? 'cancelled' : 'completed', reason,
    shots: p.stats.shots - command.shots });
}

function cancelDirect(p, reason) {
  finishInput(p, reason);
  const reload = p.direct.reload;
  delete p.direct.reload;
  p.reloadAt = 0;
  p.loading = undefined;
  if (reload) reload.report({ seq: reload.seq, status: 'cancelled', reason });
}

export function stopDirect(p) {
  if (!p.direct) return;
  cancelDirect(p, 'disconnected');
  delete p.direct;
}

const axes = ['forward', 'right', 'up', 'yaw', 'pitch', 'run', 'jump', 'fire'];
const controls = new Set(['type', 'seq', 'durationMs', ...axes]);

export function controlDirect(match, p, msg, now, report) {
  const { seq, action } = msg;
  const reject = reason => { report({ seq, status: 'rejected', reason }); return false; };
  if (!p.direct || !p.online || match.waiting || match.ended || now >= match.endsAt) return reject('not playing');
  if (action !== undefined) {
    const target = ['bind', 'pickup', 'collect'].includes(action);
    if ((!target && !['reload', 'call', 'floor', 'stop'].includes(action)) ||
        Object.keys(msg).some(k => !['type', 'seq', 'action'].includes(k) &&
          !(target && k === 'id') && !(action === 'floor' && k === 'floor')) ||
        (target && typeof msg.id !== 'string')) return reject('invalid interaction');
    if (action === 'stop') cancelDirect(p, 'stopped');
    else {
      const ok = action === 'collect' ? collect(match, p, msg.id, now)
        : act(match, p, { type: action, body: p.body, id: msg.id, floor: msg.floor }, now);
      if (!ok) return reject('out of reach or unavailable');
      finishInput(p, 'replaced');
    }
    report({ seq, status: 'accepted' });
    if (action === 'reload') p.direct.reload = { seq, report };
    else report({ seq, status: 'completed' });
    return true;
  }
  const { forward = 0, right = 0, up = 0, yaw = p.yaw, pitch = p.pitch,
    run = false, jump = false, fire = false, durationMs = 100 } = msg;
  if (Object.keys(msg).some(k => !controls.has(k)) || !axes.some(k => Object.hasOwn(msg, k)) ||
      !Number.isInteger(durationMs) || durationMs < 1 || durationMs > 5000 ||
      ![forward, right, up].every(v => Number.isFinite(v) && Math.abs(v) <= 1) ||
      !Number.isFinite(yaw) || !Number.isFinite(pitch) || Math.abs(pitch) > Math.PI / 2 ||
      ![run, jump, fire].every(v => typeof v === 'boolean')) return reject('invalid controls');
  if (p.body ? up !== 0 : jump || run) return reject('wrong movement mode');
  if (fire && (!p.weapon || !p.mag || p.reloadAt || p.fireAt > now)) return reject('weapon not ready');
  finishInput(p, 'replaced');
  // Each message is a new press, not a target or a route. Use the same trigger,
  // cooldown, collision and jump rules as a keyboard and mouse.
  p.fireBlocked = false;
  input(p, { forward, right, up, yaw, pitch, run, jump, fire, body: p.body, weapon: p.weapon, seq: p.seq + 1 }, now);
  const until = now + durationMs;
  p.direct.input = { seq, report, until, shots: p.stats.shots };
  report({ seq, status: 'accepted', until });
  return true;
}

export function step(match, now) {
  let changed = false;
  advanceLift(match);
  for (const drop of match.drops) rideLift(drop, match.lift);
  for (const p of match.players) {
    if (!p.online && !p.body) continue;
    if (p.direct?.input && now >= p.direct.input.until) finishInput(p, p.direct.input.applied ? undefined : 'expired before tick');
    if (p.direct?.input) p.direct.input.applied = true;
    if (!p.direct) expireInput(p, now);
    move(p, p.input, 1 / 60, match.lift);
  }
  const suppliesChanged = combatStep(match, 1 / 60, now, (killer, victim) => {
    if (!victim.body) return;
    victim.stats.deaths++;
    // A disconnect reserves the seat even if the body dies during grace.
    const { releaseAt } = victim;
    release(match, victim, now);
    victim.releaseAt = releaseAt;
    if (killer && killer !== victim) {
      killer.score++;
      // Starting play replaces the lobby deadline. Restarts keep that deadline.
      if (match.minutes) {
        const startedAt = match.endsAt - match.minutes * 60_000;
        (match.timeline ??= []).push({ ms: now - startedAt, killer: killer.id, victim: victim.id });
      }
    }
    match.events.push({ type: 'kill', killer: killer?.id ?? null, victim: victim.id });
    changed = true;
  });
  for (const p of match.players) {
    if (p.direct?.reload && !p.reloadAt) {
      const { seq, report } = p.direct.reload;
      delete p.direct.reload;
      report({ seq, status: 'completed', mag: p.mag });
    }
    p.triggerAim = null;
    p.input.jump = p.jumpHeld = p.jumpDown;
    p.jumpPressed = false;
  }
  return changed || suppliesChanged;
}

export function snapshotItems({ bodies, weapons, ammo, health, drops }, castSize) {
  // New casts replace duplicate Kestrels. Only their appearance differs.
  if (castSize === 3) bodies = bodies.map(b => b.model < 3 ? b : { ...b, model: 0 });
  return JSON.stringify({ bodies, weapons, ammo, health, drops: drops?.length ? drops : undefined });
}

// The shared public fields exclude session tokens, inputs and private invites.
export function publicPlayers(match, now) {
  return match.players.map(p => ({
    controlled: match.waiting ? !!p.controlled : undefined,
    id: p.id, name: p.name, bot: p.bot, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch,
    vx: p.vx, vy: p.vy, vz: p.vz, level: p.level, jumps: p.jumps, jumpHeld: p.jumpHeld,
    body: p.body, hp: p.hp, weapon: p.weapon, mag: p.mag, reserve: p.reserve,
    fireAt: p.fireAt > now ? p.fireAt : undefined,
    reloadAt: p.reloadAt, loading: p.loading, recoil: p.recoil, recoilAt: p.recoilAt, score: p.score, online: p.online, seq: p.seq,
    stats: match.ended ? p.stats : undefined,
  }));
}

export function finalTimeline({ ended, waiting, timeline, players }) {
  if (!ended || waiting || !timeline?.length) return;
  // A checkpoint from before scoring history may contain earlier points.
  if (timeline.length === players.reduce((sum, p) => sum + p.score, 0)) return timeline;
}

export function snapshot(match, now, events, castSize, parts = {}) {
  const { code, endsAt, ended, shots, waiting, host } = match;
  // Share the changing parts of the frame between full and compact clients.
  // Join JSON objects at their outer braces so legacy field order is unchanged.
  parts.head ??= JSON.stringify({ type: 'state', code, now, endsAt, ended, waiting, host,
    minutes: waiting ? match.minutes : undefined, players: publicPlayers(match, now), timeline: finalTimeline(match) }).slice(0, -1);
  parts.tail ??= JSON.stringify({ shots, events, lift: match.lift }).slice(1);
  const items = parts[castSize] ??= snapshotItems(match, castSize);
  return `${parts.head},${items.slice(1, -1)},${parts.tail}`;
}
