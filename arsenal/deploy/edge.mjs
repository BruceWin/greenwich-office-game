const game = 'https://b.game.storyloop.co.uk';
const asset = /^\/(?:index\.html|(?:assets\/[a-f0-9]{24}\/)?(?:game\.css|icon\.svg|three\.min\.js|blockers\.json|(?:game|world|arms|sound)\.m?js))?$/;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.origin !== game || url.username || url.password) return new Response(null, { status: 403 });
    const headers = new Headers(request.headers);
    const upgrade = headers.get('Upgrade');
    const bot = url.pathname === '/bot';
    if (upgrade !== null) {
      if (request.method !== 'GET' || upgrade.toLowerCase() !== 'websocket' || url.search ||
          (!bot && url.pathname !== '/ws' && url.pathname !== '/assistant')) return new Response(null, { status: 403 });
    } else if ((!asset.test(url.pathname) && !['/llms.txt', '/play.mjs', '/ai'].includes(url.pathname)) || !['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 404 });
    }

    // Route by the tunnel hostname. Only its isolated ingress rule rewrites Host to the game.
    url.hostname = 'b-game-origin.storyloop.co.uk';
    headers.delete('Host');
    headers.delete('Cookie');
    if (!bot) {
      headers.delete('Authorization');
      headers.delete('X-Bot-Id');
    }
    try {
      // The origin checks Origin and bot credentials. Return the live upgrade untouched.
      const response = await fetch(url, { method: request.method, headers, redirect: 'manual' });
      if (response.status < 300 || response.status === 304 || response.status >= 400) return response;
    } catch {
      // Never echo or log upstream details.
    }
    return new Response(null, { status: 502 });
  },
};
