import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { restOf } from './rest.js';

// An unshaded 3D version of the figure (the person only, not the circle,
// square or ghost pose). Every solid is an extrusion of its 2D shape along z,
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
  const group = new THREE.Group();
  scene.add(group);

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
  let torsoPivot = null;
  for (const s of shapes) {
    if (s.ghost) continue;
    const c0 = restOf(s).c;
    if (s.onTorso && torsoPivot) {
      // The heart rides on the torso, so it shares the torso's pivot.
      const t0 = torsoPivot.userData.rest;
      const geo = new THREE.IcosahedronGeometry(s.r, 1);
      const mesh = new THREE.Mesh(geo, solid);
      mesh.position.set(c0[0] - t0.x, -c0[1] - t0.y, torsoDepth / 2 + s.r * 0.7);
      torsoPivot.add(mesh);
      addRing(mesh, s.r);
      pivots.push(null);
      continue;
    }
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
    if (s.kind === 'tri') torsoPivot = pivot;
    // Children are built in world space, then shifted so the pivot is their origin.
    const local = new THREE.Matrix4().makeTranslation(-c0[0], c0[1], 0);
    if (s.kind === 'tri') {
      const shape = new THREE.Shape(s.pts.map(([x, y]) => new THREE.Vector2(x, -y)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: torsoDepth, bevelEnabled: false });
      geo.translate(-c0[0], c0[1], -torsoDepth / 2);
      pivot.add(new THREE.Mesh(geo, solid));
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
      edgeLines(geo, pivot, m);
    } else if (s.kind === 'circle') {
      const geo = new THREE.IcosahedronGeometry(s.r, 1);
      const mesh = new THREE.Mesh(geo, solid);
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
    qr.setFromAxisAngle(pv.userData.axis, pv.userData.roll);
    pv.quaternion.copy(qz).multiply(qr);
  }
  function setPose(poses) {
    poses.forEach((p, i) => {
      const pv = pivots[i];
      if (!pv) return;
      pv.position.set(pv.userData.rest.x + p.dx, pv.userData.rest.y - p.dy, 0);
      pv.userData.da = -p.da;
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

  function resize() {
    const r = svg.getBoundingClientRect();
    const host = svg.parentElement.getBoundingClientRect();
    canvas.style.left = `${r.left - host.left}px`;
    canvas.style.top = `${r.top - host.top}px`;
    renderer.setSize(r.width, r.height, true);
    ink.resolution.set(r.width, r.height);
    ink.linewidth = STROKE * (r.width / vb.width);
    // The drawing's viewBox can change (Career shrinks it to a strip), so the
    // camera's frame follows it, turning about the middle of what's on show.
    target.set(vb.x + vb.width / 2, -(vb.y + vb.height / 2), 0);
    camera.left = vb.x - target.x;
    camera.right = vb.x + vb.width - target.x;
    camera.top = -vb.y - target.y;
    camera.bottom = -(vb.y + vb.height) - target.y;
    camera.updateProjectionMatrix();
  }

  let yaw = 0, pitch = 0;
  function render() {
    const dist = 1000;
    camera.position.set(
      target.x + dist * Math.sin(yaw) * Math.cos(pitch),
      target.y + dist * Math.sin(pitch),
      dist * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    // Each outline sits on the sphere's camera-facing side, so the sphere's own
    // facets can't bite into the inside of the line.
    const toCam = new THREE.Vector3().subVectors(camera.position, target).normalize();
    group.updateMatrixWorld(true);
    const centre = new THREE.Vector3();
    for (const ring of silhouettes) {
      ring.userData.mesh.getWorldPosition(centre);
      ring.quaternion.copy(camera.quaternion);
      ring.position.copy(centre).addScaledVector(toCam, ring.userData.r * 1.02);
    }
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener('resize', () => { resize(); render(); });

  return {
    canvas,
    setView(y, p) { yaw = y; pitch = p; render(); },
    setPose,
    kick,
    render,
    resize() { resize(); render(); },
  };
}
