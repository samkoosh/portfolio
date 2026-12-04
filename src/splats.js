// Ink splats around the edges of every page. Each splat is generated, not an
// image: a lumpy blob with a few thrown spikes, plus droplets flung outward.
// They are seeded by the page's path, so a page always gets the same splats.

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

function splat(rand, x, y, r) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);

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

// Only the side margins, clear of the header and footer bands.
const SPOTS = [
  [0.02, 0.2], [0.98, 0.15], [0.97, 0.45], [0.02, 0.55],
  [0.98, 0.78], [0.03, 0.88],
];

// Project pages keep a splat at the top left and top right, up in the band
// with the name and nav so they frame the header (Sam); any other splat that
// would sit over the page's text is hidden.
const onProject = () => document.body.dataset.page === 'project';

function paint() {
  document.querySelector('.splats')?.remove();
  // Sized to the page as it is now (the body, which the splats never stretch:
  // they sit in it absolutely and are clipped to it), so a short page never
  // scrolls on into empty paper, and nothing pokes out sideways.
  const w = document.body.clientWidth;
  const h = document.body.offsetHeight;
  lastH = h; lastW = w; lastProject = onProject();
  // The main page keeps one set of splats whichever section it shows.
  const rand = rng(document.body.classList.contains('home') ? '/' : location.pathname);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'splats');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const narrow = w < 700;
  const spots = SPOTS.slice().sort(() => rand() - 0.5).slice(0, narrow ? 3 : 4 + Math.floor(rand() * 2));
  const unit = Math.min(w, 900);
  const top = 110, bottom = h - 130;   // keep out of the header and footer
  // The header pair: the highest splat on each side (one is added where a side has none).
  const header = new Set();
  if (lastProject) {
    for (const left of [true, false]) {
      const side = spots.filter(([fx]) => (fx < 0.5) === left);
      if (side.length) header.add(side.reduce((a, b) => (b[1] < a[1] ? b : a)));
      else { const s = [left ? 0.02 : 0.98, 0]; spots.push(s); header.add(s); }
    }
  }
  const nav = document.querySelector('.home-nav')?.getBoundingClientRect();
  const headY = nav ? nav.top + window.scrollY : 120;   // the nav row, the header's middle
  for (const spot of spots) {
    const [fx, fy] = spot;
    const r = unit * (narrow ? 0.025 + rand() * 0.02 : 0.03 + rand() * 0.045);
    const x = fx < 0.5 ? r * 0.2 : w - r * 0.2;      // centre near the very edge
    const jitter = (rand() - 0.5) * 40;
    const y = header.has(spot)
      ? Math.max(r * 1.2, headY - (narrow ? 20 : 40) + jitter)
      : Math.min(bottom, Math.max(top, fy * h + jitter));
    const g = splat(rand, x, y, r);
    if (header.has(spot)) g.dataset.keep = '';
    svg.appendChild(g);
  }
  document.body.prepend(svg);
  clearText();
}

// Hide the splats (droplets and all) that would sit over a project page's text.
function clearText() {
  const gs = document.querySelectorAll('.splats > g');
  for (const g of gs) g.style.visibility = '';
  if (!onProject()) return;
  const panel = document.querySelector('.panel[data-page="project"]');
  if (!panel || panel.hidden) return;
  const lines = [];
  const walk = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent.trim()) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width && r.height) lines.push(r);
  }
  const pad = 6;
  for (const g of gs) {
    if ('keep' in g.dataset) continue;
    const b = g.getBoundingClientRect();
    if (lines.some((r) => b.left < r.right + pad && b.right > r.left - pad && b.top < r.bottom + pad && b.bottom > r.top - pad)) {
      g.style.visibility = 'hidden';
    }
  }
}

let lastH = 0, lastW = 0, lastProject = false;
paint();
// Repaint when the page changes size: a new window size, or a section of the
// one evolving page that is taller or shorter than the last; and on going to or
// from a project page, whose header splats sit higher.
let t;
const later = () => { clearTimeout(t); t = setTimeout(() => {
  const w = document.body.clientWidth, h = document.body.offsetHeight;
  if (Math.abs(h - lastH) > 2 || w !== lastW || onProject() !== lastProject) paint();
  else clearText();
}, 150); };
window.addEventListener('resize', later);
if (window.ResizeObserver) new ResizeObserver(later).observe(document.body);
// A project page's text arrives and fades in after the move: check again then.
const settleLater = () => { later(); setTimeout(later, 600); };
new MutationObserver(settleLater).observe(document.body, { attributes: true, attributeFilter: ['data-page'] });
const detail = document.getElementById('project-detail');
if (detail) new MutationObserver(settleLater).observe(detail, { childList: true });
