import { createFigure } from './figure.js';

// Landing: the adult figure with four indicator lines, all running out to a
// column of labels on the right. Top to bottom: About, Timeline, Career, Projects.
const svg = document.getElementById('figure');
const figure = createFigure(svg, () => {}, { pins: false });
svg.querySelector('.body').classList.add('is-static');

document.querySelector('.home-nav').hidden = true;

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

// 3D test: a button turns the person into a flat-shaded 3D model. The camera
// starts dead front (where the model matches the drawing exactly), swings round
// to a three-quarter view, then sways. Pressing again swings back and returns
// to the drawing. The circle, square, ghost pose and labels stay 2D.
const toggle = document.getElementById('toggle3d');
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

let view = { yaw: 0, pitch: 0 };
function sway() {
  const t0 = performance.now();
  const step = (now) => {
    const s = (now - t0) / 1000;
    view = { yaw: 0.65 + 0.35 * Math.sin(s * 0.5), pitch: 0.18 + 0.05 * Math.sin(s * 0.31) };
    fig3d.setView(view.yaw, view.pitch);
    anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}

toggle?.addEventListener('click', async () => {
  if (!fig3d) {
    const { createFigure3D } = await import('./figure3d.js');
    fig3d = createFigure3D(svg, anchors);
    if (laundry) fig3d.setPose(laundry.poses);
    // The canvas sits over the drawing in 3D, so it needs the same click area.
    fig3d.canvas.addEventListener('click', onAreaClick);
    fig3d.canvas.addEventListener('pointermove', onAreaMove);
  }
  if (mode === '2d') {
    mode = '3d';
    toggle.textContent = 'back to 2D';
    fig3d.setView(0, 0);
    document.body.classList.add('is-3d');
    view = { yaw: 0.65, pitch: 0.18 };
    swing(0, 0.65, 0, 0.18, 1400, () => { if (mode === '3d') sway(); });
  } else {
    mode = '2d';
    toggle.textContent = 'view in 3D';
    swing(view.yaw, 0, view.pitch, 0, 900, () => document.body.classList.remove('is-3d'));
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

async function ensureLaundry() {
  if (laundry) return;
  const [{ createLaundry }, rest, name] = await Promise.all([import('./laundry.js'), import('./rest.js'), import('./name.js')]);
  restMod = rest;
  laundry = createLaundry(parts, anchors.frame, applyPoses);
  nameTargets = name.nameTargets(parts, anchors.frame);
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
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const [cx, cy, r] = anchors.ring;
  return Math.hypot(pt.x - cx, pt.y - cy) <= r + 20;   // the circle and its outer ring
};
function onAreaClick(e) { if (!e.target.closest?.('a') && inArea(e)) cycle(); }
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

// Lets a test pin the 3D camera: window.__view3d(yaw, pitch).
window.__view3d = (y, p) => { cancelAnimationFrame(anim); fig3d?.setView(y, p); };
