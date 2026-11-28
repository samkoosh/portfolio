import { createFigure } from './figure.js';

// Landing: the adult figure with four indicator lines, all running out to a
// column of labels on the right. Top to bottom: About, Timeline, Career, Projects.
const svg = document.getElementById('figure');
const figure = createFigure(svg, () => {}, { pins: false });
svg.querySelector('.body').classList.add('is-static');

document.querySelector('.home-nav').hidden = true;

const NS = 'http://www.w3.org/2000/svg';
const COLUMN = 450;   // where every line ends; labels start just past it

// Every line leaves its body part on a 45-degree diagonal, then runs straight
// out to the column. `rise` is how far the diagonal climbs (negative drops).
const LINKS = [
  { href: '/about', label: 'About', from: 'headTop', rise: 32 },
  { href: '/timeline', label: 'Timeline', from: 'heart', rise: -36 },
  { href: '/career', label: 'Career', from: 'legs', rise: 30 },
  { href: '/projects', label: 'Projects', from: 'footR', rise: 40 },
];

const made = LINKS.map((l) => {
  const a = document.createElementNS(NS, 'a');
  a.setAttribute('href', l.href);
  a.setAttribute('class', 'lead');
  const line = document.createElementNS(NS, 'polyline');
  const dot = document.createElementNS(NS, 'circle');
  const text = document.createElementNS(NS, 'text');
  text.textContent = l.label;
  dot.setAttribute('r', 5);
  a.append(line, dot, text);
  svg.appendChild(a);
  return { ...l, line, dot, text };
});

const anchors = figure.draw(30, 0);
for (const m of made) {
  const [x, y] = anchors[m.from];
  const ly = y - m.rise;
  const pts = [[x, y], [x + Math.abs(m.rise), ly], [COLUMN, ly]];
  m.line.setAttribute('points', pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '));
  m.dot.setAttribute('cx', COLUMN);
  m.dot.setAttribute('cy', ly);
  m.text.setAttribute('x', COLUMN + 14);
  m.text.setAttribute('y', ly + 8);
}

// A small circle orbiting the outer Vitruvian circle, one lap every 24 seconds.
// It sits behind the figure, and holds still for people who turn off motion.
const [ox, oy, oR] = anchors.ring;
const moon = document.createElementNS(NS, 'circle');
moon.setAttribute('class', 'orbit');
moon.setAttribute('r', 6);
svg.querySelector('.backdrop').appendChild(moon);
const LAP = 24000;
const placeMoon = (a) => {
  moon.setAttribute('cx', (ox + oR * Math.cos(a)).toFixed(2));
  moon.setAttribute('cy', (oy + oR * Math.sin(a)).toFixed(2));
};
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  placeMoon(-Math.PI / 4);
} else {
  const spin = (now) => {
    placeMoon(-Math.PI / 2 + ((now % LAP) / LAP) * Math.PI * 2);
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

releaseBtn?.addEventListener('click', async () => {
  if (!laundry) {
    const [{ createLaundry }, rest] = await Promise.all([import('./laundry.js'), import('./rest.js')]);
    restMod = rest;
    laundry = createLaundry(parts, anchors.frame, applyPoses);
    window.__laundry = laundry;
  }
  if (laundry.state === 'released') {
    laundry.putBack();
    releaseBtn.textContent = 'release';
    // Labels come back once everyone is home.
    setTimeout(() => { if (laundry.state === 'home') document.body.classList.remove('is-released'); }, 1150);
  } else {
    laundry.release();
    releaseBtn.textContent = 'put back';
    document.body.classList.add('is-released');
  }
});

// Lets a test pin the 3D camera: window.__view3d(yaw, pitch).
window.__view3d = (y, p) => { cancelAnimationFrame(anim); fig3d?.setView(y, p); };
