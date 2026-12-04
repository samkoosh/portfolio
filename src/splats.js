// Two ink splats, one in each top corner, up beside the name and nav as part
// of the header, the same on every page (Sam). Each is generated, not an
// image: a lumpy blob with a few thrown spikes, plus droplets flung outward,
// from a fixed seed, so they never change. Nothing about them depends on the
// page's height or section: they don't move between pages, and a resize only
// re-places them when the header itself moves.

const NS = 'http://www.w3.org/2000/svg';

function rng(seedText) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Closed smooth path through points (Catmull-Rom turned into cubic Béziers).
function smooth(pts) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

function splat(rand, r) {
  const g = document.createElementNS(NS, 'g');

  // Body: a wobbly circle with a handful of spikes where the paint was thrown.
  const N = 36;
  const spikes = new Set(Array.from({ length: 3 + Math.floor(rand() * 4) }, () => Math.floor(rand() * N)));
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let k = 0.82 + rand() * 0.3;
    if (spikes.has(i)) k = 1.35 + rand() * 0.55;
    pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k]);
  }
  const body = document.createElementNS(NS, 'path');
  body.setAttribute('d', smooth(pts));
  g.appendChild(body);

  // Droplets flung outward, the far ones smaller and stretched along their flight.
  const drops = 8 + Math.floor(rand() * 10);
  for (let i = 0; i < drops; i++) {
    const a = rand() * Math.PI * 2;
    const dist = r * (1.25 + rand() * 1.6);
    const s = r * (0.03 + rand() * 0.11) * (1.9 - dist / (r * 2.2));
    const e = document.createElementNS(NS, 'ellipse');
    e.setAttribute('cx', (Math.cos(a) * dist).toFixed(1));
    e.setAttribute('cy', (Math.sin(a) * dist).toFixed(1));
    e.setAttribute('rx', (s * (1.2 + rand() * 0.8)).toFixed(1));
    e.setAttribute('ry', Math.max(1, s * 0.75).toFixed(1));
    e.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(1)} ${(Math.cos(a) * dist).toFixed(1)} ${(Math.sin(a) * dist).toFixed(1)})`);
    g.appendChild(e);
  }
  return g;
}

let kind = '', at = '';
function layout() {
  const narrow = document.documentElement.clientWidth < 700;
  const nav = document.querySelector('.home-nav')?.getBoundingClientRect();
  const headY = Math.round(nav ? nav.top + window.scrollY - (narrow ? 20 : 40) : 80);
  const k = `${narrow}`, a = `${k}:${headY}`;
  if (a === at) return;
  at = a;
  const rand = rng('/#0');
  const unit = narrow ? 400 : 900;
  if (k !== kind || !document.querySelector('.splats')) {
    kind = k;
    for (const old of document.querySelectorAll('.splats')) old.remove();
    for (const left of [true, false]) {
      const r = unit * (narrow ? 0.035 + rand() * 0.01 : 0.05 + rand() * 0.02);
      const box = Math.ceil(r * 3.4);   // room for the droplets
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', `splats ${left ? 'is-left' : 'is-right'}`);
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('width', box);
      svg.dataset.r = r;
      svg.appendChild(splat(rand, r));
      document.body.prepend(svg);
    }
  }
  for (const svg of document.querySelectorAll('.splats')) {
    const r = Number(svg.dataset.r), box = Number(svg.getAttribute('width'));
    const left = svg.classList.contains('is-left');
    const y = Math.max(r * 1.2, headY + (left ? 0 : -12));
    const h = Math.ceil(y + r * 3.4);
    svg.setAttribute('height', h);
    svg.setAttribute('viewBox', `0 0 ${box} ${h}`);
    // Centre near the very edge; the svg sits against its side of the page.
    svg.firstChild.setAttribute('transform', `translate(${(left ? r * 0.2 : box - r * 0.2).toFixed(1)} ${y.toFixed(1)})`);
  }
}

layout();
let t;
window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(layout, 60); });
document.fonts?.ready.then(layout);   // the header settles once its font is in
