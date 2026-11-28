import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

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

  const edgeLines = (geo, matrix) => {
    const edges = new THREE.EdgesGeometry(geo, 20);
    const g = new LineSegmentsGeometry().fromEdgesGeometry(edges);
    const line = new LineSegments2(g, ink);
    if (matrix) line.applyMatrix4(matrix);
    group.add(line);
  };

  // Torso depth sets the scale of everything else.
  const tri = shapes.find((s) => s.kind === 'tri');
  const torsoDepth = Math.abs(tri.pts[1][0] - tri.pts[0][0]) * 0.55;

  const silhouettes = []; // spheres get a camera-facing outline circle
  for (const s of shapes) {
    if (s.ghost) continue;
    if (s.kind === 'tri') {
      const shape = new THREE.Shape(s.pts.map(([x, y]) => new THREE.Vector2(x, -y)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: torsoDepth, bevelEnabled: false });
      geo.translate(0, 0, -torsoDepth / 2);
      group.add(new THREE.Mesh(geo, solid));
      edgeLines(geo);
    } else if (s.kind === 'bar') {
      const [ax, ay] = s.a, [bx, by] = s.b;
      const len = Math.hypot(bx - ax, by - ay);
      const geo = new THREE.BoxGeometry(len, s.w, s.w);
      const m = new THREE.Matrix4()
        .makeRotationZ(-Math.atan2(by - ay, bx - ax))
        .setPosition((ax + bx) / 2, -(ay + by) / 2, 0);
      const mesh = new THREE.Mesh(geo, solid);
      mesh.applyMatrix4(m);
      group.add(mesh);
      edgeLines(geo, m);
    } else if (s.kind === 'circle') {
      const geo = new THREE.IcosahedronGeometry(s.r, 1);
      const mesh = new THREE.Mesh(geo, solid);
      // The heart sits on the chest, poking out of the torso's front face.
      const z = s.onTorso ? torsoDepth / 2 + s.r * 0.7 : 0;
      mesh.position.set(s.c[0], -s.c[1], z);
      group.add(mesh);
      // Outline: a circle that always faces the camera, the sphere's silhouette.
      // The low-poly sphere sits just inside it, so from the front it reads as the 2D circle.
      const pts = [];
      const N = 64;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
        pts.push(Math.cos(a0) * s.r, Math.sin(a0) * s.r, 0, Math.cos(a1) * s.r, Math.sin(a1) * s.r, 0);
      }
      const g = new LineSegmentsGeometry().setPositions(pts);
      const ring = new LineSegments2(g, ink);
      ring.position.copy(mesh.position);
      ring.userData = { centre: mesh.position.clone(), r: s.r };
      group.add(ring);
      silhouettes.push(ring);
    }
  }

  function resize() {
    const r = svg.getBoundingClientRect();
    const host = svg.parentElement.getBoundingClientRect();
    canvas.style.left = `${r.left - host.left}px`;
    canvas.style.top = `${r.top - host.top}px`;
    renderer.setSize(r.width, r.height, true);
    ink.resolution.set(r.width, r.height);
    ink.linewidth = STROKE * (r.width / vb.width);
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
    for (const ring of silhouettes) {
      ring.quaternion.copy(camera.quaternion);
      ring.position.copy(ring.userData.centre).addScaledVector(toCam, ring.userData.r * 1.02);
    }
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener('resize', () => { resize(); render(); });

  return {
    canvas,
    setView(y, p) { yaw = y; pitch = p; render(); },
    render,
  };
}
