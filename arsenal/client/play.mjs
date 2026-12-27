import WebSocket from 'ws';
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';

// Run in a fresh, private directory. Never print a pass or host key.
const check = process.argv[2] === '--check';
if (process.argv.length > 2 && !check && process.argv[2] !== '--support') {
  console.error('Usage: node play.mjs [--check | --support NAME]');
  process.exit(1);
}
let seat,pass;
try {
  if (check) {
    // Probe only the upgrade. Do not touch credentials or an existing session.
    process.exitCode = 1;
  } else if (existsSync('pass.txt')) {
    pass = readFileSync('pass.txt', 'utf8').trim().replace(/^https?:\/\/[^/]+\/ai#join=/, '');
    if (!/^[\w-]{32}$/.test(pass)) throw Error();
  } else {
    seat = JSON.parse(readFileSync('seat.json', 'utf8'));
    if (!/^seat:[A-HJ-NP-Z2-9]{6}:\d+$/.test(seat.id) || seat.id.split(':')[1] !== seat.code ||
        typeof seat.key !== 'string' || !/^[\w-]{43}$/.test(seat.key)) throw Error();
  }
} catch {
  console.error('Save the Invite AI link in pass.txt or use the host’s private seat.json file.');
  process.exit(1);
}
if (!check) rmSync('state.json', { force: true });
const ws = new WebSocket('wss://game.storyloop.co.uk' + (check || pass ? '/assistant' : '/bot'), {
  headers: seat ? { 'X-Bot-Id': seat.id, Authorization: `Bearer ${seat.key}` } : {}, handshakeTimeout: 10000
});
const send = msg => ws.send(JSON.stringify(msg));
let resumeAt = 0, playing = false, lobbyStatus, lastJump;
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
  send(pass ? { type: 'join', pass } : { type: 'join', code: seat.code });
});
ws.on('message', raw => {
  if (check || ws.readyState !== WebSocket.OPEN) return;
  const frame = JSON.parse(raw);
  if (frame.status === 429) {
    resumeAt = Date.now() + frame.retryAfter * 1000;
    return console.log('Paused for', frame.retryAfter, 'seconds');
  }
  if (frame.type !== 'state') return console.log('Wait for a fresh offer');
  const { seq, observation } = frame;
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
  if (!playing) {
    playing = true;
    console.log(`Playing as #${observation.self}. Read state.json and write a choice to order.txt.`);
    if (process.argv[2] === '--support') {
      const name = process.argv[3]?.trim().normalize();
      const humans = observation.room.players.filter(p => p.online && !p.bot && p.name === name);
      if (humans.length !== 1) return console.log('No unique teammate on this floor. Check the name and meeting floor.');
      const choice = `support:${humans[0].id}`;
      if (observation.choices.includes(choice)) return send({ type: 'choose', seq, choice });
    }
  }
  if (Date.now() < resumeAt || !existsSync('order.txt')) return;
  const choice = readFileSync('order.txt', 'utf8').trim();
  if (!observation.choices.includes(choice)) return;
  if (choice === 'jump') {
    const stamp = statSync('order.txt').mtimeMs;
    if (stamp === lastJump) return;
    lastJump = stamp;
  }
  send({ type: 'choose', seq, choice });
});
ws.on('error', () => console.error('Check the connection and invitation'));
ws.on('close', status => {
  if (check) return;
  rmSync('state.json', { force: true });
  console.log('Disconnected', status);
  if (pass) console.log('To join again, ask for a fresh Invite AI link.');
  if (status !== 1000) process.exitCode = 1;
});
