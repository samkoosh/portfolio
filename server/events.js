// POST /e: the site's analytics events (sent by src/track.js), modelled on HabiTap's.
// Only the events and fields listed here are kept, each with its type (n number, b true/false,
// s short text); anything else is dropped. The browser sends them with navigator.sendBeacon, so
// the reply body is never read.
const FIELDS = {
  // one per page load: the visitor's local day numbers, so the stats can count new and returning visitors
  visit: { path: 's', first: 'n', prev: 'n', day: 'n', fresh: 'b', ref: 's' },
  // every page shown, on load and on each move between pages
  view: { path: 's' },
  // a link that leaves the site
  outbound: { url: 's', from: 's' },
  // the 3D man tossed into a spin: the trick and how many turns
  spin: { trick: 's', turns: 'n' },
  // the circle tapped: the figure becomes SAM, the laundry, or the man again
  tap: { to: 's' },
};
const HOSTS = new Set(['samkushell.com', 'www.samkushell.com']);
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|python|curl|wget/i;
const ok = () => new Response(null, { status: 204 });
const TYPE = { n: (v) => typeof v === 'number' && isFinite(v), b: (v) => typeof v === 'boolean', s: (v) => typeof v === 'string' };
const deviceOf = (ua) => (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'phone' : 'desktop');

export async function logEvent(request, env) {
  if (request.method !== 'POST' || !env.DB) return ok();
  // only the public site counts (the preview shares the project), and only from its own pages
  if (!HOSTS.has(new URL(request.url).hostname)) return ok();
  const origin = request.headers.get('origin');
  try { if (origin && !HOSTS.has(new URL(origin).hostname)) return ok(); } catch { return ok(); }
  const ua = request.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua) || +request.headers.get('content-length') > 2000) return ok();
  let e;
  try { const t = await request.text(); if (t.length > 2000) return ok(); e = JSON.parse(t); } catch { return ok(); }
  const spec = e && Object.hasOwn(FIELDS, e.n) && FIELDS[e.n];
  if (!spec) return ok();
  const p = {};
  for (const [k, t] of Object.entries(spec)) { const v = e.p && e.p[k]; if (TYPE[t](v)) p[k] = t === 's' ? v.slice(0, 80) : v; }
  const now = Date.now(), today = Math.floor(now / 864e5);
  // a visit from a device whose clock is off by more than a day would skew new/returning
  if (e.n === 'visit' && !(Math.abs(p.day - today) <= 1)) return ok();
  let ref = null;
  if (p.ref) { try { ref = new URL(p.ref).hostname.replace(/^www\./, ''); } catch {} }
  delete p.ref;
  const path = typeof p.path === 'string' ? p.path : null;
  delete p.path;
  await env.DB.prepare('INSERT INTO events (ts, day, name, path, country, device, ref, props) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(now, today, e.n, path, (request.cf && request.cf.country) || null, deviceOf(ua), ref && !HOSTS.has(ref) && ref !== 'samkushell.com' ? ref : null, JSON.stringify(p))
    .run().catch(() => {});
  return ok();
}
