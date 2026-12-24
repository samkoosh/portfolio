import { beat, excite } from './heart.js';
import { createFigure } from './figure.js';
import { track, trackVisit, trackOutbound } from './track.js';
import { frame, cancelFrame } from './frame.js';
import { createLaundry, loadPhysics } from './laundry.js';
import * as restMod from './rest.js';
import * as layMod from './layouts.js';
import * as career from './career.js';
import { nameTargets as spellName } from './name.js';
// Analytics (src/track.js): a page view each time the address changes.
let lastViewed = null;
const viewed = () => { if (location.pathname !== lastViewed) { lastViewed = location.pathname; track('view', { path: lastViewed }); } };

// The main page: one evolving page, no cuts. The nav sits on top and the
// figure stands in its Vitruvian circle with the About text beside it (home is
// About). Career and Projects don't load new pages: the figure's parts glide into a new
// arrangement for each (see layouts.js) and that section's text fades in
// below. (The life timeline is cut for now.)
const svg = document.getElementById('figure');
const figure = createFigure(svg, () => {}, { pins: false });
svg.querySelector('.body').classList.add('is-static');

const compactNav = document.querySelector('.home-nav');

const NS = 'http://www.w3.org/2000/svg';
const anchors = figure.draw(30, 0);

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
let orbitA = 0;
const stillMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Where the ball is at a given moment (the laundry's physics asks this too).
const orbitAt = (now) => (stillMotion ? -Math.PI / 4 : -Math.PI / 2 + ((now * ORBIT_SPEED) % (Math.PI * 2)));
const placeMoon = (a) => {
  orbitA = a;
  if (fig3d && (document.body.classList.contains('is-3d') || document.body.classList.contains('is-moving'))) fig3d.setOrbit(a);
  moon.setAttribute('cx', (ox + oR * Math.cos(a)).toFixed(2));
  moon.setAttribute('cy', (oy + oR * Math.sin(a)).toFixed(2));
  placeOuter(-a);
};
// The orbit and the heartbeat run while there's something to see: at home, and
// while the parts are on their way. go() sets them off again (stir).
// The heart beats: lub-dub, about once a second, by its radius (a CSS scale
// would fight the pose transform it carries). The 3D heart keeps the same time
// (src/heart.js), and races for a few seconds after a spin.
// It beats only on the home page; everywhere else it's just a circle, and holds still (Sam).
const heart = svg.querySelector('.part-heart');
const heartR = Number(heart.getAttribute('r'));
const LINGER = 700;   // ms: longer than any fade between the drawing and the model
let stirring = 0, seenUntil = 0, flatUntil = 0;
const inBody = (c) => document.body.classList.contains(c);
function alive(now) {
  if (page === 'home' || inBody('is-moving')) seenUntil = now + LINGER;
  const model = inBody('is-3d') || inBody('is-moving');
  if (!model) flatUntil = now + LINGER;
  const a = orbitAt(now);
  // The drawing's own ball, arcs and heart only need moving while they show.
  if (now < flatUntil) {
    placeMoon(a);
    heart.setAttribute('r', (heartR * (document.body.dataset.page !== 'home' ? 1 : beat(now))).toFixed(2));
  } else {
    orbitA = a;
    fig3d?.setOrbit(a);
  }
  stirring = now < seenUntil ? frame(alive) : 0;
}
function stir() { if (!stillMotion && !stirring) stirring = frame(alive); }

// 3D: a button turns the person into an unshaded 3D model. The camera stays
// dead front, where the model matches the drawing exactly, until you drag to
// turn it. Pressing again turns it back to the front and returns to the
// drawing. The circle, square, ghost pose and labels stay 2D.
const stage = document.querySelector('.home-stage');
const PACE = 0.75;   // every transition runs 25% faster than first built (matches laundry.js)
let fig3d = null;
let mode = '2d';
let anim = 0;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// The figure is always 3D at home: drag on it to turn the model, any way,
// like a trackball. Near the middle a drag tumbles it (left/right spins it
// round, up/down flips it); out at the rim, dragging round the circle turns
// it in the page, like a cartwheel. A drag doesn't count as a click. Other
// pages show the flat drawing, which is what the model looks like from the front.
const TURN = 0.008;   // radians per pixel dragged
let drag = null;
// Where the pointer is relative to the circle's centre, in px, and the circle's radius in px.
function fromCentre(e) {
  const r = svg.getBoundingClientRect();
  const k = r.width / svg.viewBox.baseVal.width;
  const [cx, cy, R] = anchors.ring;
  return { x: e.clientX - (r.left + cx * k), y: e.clientY - (r.top + cy * k), R: R * k };
}
svg.addEventListener('pointerdown', (e) => {
  if (mode !== '3d' || page !== 'home' || e.button !== 0 || e.target.closest('a, .company')) return;
  e.preventDefault();   // no text selection while turning
  cancelFrame(anim);   // catching it stops any coasting
  trick.stop();
  drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, t: performance.now(), wa: 0, wb: 0, wc: 0 };
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) drag.moved = true;
  if (!drag.moved) { drag.x = e.clientX; drag.y = e.clientY; return; }
  cancelFrame(anim);
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  // How much of this drag goes round the rim (0 near the middle, 1 at the circle).
  const p = fromCentre(e);
  const d = Math.hypot(p.x, p.y);
  const rim = Math.max(0, Math.min(1, (d / p.R - 0.55) / 0.35));
  // Out at the rim, the part of the drag that goes round the circle turns it
  // in the page; the rest (and everything near the middle) tumbles it.
  const tx = d > 1 ? -p.y / d : 0, ty = d > 1 ? p.x / d : 0;   // round-the-circle direction
  const along = (dx * tx + dy * ty) * rim;
  const c = d > 1 ? along / d : 0;
  const a = -(dx - along * tx) * TURN, b = -(dy - along * ty) * TURN;   // grab-and-turn: follows the pointer
  fig3d.turn(a, b, c);
  // Turn speed in radians per ms, smoothed, for the coast after a toss.
  const now = performance.now(), dt = Math.max(1, now - drag.t);
  drag.t = now;
  drag.wa = drag.wa * 0.6 + (a / dt) * 0.4;
  drag.wb = drag.wb * 0.6 + (b / dt) * 0.4;
  drag.wc = drag.wc * 0.6 + (c / dt) * 0.4;
  drag.vx = (drag.vx || 0) * 0.6 + (dx / dt) * 0.4;   // pointer speed, px per ms
  drag.vy = (drag.vy || 0) * 0.6 + (dy / dt) * 0.4;
});

// On touch, a finger that lands inside the circle turns him in any direction,
// so the page mustn't scroll under it; outside the circle the page scrolls as
// usual. (Blocking the first move, not the touch itself, keeps taps working.)
let touchTurn = false;
svg.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  if (e.touches.length !== 1 || mode !== '3d' || page !== 'home') { touchTurn = false; return; }
  const p = fromCentre(t);
  touchTurn = Math.hypot(p.x, p.y) < p.R * 1.1;
}, { passive: true });
svg.addEventListener('touchmove', (e) => { if (touchTurn && e.cancelable) e.preventDefault(); }, { passive: false });
// If the browser takes the gesture anyway (a pinch, say), let go cleanly.
window.addEventListener('pointercancel', () => { drag = null; });

// Tricks: after a toss, each full turn counts. The first shows the trick's
// name, then x2, x3... until the spin brakes to a stop.
const trickEl = document.createElement('div');
trickEl.className = 'trick';
trickEl.setAttribute('aria-live', 'polite');
svg.parentElement.appendChild(trickEl);
const trick = {
  hideT: 0,
  stop() { clearTimeout(this.hideT); trickEl.classList.remove('is-on'); },
  show(name, n) {
    clearTimeout(this.hideT);
    if (n === 1 || !trickEl.classList.contains('is-on')) {
      // The first turn: the popup itself pops in, with the trick's name.
      const r = svg.getBoundingClientRect(), host = svg.parentElement.getBoundingClientRect();
      const k = r.width / svg.viewBox.baseVal.width;
      const [cx, cy, R] = anchors.ring;
      trickEl.style.left = `${r.left - host.left + cx * k}px`;
      trickEl.style.top = `${r.top - host.top + (cy - R) * k - 8}px`;
      trickEl.innerHTML = `<span></span><b></b>`;
      trickEl.firstChild.textContent = name;
      trickEl.classList.remove('is-pop');
      void trickEl.offsetWidth;   // restart the pop
      trickEl.classList.add('is-on', 'is-pop');
    }
    {
      // The count, from x1: only it changes each turn, punching in a little bigger each time.
      const b = trickEl.querySelector('b');
      b.textContent = `\u00d7${n}`;
      b.style.setProperty('--s', Math.min(1.9, 1 + (n - 1) * 0.15).toFixed(2));
      b.classList.remove('is-punch');
      void b.offsetWidth;
      b.classList.add('is-punch');
    }
  },
  // Once settled: a new best for this kind of spin gets called out.
  record(name, n) {
    const best = readRecords();
    if (n <= (best[name] || 0)) return;
    best[name] = n;
    writeRecords(best);
    const tag = document.createElement('i');
    tag.textContent = 'New record!';
    trickEl.appendChild(tag);
    this.recordShown = true;
  },
  later() {
    clearTimeout(this.hideT);
    const ms = this.recordShown ? 2600 : 1400;
    this.recordShown = false;
    this.hideT = setTimeout(() => trickEl.classList.remove('is-on'), ms);
  },
};
// Hints: little speech bubbles by his head, shown on home only (see style.css).
// "spin me!" fades in once you've been on the site for five seconds and goes
// the first time he's spun; then "tap me!" follows, unless you've already
// tapped him (which cycles him into SAM and the laundry). Each goes for good,
// this visit, once it's been done.
const hints = (() => {
  const seen = (k) => { try { return sessionStorage.getItem(k) === '1'; } catch { return false; } };
  const mark = (k) => { try { sessionStorage.setItem(k, '1'); } catch {} };
  const done = { spun: seen('spun'), tapped: seen('tapped') };
  const el = document.createElement('div');
  el.className = 'spin-me';
  svg.parentElement.appendChild(el);
  const place = () => {
    const r = svg.getBoundingClientRect(), host = svg.parentElement.getBoundingClientRect();
    const k = r.width / svg.viewBox.baseVal.width;
    const [cx, cy, R] = anchors.ring;
    el.style.left = `${r.left - host.left + (cx + R * 0.2) * k}px`;
    el.style.top = `${r.top - host.top + (cy - R * 0.86) * k}px`;
  };
  window.addEventListener('resize', place);
  let t = 0;
  // The next hint still to do, if any, shown after a pause.
  const next = (ms) => {
    clearTimeout(t);
    const text = !done.spun ? 'spin me!' : !done.tapped ? 'tap me!' : '';
    if (!text) return;
    t = setTimeout(() => { el.textContent = text; place(); el.classList.add('is-on'); }, ms);
  };
  const did = (k) => {
    if (done[k]) return;
    done[k] = true;
    mark(k);
    if (k === 'tapped' && !done.spun) return;   // "spin me!" is still the one to show
    clearTimeout(t);
    const was = el.classList.contains('is-on');
    el.classList.remove('is-on');
    next(was ? 3000 : 5000);   // the next one follows a little after this one fades
  };
  next(5000);
  return { spun: () => did('spun'), tapped: () => did('tapped') };
})();

// Best count per kind of spin, kept in a cookie for a year.
function readRecords() {
  try {
    const m = document.cookie.match(/(?:^|; )spinRecords=([^;]*)/);
    return m ? JSON.parse(decodeURIComponent(m[1])) : {};
  } catch { return {}; }
}
function writeRecords(r) {
  try {
    document.cookie = `spinRecords=${encodeURIComponent(JSON.stringify(r))}; max-age=31536000; path=/; SameSite=Lax`;
  } catch { /* cookies blocked: no records, no harm */ }
}
// The trick is named for how the spin turns the man himself, about his own
// axes however he's tilted: round his head-to-toe line is a pirouette, round
// his side-to-side line a flip, round his front-to-back line a cartwheel.
function trickName(wa, wb, wc) {
  const w = fig3d.toBody(wa, wb, wc);
  const X = Math.abs(w.x), Y = Math.abs(w.y), Z = Math.abs(w.z);
  if (Z >= X && Z >= Y) return 'Cartwheel';
  if (Y >= X) return 'Pirouette';
  return w.x < 0 ? 'Front flip' : 'Back flip';
}

// After a toss the model keeps turning and brakes to a stop.
function coast(wa, wb, wc) {
  const name = trickName(wa, wb, wc);
  let last = performance.now(), turned = 0, shown = 0;
  const step = (now) => {
    const dt = Math.min(50, now - last);
    last = now;
    // Braking: speed halves about every 0.6 s, plus a gentle steady drag that
    // brings the last slow turn to rest smoothly instead of cutting it off.
    const m = Math.hypot(wa, wb, wc);
    const k = m > 0 ? Math.exp(-dt / 900) * Math.max(0, m - 0.00035 * dt / 1000) / m : 0;
    wa *= k; wb *= k; wc *= k;
    fig3d.turn(wa * dt, wb * dt, wc * dt);
    turned += Math.hypot(wa, wb, wc) * dt;
    const laps = Math.floor(turned / (Math.PI * 2));
    if (laps > shown) { shown = laps; trick.show(name, laps); }
    excite(Math.max(1, laps));   // the heart races while he spins, faster with each lap
    if (Math.hypot(wa, wb, wc) > 0.000002) anim = frame(step);
    else if (shown) { trick.record(name, shown); trick.later(shown); excite(shown); track('spin', { trick: name, turns: shown }); }
  };
  anim = frame(step);
}
window.addEventListener('pointerup', () => {
  // A toss (still moving when let go) coasts; a pause before letting go doesn't.
  if (drag?.moved && performance.now() - drag.t < 80) {
    hints.spun();   // he's been spun: no need to ask again
    coast(drag.wa, drag.wb, drag.wc);
    // In the drum, the parts take the toss's momentum too.
    if (laundry?.state === 'released') {
      const px = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;   // px per drawing unit
      const per = 1000 / 60;   // matter.js speeds are per 1/60 s
      // Cartwheel swirl: the in-page spin. Screen y is down, so it carries straight over.
      laundry.fling(drag.vx * per / px * 0.35, drag.vy * per / px * 0.35, drag.wc * per * 0.6);   // clockwise toss, clockwise swirl
    }
  }
  if (drag?.moved) {
    // Swallow the click that ends a drag.
    const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 0);
  }
  drag = null;
});

async function start3D() {
  try {
    const { createFigure3D } = await import('./figure3d.js');
    fig3d = createFigure3D(svg, anchors);
    if (laundry) fig3d.setPose(laundry.poses);
    fig3d.setOrbit(orbitA);
    fig3d.setView(0, 0);
    if (page !== 'home') fig3d.setCircle(false, true);
    mode = '3d';
    if (page === 'home') document.body.classList.add('is-3d');
    fontsIn.then(() => fig3d.resize());   // the header can change height as its font arrives, and move the drawing
  } catch {
    mode = '2d';   // no WebGL: the flat drawing it is
  }
}
// Any transition (and leaving home): turn the model back to face front, then hand over to the
// flat drawing (they match exactly from the front, so the swap is invisible).
function toFront(over) {
  return new Promise((done) => {
    cancelFrame(anim);   // stop any coasting
    trick.later();
    const off = fig3d ? fig3d.offFront() : 0;
    if (off < 1e-4) { done(); return; }
    const ms = over || 600 * PACE * Math.min(1, off / 1.2 + 0.4);
    const at = fig3d.toFrontFrom();
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      at(ease(k));
      if (k < 1) anim = frame(step);
      else done();
    };
    anim = frame(step);
  });
}

// Laundry: "release" drops every part of the person into the circle, which
// then turns like a washing machine drum and tosses them about. "put back"
// eases them all home. The same poses drive the drawing and the 3D model.
const parts = anchors.shapes.filter((s) => !s.ghost);
let laundry = null;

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

// Clicking the circle can glide the same parts into the letters S, A and M.
let nameTargets = null;

let chosen = -1;   // the company open on Career (the newest, until one is picked)
function ensureLaundry() {
  if (laundry) return;
  laundry = createLaundry(parts, anchors.frame, applyPoses, orbitAt,
    () => (fig3d && document.body.classList.contains('is-3d') ? fig3d.down() : [0, 1]), onGlide);
  nameTargets = spellName(parts, anchors.frame);
  window.__laundry = laundry;
}

// While the parts move from one place to another, the 3D model stands in for
// the flat drawing, so they can be seen to twist on the way (laundry.js). Once
// they've settled and he faces front again, the drawing takes back over: from
// the front, with every part lying flat, the two match exactly.
let gliding = false;
let awaitingGlide = false;   // leaving home: the model is up, the parts set off shortly
function moving(on) {
  if (!fig3d || document.body.classList.contains('is-moving') === on) return;
  fig3d.setWide(on);
  // The swap is instant both ways (no cross-fade, which would dim the lines).
  document.body.classList.add('is-snap');
  document.body.classList.toggle('is-moving', on);
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('is-snap')));
}
function onGlide(what) {
  gliding = what === 'start';
  awaitingGlide = false;
  if (mode !== '3d' || !fig3d) return;
  if (gliding) { lit3d(); moving(true); }
  else flatAgain();
}
function flatAgain() {
  if (gliding || awaitingGlide || !fig3d) return;
  if (page !== 'home' && fig3d.offFront() > 1e-4) return;
  moving(false);
}
// The 3D parts take the same red as the drawing's: the heart, and Career's chosen point.
function lit3d() {
  fig3d?.setLit(parts.map((s) => s.el.classList.contains('is-lit')), page !== 'home');
}

// Marks the page while the parts are away from the man.
function labels() {
  const s = laundry.state;
  document.body.classList.toggle('is-released', s !== 'home' && s !== 'returning');
}

function goHome() {
  laundry.putBack();
  labels();
  // Leader lines come back once everyone is home.
  setTimeout(() => { if (laundry.state === 'home') document.body.classList.remove('is-released'); }, 1150 * 0.75);
}

// Clicking anywhere in the circle cycles the figure: the man, then SAM,
// then the laundry, then the man again. The parts themselves aren't buttons.
for (const s of parts) { s.el.removeAttribute('tabindex'); s.el.removeAttribute('role'); }
const inArea = (e) => {
  if (page !== 'home') return false;   // the circle is only there at home
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const [cx, cy, r] = anchors.ring;
  return Math.hypot(pt.x - cx, pt.y - cy) <= r + 20;   // the circle and its outer ring
};
function onAreaClick(e) {
  if (e.target.closest?.('a') || !inArea(e)) return;
  // In a section, a click on the circle brings the man back.
  if (page !== 'home') go('home', homeHref);
  else { hints.tapped(); cycle(); }
}
function onAreaMove(e) { e.currentTarget.style.cursor = inArea(e) ? 'pointer' : ''; }
svg.addEventListener('click', onAreaClick);
svg.addEventListener('pointermove', onAreaMove);

async function cycle() {
  ensureLaundry();
  toFront();
  const s = laundry.state;
  const physics = loadPhysics();   // for the drum, the click after SAM: fetched now, so it's ready by then
  if (s === 'home' || s === 'returning') { laundry.arrange(nameTargets); track('tap', { to: 'sam' }); }
  else if (s === 'arranged' || s === 'arranging') {
    try { await physics; } catch { if (page === 'home') goHome(); return; }   // offline, say: just the man again
    if (page !== 'home' || laundry.state === 'released') return;   // moved on, or clicked again, meanwhile
    laundry.release();
    fig3d?.kick();
    track('tap', { to: 'laundry' });
  }
  else { goHome(); track('tap', { to: 'man' }); return; }
  labels();
}

// ---------- Sections ----------
const PAGES = ['career', 'projects'];   // About is the home page itself
// A project's own page lives at /projects/<slug>.
// The Projects tabs live at /projects/games, /projects/products and /projects/random.
// Interviews is its own section in the nav, at /interviews (Sam), but it's the
// same scrapbook state as a Projects tab, with no tabs showing.
const TYPES = ['games', 'products', 'random', 'interviews'];
let ptype = 'games';   // the Projects tab showing
let lastTab = 'games';   // the last Projects tab, for the Projects link
// For now Projects shows just the games, with no tabs (Sam); Products and Random
// are kept in the data and code, hidden, to come back later.
const HIDDEN_TYPES = ['products', 'random'];
const typeUrl = (t) => (t === 'interviews' ? '/interviews' : t === 'games' ? '/projects' : `/projects/${t}`);
// On the public site Projects is under construction: no shapes, just every
// part laid out in rows, like materials waiting on a building site.
const shownProjects = () => (__PUBLIC__ ? [] : career.projectsOfType(ptype));
const typeFromPath = (path) => {
  if (/^\/interviews\/?$/.test(path)) return 'interviews';
  const m = path.replace(/\/+$/, '').match(/\/projects\/([^/]+)$/);
  if (!m || !TYPES.includes(m[1])) return null;
  return HIDDEN_TYPES.includes(m[1]) ? 'games' : m[1];   // a hidden tab's address lands on Projects
};
const projectFromPath = (path) => {
  if (__PUBLIC__) return null;   // the public site has no project pages yet
  const m = path.replace(/\/+$/, '').match(/\/projects\/([^/]+)$/);
  return m && !TYPES.includes(m[1]) ? m[1] : null;
};
const pageOf = (path) => {
  if (__PUBLIC__ && /^\/projects(\/|$)/.test(path)) return 'projects';
  if (projectFromPath(path)) return 'project';
  if (typeFromPath(path)) return 'projects';
  const last = path.replace(/\/+$/, '').split('/').pop().replace(/\.html$/, '');
  return PAGES.includes(last) ? last : 'home';
};
let proj = 0;   // the project open on its own page
const homeLink = document.querySelector('.home-name a');
const homeHref = homeLink.getAttribute('href');
const panels = Object.fromEntries([...document.querySelectorAll('.panel')].map((p) => [p.dataset.page, p]));
const pageLabels = document.createElementNS(NS, 'g');
pageLabels.setAttribute('class', 'page-labels');
svg.appendChild(pageLabels);
let page = 'home';
let settle = 0;

function markNav() {
  for (const a of compactNav.querySelectorAll('a')) {
    const t = pageOf(a.getAttribute('href'));
    const inProjects = page === 'projects' || page === 'project';
    const here = a.getAttribute('href') === '/interviews' ? inProjects && ptype === 'interviews'
      : t === 'projects' ? inProjects && ptype !== 'interviews' : t === page;
    if (here) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  // About is the home page: the name itself carries the "you are here" underline.
  if (page === 'home') homeLink.setAttribute('aria-current', 'page');
  else homeLink.removeAttribute('aria-current');
  document.body.dataset.page = page;
  document.body.dataset.section = ptype === 'interviews' ? 'interviews' : 'projects';
  markSub?.();
}

// Career's timeline is laid out on the page's own text: measure where each
// job's point and the selected name sit, in drawing units, as they will be
// once the drawing has shrunk to its Career height.
function careerGeo() {
  const box = document.getElementById('career-detail');
  const ol = box.querySelector('.jobs');
  if (!ol) return null;
  const k = unit();
  // Measure the text where it will settle, not mid-fade (it slides up as it fades in).
  const pstyle = panels.career.style;
  const before = pstyle.transform;
  pstyle.transform = 'none';
  try { return measureCareer(box, ol, k); } finally { pstyle.transform = before; }
}
function measureCareer(box, ol, k) {
  const sr = svg.getBoundingClientRect();
  const lift = sr.height - viewFor('career')[3] * k;   // how far the text will move up as the drawing shrinks
  const toX = (x) => (x - sr.left) / k;
  const toY = (y) => (y - lift - sr.top) / k;
  const points = [];
  for (const b of box.querySelectorAll('.job-pick')) {
    const r = b.querySelector('.job-mark').getBoundingClientRect();
    points[Number(b.dataset.k)] = { x: toX(r.left + r.width / 2), y: toY(r.top + 13) };
  }
  // The selected company's big title: the icon goes just after its text.
  let name = null;
  const title = box.querySelector('.job-title');
  if (title) {
    const range = document.createRange();
    range.selectNodeContents(title);
    const rects = [...range.getClientRects()];
    const last = rects.at(-1);
    if (last) name = { x: toX(last.right), y: toY(last.top + last.height / 2) };
  }
  const or = ol.getBoundingClientRect();
  const picks = [...box.querySelectorAll('.job-pick')];
  const textBottom = picks.length ? toY(Math.max(...picks.map((b) => b.getBoundingClientRect().bottom))) : 0;
  return { points, name, left: toX(or.left) + 4, bottom: toY(or.bottom) - 40, textBottom };
}

const layoutFor = (p) => (p === 'career'
  ? layMod.LAYOUTS.career(parts, anchors.frame, career.companies, chosen, careerGeo())
  : p === 'projects' ? (SCRAP ? scrapLayout() : layMod.LAYOUTS.projects(parts, anchors.frame, career.projectNames, viewFor('projects'), shownProjects()))
  : projectLayout());

// A carousel of pictures: the track scrolls sideways (so a swipe works), and
// the arrows, dots and arrow keys move it one picture at a time.
function carousel(c) {
  const track = c.querySelector('.carousel-track');
  const slides = [...track.children];
  const dots = [...c.querySelectorAll('.carousel-dot')];
  const count = c.querySelector('.carousel-count');
  const prev = c.querySelector('.carousel-prev'), next = c.querySelector('.carousel-next');
  const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  const to = (n) => {
    const k = (n + slides.length) % slides.length;   // wraps around at either end
    track.scrollTo({ left: k * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const mark = () => {
    const k = at();
    dots.forEach((d, n) => (n === k ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    count.textContent = `${k + 1} / ${slides.length}`;
    // A trailer stops when you move off it: its player goes back to the still.
    slides.forEach((sl, n) => { const f = sl.querySelector('iframe'); if (n !== k && f && f.still) f.replaceWith(f.still); });
  };
  prev.addEventListener('click', () => to(at() - 1));
  next.addEventListener('click', () => to(at() + 1));
  dots.forEach((d, n) => d.addEventListener('click', () => to(n)));
  track.addEventListener('scroll', () => requestAnimationFrame(mark), { passive: true });
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); to(at() - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); to(at() + 1); }
  });
}

// Projects is a scrapbook of pictures and titles (not on the public site yet,
// where Projects is still under construction); the parts lie under it.
const SCRAP = !__PUBLIC__;
function renderScrap() {
  const panel = panels.projects;
  let box = panel.querySelector('.scrap-box');
  if (!box) { box = document.createElement('div'); box.className = 'scrap-box'; panel.append(box); }
  box.innerHTML = career.scrapbookHTML(ptype, shownProjects());
  for (const a of box.querySelectorAll('a[data-k]')) {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;   // a new tab still works
      e.preventDefault();
      jumpTo = a.dataset.hash || '';
      openProject(Number(a.dataset.k));
    });
  }
  panel.hidden = false;   // laid out (still transparent) so it can be measured
}
let jumpTo = '';
// In the pile, a scrap higher up sits over the row below it (which only hides that
// row's tape and picture tops), and along a row each scrap sits over the one before,
// so every name and date (bottom left of a scrap) stays visible.
function stackScraps(box) {
  [...box.querySelectorAll('.scrap')].forEach((li, n) => {
    li.style.setProperty('--z', String((5000 - Math.round(li.offsetTop)) * 20 + n));
  });
}
function scrapLayout() {
  const panel = panels.projects;
  const before = panel.style.transform;
  panel.style.transform = 'none';
  let geo = null;
  try {
    const box = panel.querySelector('.scrap-box');
    if (box) {
      const k = unit();
      const sr = svg.getBoundingClientRect();
      const lift = sr.height - viewFor('projects')[3] * k;
      const br = box.getBoundingClientRect();
      geo = { left: (br.left - sr.left) / k, bottom: (br.bottom - lift - sr.top) / k };
      stackScraps(box);
    }
  } finally { panel.style.transform = before; }
  const L = layMod.LAYOUTS.spare(parts, anchors.frame, viewFor('projects'), geo);
  panel.style.paddingBottom = `${(L.below * unit()).toFixed(0)}px`;
  return L;
}

// A project's page is laid out on its own text, like Career: the shape just
// after the title, and the spare parts in rows under the text, with room
// left under the text for them.
function projectLayout() {
  const panel = panels.project;
  const before = panel.style.transform;
  panel.style.transform = 'none';   // measure where the text will settle, not mid-fade
  let geo = null;
  fitTitle(document.querySelector('#project-detail .project-name'));
  try { geo = measureProject(document.getElementById('project-detail')); } finally { panel.style.transform = before; }
  const L = layMod.LAYOUTS.project(parts, anchors.frame, proj, viewFor('project'), geo);
  panel.style.paddingBottom = `${(L.below * unit()).toFixed(0)}px`;
  return L;
}
// A long one-word title (BATTLEFIELD) can't wrap, so on a small phone it
// would push the shape past the screen's edge. Step its size down until it
// fits beside the shape's room; the shape itself never scales.
function fitTitle(h1) {
  if (!h1) return;
  h1.style.fontSize = '';
  const range = document.createRange();
  range.selectNodeContents(h1);
  const over = () => {
    const r = h1.getBoundingClientRect();
    const room = r.right - parseFloat(getComputedStyle(h1).paddingRight);
    return Math.max(...[...range.getClientRects()].map((c) => c.right), r.left) > room + 1;
  };
  let fs = parseFloat(getComputedStyle(h1).fontSize);
  while (fs > 20 && over()) {
    fs -= 1;
    h1.style.fontSize = `${fs}px`;
  }
}
function measureProject(box) {
  const title = box.querySelector('.project-name');
  if (!title) return null;
  const k = unit();
  const sr = svg.getBoundingClientRect();
  const lift = sr.height - viewFor('project')[3] * k;   // how far the text will move up as the drawing shrinks
  const toX = (x) => (x - sr.left) / k;
  const toY = (y) => (y - lift - sr.top) / k;
  const range = document.createRange();
  range.selectNodeContents(title);
  const tr = title.getBoundingClientRect();
  // The shape goes after the title's longest line, so it never sits on a word.
  const right = Math.max(...[...range.getClientRects()].map((r) => r.right), tr.left);
  const br = box.getBoundingClientRect();
  return {
    title: { x: toX(right), y: toY(tr.top + tr.height / 2) },
    left: toX(br.left),
    bottom: toY(br.bottom),
  };
}

// Projects: each shape (and its name) opens that project's page.
function openProject(k) {
  if (!career.projects[k]) return;
  ptype = String(career.projects[k].type || 'random').toLowerCase();
  go('project', `/projects/${career.projects[k].slug}`, k);
}
function renderProject() {
  const box = document.getElementById('project-detail');
  box.innerHTML = career.projectHTML(career.projects[proj]);
  ptype = String(career.projects[proj].type || 'random').toLowerCase();   // its tab, even when opened by its link
  markNav();   // Interviews or Projects, and its tab
  for (const a of box.querySelectorAll('.next-button')) a.addEventListener('click', (e) => { e.preventDefault(); openProject(Number(a.dataset.k)); });
  for (const a of box.querySelectorAll('.project-back a, .back-button:not(.next-button)')) a.addEventListener('click', (e) => { e.preventDefault(); openType(ptype); });
  for (const c of box.querySelectorAll('.carousel:not(.is-single)')) carousel(c);
  // Opened from a scrap on the Random tab: scroll to that entry once the page is in.
  const hash = jumpTo || decodeURIComponent(location.hash.slice(1));
  jumpTo = '';
  if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 900 * PACE);
  // Room beside the title for the project's shape (the parts never scale).
  const g = layMod.glyphBox(parts, proj), k = unit();
  const h1 = box.querySelector('.project-name');
  h1.style.paddingRight = layMod.hasGlyph(proj) ? `${((g.l + g.r) * k + 28 * k).toFixed(0)}px` : '';
  h1.style.minHeight = `${((g.t + g.b) * k).toFixed(0)}px`;
  // A video's still turns into its player on a click.
  for (const b of box.querySelectorAll('.yt')) {
    b.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.still = b;
      f.src = b.dataset.src || `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`;
      f.title = b.getAttribute('aria-label') || 'Video';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      b.replaceWith(f);
    });
  }
}

function drawLabels(L) {
  pageLabels.replaceChildren(...L.labels.map((l) => {
    if (l.hit) {
      const r = document.createElementNS(NS, 'rect');
      for (const [k, v] of Object.entries({ x: l.x, y: l.y, width: l.w, height: l.h })) r.setAttribute(k, v.toFixed(1));
      r.setAttribute('class', 'hit');
      r.setAttribute('tabindex', 0);
      r.setAttribute('role', 'link');
      r.setAttribute('aria-label', career.projectNames[l.key] || 'Project');
      r.addEventListener('click', () => openProject(l.key));
      r.addEventListener('keydown', (e) => { if (e.key === 'Enter') openProject(l.key); });
      return r;
    }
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
    if (l.maxW) t.dataset.maxW = l.maxW.toFixed(0);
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
  // Names wider than their cell wrap onto more lines, word by word.
  for (const t of pageLabels.querySelectorAll('text[data-max-w]')) {
    const maxW = Number(t.dataset.maxW);
    if (t.getComputedTextLength() <= maxW) continue;
    const words = t.textContent.split(' ');
    const x = t.getAttribute('x');
    t.textContent = '';
    let line = document.createElementNS(NS, 'tspan');
    line.setAttribute('x', x);
    t.appendChild(line);
    for (const w of words) {
      const before = line.textContent;
      line.textContent = before ? `${before} ${w}` : w;
      if (before && line.getComputedTextLength() > maxW) {
        line.textContent = before;
        line = document.createElementNS(NS, 'tspan');
        line.setAttribute('x', x);
        line.setAttribute('dy', '1.2em');
        line.textContent = w;
        t.appendChild(line);
      }
    }
  }
}

// Career: the jobs are a vertical stack. Clicking one opens its details (and
// closes the one that was open), and its part hops up in the corner.
function choose(k) {
  chosen = k;
  renderJobs();
  const L = layoutFor('career');
  laundry.arrange(L.poses, 500);
  light(L);
  showDetails();
}
// On a phone the details sit under the timeline, out of sight, so a tap there
// would seem to do nothing: bring the details up into view (room left above
// the title for its icon).
function showDetails() {
  if (!matchMedia('(max-width: 760px)').matches) return;
  const title = document.querySelector('#career-detail .job-title');
  if (!title) return;
  const top = title.getBoundingClientRect().top + scrollY - 56;
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
}
// The selected company's circle fills in.
function light(L) {
  parts.forEach((s, i) => s.el.classList.toggle('is-lit', !!L?.lit?.includes(i)));
  lit3d();
}
function renderJobs() {
  const box = document.getElementById('career-detail');
  if (chosen < 0) chosen = career.companies.length - 1;
  box.innerHTML = career.listHTML(chosen);
  // The points sit far enough apart for the long bars between them, with a gap
  // each end (parts never scale, so the text spaces out instead).
  const k = unit();
  const lenOf = (s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  const bar = Math.max(...parts.filter((s) => s.kind === 'bar').map(lenOf));
  const radii = parts.filter((s) => s.kind === 'circle').map((s) => s.r).sort((a, b) => b - a);
  const head = parts.find((s) => s.region === 'brain');
  const gap = head.r * 0.3;
  const step = (bar + radii[0] + radii[1] + gap * 3) * k;
  box.querySelector('.jobs')?.style.setProperty('--job-step', `${Math.ceil(step)}px`);
  for (const b of box.querySelectorAll('.job-pick')) b.addEventListener('click', () => choose(Number(b.dataset.k)));
  // Links to project pages move in place.
  for (const a of box.querySelectorAll('.project-link')) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const k = career.projectSlugs.indexOf(a.getAttribute('href').split('/').pop());
      if (k >= 0) openProject(k);
    });
  }
}

// The figure's parts never scale: one drawing unit is the same number of
// pixels on every page. Instead the drawing's window (its viewBox) changes
// size: it frames the circle at home, is a short strip on Career and spans the
// page on Projects, and the drawing's width follows it.
const VIEW = { circle: [0, 0, 400, 420] };
const room = () => Math.min(document.documentElement.clientWidth - 32, 1100);
const unit = () => Math.min(1.3, room() / 400);   // pixels per drawing unit
function viewFor(p) {
  const w = room() / unit();
  if (p === 'career') return [0, 0, Math.min(720, w), layMod.CAREER_STRIP];
  if (p === 'projects' && SCRAP) return [0, 0, w, layMod.PROJECT_STRIP];
  if (p === 'projects') {
    const v = [0, 0, w];
    return [...v, layMod.LAYOUTS.projects(parts, anchors.frame, career.projectNames, v, shownProjects()).height];
  }
  if (p === 'project') return [0, 0, w, layMod.PROJECT_STRIP];
  return VIEW.circle;
}
let vbAnim = 0;
function fitWidth() { svg.style.width = `${(svg.viewBox.baseVal.width * unit()).toFixed(1)}px`; }
function viewBox(to, ms = 900 * PACE) {
  const vb = svg.viewBox.baseVal;
  const from = [vb.x, vb.y, vb.width, vb.height], t0 = performance.now();
  cancelFrame(vbAnim);
  const step = (now) => {
    const k = ms ? Math.min(1, (now - t0) / ms) : 1;
    const v = from.map((f, i) => (f + (to[i] - f) * ease(k)).toFixed(2));
    svg.setAttribute('viewBox', v.join(' '));
    fitWidth();
    fig3d?.resize();
    if (k < 1) vbAnim = frame(step);
  };
  vbAnim = frame(step);
}
fitWidth();
// A new window size re-fits the drawing, and re-lays a section to the new width.
let refit = 0;
window.addEventListener('resize', () => {
  clearTimeout(refit);
  refit = setTimeout(() => {
    if (!laundry) { fitWidth(); return; }
    viewBox(viewFor(page), 0);
    if (page !== 'home') relay(300);
  }, 120);
});
function relay(ms) {
  const L = layoutFor(page);
  laundry.arrange(L.poses, ms);
  drawLabels(L);
}
// A section is laid out on its own text, so it needs the fonts in to measure.
// They load with the page; on a very slow line, don't hold the page up for them:
// lay it out as it is, and again once they're in.
const fontsIn = Promise.all(['700 20px Jost', '400 13px "IBM Plex Mono"'].map((f) => document.fonts.load(f))).catch(() => {});
async function fontsOrSoon() {
  let late = true;
  await Promise.race([fontsIn.then(() => { late = false; }), new Promise((r) => setTimeout(r, 1000))]);
  if (late) fontsIn.then(() => { if (page !== 'home' && laundry?.state === 'arranged') relay(0); });
}

// instant: a fresh load or reload lands with everything already in place (Sam):
// no glide, no fade; only moves between pages animate.
async function go(next, href, k, instant = false) {
  if (next === page && (next !== 'project' || k === undefined || k === proj)) return;
  if (k !== undefined) proj = k;
  if (href) { try { history.pushState({ page: next }, '', href); } catch { /* sandboxed preview */ } }
  const prev = page;
  page = next;
  stir();
  viewed();
  clearTimeout(settle);
  // The old section's text and labels fade out first...
  const FADE = 340 * PACE;
  if (panels[prev]) {
    const old = panels[prev];
    old.classList.remove('is-on');
    setTimeout(() => { if (page !== prev) old.hidden = true; }, FADE);
  }
  pageLabels.classList.remove('is-on');
  if (prev === 'home') {
    // Home's text shares the stage with the figure, so the layout waits for
    // it to finish fading, while the model turns back to face front.
    // He doesn't stop to face front first (Sam): he turns back to the front
    // while the parts are already on their way, from wherever he was.
    drag = null;
    if (mode === '3d') {
      moving(true);
      awaitingGlide = true;
      fig3d.setCircle(false);
      toFront(FADE + 1400 * PACE).then(flatAgain);
    }
    if (!instant) await new Promise((r) => setTimeout(r, FADE));
    if (page !== next) { awaitingGlide = false; return; }   // another click came in meanwhile
    panels.home.hidden = true;
    document.body.classList.remove('is-3d');
  }
  markNav();
  if (next !== 'home') document.body.classList.remove('is-3d');   // also after a quick hop through home
  if (instant) {
    await fontsOrSoon();
    if (page !== next) return;   // already off somewhere else
  }
  ensureLaundry();
  viewBox(viewFor(next), instant ? 0 : undefined);
  if (next === 'career') {
    renderJobs();
    panels.career.hidden = false;   // laid out (still transparent) so its points can be measured
  }
  if (prev === 'career') light(null);
  if (next === 'projects' && SCRAP) renderScrap();
  if (next === 'project') {
    renderProject();
    panels.project.hidden = false;   // laid out (still transparent) so the title can be measured
  }
  if (next === 'home') {
    if (mode === '3d') {
      // The 3D model carries the parts home, and its circle fades back in round them.
      fig3d.setCircle(true);
      moving(true);
      document.body.classList.add('is-3d');
      lit3d();
    }
    if (prev !== 'home') goHome();
    flatAgain();   // nothing to carry home (they were already there)
    showPanel('home');
    return;
  }
  const L = layoutFor(next);
  laundry.arrange(L.poses, instant ? 0 : undefined);
  if (next === 'career') light(L);
  labels();
  if (instant) {
    drawLabels(L);
    pageLabels.classList.add('is-on');
    showPanel(next);
    return;
  }
  // ...and the new ones arrive as the parts settle.
  settle = setTimeout(() => {
    if (page !== next) return;
    drawLabels(L);
    pageLabels.classList.add('is-on');
    showPanel(next);
  }, 700 * PACE);
}
function showPanel(p) {
  const panel = panels[p];
  if (!panel) return;
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add('is-on'));
}

// Section links, in the column and in the compact nav, move in place.
for (const a of compactNav.querySelectorAll('a')) {
  const href = a.getAttribute('href');
  const target = pageOf(href);
  a.addEventListener('click', (e) => {
    e.preventDefault();
    if (__PUBLIC__ || target !== 'projects') { go(target, target === 'home' ? homeHref : href); return; }
    openType(href === '/interviews' ? 'interviews' : lastTab);   // Projects and Interviews share the scrapbook
  });
}
homeLink.addEventListener('click', (e) => { e.preventDefault(); go('home', homeHref); });
// Words in the About text link into the site, and move in place like the nav.
for (const a of document.querySelectorAll('.home-about a[href^="/"]')) {
  a.addEventListener('click', async (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;   // a new tab still works
    const href = a.getAttribute('href');
    const target = pageOf(href);
    e.preventDefault();
    if (target === 'project') {
      ensureLaundry();   // the projects list comes with the parts' layouts
      const k = career.projectSlugs.indexOf(projectFromPath(href));
      if (k >= 0) { openProject(k); return; }
    }
    if (target === 'projects') { openType(lastTab); return; }
    go(target, href);
  });
}
// The Projects tabs: switching tab re-lays the parts in place.
const subNav = document.querySelector('.sub-nav');
if (__PUBLIC__) {
  subNav.remove();
  panels.projects.insertAdjacentHTML('beforeend', '<p class="lede under-construction">Under construction.</p>');
}
function markSub() {
  for (const a of subNav.querySelectorAll('a')) {
    if (a.dataset.type === ptype && (page === 'projects' || page === 'project')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}
async function openType(t, push = true) {
  if (push) { try { history.pushState({ page: 'projects' }, '', typeUrl(t)); } catch { /* sandboxed preview */ } }
  if (t !== 'interviews') lastTab = t;
  viewed();
  if (page !== 'projects') { ptype = t; markNav(); go('projects'); return; }
  if (t === ptype) return;
  ptype = t;
  markNav();
  clearTimeout(settle);
  pageLabels.classList.remove('is-on');
  ensureLaundry();
  viewBox(viewFor('projects'));
  if (SCRAP) renderScrap();
  const L = layoutFor('projects');
  laundry.arrange(L.poses);
  settle = setTimeout(() => {
    if (page !== 'projects') return;
    drawLabels(L);
    pageLabels.classList.add('is-on');
  }, 700 * PACE);
}
for (const a of subNav.querySelectorAll('a')) {
  a.addEventListener('click', (e) => { e.preventDefault(); openType(a.dataset.type); });
}

// A project's slug, as its index (0 if it isn't one we know).
function projectIndex(path) {
  return Math.max(0, career.projectSlugs.indexOf(projectFromPath(path)));
}
window.addEventListener('popstate', () => {
  const p = pageOf(location.pathname);
  const t = typeFromPath(location.pathname);
  if (p === 'projects' && page === 'projects') { openType(t || lastTab, false); return; }
  if (t) ptype = t;
  go(p, null, p === 'project' ? projectIndex(location.pathname) : undefined);
});
// Arriving straight at a section (a load or reload): everything is already in
// place, with no glide or fade-in (Sam). Transitions are switched off until it's laid out.
const first = pageOf(location.pathname);
if (__PUBLIC__ && first === 'projects' && location.pathname.replace(/\/+$/, '') !== '/projects') {
  try { history.replaceState(null, '', '/projects'); } catch { /* sandboxed preview */ }
}
if (typeFromPath(location.pathname)) ptype = typeFromPath(location.pathname);
if (ptype !== 'interviews') lastTab = ptype;
document.body.classList.add('is-landing');
const landed = () => requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('is-landing')));
// The page's first paint comes first; the 3D model a moment after.
requestAnimationFrame(() => setTimeout(start3D));
if (stillMotion) placeMoon(orbitAt(0)); else stir();
trackVisit();
trackOutbound();
viewed();
if (first === 'home') { showPanel('home'); landed(); }
else go(first, null, first === 'project' ? projectIndex(location.pathname) : undefined, true).then(landed);
markNav();

// The hands are drawn over the torso, so where they're eyes on it (We Gotta Go's
// shape) they sit on top.
for (const n of svg.querySelectorAll('.body circle.part-hands')) n.parentNode.appendChild(n);

// Lets a test pin the 3D camera: window.__view3d(yaw, pitch).
window.__view3d = (y, p) => { cancelFrame(anim); fig3d?.setView(y, p); };
