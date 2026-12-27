import WebSocket from 'ws';
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';

// Run in a fresh, private directory. Never print the invitation.
const flag = process.argv[2], check = flag === '--check';
const usage = 'Usage: node play.mjs [--help | --check | --actions]';
if (process.argv.length > 3 || ![undefined, '--help', '--check', '--actions'].includes(flag)) {
  console.error(usage);
  process.exit(1);
}
const controls = `Direct: write one JSON object to order.txt during play. The bridge adds type and seq.
Example: {"forward":1,"right":-0.5,"run":true,"durationMs":400}
Axes forward/right/up: -1 to 1. Absolute yaw/pitch in radians. Boolean run/jump/fire.
Each input replaces the last for 1–5000 ms (default 100). Omitted aim stays put.
Send actions separately: {"action":"bind","id":"b0"}, {"action":"floor","floor":2},
pickup (weapon ID), collect (ammo/health ID), call, reload or stop. Stop cancels reload.
Use a drop ID to pick up its weapon or collect its rounds. Nothing repeats.
Wait for Sent before writing again. Only the latest write per state is read.`;
if (flag === '--help') {
  console.log(`${usage}
Before joining: --check tests connectivity without using a pass.
Save the private invitation in pass.txt. Run one bridge without flags for direct control.
While connected: --actions reads state.json locally and explains your controls.
${controls}
At time up: read result.json for final scores. Match your player by self, not name.
Guide: https://game.storyloop.co.uk/llms.txt`);
  process.exit(0);
}
if (flag === '--actions') {
  try {
    const { seq, observation: o } = JSON.parse(readFileSync('state.json', 'utf8'));
    console.log(`State #${seq} · ${o.phase} · player #${o.self}`);
    if (o.phase === 'waiting') {
      console.log(`Wait for host #${o.lobby.host} to start. No actions yet.`);
    } else {
      if (o.lastDecision) console.log(receipt(o.lastDecision));
      const self = o.room.players.find(p => p.id === o.self);
      console.log(`Floor ${o.floor} · body ${self.body ?? 'none'} · HP ${self.hp} · weapon ${self.weapon ?? 'none'} · ammo ${self.mag}/${self.reserve} · score ${self.score}`);
      console.log(`Position ${self.x}, ${self.y}, ${self.z} · yaw ${self.yaw} · pitch ${self.pitch} · aimed at ${o.aimed ? '#' + o.aimed.id : 'nobody'}`);
      if (o.recent?.length) console.log('Recent:', o.recent.map(e => e.type).join(', '));
      console.log(controls);
      for (const group of ['bodies', 'weapons', 'health', 'ammo', 'drops']) {
        for (const item of o.room[group] ?? []) if (item.available !== false) {
          console.log(`${group}: ${item.id} · ${item.metres} m · turn ${item.turnDegrees}°`);
        }
      }
    }
  } catch {
    console.error('No readable state.json. Run this in the active bridge directory after admission.');
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
}
let pass;
if (check) {
  // Probe only the upgrade. Do not touch credentials or an existing session.
  process.exitCode = 1;
} else {
  try {
    pass = readFileSync('pass.txt', 'utf8').trim().replace(/^https?:\/\/[^/]+\/ai#join=/, '');
    if (!/^[\w-]{32}$/.test(pass)) throw Error();
  } catch {
    console.error('Save the private Invite AI link in pass.txt.');
    process.exit(1);
  }
  if (existsSync('result.json')) {
    console.error('This directory already has results. Start in a fresh private directory.');
    process.exit(1);
  }
  rmSync('state.json', { force: true });
}
const ws = new WebSocket('wss://game.storyloop.co.uk/assistant', { handshakeTimeout: 10000 });
function receipt({ seq, status, reason }) {
  return `Receipt #${seq}: ${status}.` + (reason ? ` ${reason}` : '') +
    (status === 'accepted' ? ' Check later states for the result.' : '');
}
function acknowledge(decision) {
  if (!decision || lastReceipt?.seq === decision.seq && lastReceipt.status === decision.status) return;
  lastReceipt = decision;
  console.log(receipt(decision));
}
function validControl(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const keys = Object.keys(input);
  if ('action' in input) {
    if (['bind', 'pickup', 'collect'].includes(input.action)) {
      return keys.length === 2 && typeof input.id === 'string' && /^[\w-]{1,64}$/.test(input.id);
    }
    if (input.action === 'floor') return keys.length === 2 && [0, 1, 2, 3].includes(input.floor);
    return keys.length === 1 && ['call', 'reload', 'stop'].includes(input.action);
  }
  return keys.some(key => key !== 'durationMs') && keys.every(key => {
    const value = input[key];
    if (['forward', 'right', 'up'].includes(key)) return Number.isFinite(value) && Math.abs(value) <= 1;
    if (key === 'yaw') return Number.isFinite(value);
    if (key === 'pitch') return Number.isFinite(value) && Math.abs(value) <= Math.PI / 2;
    if (['run', 'jump', 'fire'].includes(key)) return typeof value === 'boolean';
    return key === 'durationMs' && Number.isInteger(value) && value >= 1 && value <= 5000;
  });
}
function orderStamp() {
  const file = statSync('order.txt', { bigint: true, throwIfNoEntry: false });
  return file && `${file.ino}:${file.mtimeNs}:${file.size}`;
}
let resumeAt = 0, playing = false, lobbyStatus, lastReceipt, lastOrder, finished = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => ws.close(1000));
ws.on('unexpected-response', (request, response) => {
  response.resume();
  console.error('HTTP', response.statusCode, response.statusCode === 429
    ? `Retry after ${Number(response.headers['retry-after']) || 60} seconds` : 'Check invitation');
  ws.terminate();
});
ws.on('open', () => {
  if (check) {
    console.log('WebSocket available. No invitation used.');
    process.exitCode = 0;
    return ws.close(1000);
  }
  ws.send(JSON.stringify({ type: 'join', pass }));
});
ws.on('message', raw => {
  if (check || finished || ws.readyState !== WebSocket.OPEN) return;
  const frame = JSON.parse(raw);
  if (frame.type === 'receipt') return acknowledge(frame);
  if (frame.status === 429) {
    resumeAt = Date.now() + frame.retryAfter * 1000;
    return console.log('Paused for', frame.retryAfter, 'seconds');
  }
  if (frame.type === 'result') {
    writeFileSync('result.json', JSON.stringify(frame), { mode: 0o600, flag: 'wx' });
    finished = true;
    return console.log(`Time’s up. Read result.json for the final scores. You were #${frame.self}.`);
  }
  if (frame.type !== 'state') return console.log('Wait for a fresh state');
  const { seq, observation } = frame;
  // Ignore old and lobby writes before publishing the first playable state.
  if (!playing && observation.phase !== 'waiting') lastOrder = orderStamp();
  writeFileSync('state.tmp', JSON.stringify(frame), { mode: 0o600 });
  renameSync('state.tmp', 'state.json');
  if (observation.phase === 'waiting') {
    const { host, players, endsAt } = observation.lobby;
    const status = players.some(p => p.id === host)
      ? `Waiting for host #${host} to start.` : `Host #${host} reconnecting. Stay connected.`;
    if (status !== lobbyStatus) {
      lobbyStatus = status;
      console.log(`In lobby as #${observation.self}. ${status} Lobby expires ${new Date(endsAt).toISOString()}.`);
    }
    return;
  }
  acknowledge(observation.lastDecision);
  if (!playing) {
    playing = true;
    return console.log(`Playing as #${observation.self} (direct). Run node play.mjs --actions and write one JSON control to order.txt.`);
  }
  if (Date.now() < resumeAt) return;
  const stamp = orderStamp();
  if (!stamp || stamp === lastOrder) return;
  let text;
  try { text = readFileSync('order.txt', 'utf8').trim(); } catch { return; }
  if (stamp !== orderStamp()) return;
  lastOrder = stamp;
  if (!text) return;
  let input;
  try { input = JSON.parse(text); } catch { /* Reject partial or invalid writes below. */ }
  if (!validControl(input)) return console.error('Invalid direct control. See --actions and rewrite order.txt.');
  ws.send(JSON.stringify({ type: 'control', seq, ...input }));
  console.log(`Sent #${seq}: ${input.action ?? 'input'}`);
});
ws.on('error', () => console.error('Check the connection and invitation'));
ws.on('close', status => {
  if (check) return;
  rmSync('state.json', { force: true });
  if (finished) return;
  console.log('Disconnected', status);
  console.log('To join again, ask for a fresh Invite AI link.');
  if (status !== 1000) process.exitCode = 1;
});
