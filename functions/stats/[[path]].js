// /stats: Sam's private analytics page, like HabiTap's. Locked unless the STATS_KEY secret is set on the
// Pages project; open it once as /stats?key=<STATS_KEY> and a cookie keeps you signed in for a year.
import { handleStats } from '../../server/stats.js';

const hidden = (msg = 'Not found') => new Response(msg, { status: 404, headers: { 'cache-control': 'no-store' } });

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const key = (env.STATS_KEY || '').trim();
  // says which step is missing, so setup problems are easy to spot (the page itself stays hidden)
  if (!key) return hidden('Stats are off: no STATS_KEY secret on this Pages project.');
  const given = url.searchParams.get('key');
  if (given !== null) {
    if (given.trim() !== key) return hidden('Wrong key.');
    return new Response(null, { status: 302, headers: { location: '/stats', 'set-cookie': `ss=${encodeURIComponent(key)}; Path=/stats; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`, 'cache-control': 'no-store' } });
  }
  const cookie = (request.headers.get('cookie') || '').match(/(?:^|;\s*)ss=([^;]+)/);
  if (!cookie || decodeURIComponent(cookie[1]).trim() !== key) return hidden();
  const res = await handleStats(request, env, url);
  const out = new Response(res.body, res);
  // no-transform keeps Cloudflare's Web Analytics script off the private page, so it doesn't count as a visit
  out.headers.set('cache-control', 'no-store, no-transform');
  out.headers.set('x-robots-tag', 'noindex, nofollow');
  return out;
}
