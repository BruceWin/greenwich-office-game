import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { WebSocket } from 'ws';
import { addPlayer, connect, controlDirect, disconnect, finalTimeline, publicPlayers, startDirect, stopDirect } from './match.mjs';
import { inSight, stairContacts } from './sightline.mjs';
import { AMMO, EYE, GRAVITY, HEALTH, WEAPONS, sightPitch } from '../shared/arms.mjs';
import { OFFICE_DOOR, QUAY_DOORS, STANDS, canBind, canTake, canTakeDrop, inCabin, sightedPlayer } from '../shared/world.mjs';
import suites from '../shared/blockers.json' with { type: 'json' };

const digest = key => createHash('sha256').update(key).digest();

// Provision a separate randomBytes(32).toString('base64url') per ID. Never
// propagate a JSON parse error: it can include a fragment of the secret file.
function loadKeys(path) {
  const keys = new Map();
  if (!path) return keys;
  try {
    const entries = JSON.parse(readFileSync(path, 'utf8'));
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw Error();
    const seen = new Set();
    for (const [id, key] of Object.entries(entries)) {
      if (!/^[A-Za-z0-9._-]{1,64}$/.test(id) || typeof key !== 'string' ||
          !/^[A-Za-z0-9._~+/-]{32,128}={0,2}$/.test(key) || new Set(key).size < 10 || seen.has(key)) throw Error();
      keys.set(id, digest(key));
      seen.add(key);
    }
    return keys;
  } catch {
    throw Error('Invalid BOT_KEYS_FILE');
  }
}

const keys = loadKeys(process.env.BOT_KEYS_FILE);
const rosterLimit = 32;
const pendingAssistants = new Set();
const connectedIds = new Set();
const seats = new Map();
const passes = new Map();
let sequence = 0;

function admissionError(match) {
  if (match.players.length >= rosterLimit) return 'Roster full';
  if (match.players.filter(p => p.online || p.releaseAt).length >= match.bodies.length) return 'Game full';
}

// Links grant a chance to join, never a reservation. Check again at redemption.
export function inviteAI(match, owner, now) {
  if (!owner?.online || owner.bot) return { message: 'Join a game first' };
  if (match.ended || now >= match.endsAt) return { message: 'Game over' };
  const message = admissionError(match);
  if (message) return { message };
  let pending = 0;
  for (const [pass, invite] of passes) {
    if (now >= invite.until) passes.delete(pass);
    else if (invite.owner === owner) pending++;
  }
  // Bound unused credentials per sender, independently of active connections.
  if (pending >= rosterLimit) return { message: 'Too many unused links. Try again shortly' };
  const pass = randomBytes(24).toString('base64url');
  const until = Math.min(match.endsAt, now + 300_000);
  passes.set(pass, { match, owner, until });
  return { pass, until };
}

export function authorizeBot(req) {
  // Only unauthenticated handshakes have a separate limit. Joined controllers
  // share the server socket ceiling and room capacity with human players.
  if (req.url === '/assistant') return pendingAssistants.size < 16 && { assistant: true };
  const id = req.headers['x-bot-id'];
  const expected = keys.get(id);
  if (!expected || connectedIds.has(id) || req.headers.origin !== undefined ||
      req.headersDistinct.authorization?.length !== 1) return;
  const auth = req.headers.authorization;
  if (auth.startsWith('Bearer ') && timingSafeEqual(expected, digest(auth.slice(7)))) return { id };
}

// A human joining a full room displaces an unbound assistant first.
export function releaseOrder(a, b) {
  return Number(!!a.body) - Number(!!b.body) || a.score - b.score;
}

// Revoke the seat synchronously, before the close handshake completes.
export function releaseBot(player) {
  if (player.bot) return seats.get(player)?.release();
  for (const [pass, invite] of passes) if (invite.owner === player) passes.delete(pass);
  for (const controller of seats.values()) if (controller.owner === player) controller.release();
}

export function startBots(match) {
  for (const player of match.players) seats.get(player)?.state();
}

// Sample real physics at the browser broadcast rate: a complete jump can
// happen between two assistant observations. Keep only this seat's results.
export function recordBot(player, events, now) {
  const seat = seats.get(player);
  if (!seat) return;
  const note = (type, damage) => seat.recent.push({ at: now, type, damage });
  if (player.body && player.jumps && !seat.airborne && player.vy > 0) note('jumped');
  if (player.body && !player.jumps && seat.airborne) note('landed');
  seat.airborne = !!player.jumps;
  for (const e of events) {
    if (e.type === 'hit') {
      if (e.target === player.id) note('took damage', e.damage);
      if (e.owner === player.id) note(e.statue ? 'hit statue' : 'hit player', e.damage);
    } else if (e.type === 'kill') {
      if (e.victim === player.id) note('became ghost');
      if (e.killer === player.id) note('scored');
    } else if (e.owner === player.id && ['ammo', 'health', 'pickup', 'reload'].includes(e.type)) note(e.type);
  }
  if (seat.recent.length > 8) seat.recent.splice(0, seat.recent.length - 8);
}

// Static panel labels are public. Only the local doors reveal live lift state.
const directory = ['Operations', 'Design studio', 'Engineering', 'Executive suite'];
const elevator = { x: -9, z: 16 };
const up = { x: 9.6, z: 19.6 }, down = { x: 11.6, z: 19.6 };
// The floor plan comes from the building, never from a live room or its pickups.
const building = {
  office: 'Open desks north of the glass, gallery to the south', entrance: OFFICE_DOOR, elevator,
  plinths: STANDS.filter(s => s.level === 0).map(({ x, z }) => ({ x, z })),
  floors: directory.map((name, floor) => ({
    floor, name, up: floor < directory.length - 1 ? up : undefined, down: floor ? down : undefined,
    exits: floor === 0 ? QUAY_DOORS : undefined,
    stands: WEAPONS.filter(w => w.level === floor).map(({ name, x, z }) => ({ name, x, z })),
  })),
};

// Distances are horizontal, not path lengths. Positive turns mean right.
export function floorView(match, player, now) {
  const { level, x, z, yaw } = player;
  const here = q => q.level === level;
  const located = (q, label, bearing = true) => {
    const dx = q.x - x, dz = q.z - z;
    const turn = Math.atan2(dx, -dz) + yaw;
    return { x: q.x, z: q.z, label, metres: Math.round(Math.hypot(dx, dz) * 10) / 10,
      turnDegrees: bearing ? Math.round(Math.atan2(Math.sin(turn), Math.cos(turn)) * 180 / Math.PI) : undefined };
  };
  const players = publicPlayers(match, now).filter(p => here(p) && (p.online || p.body));
  const localIds = new Set(players.map(p => p.id));
  const landmark = (label, point, to) => ({ ...located(point, label), to });
  const landmarks = [landmark('Central opening in glass: office / gallery', OFFICE_DOOR)];
  if (level < suites.length - 1) landmarks.push(landmark(`Stairs up to floor ${level + 1}`, up, level + 1));
  if (level > 0) landmarks.push(landmark(`Stairs down to floor ${level - 1}`, down, level - 1));
  if (level === 0) for (const door of QUAY_DOORS) {
    landmarks.push(landmark('Open sliding doors to riverside promenade', { x: door.x, z: (door.start + door.end) / 2 }));
  }
  const outside = Math.abs(x) > 14 || z < -12 || z > 30;
  const area = outside ? (level === 0 ? 'Riverside promenade' : 'Outside facade') : inCabin(player) ? 'Elevator cabin' :
    x >= 8.5 && x <= 12.5 && z >= 12.65 && z < 19.2 ? 'Stairwell' : z < OFFICE_DOOR.z ? 'Open-plan office' : 'Statue and weapon gallery';
  // Rank movement boxes by their nearest edge, not a long desk's centre.
  const nearby = [];
  for (const b of suites[level]) {
    const dx = Math.max(0, Math.abs(b.x - x) - b.w), dz = Math.max(0, Math.abs(b.z - z) - b.d);
    const d2 = dx * dx + dz * dz;
    if (d2 <= 16) nearby.push({ b, d2 });
  }
  const cover = nearby.sort((a, b) => a.d2 - b.d2).slice(0, 6).map(({ b }) => ({
    ...located(b, b.top === 4 ? 'Full-height obstacle' : b.top === .779 ? 'Desk' : 'Obstacle'),
    w: b.w, d: b.d, top: b.top,
  }));
  const gun = WEAPONS.find(w => w.id === player.weapon);
  const { lift } = match;
  const pickup = (q, label) => ({ ...located(q, label), id: q.id, readyAt: q.readyAt, available: !q.readyAt });
  return { now, endsAt: match.endsAt, area, landmarks, cover, building, stairContacts: stairContacts(match, player, now),
    gun: gun && { id: gun.id, mode: gun.mode, capacity: gun.mag, damage: gun.damage, interval: gun.interval,
      speed: gun.speed, gravity: GRAVITY, rise: gun.rise, settle: gun.settle, eye: EYE },
    lift: { ...located(elevator, 'Elevator entrance'), directory,
      doors: lift.at !== level || !lift.open ? 'closed' : lift.open >= .96 ? 'open' : 'moving' },
    players: players.map(p => {
      if (p.id === player.id) return p;
      const { id, name, bot, online, score } = p;
      const entry = { id, name, bot, online, score };
      if (inSight(match, player, p)) Object.assign(entry, located(p, p.body ? 'Bound player' : 'Ghost', false), {
        y: p.y, vx: p.vx, vy: p.vy, vz: p.vz, bound: !!p.body, jumps: p.jumps, weapon: p.weapon,
      });
      return entry;
    }),
    bodies: match.bodies.filter(here).map(b => ({ ...pickup(b, 'Statue on plinth'), hp: b.hp,
      available: !b.owner && !b.readyAt, canBind: canBind(player, b) })),
    weapons: match.weapons.filter(here).map(q => {
      const w = WEAPONS.find(w => w.id === q.id);
      return { ...pickup(q, w.name), capacity: w.mag, damage: w.damage, mode: w.mode, canTake: canTake(player, q, now) };
    }),
    ammo: match.ammo.filter(here).map(q => pickup(q, `Ammunition +${AMMO}`)),
    drops: (match.drops ?? []).filter(here).map(q => ({
      ...located(q, WEAPONS.find(w => w.id === q.weapon)?.name ?? 'Loose ammunition'),
      id: q.id, y: q.y, weapon: q.weapon, rounds: q.rounds, canTake: canTakeDrop(player, q, lift),
    })),
    health: match.health.filter(here).map(q => pickup(q, `Health +${HEALTH}`)),
    shots: match.shots.filter(s => Math.floor(s.y / 4.4) === level)
      .map(s => ({ ...s, owner: localIds.has(s.owner) ? s.owner : undefined })),
  };
}

export function controlBot(ws, { id, assistant }, matches, pending, acceptFrame) {
  const mode = 'direct';
  let match, player, timer, lastDecision;
  let lastAccepted, replyMs = 0;
  const orders = { accepted: 0, rejected: 0, repeats: 0 };
  const offers = new Map();
  const recent = [];
  const controller = { release, recent, state };
  if (assistant) pendingAssistants.add(ws);
  else connectedIds.add(id);

  function detach() {
    ws.off('close', detach);
    ws.off('error', detach);
    ws.off('message', receive);
    if (assistant) pendingAssistants.delete(ws);
    else connectedIds.delete(id);
    clearTimeout(timer);
    if (player) {
      seats.delete(player);
      delete player.controlled;
      stopDirect(player);
      disconnect(match, player, Date.now(), true);
      match.shots = match.shots.filter(shot => shot.owner !== player.id);
    }
  }

  function release() {
    if (match.ended && !match.waiting && ws.readyState === WebSocket.OPEN) {
      const players = match.players.map(({ id, name, score, stats: { deaths, hits, shots } }) =>
        ({ id, name, score, deaths, hits, shots }));
      orders.meanReplyMs = orders.accepted ? Math.round(replyMs / orders.accepted) : null;
      ws.send(JSON.stringify({ type: 'result', mode, self: player.id, players, orders,
        difficulty: match.difficulty, timeline: finalTimeline(match) }));
    }
    detach();
    ws.close(1000, 'Seat released');
  }

  function report(decision) {
    if (seats.get(player) !== controller || ws.readyState !== WebSocket.OPEN) return;
    lastDecision = decision;
    if (decision.status === 'rejected' && !match.waiting) orders.rejected++;
    ws.send(JSON.stringify({ type: 'receipt', ...decision }));
  }

  function state() {
    if (ws.readyState !== WebSocket.OPEN) return detach();
    if (ws.bufferedAmount > 64 * 1024) {
      detach();
      return ws.terminate();
    }
    const now = Date.now();
    if (!player.online || match.ended) return release();
    // Leave the socket attached until the room tick finalizes the scores.
    if (now >= match.endsAt) return;
    // startBots also calls state immediately when the lobby starts.
    clearTimeout(timer);
    timer = setTimeout(state, match.waiting ? 1000 : 100);
    const seq = ++sequence;
    const observation = { mode, self: player.id, choices: [], lastDecision };
    if (match.waiting) {
      const { host, minutes, endsAt } = match;
      const players = match.players.filter(p => p.online).map(p => ({
        id: p.id, name: p.name, bot: !!p.bot, controlled: !!p.controlled,
      }));
      observation.phase = 'waiting';
      observation.lobby = { host, minutes, endsAt, players };
      return ws.send(JSON.stringify({ type: 'state', seq, observation }));
    }
    observation.phase = !player.body ? 'ghost' : player.weapon ? 'armed' : 'unarmed';
    observation.floor = player.level;
    observation.recent = recent.filter(e => now - e.at <= 8000);
    observation.room = floorView(match, player, now);
    if (player.body) {
      const weapon = WEAPONS.find(w => w.id === player.weapon);
      const pitch = weapon ? sightPitch(player, weapon, now) : player.pitch;
      const eye = { x: player.x, y: player.y + EYE, z: player.z };
      const direction = { x: -Math.sin(player.yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(player.yaw) * Math.cos(pitch) };
      const seen = sightedPlayer(match, player, eye, direction);
      if (seen?.level === player.level) observation.aimed = { id: seen.id, name: seen.name };
    }
    offers.set(seq, { at: now, body: player.body, weapon: player.weapon });
    if (offers.size > 16) offers.delete(offers.keys().next().value);
    ws.send(JSON.stringify({ type: 'state', seq, observation }));
  }

  ws.on('close', detach);
  ws.on('error', detach);
  ws.on('message', receive);

  function invalidFrame() {
    detach();
    ws.close(1008);
  }

  function receive(data, binary) {
    if (!acceptFrame(true)) {
      if (ws.readyState !== WebSocket.OPEN) detach();
      return;
    }
    if (binary) return invalidFrame();
    let msg;
    try { msg = JSON.parse(data.toString()); }
    catch { return invalidFrame(); }
    const now = Date.now();
    if (!player) {
      if (msg?.type !== 'join') return ws.close(1008);
      if (msg.mode !== undefined && msg.mode !== mode) return ws.close(1008, 'Invalid mode');
      if (assistant) {
        const invite = passes.get(msg.pass);
        if (!invite || now >= invite.until || !invite.owner.online) return ws.close(1008, 'Invalid or expired AI pass');
        match = invite.match;
        controller.owner = invite.owner;
      } else {
        if (typeof msg.code !== 'string') return ws.close(1008);
        match = matches.get(msg.code.trim().toUpperCase());
      }
      if (!match || match.ended || now >= match.endsAt) return ws.close(1008, 'Game unavailable');
      const error = admissionError(match);
      if (error) return ws.close(1008, error);
      player = addPlayer(match, 'AI', true);
      player.name = `AI ${player.id}`;
      player.assistant = true;
      connect(player);
      if (assistant) {
        passes.delete(msg.pass);
        pendingAssistants.delete(ws);
      }
      Object.defineProperty(player, 'controlled', { value: true, configurable: true });
      controller.airborne = !!player.jumps;
      seats.set(player, controller);
      startDirect(player);
      clearTimeout(pending);
      return state();
    }
    if (msg?.type !== 'choose' && msg?.type !== 'control') return invalidFrame();
    if (!player.online || match.ended) return release();
    if (now >= match.endsAt) return;
    const { seq } = msg;
    const reject = reason => report({ seq: Number.isSafeInteger(seq) ? seq : null, status: 'rejected', reason });
    if (msg.type !== 'control') return reject('Direct controls only');
    if (match.waiting) return reject('Waiting for start');
    const offer = offers.get(seq);
    if (!offer) return reject('Stale or invalid sequence');
    // New observations don't supersede an in-flight command. New attempts do.
    for (const n of offers.keys()) if (n <= seq) offers.delete(n);
    if (now - offer.at >= 1500) return reject('Expired sequence');
    if (offer.body !== player.body || offer.weapon !== player.weapon) return reject('Body or weapon changed');
    if (!controlDirect(match, player, msg, now, report)) return;
    const order = JSON.stringify([msg.forward, msg.right, msg.up, msg.yaw, msg.pitch, msg.run, msg.jump, msg.fire,
      msg.durationMs, msg.action, msg.id, msg.floor]);
    orders.accepted++;
    if (order === lastAccepted) orders.repeats++;
    lastAccepted = order;
    replyMs += Math.max(0, now - offer.at);
  }
}
