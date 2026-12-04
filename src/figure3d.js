import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { restOf } from './rest.js';
import { beat } from './heart.js';   // lub-dub, in time with the drawing

// An unshaded 3D version of the figure and its circle (the circle, its outer
// arcs and the small orbiting ball; the square and ghost pose stay 2D). Every solid is an extrusion of its 2D shape along z,
// or a sphere for a circle, so an orthographic camera looking straight at the
// front sees exactly the 2D drawing.
//
// SVG space is y-down; three is y-up, so every y is flipped.

const STROKE = 2; // matches the SVG stroke width, in viewBox units

export function createFigure3D(svg, model) {
  const vb = svg.viewBox.baseVal;
  const { shapes, frame } = model;
  const target = new THREE.Vector3(frame.cx, -frame.navelY, 0);

  const canvas = document.createElement('canvas');
  canvas.className = 'figure3d';
  canvas.setAttribute('aria-hidden', 'true');
  svg.parentElement.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(
    vb.x - target.x, vb.x + vb.width - target.x,
    -vb.y - target.y, -(vb.y + vb.height) - target.y,
    -2000, 2000,
  );

  // Unshaded: every face is plain paper white, so the black edges alone show
  // the form as it turns.
  const solid = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  const ink = new LineMaterial({ color: 0x000000, linewidth: 2 });
  // The heart is red, and beats (see render).
  const heartFill = new THREE.MeshBasicMaterial({
    color: 0xe0262d, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  let heartMesh = null;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const group = new THREE.Group();
  scene.add(group);

  // The Vitruvian circle, in the drawing's plane, so it turns with him.
  // Same strokes as the SVG: the circle at 1.2, the outer arcs at 1.6.
  const ringInk = new LineMaterial({ color: 0x000000, linewidth: 1.2 });
  const arcInk = new LineMaterial({ color: 0x000000, linewidth: 1.6 });
  const arcPts = (r, a0, a1, n) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n;
      pts.push(Math.cos(t0) * r, Math.sin(t0) * r, 0, Math.cos(t1) * r, Math.sin(t1) * r, 0);
    }
    return pts;
  };
  const circle = new THREE.Group();
  circle.position.set(frame.cx, -frame.navelY, 0);
  group.add(circle);
  circle.add(new LineSegments2(new LineSegmentsGeometry().setPositions(arcPts(frame.R, 0, Math.PI * 2, 128)), ringInk));
  // Five arcs with a gap between each, turning against the ball (see home.js).
  const outer = new THREE.Group();
  const ARCS = 5, GAP = 0.16, oR2 = frame.R + 14;
  const outerPts = [];
  for (let i = 0; i < ARCS; i++) {
    const a0 = (i / ARCS) * Math.PI * 2 + GAP / 2, a1 = ((i + 1) / ARCS) * Math.PI * 2 - GAP / 2;
    outerPts.push(...arcPts(oR2, a0, a1, 24));
  }
  outer.add(new LineSegments2(new LineSegmentsGeometry().setPositions(outerPts), arcInk));
  circle.add(outer);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  circle.add(moon);
  // Paper and ink come from the page's colours, so dark mode (src/theme.js) inverts the model too.
  function applyTheme() {
    const css = getComputedStyle(document.documentElement);
    const paper = css.getPropertyValue('--paper').trim() || '#ffffff';
    const inkC = css.getPropertyValue('--ink').trim() || '#000000';
    solid.color.set(paper);
    for (const m of [ink, ringInk, arcInk, moon.material]) m.color.set(inkC);
  }
  applyTheme();
  window.addEventListener('themechange', () => { applyTheme(); render(); });
  // a: the ball's angle in SVG terms (y-down), so flip it for three.
  // The circle belongs to home: it fades out as the parts head off to a
  // section, and back in as they come home.
  const circleInks = [ringInk, arcInk, moon.material];
  for (const m of circleInks) m.transparent = true;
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
  function setOrbit(a) {
    moon.position.set(Math.cos(a) * frame.R, -Math.sin(a) * frame.R, 0);
    outer.rotation.z = a;   // SVG turns the arcs by -a; y-flip makes that +a here
    render();
  }

  // Each part lives in its own pivot group, placed at the part's resting
  // centre, so a pose { dx, dy, da } from the laundry drum can move and turn it.
  const edgeLines = (geo, parent, matrix) => {
    const edges = new THREE.EdgesGeometry(geo, 20);
    const g = new LineSegmentsGeometry().fromEdgesGeometry(edges);
    const line = new LineSegments2(g, ink);
    if (matrix) line.applyMatrix4(matrix);
    parent.add(line);
  };

  // Torso depth sets the scale of everything else.
  const tri = shapes.find((s) => s.kind === 'tri');
  const torsoDepth = Math.abs(tri.pts[1][0] - tri.pts[0][0]) * 0.55;

  // Outline for a sphere: a circle that always faces the camera, its silhouette.
  // The low-poly sphere sits just inside it, so from the front it reads as the 2D circle.
  function addRing(mesh, r) {
    const pts = [];
    const N = 64;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      pts.push(Math.cos(a0) * r, Math.sin(a0) * r, 0, Math.cos(a1) * r, Math.sin(a1) * r, 0);
    }
    const ring = new LineSegments2(new LineSegmentsGeometry().setPositions(pts), ink);
    ring.userData = { mesh, r };
    scene.add(ring);   // placed in world space every frame
    silhouettes.push(ring);
  }

  const pivots = [];      // one per non-ghost shape, in order (null: rides on another)
  const silhouettes = []; // spheres get a camera-facing outline circle
  for (const s of shapes) {
    if (s.ghost) continue;
    const c0 = restOf(s).c;
    const pivot = new THREE.Group();
    pivot.position.set(c0[0], -c0[1], 0);
    pivot.userData.rest = pivot.position.clone();
    // The axis a part rolls about on release: a bar's own length, the
    // torso's height, a ball's horizontal. `period` is the turn after which
    // the part looks the same again, so it can settle flat there.
    if (s.kind === 'bar') {
      const ang = -Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
      pivot.userData.axis = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0);
      pivot.userData.period = Math.PI / 2;
    } else if (s.kind === 'tri') {
      pivot.userData.axis = new THREE.Vector3(0, 1, 0);
      pivot.userData.period = Math.PI;
    } else {
      pivot.userData.axis = new THREE.Vector3(1, 0, 0);
      pivot.userData.period = Math.PI * 2;
    }
    pivot.userData.roll = 0;
    pivot.userData.spin = 0;
    group.add(pivot);
    pivots.push(pivot);
    // Children are built in world space, then shifted so the pivot is their origin.
    const local = new THREE.Matrix4().makeTranslation(-c0[0], c0[1], 0);
    if (s.kind === 'tri') {
      const shape = new THREE.Shape(s.pts.map(([x, y]) => new THREE.Vector2(x, -y)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: torsoDepth, bevelEnabled: false });
      geo.translate(-c0[0], c0[1], -torsoDepth / 2);
      const mesh = new THREE.Mesh(geo, solid);
      pivot.add(mesh);
      pivot.userData.mesh = mesh;
      edgeLines(geo, pivot);
    } else if (s.kind === 'bar') {
      const [ax, ay] = s.a, [bx, by] = s.b;
      const len = Math.hypot(bx - ax, by - ay);
      const geo = new THREE.BoxGeometry(len, s.w, s.w);
      const m = new THREE.Matrix4()
        .makeRotationZ(-Math.atan2(by - ay, bx - ax))
        .setPosition((ax + bx) / 2, -(ay + by) / 2, 0)
        .premultiply(local);
      const mesh = new THREE.Mesh(geo, solid);
      mesh.applyMatrix4(m);
      pivot.add(mesh);
      pivot.userData.mesh = mesh;
      edgeLines(geo, pivot, m);
    } else if (s.kind === 'circle') {
      const geo = new THREE.IcosahedronGeometry(s.r, 1);
      const mesh = new THREE.Mesh(geo, s.onTorso ? heartFill : solid);
      if (s.onTorso) heartMesh = mesh;
      pivot.userData.mesh = mesh;
      // The heart sits on the torso's front face; it has its own pivot, so it
      // can leave the torso (on Career it's a point on the timeline).
      if (s.onTorso) mesh.position.z = torsoDepth / 2 + s.r * 0.7;
      pivot.add(mesh);
      addRing(mesh, s.r);
    }
  }

  // Apply laundry poses: shift each pivot and turn it in the drawing's plane.
  // The physics is flat, and every solid is a straight extrusion of its 2D
  // shape centred on the same plane, so parts that don't overlap in 2D can't
  // pass through each other in 3D. Any tilt out of the plane would break that.
  //
  // The one exception is the roll on release: each part spins about its own
  // length (a square bar, so its outline barely changes), then a gentle spring
  // brings it back to lying flat, where the guarantee above holds again.
  const qz = new THREE.Quaternion(), qr = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
  function orient(pv) {
    qz.setFromAxisAngle(zAxis, pv.userData.da || 0);
    qr.setFromAxisAngle(pv.userData.axis, pv.userData.roll + (pv.userData.tw || 0));
    pv.quaternion.copy(qz).multiply(qr);
  }
  function setPose(poses) {
    poses.forEach((p, i) => {
      const pv = pivots[i];
      if (!pv) return;
      pv.position.set(pv.userData.rest.x + p.dx, pv.userData.rest.y - p.dy, 0);
      pv.userData.da = -p.da;
      pv.userData.tw = p.tw || 0;   // a twist on the way somewhere (laundry.js)
      orient(pv);
    });
    render();
  }

  let rollRaf = 0, rollT = 0;
  function rollStep(now) {
    const dt = Math.min(0.05, (now - rollT) / 1000);
    rollT = now;
    let moving = false;
    for (const pv of pivots) {
      if (!pv) continue;
      const u = pv.userData;
      const flat = Math.round(u.roll / u.period) * u.period;
      // Spin dies down, and once slow a spring settles it on the nearest flat side.
      u.spin *= Math.exp(-dt * 1.1);
      if (Math.abs(u.spin) < 6) u.spin += -(u.roll - flat) * 40 * dt - u.spin * 3 * dt;
      u.roll += u.spin * dt;
      if (Math.abs(u.spin) > 0.01 || Math.abs(u.roll - flat) > 0.002) moving = true;
      else { u.roll = 0; u.spin = 0; }
      orient(pv);
    }
    render();
    rollRaf = moving ? requestAnimationFrame(rollStep) : 0;
  }
  // Release: every part gets a random roll, a burst of spin to go with the burst outward.
  function kick() {
    for (const pv of pivots) {
      if (!pv) continue;
      pv.userData.spin += (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 9);
    }
    if (!rollRaf) { rollT = performance.now(); rollRaf = requestAnimationFrame(rollStep); }
  }

  // Normally the canvas covers just the drawing's own box. While the parts
  // travel between pages it covers the whole window instead ("wide"), since
  // a section lays them out well beyond that box (the drawing overflows it).
  let wide = false;
  function resize() {
    const r = svg.getBoundingClientRect();
    const host = svg.parentElement.getBoundingClientRect();
    const de = document.documentElement;
    const a = wide ? { left: 0, top: 0, width: de.clientWidth, height: de.clientHeight } : r;
    canvas.style.left = `${a.left - host.left}px`;
    canvas.style.top = `${a.top - host.top}px`;
    renderer.setSize(a.width, a.height, true);
    // Where the drawing's units land on screen, exactly as the browser places them.
    const m = svg.getScreenCTM();
    const k = m ? m.a : r.width / vb.width;   // screen px per drawing unit
    ink.resolution.set(a.width, a.height);
    ink.linewidth = STROKE * k;
    ringInk.resolution.set(a.width, a.height);
    arcInk.resolution.set(a.width, a.height);
    ringInk.linewidth = 1.2 * k;
    arcInk.linewidth = 1.6 * k;
    // The drawing's viewBox can change (Career shrinks it to a strip), so the
    // camera turns about the middle of what's on show, and its frame is the
    // canvas's own box measured from there.
    target.set(vb.x + vb.width / 2, -(vb.y + vb.height / 2), 0);
    const tx = m ? m.e + target.x * k : r.left + r.width / 2;
    const ty = m ? m.f - target.y * k : r.top + r.height / 2;
    camera.left = (a.left - tx) / k;
    camera.right = (a.left + a.width - tx) / k;
    camera.top = (ty - a.top) / k;
    camera.bottom = (ty - a.top - a.height) / k;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('scroll', () => { if (wide) { resize(); render(); } }, { passive: true });


  // The camera orbits the middle of the drawing on a free trackball: its
  // orientation is a quaternion, so it can turn any way, over the top too.
  const viewQ = new THREE.Quaternion();
  const FRONT = new THREE.Quaternion();
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  function render() {
    const dist = 1000;
    camera.position.set(0, 0, dist).applyQuaternion(viewQ).add(target);
    camera.up.set(0, 1, 0).applyQuaternion(viewQ);
    camera.lookAt(target);
    // Each outline sits on the sphere's camera-facing side, so the sphere's own
    // facets can't bite into the inside of the line.
    const toCam = new THREE.Vector3().subVectors(camera.position, target).normalize();
    group.updateMatrixWorld(true);
    const centre = new THREE.Vector3();
    if (heartMesh && !still) heartMesh.scale.setScalar(document.body.dataset.page !== 'home' ? 1 : beat(performance.now()));   // beats only on the home page, like the drawing
    const co = circleOpacity(performance.now());
    for (const m of circleInks) m.opacity = co;
    circle.visible = co > 0.001;
    for (const ring of silhouettes) {
      const sc = ring.userData.mesh.scale.x;
      ring.scale.setScalar(sc);
      ring.userData.mesh.getWorldPosition(centre);
      ring.quaternion.copy(camera.quaternion);
      ring.position.copy(centre).addScaledVector(toCam, ring.userData.r * sc * 1.02);
    }
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener('resize', () => { resize(); render(); });

  return {
    canvas,
    // Turn about the camera's own up and right axes (so a drag always turns
    // the way it looks on screen, however the model is already turned).
    // c turns about the line of sight (a cartwheel, from dragging round the rim).
    turn(a, b, c = 0) {
      viewQ.multiply(qa.setFromAxisAngle(Y, a)).multiply(qb.setFromAxisAngle(X, b));
      if (c) viewQ.multiply(qa.setFromAxisAngle(Z, c));
      viewQ.normalize();
      render();
    },
    // A turn rate given about the camera's own axes (a: up, b: right, c: line
    // of sight), as seen in the man's own frame: x side to side, y head to
    // toe, z front to back. The camera does the moving, so his frame is the world's.
    toBody(a, b, c) {
      const w = new THREE.Vector3(b, a, c).applyQuaternion(viewQ);
      return { x: w.x, y: w.y, z: w.z };
    },
    // How far from front-on, in radians.
    // Which way is down on screen, in the drawing's own plane (x right, y down),
    // as a unit vector: the laundry's gravity follows it however he is turned.
    down() {
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(viewQ);
      const x = -up.x, y = up.y, m = Math.hypot(x, y);
      return m > 0.05 ? [x / m, y / m] : [0, 1];
    },
    offFront() { return viewQ.angleTo(FRONT); },
    // A soft reset: returns f(e) that eases from the current view (e = 0) to front-on (e = 1), the short way.
    toFrontFrom() {
      const q0 = viewQ.clone();
      return (e) => { viewQ.slerpQuaternions(q0, FRONT, e); render(); };
    },
    setView(y, p) { viewQ.setFromEuler(new THREE.Euler(-p, y, 0, 'YXZ')); render(); },
    setPose,
    setOrbit,
    setCircle,
    setWide(on) { if (wide === on) return; wide = on; resize(); render(); },
    // Which parts are red, as in the drawing: lit[i] for Career's chosen point,
    // and the heart, but only on the home page: elsewhere it is paper white unless chosen.
    setLit(lit, plain) {
      pivots.forEach((pv, i) => {
        const mesh = pv?.userData.mesh;
        if (!mesh) return;
        const red = lit[i] || (mesh === heartMesh && !plain);
        mesh.material = red ? heartFill : solid;
      });
      render();
    },
    kick,
    render,
    resize() { resize(); render(); },
  };
}
