import { createFigure } from './figure.js';

// The main page: one evolving page, no cuts. The figure stands in its
// Vitruvian circle with a column of links on the right. About, Career and
// Projects don't load new pages: the figure's parts glide into a new
// arrangement for each (see layouts.js) and that section's text fades in
// below. Timeline is still its own page.
const svg = document.getElementById('figure');
const figure = createFigure(svg, () => {}, { pins: false });
svg.querySelector('.body').classList.add('is-static');

const compactNav = document.querySelector('.home-nav');
compactNav.hidden = false;   // shown by CSS only on sections that drop the link column

const NS = 'http://www.w3.org/2000/svg';
const COLUMN = 450;   // the column of links, to the right of the figure

const LINKS = [
  { href: '/about', label: 'About' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/career', label: 'Career' },
  { href: '/projects', label: 'Projects' },
];

const made = LINKS.map((l) => {
  const a = document.createElementNS(NS, 'a');
  a.setAttribute('href', l.href);
  a.setAttribute('class', 'lead');
  const dot = document.createElementNS(NS, 'circle');
  const text = document.createElementNS(NS, 'text');
  text.textContent = l.label;
  dot.setAttribute('r', 5);
  a.append(dot, text);
  svg.appendChild(a);
  return { ...l, dot, text };
});

// Evenly spaced, centred on the navel like the circle.
const anchors = figure.draw(30, 0);
const STEP = 64;
made.forEach((m, i) => {
  const y = anchors.frame.navelY + (i - (made.length - 1) / 2) * STEP;
  m.dot.setAttribute('cx', COLUMN);
  m.dot.setAttribute('cy', y);
  m.text.setAttribute('x', COLUMN + 14);
  m.text.setAttribute('y', y + 8);
});

// A small circle orbiting the outer Vitruvian circle, a lap about every 8 seconds,
// with the outer ring turning the other way at the same rate.
// It sits behind the figure, and holds still for people who turn off motion.
const [ox, oy, oR] = anchors.ring;
const moon = document.createElementNS(NS, 'circle');
moon.setAttribute('class', 'orbit');
moon.setAttribute('r', 6);
svg.querySelector('.backdrop').appendChild(moon);

// An outer ring of five arcs, a gap between each, turning the other way.
const outer = document.createElementNS(NS, 'g');
outer.setAttribute('class', 'outer-ring');
const oR2 = oR + 14, ARCS = 5, GAP = 0.16;   // gap in radians
for (let i = 0; i < ARCS; i++) {
  const a0 = (i / ARCS) * Math.PI * 2 + GAP / 2, a1 = ((i + 1) / ARCS) * Math.PI * 2 - GAP / 2;
  const arc = document.createElementNS(NS, 'path');
  const pt = (a) => `${(ox + oR2 * Math.cos(a)).toFixed(2)} ${(oy + oR2 * Math.sin(a)).toFixed(2)}`;
  arc.setAttribute('d', `M${pt(a0)} A${oR2} ${oR2} 0 0 1 ${pt(a1)}`);
  outer.appendChild(arc);
}
svg.querySelector('.backdrop').appendChild(outer);
const placeOuter = (a) => outer.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(2)} ${ox} ${oy})`);

const ORBIT_SPEED = 0.0008;   // radians per millisecond
const placeMoon = (a) => {
  moon.setAttribute('cx', (ox + oR * Math.cos(a)).toFixed(2));
  moon.setAttribute('cy', (oy + oR * Math.sin(a)).toFixed(2));
  placeOuter(-a);
};
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  placeMoon(-Math.PI / 4);
} else {
  const spin = (now) => {
    placeMoon(-Math.PI / 2 + ((now * ORBIT_SPEED) % (Math.PI * 2)));
    requestAnimationFrame(spin);
  };
  requestAnimationFrame(spin);
}

// 3D: a button turns the person into an unshaded 3D model. The camera stays
// dead front, where the model matches the drawing exactly, until you drag to
// turn it. Pressing again turns it back to the front and returns to the
// drawing. The circle, square, ghost pose and labels stay 2D.
const toggle = document.getElementById('toggle3d');
const stage = document.querySelector('.home-stage');
let fig3d = null;
let mode = '2d';
let anim = 0;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

function swing(fromYaw, toYaw, fromPitch, toPitch, ms, done) {
  const t0 = performance.now();
  cancelAnimationFrame(anim);
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    const e = ease(k);
    fig3d.setView(fromYaw + (toYaw - fromYaw) * e, fromPitch + (toPitch - fromPitch) * e);
    if (k < 1) anim = requestAnimationFrame(step);
    else done?.();
  };
  anim = requestAnimationFrame(step);
}

// Drag anywhere on the stage to turn the model. A drag doesn't count as a click.
let view = { yaw: 0, pitch: 0 };
let drag = null;
stage.addEventListener('pointerdown', (e) => {
  if (mode !== '3d' || e.button !== 0 || e.target.closest('a, .company')) return;
  e.preventDefault();   // no text selection while turning
  drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch, moved: false };
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 4) drag.moved = true;
  if (!drag.moved) return;
  cancelAnimationFrame(anim);
  view = {
    yaw: drag.yaw + dx * 0.008,
    pitch: Math.max(-1.2, Math.min(1.2, drag.pitch + dy * 0.008)),
  };
  fig3d.setView(view.yaw, view.pitch);
});
window.addEventListener('pointerup', () => {
  if (drag?.moved) {
    // Swallow the click that ends a drag.
    const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 0);
  }
  drag = null;
});

toggle?.addEventListener('click', async () => {
  if (!fig3d) {
    const { createFigure3D } = await import('./figure3d.js');
    fig3d = createFigure3D(svg, anchors);
    if (laundry) fig3d.setPose(laundry.poses);
  }
  if (mode === '2d') {
    mode = '3d';
    toggle.textContent = 'back to 2D';
    toggle.title = 'Drag the figure to turn it';
    view = { yaw: 0, pitch: 0 };
    fig3d.setView(0, 0);
    document.body.classList.add('is-3d');
  } else {
    mode = '2d';
    toggle.textContent = 'view in 3D';
    toggle.title = '';
    swing(view.yaw, 0, view.pitch, 0, 600, () => document.body.classList.remove('is-3d'));
    view = { yaw: 0, pitch: 0 };
  }
});

// Laundry: "release" drops every part of the person into the circle, which
// then turns like a washing machine drum and tosses them about. "put back"
// eases them all home. The same poses drive the drawing and the 3D model.
const parts = anchors.shapes.filter((s) => !s.ghost);
const releaseBtn = document.getElementById('release');
let laundry = null;
let restMod = null;

function applyPoses(poses) {
  poses.forEach((p, i) => {
    const s = parts[i];
    const el = s.el;
    if (el.dataset.rest === undefined) el.dataset.rest = el.getAttribute('transform') || '';
    const home = p.dx === 0 && p.dy === 0 && p.da === 0;
    if (home) { el.setAttribute('transform', el.dataset.rest); return; }
    const [cx, cy] = restMod.restOf(s).c;
    const deg = (p.da * 180) / Math.PI;
    el.setAttribute('transform', `translate(${p.dx.toFixed(2)} ${p.dy.toFixed(2)}) rotate(${deg.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)}) ${el.dataset.rest}`);
  });
  fig3d?.setPose(poses);
}

// "spell Sam" glides the same parts into the letters S, A and M.
const nameBtn = document.getElementById('spell');
let nameTargets = null;

let layouts = null;
let layMod = null;
let career = null;
let chosen = -1;   // the company open on Career
async function ensureLaundry() {
  if (laundry) return;
  const [{ createLaundry }, rest, name, lay, car] = await Promise.all([
    import('./laundry.js'), import('./rest.js'), import('./name.js'), import('./layouts.js'), import('./career.js'),
  ]);
  layMod = lay;
  career = car;
  restMod = rest;
  laundry = createLaundry(parts, anchors.frame, applyPoses);
  nameTargets = name.nameTargets(parts, anchors.frame);
  layouts = {
    about: lay.LAYOUTS.about(parts, anchors.frame),
    projects: lay.LAYOUTS.projects(parts, anchors.frame, [1, 2, 3, 4, 5, 6].map((n) => `Lorem ${n}`)),
  };
  window.__laundry = laundry;
}

// Each button reads "put back" while its own effect is showing.
function labels() {
  const s = laundry.state;
  releaseBtn.textContent = s === 'released' ? 'put back' : 'release';
  nameBtn.textContent = s === 'arranged' || s === 'arranging' ? 'put back' : 'spell Sam';
  document.body.classList.toggle('is-released', s !== 'home' && s !== 'returning');
}

function goHome() {
  laundry.putBack();
  labels();
  // Leader lines come back once everyone is home.
  setTimeout(() => { if (laundry.state === 'home') document.body.classList.remove('is-released'); }, 1150);
}

releaseBtn?.addEventListener('click', async () => {
  await ensureLaundry();
  if (laundry.state === 'released') goHome();
  else { laundry.release(); labels(); }
});

nameBtn?.addEventListener('click', async () => {
  await ensureLaundry();
  if (laundry.state === 'arranged' || laundry.state === 'arranging') goHome();
  else { laundry.arrange(nameTargets); labels(); }
});

// Clicking anywhere in the circle cycles the figure: the man, then SAM,
// then the laundry, then the man again. The parts themselves aren't buttons.
for (const s of parts) { s.el.removeAttribute('tabindex'); s.el.removeAttribute('role'); }
const inArea = (e) => {
  if (page === 'career') return false;   // no circle on Career
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const [cx, cy, r] = anchors.ring;
  return Math.hypot(pt.x - cx, pt.y - cy) <= r + 20;   // the circle and its outer ring
};
function onAreaClick(e) {
  if (e.target.closest?.('a') || !inArea(e)) return;
  // In a section, a click on the circle brings the man back.
  if (page !== 'home') go('home', homeHref);
  else cycle();
}
function onAreaMove(e) { e.currentTarget.style.cursor = inArea(e) ? 'pointer' : ''; }
svg.addEventListener('click', onAreaClick);
svg.addEventListener('pointermove', onAreaMove);

async function cycle() {
  await ensureLaundry();
  const s = laundry.state;
  if (s === 'home' || s === 'returning') laundry.arrange(nameTargets);
  else if (s === 'arranged' || s === 'arranging') laundry.release();
  else { goHome(); return; }
  labels();
}

// ---------- Sections ----------
const PAGES = ['about', 'career', 'projects'];
const pageOf = (path) => {
  const last = path.replace(/\/+$/, '').split('/').pop().replace(/\.html$/, '');
  return PAGES.includes(last) ? last : 'home';
};
const homeLink = document.querySelector('.home-name a');
const homeHref = homeLink.getAttribute('href');
const panels = Object.fromEntries([...document.querySelectorAll('.panel')].map((p) => [p.dataset.page, p]));
const pageLabels = document.createElementNS(NS, 'g');
pageLabels.setAttribute('class', 'page-labels');
svg.appendChild(pageLabels);
let page = 'home';
let settle = 0;

function markNav() {
  for (const m of made) {
    const here = pageOf(m.href) === page && page !== 'home';
    m.dot.parentNode.toggleAttribute('aria-current', here);
    if (here) m.dot.parentNode.setAttribute('aria-current', 'page');
  }
  for (const a of compactNav.querySelectorAll('a')) {
    if (pageOf(a.getAttribute('href')) === page) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.body.dataset.page = page;
}

const layoutFor = (p) => (p === 'career'
  ? layMod.LAYOUTS.career(parts, anchors.frame, career.companies, chosen)
  : layouts[p]);

function drawLabels(L) {
  pageLabels.replaceChildren(...L.labels.map((l) => {
    if (l.dot) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', l.x.toFixed(1));
      c.setAttribute('cy', l.y.toFixed(1));
      c.setAttribute('r', 4);
      return c;
    }
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', l.x.toFixed(1));
    t.setAttribute('y', l.y.toFixed(1));
    if (l.anchor) t.setAttribute('text-anchor', l.anchor);
    if (l.cls) t.setAttribute('class', l.cls);
    t.textContent = l.text;
    if (l.cls === 'company') {
      t.setAttribute('tabindex', 0);
      t.setAttribute('role', 'button');
      if (l.key === chosen) t.classList.add('is-chosen');
      t.addEventListener('click', () => choose(l.key));
      t.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(l.key); } });
    }
    return t;
  }));
}

// Career: clicking a company hops its part up and opens its details below.
function choose(k) {
  chosen = k;
  const L = layoutFor('career');
  laundry.arrange(L.poses, 500);
  drawLabels(L);
  document.getElementById('career-detail').innerHTML = career.detailsHTML(career.companies[k]);
}

// Career trades the Vitruvian frame for a short strip: the drawing's viewBox
// shrinks (or grows back) smoothly, so nothing jumps.
const FULL_H = 420;
let vbAnim = 0;
function viewHeight(to) {
  const vb = svg.viewBox.baseVal;
  const from = vb.height, t0 = performance.now();
  cancelAnimationFrame(vbAnim);
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 900);
    const h = from + (to - from) * ease(k);
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${h.toFixed(2)}`);
    fig3d?.resize();
    if (k < 1) vbAnim = requestAnimationFrame(step);
  };
  vbAnim = requestAnimationFrame(step);
}

async function go(next, href) {
  if (next === page) return;
  if (href) { try { history.pushState({ page: next }, '', href); } catch { /* sandboxed preview */ } }
  const prev = page;
  page = next;
  markNav();
  clearTimeout(settle);
  // The old section's text and labels leave as its parts start to move...
  if (panels[prev]) {
    const old = panels[prev];
    old.classList.remove('is-on');
    setTimeout(() => { if (page !== prev) old.hidden = true; }, 400);
  }
  pageLabels.classList.remove('is-on');
  if (prev === 'career') viewHeight(FULL_H);
  await ensureLaundry();
  if (next === 'career') {
    viewHeight(layMod.CAREER_STRIP);
    if (chosen < 0) chosen = career.companies.length - 1;   // open on the newest
    document.getElementById('career-detail').innerHTML = career.detailsHTML(career.companies[chosen]);
  }
  if (next === 'home') { goHome(); return; }
  const L = layoutFor(next);
  laundry.arrange(L.poses);
  labels();
  nameBtn.textContent = 'spell Sam';
  // ...and the new ones arrive as the parts settle.
  settle = setTimeout(() => {
    if (page !== next) return;
    drawLabels(L);
    pageLabels.classList.add('is-on');
    const panel = panels[next];
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('is-on'));
  }, 700);
}

// Section links, in the column and in the compact nav, move in place.
// Timeline still loads its own page.
for (const a of [...made.map((m) => m.dot.parentNode), ...compactNav.querySelectorAll('a')]) {
  const target = pageOf(a.getAttribute('href'));
  if (target === 'home') continue;
  a.addEventListener('click', (e) => { e.preventDefault(); go(target, a.getAttribute('href')); });
}
homeLink.addEventListener('click', (e) => { e.preventDefault(); go('home', homeHref); });
window.addEventListener('popstate', () => go(pageOf(location.pathname)));
// Arriving straight at a section: the man assembles into it.
go(pageOf(location.pathname));
markNav();

// Lets a test pin the 3D camera: window.__view3d(yaw, pitch).
window.__view3d = (y, p) => { cancelAnimationFrame(anim); fig3d?.setView(y, p); };
