import { randomInt } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { authorizeBot, botInvites, controlBot, inviteAI, recordBot, releaseBot, releaseOrder, startBots } from './bot-api.mjs';
import { serve } from './http.mjs';
import { initCombat } from './combat.mjs';
import { STANDS } from '../shared/world.mjs';
import { act, addPlayer, connect, createMatch, deadlines, disconnect, input, newLift, snapshot, snapshotItems, step } from './match.mjs';

const port = Number(process.env.PORT ?? 8787);
const published = process.env.SENTINEL_ACCESS === 'public';
if (port === 18642) throw Error('This release cannot use port 18642');
if (!published && (process.env.SENTINEL_ACCESS !== undefined || port === 18641)) {
  throw Error('This release requires explicit public mode on the tunnel port');
}
const dir = process.env.DATA_DIR || fileURLToPath(new URL('../data/', import.meta.url));
const matches = new Map();
const sockets = new Map(); // keyed by the player object, never serialized
const pendingClaims = new WeakSet();
const approaches = new WeakMap();
const retention = 24 * 60 * 60_000;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const botNames = ['Ada', 'Bruno', 'Cleo', 'Dev', 'Eve', 'Farah', 'Gus'];

function newCode() {
  let code;
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
  } while (matches.has(code));
  return code;
}

// Same-directory rename leaves either the old checkpoint or the complete new
// one after a crash. Never persist transient events for replay on reconnect.
function save(match, now) {
  const path = join(dir, `${match.code}.json`);
  match.savedAt = now;
  writeFileSync(`${path}.tmp`, JSON.stringify({ ...match, events: [] }), { mode: 0o600 });
  renameSync(`${path}.tmp`, path);
}

function broadcast(match, now) {
  const events = match.events.splice(0);
  const frames = [];
  const parts = { compact: '{"sameItems":true}' };
  for (const p of match.players) {
    if (p.bot) recordBot(p, events, now);
    const ws = sockets.get(p);
    if (ws?.readyState !== WebSocket.OPEN) continue;
    if (ws.bufferedAmount > 512 * 1024) ws.terminate();
    else {
      // Compare only with the baseline sent on this ordered socket. A late
      // joiner or reconnect must not inherit another player's item state.
      let key = ws.castSize;
      if (ws.reuseItems) {
        const items = parts[key] ??= snapshotItems(match, key);
        if (ws.lastItems === items) key = 'compact';
        ws.lastItems = items;
      }
      const frame = frames[key] ??= Buffer.from(snapshot(match, now, events, key, parts));
      ws.send(frame, { binary: false });
    }
  }
}

function advanceDeadlines(match, now) {
  if (match.ended) return;
  deadlines(match, now);
  if (match.ended) {
    approaches.delete(match);
    for (const p of match.players) releaseBot(p);
    save(match, now);
    broadcast(match, now);
    rematchStatus(match);
  }
}

// Votes belong to live sockets, not saved scores. Leaving the results or
// refreshing a tab withdraws consent. The entire roster must fit a new room.
function rematchStatus(match) {
  if (!match.minutes || match.players.length < 2 || match.players.length > match.bodies.length) return;
  const peers = match.players.map(p => sockets.get(p));
  const available = peers.every(ws => ws?.readyState === WebSocket.OPEN && ws.canReplay);
  const voters = available ? match.players.filter((_, i) => peers[i].ready).map(p => p.id) : [];
  const votes = voters.length;
  if (votes === peers.length) return peers;
  let problem;
  if (!available && !match.players.some(p => p.bot)) {
    const left = match.players.filter(p => !p.token);
    const absent = left.length ? left : match.players.filter(p => !p.online);
    if (absent.length) {
      const who = absent.length === 1 ? absent[0].name : `${absent.length} players`;
      problem = `${who} ${left.length ? 'left' : 'offline'}`;
    }
  }
  for (const ws of peers) {
    if (ws?.readyState !== WebSocket.OPEN || !ws.canReplay) continue;
    if (!available) ws.ready = false;
    ws.send(JSON.stringify({ type: 'rematch', available, ready: ws.ready, invited: votes > 0, votes, voters, problem }));
  }
}

mkdirSync(dir, { recursive: true, mode: 0o700 });
for (const file of readdirSync(dir)) {
  if (!/^[A-Z2-9]{6}\.json$/.test(file)) continue;
  const match = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  if (`${match.code}.json` !== file) throw new Error(`Mismatched room file ${file}`);
  match.lift ??= newLift();
  initCombat(match);
  // Stand identity, damage, ownership and timers persist. Its appearance is
  // set by this edition's gallery, just like the local and remote rigs.
  for (const body of match.bodies) body.model = STANDS.find(s => s.id === body.id).model;
  const now = Date.now();
  for (const p of match.players) {
    // Older checkpoints predate recoil; never clear a live recovery timer.
    p.recoil ??= 0;
    p.recoilAt ??= 0;
    // Let deadlines check for vacancies before reconnecting displaced bots.
    if (!p.online) continue;
    if (p.assistant) {
      disconnect(match, p, now, true);
      match.shots = match.shots.filter(shot => shot.owner !== p.id);
    } else if (p.bot) connect(p);
    else disconnect(match, p, now);
  }
  deadlines(match, now);
  save(match, now);
  matches.set(match.code, match);
}

// Cloudflare supplies the visitor IP. Never rely on it for authentication or
// let request headers grow an unbounded collection of rate-limit entries.
const budgets = new Map();
let resetAt = Date.now() + 60_000;
const retryAfter = () => Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
function budget(req) {
  const { host } = req.headers;
  if (published ? host !== 'game.storyloop.co.uk' : !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return;
  const ip = req.headers['cf-connecting-ip'];
  return currentBudget(published && isIP(ip) ? ip : req.socket.remoteAddress);
}

function currentBudget(key) {
  if (Date.now() >= resetAt) {
    budgets.clear();
    resetAt = Date.now() + 60_000;
  }
  if (!budgets.has(key)) {
    if (budgets.size >= 2048) return;
    budgets.set(key, { key, http: 240, botUpgrades: 120, upgrades: 48, attempts: 48, creates: 6 });
  }
  return budgets.get(key);
}

function roomLimit(limits) {
  if (!limits) return 'Try again in a minute';
  if (published && --limits.creates < 0) return 'Try again in a minute';
  if (matches.size >= 512 || [...matches.values()].filter(m => !m.ended).length >= 32) return 'Server full';
}

const server = createServer({ headersTimeout: 10000, requestTimeout: 15000 }, (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  const limits = budget(req);
  if (!limits) return res.writeHead(403).end();
  if (published && --limits.http < 0) return res.writeHead(429, { 'Retry-After': retryAfter() }).end();
  return serve(req, res);
});
server.maxConnections = 192;
server.maxRequestsPerSocket = 128;
server.setTimeout(30_000);
const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, maxFragments: 64, maxBufferedChunks: 128 });
server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => socket.destroy());
  const { host, origin } = req.headers;
  const limits = budget(req);
  const deny = () => socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
  if (!limits) return deny();
  const controller = req.url === '/bot' || req.url === '/assistant';
  const pool = controller ? 'botUpgrades' : 'upgrades';
  if (published && --limits[pool] < 0) {
    return socket.end(`HTTP/1.1 429 Too Many Requests\r\nRetry-After: ${retryAfter()}\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  }
  if (wss.clients.size >= 96) return deny();
  const sameOrigin = published ? origin === `https://${host}`
    : origin === undefined || origin === `http://${host}`;
  if (req.url === '/assistant' && origin !== undefined && !sameOrigin) return deny();
  const bot = controller && authorizeBot(req, matches);
  if (!bot && (req.url !== '/ws' || !sameOrigin)) return deny();
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, limits, bot));
});

wss.on('connection', (ws, limits, bot) => {
  let windowStart = Date.now(), received = 0, commands = 0;
  const pending = setTimeout(() => ws.terminate(), 10000);
  ws.alive = true;
  ws.on('pong', () => { if (acceptFrame()) ws.alive = true; });
  ws.on('ping', () => acceptFrame());
  ws.on('error', () => ws.terminate());
  ws.on('close', () => clearTimeout(pending));

  function acceptFrame(command = false) {
    const now = Date.now();
    if (now - windowStart >= 1000) { windowStart = now; received = commands = 0; }
    if (++received > 120 || ws.bufferedAmount > 512 * 1024) ws.terminate();
    if (bot && !command && received - commands > 8) ws.terminate();
    if (bot && command && ++commands > 30) {
      if (commands === 31 && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'error', status: 429, message: 'Too many requests', retryAfter: 1 }));
      }
      return false;
    }
    return ws.readyState === WebSocket.OPEN;
  }

  if (bot) return controlBot(ws, bot, matches, pending, acceptFrame);

  let match, player;
  ws.on('close', () => detach(false));

  function detach(leave) {
    // A replacement socket may have already resumed this character.
    if (!player || sockets.get(player) !== ws) return;
    sockets.delete(player);
    releaseBot(player);
    const now = Date.now();
    disconnect(match, player, now, leave);
    if (leave) player.token = null;
    save(match, now);
    if (match.ended) rematchStatus(match);
    player = match = null;
  }

  ws.enter = (room, seat, now) => {
    clearTimeout(pending);
    match = room;
    player = seat;
    ws.ready = false;
    ws.lastItems = null;
    const previous = sockets.get(player);
    sockets.set(player, ws);
    previous?.close(4001, 'Resumed elsewhere');
    ws.send(JSON.stringify({ type: 'welcome', code: match.code, id: player.id, token: player.token,
      botInvites: botInvites(match, player) }));
    ws.send(snapshot(match, now, [], ws.castSize));
    if (match.ended) rematchStatus(match);
  };

  function error(message) {
    ws.send(JSON.stringify({ type: 'error', message }));
  }

  ws.on('message', (data, binary) => {
    if (!acceptFrame()) return;
    if (binary) return ws.close(1008);
    const now = Date.now();
    let msg;
    try { msg = JSON.parse(data.toString()); }
    catch { return error('Invalid JSON'); }
    if (typeof msg?.type !== 'string') return error('Invalid message');
    if (player && sockets.get(player) !== ws) return;
    if (msg.type === 'inviteAI') {
      return ws.send(JSON.stringify({ type: 'aiInvite', ...inviteAI(match, player, now) }));
    }

    if (player) {
      if (msg.type === 'leave') { detach(true); return ws.close(); }
      advanceDeadlines(match, now);
      if (match.waiting) {
        // No queued movement or claims, even from a client that skips the lobby.
        if (match.ended || msg.type !== 'start' || msg.code !== match.code || player.id !== match.host) return;
        delete match.waiting;
        delete match.host;
        // Someone who left before the game has no score or rematch vote.
        match.players = match.players.filter(p => p.online || p.releaseAt || (p.bot && !p.assistant));
        match.endsAt = now + match.minutes * 60_000;
        save(match, now);
        broadcast(match, now);
        startBots(match);
        return;
      }
      if (match.ended && msg.type === 'rematch' && ws.canReplay && msg.code === match.code) {
        if (ws.ready === (msg.ready === true)) return;
        ws.ready = msg.ready === true;
        const peers = rematchStatus(match);
        if (!peers) return;
        const problem = roomLimit(currentBudget(limits.key));
        if (problem) {
          for (const peer of peers) {
            peer.ready = false;
            peer.send(JSON.stringify({ type: 'rematch', available: false, problem }));
          }
          return;
        }
        const next = createMatch(newCode(), match.minutes, now);
        matches.set(next.code, next);
        for (const p of match.players) {
          sockets.delete(p);
          p.online = false;
          p.token = null;
          connect(addPlayer(next, p.name));
        }
        save(match, now);
        save(next, now);
        peers.forEach((peer, i) => peer.enter(next, next.players[i], now));
        return;
      }
      if (match.ended) return;
      if (msg.type === 'input') input(player, msg, now);
      else {
        const waiting = approaches.get(match);
        waiting?.delete(player);
        const bind = msg.type === 'bind', pickup = msg.type === 'pickup';
        if (act(match, player, msg, now)) {
          save(match, now);
          if (bind || pickup) pendingClaims.add(match);
        } else if ((bind && !player.body || pickup && player.body && !player.reloadAt) &&
                   (player.input.forward || player.input.right || player.input.up)) {
          // The predicted prompt can precede authoritative reach by a few ticks.
          // Never queue an occupied statue or a case that's still restocking.
          const target = (bind ? match.bodies : match.weapons).find(item => item.id === msg.id);
          if (target && target.level === player.level && !target.owner && !target.readyAt) {
            const queue = waiting ?? new Map();
            queue.set(player, { ws, body: player.body, msg, until: now + 75 });
            approaches.set(match, queue);
          }
        }
      }
      return;
    }

    if (published && --limits.attempts < 0) return ws.close(1008);
    let returning;
    const name = typeof msg.name === 'string' ? msg.name.trim().normalize() : '';
    if (msg.type !== 'resume' && !/^[\p{L}\p{M}\p{N} ._'’-]{1,20}$/u.test(name)) return error('Use a name of 1–20 letters or numbers');
    if (msg.type === 'create') {
      if (!Number.isInteger(msg.minutes) || msg.minutes < 1 || msg.minutes > 30) return error('Choose 1–30 minutes');
      if (msg.bots !== undefined && (!Number.isInteger(msg.bots) || msg.bots < 0 || msg.bots > botNames.length)) return error('Choose 0–7 bots');
      if (msg.bots && msg.difficulty !== undefined && !['easy', 'normal', 'hard'].includes(msg.difficulty)) return error('Choose Easy, Normal or Hard');
      const problem = roomLimit(limits);
      if (problem) return error(problem);
      match = createMatch(newCode(), msg.minutes, now, msg.waiting === true);
      if (msg.bots) match.difficulty = msg.difficulty ?? 'easy';
      matches.set(match.code, match);
    } else if (msg.type === 'join' || msg.type === 'resume') {
      match = typeof msg.code === 'string' && matches.get(msg.code.trim().toUpperCase());
      if (!match) return error('Game not found');
      advanceDeadlines(match, now);
      if (msg.type === 'resume') {
        returning = match.players.find(p => p.token && p.token === msg.token);
        if (!returning) return error('Session not found');
      } else if (match.ended) return error('Game over');
      // Bound snapshot size at admission. Even a leaver with zero points
      // needs a final row, and returning players never cost another row.
      else if (match.players.length >= 32) return error('Roster full');
    } else return error('Create or join a game');

    const occupied = match.players.filter(p => p !== returning && (p.online || p.releaseAt));
    if (!match.ended && occupied.length >= match.bodies.length) {
      // The newcomer gets a fresh identity and the bot keeps its points.
      const [bot] = occupied.filter(p => p.bot && p.online).sort(releaseOrder);
      if (!bot || occupied.length > match.bodies.length) return error('Game full');
      releaseBot(bot);
      disconnect(match, bot, now, true);
      match.shots = match.shots.filter(shot => shot.owner !== bot.id);
    }
    player = returning ?? addPlayer(match, name);
    if (msg.type === 'create') {
      for (const bot of botNames.slice(0, msg.bots ?? 0)) connect(addPlayer(match, `${bot} · Bot`, true));
    }
    connect(player);
    save(match, now);
    // An open Greenwich tab still has the original three first-person rigs.
    ws.castSize = msg.castSize === 6 ? 6 : 3;
    // The earlier boolean opt-in did not restore health kits.
    ws.reuseItems = ws.castSize === 6 && msg.reuseItems === 2;
    ws.canReplay = msg.rematch === true;
    ws.quickShots = msg.quickShots === true;
    ws.enter(match, player, now);
  });
});

// Step at a fixed 60 Hz regardless of packet rate. Drop excess debt on a long
// stall; duration and reconnect deadlines always follow the actual clock.
let nextTick = performance.now(), tick = 0;
setInterval(() => {
  const current = performance.now();
  nextTick = Math.max(nextTick, current - 100);
  while (nextTick <= current) {
    nextTick += 1000 / 60;
    tick++;
    const now = Date.now();
    for (const match of matches.values()) {
      if (match.ended) continue;
      advanceDeadlines(match, now);
      if (match.ended) continue;
      if (match.waiting) {
        if (tick % 15 === 0) broadcast(match, now);
        continue;
      }
      const first = match.events.length;
      let changed = step(match, now);
      // No reservation: try in arrival order after movement, with the same range checks.
      const waiting = approaches.get(match);
      if (waiting) {
        for (const [p, { ws, body, msg, until }] of waiting) {
          if (now > until || sockets.get(p) !== ws || p.body !== body) {
            waiting.delete(p);
          } else if (act(match, p, msg, now)) {
            waiting.delete(p);
            pendingClaims.add(match);
            changed = true;
          }
        }
        if (!waiting.size) approaches.delete(match);
      }
      if (changed || now - match.savedAt >= 1000) save(match, now);
      // Share all claims from this tick in one frame, even when the regular update is due.
      if (pendingClaims.delete(match) || tick % 4 === 0) {
        broadcast(match, now);
        continue;
      }
      // Confirm accepted shots to their owners between regular room updates.
      // Leave the ordered event stream intact for every client, including older tabs.
      for (let i = first; i < match.events.length; i++) {
        const shot = match.events[i];
        if (shot.type !== 'fire') continue;
        const p = match.players.find(p => p.id === shot.owner);
        const ws = sockets.get(p);
        if (!ws?.quickShots || ws.readyState !== WebSocket.OPEN || ws.bufferedAmount || p.weapon !== shot.weapon) continue;
        const { mag, recoil, recoilAt, fireAt } = p;
        ws.send(JSON.stringify({ type: 'shot', shot, feedback: { mag, recoil, recoilAt, fireAt } }));
      }
    }
  }
}, 8);

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate();
    else { ws.alive = false; ws.ping(); }
  }
  for (const [code, match] of matches) {
    if (!match.ended || Date.now() < match.endsAt + retention) continue;
    for (const p of match.players) {
      const ws = sockets.get(p);
      sockets.delete(p);
      ws?.terminate();
    }
    matches.delete(code);
    unlinkSync(join(dir, `${code}.json`));
  }
}, 10_000);

for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
  const now = Date.now();
  for (const match of matches.values()) {
    if (match.ended) continue;
    for (const p of match.players) if (p.online && !p.bot) disconnect(match, p, now);
    deadlines(match, now);
    save(match, now);
  }
  process.exit(0);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Sentinel PvP listening on http://127.0.0.1:${server.address().port}`);
});
