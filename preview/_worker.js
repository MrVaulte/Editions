// Cloudflare Pages advanced mode. A shared, low-entropy beta code, not user authentication.
// The static fallback is the locked page. Only a valid POST returns the app document.
const verifier = 'ed1621d2f799636083e087d6a90f2de7abe67600f5b6d789e635501bbf2113ca';
const encoder = new TextEncoder();
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}

async function screen(env, url, status = 200, message = '') {
  const source = new URL(status === 200 ? '/app-shell' : '/', url);
  const asset = await env.ASSETS.fetch(new Request(source));
  if (asset.status !== 200) return new Response('Editions is temporarily unavailable.', {status:503});
  const html = await asset.text();
  const headers = {
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'private, no-store',
    'Referrer-Policy':'same-origin',
    'X-Robots-Tag':'noindex, nofollow'
  };
  if (status === 429) headers['Retry-After'] = '60';
  return new Response(message ? html.replace('<!--feedback-->', message) : html, {status, headers});
}

async function check(request, env, ctx) {
  const url = new URL(request.url);
  if (request.headers.get('Origin') && request.headers.get('Origin') !== url.origin)
    return new Response('Forbidden', {status:403});
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded') ||
      Number(request.headers.get('Content-Length')) > 64)
    return new Response('Invalid submission', {status:400});

  // Best-effort cooldown per edge location. Neither codes nor raw IPs are cached.
  const key = new URL('/_beta_attempts/' + await digest(request.headers.get('CF-Connecting-IP') || 'local'), url);
  const cache = caches.default;
  const previous = await cache.match(key.href);
  const failures = previous ? Number(await previous.text()) : 0;
  if (failures >= 6) return screen(env, url, 429, 'Too many attempts. Try again in a minute.');
  const code = new URLSearchParams(await request.text()).get('code') || '';
  if (/^[0-9]{4}$/.test(code) && await digest('editions:beta:v1:' + code) === verifier) {
    if (failures) ctx.waitUntil(cache.delete(key.href));
    return screen(env, url);
  }
  ctx.waitUntil(cache.put(key.href, new Response(String(failures + 1), {
    headers:{'Cache-Control':'public, max-age=60'}
  })));
  return screen(env, url, 403, 'Incorrect code. Try again.');
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/') return check(request, env, ctx);
    if (!['GET','HEAD'].includes(request.method)) return new Response(null, {status:405});
    if (url.pathname.startsWith('/_beta_attempts/') || url.pathname === '/_worker.js')
      return new Response(null, {status:404});
    if (/\.(css|js|json|png|txt)$/i.test(url.pathname)) {
      const file = await env.ASSETS.fetch(request);
      if (!file.headers.get('Content-Type')?.includes('text/html')) return file;
    }
    if (url.pathname !== '/') {
      url.pathname = '/';
      return Response.redirect(url.href, 302);
    }
    const asset = await env.ASSETS.fetch(new Request(new URL('/', url)));
    return new Response(request.method === 'HEAD' ? null : asset.body, {
      status:asset.status,
      headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}
    });
  }
};
