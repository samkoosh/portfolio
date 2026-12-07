// Private stats for samkushell.com, like HabiTap's /stats (reached only through functions/stats, which
// handles the key and cache headers).
//   GET /stats                 the page (server/stats-page.js)
//   GET /stats/data?days=30    numbers for the last N server days (max 365)
import page from './stats-page.js';

const json = (v, status = 200) => Response.json(v, { status });
const P = (k) => `json_extract(props,'$.${k}')`;
const FRESH = `name='visit' AND ${P('fresh')}=1`;

export async function handleStats(request, env, url) {
  if (request.method !== 'GET') return json({ error: 'not found' }, 404);
  if (url.pathname === '/stats' || url.pathname === '/stats/') return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  if (!env.DB) return json({ error: 'no database: bind a D1 database as DB on the Pages project' }, 500);
  if (url.pathname === '/stats/data') return json(await data(env, url));
  return json({ error: 'not found' }, 404);
}

const all = (env, sql, ...args) => env.DB.prepare(sql).bind(...args).all().then((r) => r.results || []);

async function data(env, url) {
  const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get('days')) || 30));
  const today = Math.floor(Date.now() / 864e5), from = today - days + 1;
  const [daily, uniq, ...lists] = await Promise.all([
    // per server day: visitors (first load of their day), new ones among them, and pages viewed
    all(env, `SELECT day,
        SUM(${FRESH}) visitors,
        SUM(${FRESH} AND ${P('first')}=${P('day')}) new,
        SUM(name='view') views
      FROM events WHERE day>=? GROUP BY day ORDER BY day`, from),
    // unique devices in the window: each counts on its first visit inside it (client days from..today+1;
    // ingest drops visit days more than a day off the server's, so the window edges are safe)
    all(env, `SELECT SUM(${P('prev')} IS NULL OR ${P('prev')}<?1) uniques, SUM(${P('first')}=${P('day')}) new FROM events
      WHERE name='visit' AND day>=?1-1 AND ${P('fresh')}=1 AND ${P('day')} BETWEEN ?1 AND ?2+1`, from, today),
    // the lists, one query each (D1 caps how many SELECTs one compound query can join)
    ...Object.entries({
      pages: `SELECT path k, COUNT(*) n FROM events WHERE name='view' AND day>=? GROUP BY 1`,
      landing: `SELECT path k, COUNT(*) n FROM events WHERE ${FRESH} AND day>=? GROUP BY 1`,
      refs: `SELECT ref k, COUNT(*) n FROM events WHERE ${FRESH} AND day>=? AND ref IS NOT NULL GROUP BY 1`,
      countries: `SELECT IFNULL(country,'?') k, COUNT(*) n FROM events WHERE ${FRESH} AND day>=? GROUP BY 1`,
      devices: `SELECT IFNULL(device,'?') k, COUNT(*) n FROM events WHERE ${FRESH} AND day>=? GROUP BY 1`,
      outbound: `SELECT ${P('url')} k, COUNT(*) n FROM events WHERE name='outbound' AND day>=? GROUP BY 1`,
      spins: `SELECT ${P('trick')} || ' · best ×' || MAX(${P('turns')}) k, COUNT(*) n FROM events WHERE name='spin' AND day>=? GROUP BY ${P('trick')}`,
      taps: `SELECT ${P('to')} k, COUNT(*) n FROM events WHERE name='tap' AND day>=? GROUP BY 1`,
    }).map(([kind, sql]) => all(env, sql + ' ORDER BY n DESC LIMIT 25', from).then((rows) => [kind, rows.map((r) => [r.k, r.n])])),
  ]);
  const u = uniq[0] || {};
  return {
    days, from, today, daily,
    uniques: { total: u.uniques || 0, new: u.new || 0, returning: (u.uniques || 0) - (u.new || 0) },
    views: daily.reduce((s, d) => s + d.views, 0),
    ...Object.fromEntries(lists),
  };
}
