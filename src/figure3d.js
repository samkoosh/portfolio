import { restOf } from './rest.js';
import { beat } from './heart.js';   // lub-dub, in time with the drawing
import { frame, cancelFrame, onFrameEnd, wake } from './frame.js';
import { createPainter, axisTurn, times, spinVec, slerp, angleTo } from './gl.js';

// An unshaded 3D version of the figure and its circle (the circle, its outer
// arcs and the small orbiting ball; the square and ghost pose stay 2D). Every solid is an extrusion of its 2D shape along z,
// or a sphere for a circle, so an orthographic camera looking straight at the
// front sees exactly the 2D drawing.
//
// SVG space is y-down; 3D is y-up, so every y is flipped.
//
// It is drawn by a few small shaders (gl.js), not a 3D library: flat fills and
// round-capped lines are all it needs.

const STROKE = 2; // matches the SVG stroke width, in viewBox units
const WHITE = [1, 1, 1], BLACK = [0, 0, 0], RED = [0xe0 / 255, 0x26 / 255, 0x2d / 255];
const FRONT = [0, 0, 0, 1];

export function createFigure3D(svg, model) {
  const vb = svg.viewBox.baseVal;
  const { shapes, frame: fr } = model;

  const canvas = document.createElement('canvas');
  canvas.className = 'figure3d';
  canvas.setAttribute('aria-hidden', 'true');
  const paint = createPainter(canvas);   // throws without WebGL, before anything is on the page
  svg.parentElement.appendChild(canvas);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The Vitruvian circle, in the drawing's plane, so it turns with him.
  // Same strokes as the SVG: the circle at 1.2, the outer arcs at 1.6.
  const arcPts = (r, a0, a1, n) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n;
      pts.push(Math.cos(t0) * r, Math.sin(t0) * r, 0, Math.cos(t1) * r, Math.sin(t1) * r, 0);
    }
    return pts;
  };
  const circleAt = [fr.cx, -fr.navelY, 0];
  const ring = paint.lines(arcPts(fr.R, 0, Math.PI * 2, 128));
  // Five arcs with a gap between each, turning against the ball (see home.js).
  const ARCS = 5, GAP = 0.16, oR2 = fr.R + 14;
  const outerPts = [];
  for (let i = 0; i < ARCS; i++) {
    const a0 = (i / ARCS) * Math.PI * 2 + GAP / 2, a1 = ((i + 1) / ARCS) * Math.PI * 2 - GAP / 2;
    outerPts.push(...arcPts(oR2, a0, a1, 24));
  }
  const outer = paint.lines(outerPts);
  const moon = paint.solid(ballTris(6, 24, 16));
  let orbit = 0;   // the ball's angle, in SVG terms (y-down)

  // The circle belongs to home: it fades out as the parts head off to a
  // section, and back in as they come home.
  let circleOn = 1, circleFrom = 1, circleT0 = 0;
  const CIRCLE_MS = 340;
  function circleOpacity(now) {
    const k = Math.min(1, (now - circleT0) / CIRCLE_MS);
    return circleFrom + (circleOn - circleFrom) * k;
  }
  function setCircle(on, instant = false) {
    const now = performance.now();
    circleFrom = instant ? (on ? 1 : 0) : circleOpacity(now);
    circleOn = on ? 1 : 0;
    circleT0 = now;
    render();
  }
  function setOrbit(a) { orbit = a; render(); }

  // Torso depth sets the scale of everything else.
  const tri = shapes.find((s) => s.kind === 'tri');
  const torsoDepth = Math.abs(tri.pts[1][0] - tri.pts[0][0]) * 0.55;

  // Outline for a sphere: a circle that always faces the camera, its silhouette.
  // The low-poly sphere sits just inside it, so from the front it reads as the 2D circle.
  const halo = paint.lines(arcPts(1, 0, Math.PI * 2, 64));   // sized to each ball as it's drawn

  // Each part pivots about its resting centre, so a pose { dx, dy, da } from
  // the laundry drum can move and turn it. Its corners are measured from there.
  const pivots = shapes.filter((s) => !s.ghost).map((s) => {
    const c0 = restOf(s).c;
    const pv = { kind: s.kind, rest: [c0[0], -c0[1]], at: [c0[0], -c0[1], 0], q: FRONT, roll: 0, spin: 0, da: 0, tw: 0, red: !!s.onTorso, heart: !!s.onTorso, lift: 0 };
    // The axis a part rolls about on release: a bar's own length, the
    // torso's height, a ball's horizontal. `period` is the turn after which
    // the part looks the same again, so it can settle flat there.
    if (s.kind === 'bar') {
      const [ax, ay] = s.a, [bx, by] = s.b;
      const ang = -Math.atan2(by - ay, bx - ax);
      pv.axis = [Math.cos(ang), Math.sin(ang), 0];
      pv.period = Math.PI / 2;
      const l = Math.hypot(bx - ax, by - ay) / 2, w = s.w / 2, co = Math.cos(ang), si = Math.sin(ang);
      const mx = (ax + bx) / 2 - c0[0], my = c0[1] - (ay + by) / 2;
      const outline = [[-l, -w], [l, -w], [l, w], [-l, w]].map(([x, y]) => [mx + x * co - y * si, my + x * si + y * co]);
      Object.assign(pv, prism(outline, w));
    } else if (s.kind === 'tri') {
      pv.axis = [0, 1, 0];
      pv.period = Math.PI;
      let outline = s.pts.map(([x, y]) => [x - c0[0], c0[1] - y]);
      const [a, b, c] = outline;
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) outline = [a, c, b];   // anticlockwise, like the bars
      Object.assign(pv, prism(outline, torsoDepth / 2));
    } else {
      pv.axis = [1, 0, 0];
      pv.period = Math.PI * 2;
      pv.r = s.r;
      pv.solid = paint.solid(facetTris(s.r));
      // The heart sits on the torso's front face; it has its own pivot, so it
      // can leave the torso (on Career it's a point on the timeline).
      if (s.onTorso) pv.lift = torsoDepth / 2 + s.r * 0.7;
    }
    return pv;
  });

  // A flat outline (anticlockwise) pushed out to depth d either side of the plane.
  function prism(o, d) {
    const n = o.length, tris = [], edges = [];
    for (let i = 0; i < n; i++) {
      const [x0, y0] = o[i], [x1, y1] = o[(i + 1) % n];
      tris.push(x0, y0, -d, x1, y1, -d, x1, y1, d, x0, y0, -d, x1, y1, d, x0, y0, d);   // side
      if (i > 0 && i < n - 1) {
        const [ax, ay] = o[0];
        tris.push(ax, ay, d, x0, y0, d, x1, y1, d, ax, ay, -d, x1, y1, -d, x0, y0, -d);   // front, back
      }
      edges.push(x0, y0, d, x1, y1, d, x0, y0, -d, x1, y1, -d, x0, y0, -d, x0, y0, d);
    }
    return { solid: paint.solid(tris), edges: paint.lines(edges) };
  }

  // Apply laundry poses: shift each pivot and turn it in the drawing's plane.
  // The physics is flat, and every solid is a straight extrusion of its 2D
  // shape centred on the same plane, so parts that don't overlap in 2D can't
  // pass through each other in 3D. Any tilt out of the plane would break that.
  //
  // The one exception is the roll on release: each part spins about its own
  // length (a square bar, so its outline barely changes), then a gentle spring
  // brings it back to lying flat, where the guarantee above holds again.
  const Z = [0, 0, 1];
  function orient(pv) { pv.q = times(axisTurn(Z, pv.da), axisTurn(pv.axis, pv.roll + pv.tw)); }
  function setPose(poses) {
    poses.forEach((p, i) => {
      const pv = pivots[i];
      if (!pv) return;
      pv.at = [pv.rest[0] + p.dx, pv.rest[1] - p.dy, 0];
      pv.da = -p.da;
      pv.tw = p.tw || 0;   // a twist on the way somewhere (laundry.js)
      orient(pv);
    });
    render();
  }

  let rollRaf = 0, rollT = 0;
  function rollStep(now) {
    const dt = Math.min(0.05, (now - rollT) / 1000);
    rollT = now;
    let moving = false;
    for (const u of pivots) {
      const flat = Math.round(u.roll / u.period) * u.period;
      // Spin dies down, and once slow a spring settles it on the nearest flat side.
      u.spin *= Math.exp(-dt * 1.1);
      if (Math.abs(u.spin) < 6) u.spin += -(u.roll - flat) * 40 * dt - u.spin * 3 * dt;
      u.roll += u.spin * dt;
      if (Math.abs(u.spin) > 0.01 || Math.abs(u.roll - flat) > 0.002) moving = true;
      else { u.roll = 0; u.spin = 0; }
      orient(u);
    }
    render();
    rollRaf = moving ? frame(rollStep) : 0;
  }
  // Release: every part gets a random roll, a burst of spin to go with the burst outward.
  function kick() {
    for (const pv of pivots) pv.spin += (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 9);
    if (!rollRaf) { rollT = performance.now(); rollRaf = frame(rollStep); }
  }

  // Normally the canvas covers just the drawing's own box. While the parts
  // travel between pages it covers the whole window instead ("wide"), since
  // a section lays them out well beyond that box (the drawing overflows it).
  let wide = false;
  const target = [0, 0, 0];
  const view = { q: FRONT, target, width: 0, height: 0, left: 0, right: 1, top: 1, bottom: 0 };
  let k = 1;   // screen px per drawing unit
  function measure() {
    const r = svg.getBoundingClientRect();
    const host = svg.parentElement.getBoundingClientRect();
    const de = document.documentElement;
    const a = wide ? { left: 0, top: 0, width: de.clientWidth, height: de.clientHeight } : r;
    canvas.style.left = `${a.left - host.left}px`;
    canvas.style.top = `${a.top - host.top}px`;
    paint.size(a.width, a.height, Math.min(window.devicePixelRatio || 1, 2));
    // Where the drawing's units land on screen, exactly as the browser places them.
    const m = svg.getScreenCTM();
    k = m ? m.a : r.width / vb.width;
    // The drawing's viewBox can change (Career shrinks it to a strip), so the
    // camera turns about the middle of what's on show, and its frame is the
    // canvas's own box measured from there.
    target[0] = vb.x + vb.width / 2;
    target[1] = -(vb.y + vb.height / 2);
    const tx = m ? m.e + target[0] * k : r.left + r.width / 2;
    const ty = m ? m.f - target[1] * k : r.top + r.height / 2;
    view.width = a.width;
    view.height = a.height;
    view.left = (a.left - tx) / k;
    view.right = (a.left + a.width - tx) / k;
    view.top = (ty - a.top) / k;
    view.bottom = (ty - a.top - a.height) / k;
  }

  // The camera orbits the middle of the drawing on a free trackball: its
  // orientation (view.q) is a quaternion, so it can turn any way, over the top too.
  function draw() {
    if (!(view.width > 0 && view.height > 0 && k > 0)) return;
    const now = performance.now();
    // The heart beats only on the home page, like the drawing.
    const thump = still || document.body.dataset.page !== 'home' ? 1 : beat(now);
    const co = circleOpacity(now);
    const scaleOf = (pv) => (pv.heart ? thump : 1);
    const centre = (pv) => { const o = spinVec(pv.q, [0, 0, pv.lift]); return [pv.at[0] + o[0], pv.at[1] + o[1], pv.at[2] + o[2]]; };
    const fill = (pv) => paint.fill(pv.solid, pv.lift ? centre(pv) : pv.at, pv.q, scaleOf(pv), pv.red ? RED : WHITE, 1, true);

    paint.begin(view);
    // White faces, then the ink, then the red ones.
    for (const pv of pivots) if (!pv.red) fill(pv);
    for (const pv of pivots) if (pv.edges) paint.stroke(pv.edges, pv.at, pv.q, 1, BLACK, 1, STROKE * k);
    // Each ball's outline sits on its camera-facing side, so the ball's own
    // facets can't bite into the inside of the line.
    for (const pv of pivots) {
      if (!pv.r) continue;
      const sc = scaleOf(pv), c = centre(pv), o = spinVec(view.q, [0, 0, pv.r * sc * 1.02]);
      paint.stroke(halo, [c[0] + o[0], c[1] + o[1], c[2] + o[2]], view.q, pv.r * sc, BLACK, 1, STROKE * k);
    }
    for (const pv of pivots) if (pv.red) fill(pv);
    if (co > 0.001) {
      paint.stroke(ring, circleAt, FRONT, 1, BLACK, co, 1.2 * k);
      paint.stroke(outer, circleAt, axisTurn(Z, orbit), 1, BLACK, co, 1.6 * k);   // the SVG turns the arcs by -a; the y-flip makes that +a here
      paint.fill(moon, [circleAt[0] + Math.cos(orbit) * fr.R, circleAt[1] - Math.sin(orbit) * fr.R, 0], FRONT, 1, BLACK, co, false);
    }
  }

  // Changes only mark the picture out of date; it is measured and drawn once,
  // at the end of the frame, however many things moved in it.
  let stale = true, unmeasured = true;
  function render() { stale = true; wake(); }
  function resize() { unmeasured = true; render(); }
  onFrameEnd(() => {
    if (!stale) return;
    stale = false;
    if (unmeasured) { unmeasured = false; measure(); }
    draw();
  });
  paint.onRestored(resize);   // a phone can take the graphics context away in the background
  window.addEventListener('scroll', () => { if (wide) resize(); }, { passive: true });
  window.addEventListener('resize', resize);
  resize();

  const turnBy = (axis, a) => { view.q = times(view.q, axisTurn(axis, a)); };
  return {
    canvas,
    // Turn about the camera's own up and right axes (so a drag always turns
    // the way it looks on screen, however the model is already turned).
    // c turns about the line of sight (a cartwheel, from dragging round the rim).
    turn(a, b, c = 0) {
      turnBy([0, 1, 0], a);
      turnBy([1, 0, 0], b);
      if (c) turnBy(Z, c);
      const m = Math.hypot(...view.q);
      view.q = view.q.map((v) => v / m);
      render();
    },
    // A turn rate given about the camera's own axes (a: up, b: right, c: line
    // of sight), as seen in the man's own frame: x side to side, y head to
    // toe, z front to back. The camera does the moving, so his frame is the world's.
    toBody(a, b, c) {
      const [x, y, z] = spinVec(view.q, [b, a, c]);
      return { x, y, z };
    },
    // Which way is down on screen, in the drawing's own plane (x right, y down),
    // as a unit vector: the laundry's gravity follows it however he is turned.
    down() {
      const up = spinVec(view.q, [0, 1, 0]);
      const x = -up[0], y = up[1], m = Math.hypot(x, y);
      return m > 0.05 ? [x / m, y / m] : [0, 1];
    },
    // How far from front-on, in radians.
    offFront() { return angleTo(view.q, FRONT); },
    // A soft reset: returns f(e) that eases from the current view (e = 0) to front-on (e = 1), the short way.
    toFrontFrom() {
      const q0 = view.q;
      return (e) => { view.q = slerp(q0, FRONT, e); render(); };
    },
    setView(y, p) { view.q = times(axisTurn([0, 1, 0], y), axisTurn([1, 0, 0], -p)); render(); },
    setPose,
    setOrbit,
    setCircle,
    setWide(on) { if (wide === on) return; wide = on; resize(); },
    // Which parts are red, as in the drawing: lit[i] for Career's chosen point,
    // and the heart, but only on the home page: elsewhere it is paper white unless chosen.
    setLit(lit, plain) {
      pivots.forEach((pv, i) => { pv.red = !!lit[i] || (pv.heart && !plain); });
      render();
    },
    kick,
    render,
    resize,
  };
}

// A ball as a low-poly solid: an icosahedron with each face split in four.
function facetTris(r) {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const f = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  const mid = (a, b) => a.map((x, i) => (x + b[i]) / 2);
  const out = [];
  const add = (...ps) => { for (const p of ps) { const m = Math.hypot(...p); out.push(...p.map((x) => (x / m) * r)); } };
  for (let i = 0; i < f.length; i += 3) {
    const a = v[f[i]], b = v[f[i + 1]], c = v[f[i + 2]];
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    add(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return out;
}

// A smooth ball in w slices and h rings, for the little orbiting one.
function ballTris(r, w, h) {
  const p = (x, y) => {
    const u = (x / w) * Math.PI * 2, v = (y / h) * Math.PI;
    return [-r * Math.cos(u) * Math.sin(v), r * Math.cos(v), r * Math.sin(u) * Math.sin(v)];
  };
  const out = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = p(x + 1, y), b = p(x, y), c = p(x, y + 1), d = p(x + 1, y + 1);
      if (y > 0) out.push(...a, ...b, ...d);
      if (y < h - 1) out.push(...b, ...c, ...d);
    }
  }
  return out;
}
