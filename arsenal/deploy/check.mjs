// Non-mutating origin checks. Never send a player token or create a public room.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { get } from 'node:http';
import WebSocket from 'ws';

const game = 'game.storyloop.co.uk';
const loopback = `127.0.0.1:${Number(process.argv[2] || 18641)}`;
const assets = ['/', '/index.html', '/ai', '/llms.txt', '/play.mjs', '/game.css', '/three.min.js', '/game.mjs', '/world.mjs', '/arms.mjs', '/sound.mjs', '/blockers.json', '/icon.svg'];
const denied = ['/ws', '/bot', '/data/', '/data-public/', '/server/index.mjs', '/origin.env', '/check.mjs', '/game.mjs.gz', '/package.json', '/rooms', '/.env', '/bot-keys.json'];
for (const host of [loopback, 'b.game.storyloop.co.uk', game]) {
  for (const path of [...assets, ...denied]) {
    const [res] = await once(get({ hostname: '127.0.0.1', port: loopback.split(':')[1], path,
      headers: { Host: host }, signal: AbortSignal.timeout(5000) }), 'response');
    const expected = host !== game ? 403 : assets.includes(path) ? 200 : 404;
    assert.equal(res.statusCode, expected, `${host}${path}: HTTP ${res.statusCode}`);
    const data = [];
    for await (const chunk of res) data.push(chunk);
    if (expected === 200) {
      const asset = path === '/' ? '/index.html' : path === '/ai' ? '/ai.html' : path;
      assert.ok(Buffer.concat(data).equals(await readFile(new URL('./public' + asset, import.meta.url))), asset);
    }
  }
}
for (const [host, origin, path, expected] of [
  [loopback, `https://${game}`, '/ws', 403], [game, undefined, '/ws', 403],
  [game, 'https://b.game.storyloop.co.uk', '/ws', 403], [game, `http://${game}`, '/ws', 403],
  [game, 'https://b-game-origin.storyloop.co.uk', '/ws', 403],
  [game, 'https://b-game-origin.storyloop.co.uk', '/assistant', 403],
  [game, `https://${game}`, '/assistant', 101], [game, undefined, '/assistant', 101],
  [game, undefined, '/bot', 403],
  [game, `https://${game}`, '/other', 403], [game, `https://${game}`, '/ws', 101],
]) {
  const ws = new WebSocket(`ws://${loopback}${path}`, { headers: { Host: host }, origin, handshakeTimeout: 5000 });
  const status = await new Promise((resolve, reject) => {
    ws.once('error', reject);
    ws.once('open', () => { ws.close(); resolve(101); });
    ws.once('unexpected-response', (_, res) => { res.destroy(); resolve(res.statusCode); });
  });
  assert.equal(status, expected);
}
console.log('PASS: identical assets, isolated origin, unauthenticated bot denied, same-origin player accepted');
