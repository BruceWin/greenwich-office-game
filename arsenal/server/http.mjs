import { createHash } from 'node:crypto';
import { constants, readFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

const javascript = 'text/javascript; charset=utf-8';
const assets = new Map([
  ['/index.html', 'text/html; charset=utf-8'],
  ['/three.min.js', javascript], ['/game.mjs', javascript],
  ['/world.mjs', javascript], ['/arms.mjs', javascript], ['/sound.mjs', javascript],
  ['/game.css', 'text/css; charset=utf-8'], ['/icon.svg', 'image/svg+xml'],
  ['/blockers.json', 'application/json'],
]);

// Refuse stale release URLs rather than serving today's bytes under yesterday's key.
const files = [...assets.keys()].filter(path => path !== '/index.html').sort();
const digest = createHash('sha256');
const immutable = new Map();
const aliases = new Map();
for (const path of files) {
  const bytes = readFileSync(new URL(`../public${path}`, import.meta.url), { flag: constants.O_RDONLY | constants.O_NOFOLLOW });
  const hash = createHash('sha256').update(bytes).digest();
  digest.update(hash);
  const alias = path.replace(/\.mjs$/, '.js');
  aliases.set(alias, path);
  if (path === '/sound.mjs' || path === '/three.min.js') {
    immutable.set(`/assets/${hash.toString('hex').slice(0, 24)}${alias}`, path);
  }
}
const prefix = `/assets/${digest.digest('hex').slice(0, 24)}`;
for (const [alias, path] of aliases) immutable.set(prefix + alias, path);
// The public protocol guide is independent of the browser asset hash.
assets.set('/llms.txt', 'text/plain; charset=utf-8');
assets.set('/play.mjs', javascript);
assets.set('/ai.html', 'text/html; charset=utf-8');
aliases.set('/ai', '/ai.html');

function acceptsGzip(header = '') {
  let wildcard = false;
  for (const item of header.toLowerCase().split(',')) {
    const [name, weight = '1'] = item.trim().split(/\s*;\s*q\s*=\s*/);
    if (name === 'gzip') return Number(weight) > 0;
    if (name === '*') wildcard = Number(weight) > 0;
  }
  return wildcard;
}

export async function serve(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
  const path = req.url.split('?', 1)[0];
  const versioned = immutable.get(path);
  const asset = versioned ?? (path === '/' ? '/index.html' : aliases.get(path) ?? path);
  if (!assets.has(asset)) return res.writeHead(404).end();

  const variants = acceptsGzip(req.headers['accept-encoding']) ? ['.gz', ''] : [''];
  for (const suffix of variants) {
    let file;
    try {
      file = await open(new URL(`../public${asset}${suffix}`, import.meta.url), constants.O_RDONLY | constants.O_NOFOLLOW);
      const stat = await file.stat();
      if (!stat.isFile()) continue;
      if (versioned) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (suffix) res.setHeader('Content-Encoding', 'gzip');
      res.writeHead(200, {
        'Content-Type': assets.get(asset), 'Content-Length': stat.size,
        'X-Content-Type-Options': 'nosniff', 'Vary': 'Accept-Encoding',
      });
      if (req.method === 'HEAD') return res.end();
      await pipeline(file.createReadStream(), res);
      return;
    } catch (error) {
      if (res.headersSent) return res.destroy();
      if (!['ENOENT', 'ELOOP'].includes(error.code)) return res.writeHead(500).end();
    } finally {
      await file?.close();
    }
  }
  res.writeHead(404).end();
}
