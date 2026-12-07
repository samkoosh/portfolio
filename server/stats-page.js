// The private /stats page (served by server/stats.js). Black and white, like the site; works on a phone.
export default `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>samkushell.com stats</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
:root{--ink:#000;--soft:#666;--line:#ddd;--paper:#fff}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Helvetica,Arial,sans-serif}
main{max-width:980px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}
h1{margin:0;font-size:22px;font-weight:400;letter-spacing:.04em}
h2{margin:0 0 8px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.seg{display:flex;border:1px solid var(--ink)}
.seg button{border:0;background:none;color:var(--ink);font:inherit;font-size:14px;padding:8px 14px;min-height:40px;cursor:pointer}
.seg button+button{border-left:1px solid var(--ink)}
.seg button.on{background:var(--ink);color:var(--paper)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:24px}
.kpi{border:1px solid var(--ink);padding:10px 12px}
.kpi b{display:block;font-size:28px;font-weight:400;font-variant-numeric:tabular-nums}
.kpi span{font-size:13px;color:var(--soft)}
section{margin-bottom:24px}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}
.chart{display:flex;align-items:flex-end;gap:2px;height:140px;border-bottom:1px solid var(--ink)}
.chart div{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;min-width:0}
.chart i{display:block;background:var(--ink)}.chart i.new{background:#999}
.hx{display:flex;justify-content:space-between;font-size:12px;color:var(--soft);margin-top:4px}
.legend{font-size:12px;color:var(--soft);margin-top:6px}.legend i{display:inline-block;width:10px;height:10px;margin:0 4px -1px 0;background:var(--ink)}.legend i.new{background:#999;margin-left:12px}
.list{list-style:none;margin:0;padding:0;font-size:14px}
.list li{display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}
.list li span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.empty{color:var(--soft);font-size:13px;padding:6px 0}
#err{color:var(--soft)}
</style>
</head>
<body>
<main>
<header><h1>samkushell.com stats</h1><div class="seg" id="range"><button data-d="1">Today</button><button data-d="7">7 days</button><button data-d="30" class="on">30 days</button><button data-d="365">Year</button></div></header>
<p id="err"></p>
<div class="grid" id="kpis"></div>
<section><h2>Visitors per day</h2><div class="chart" id="chart"></div><div class="hx" id="hx"></div><div class="legend"><i></i>returning<i class="new"></i>new</div></section>
<div class="cols">
<section><h2>Pages viewed</h2><ul class="list" id="pages"></ul></section>
<section><h2>Landed on</h2><ul class="list" id="landing"></ul></section>
<section><h2>Came from</h2><ul class="list" id="refs"></ul></section>
<section><h2>Links clicked out</h2><ul class="list" id="outbound"></ul></section>
<section><h2>Countries</h2><ul class="list" id="countries"></ul></section>
<section><h2>Devices</h2><ul class="list" id="devices"></ul></section>
<section><h2>Spins</h2><ul class="list" id="spins"></ul></section>
<section><h2>Circle taps</h2><ul class="list" id="taps"></ul></section>
</div>
</main>
<script>
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmtDay = (d) => new Date(d * 864e5).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
function list(id, rows) {
  $(id).innerHTML = rows.length ? rows.map(([k, n]) => '<li><span>' + esc(k) + '</span><span>' + n + '</span></li>').join('') : '<li class="empty">Nothing yet</li>';
}
async function load(days) {
  for (const b of $('range').children) b.classList.toggle('on', +b.dataset.d === days);
  let d;
  try { const r = await fetch('/stats/data?days=' + days); d = await r.json(); if (!r.ok) throw new Error(d.error || r.status); $('err').textContent = ''; }
  catch (e) { $('err').textContent = 'Could not load: ' + e.message; return; }
  const kp = [['Visitors', d.uniques.total], ['New', d.uniques.new], ['Returning', d.uniques.returning], ['Page views', d.views], ['Links out', d.outbound.reduce((s, r) => s + r[1], 0)], ['Spins', d.spins.reduce((s, r) => s + r[1], 0)]];
  $('kpis').innerHTML = kp.map(([k, v]) => '<div class="kpi"><b>' + v + '</b><span>' + k + '</span></div>').join('');
  const by = Object.fromEntries(d.daily.map((r) => [r.day, r]));
  const span = [];
  for (let x = d.from; x <= d.today; x++) span.push(by[x] || { day: x, visitors: 0, new: 0 });
  const max = Math.max(1, ...span.map((r) => r.visitors));
  $('chart').innerHTML = span.map((r) => '<div><i style="height:' + ((r.visitors - r.new) / max * 100) + '%"></i><i class="new" style="height:' + (r.new / max * 100) + '%"></i></div>').join('');
  $('hx').innerHTML = '<span>' + fmtDay(d.from) + '</span><span>' + fmtDay(d.today) + '</span>';
  for (const k of ['pages', 'landing', 'refs', 'outbound', 'countries', 'devices', 'spins', 'taps']) list(k, d[k]);
}
$('range').onclick = (e) => { const b = e.target.closest('button'); if (b) load(+b.dataset.d); };
load(30);
</script>
</body>
</html>
`;
