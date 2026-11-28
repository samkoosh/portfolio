import Matter from 'matter-js';

// "Release": the figure's parts fall into the Vitruvian circle and get tumbled
// like clothes in a washing machine drum. "Put back" eases every part home.
//
// The simulation is 2D (matter.js) in the drawing's own units. It outputs one
// pose per part, { dx, dy, da }: how far the part's centre has moved from its
// resting centre and how far it has turned. The 2D drawing and the 3D model
// both apply the same poses, so the drum works in either mode.

import { restOf } from './rest.js';

const { Engine, Bodies, Body, Composite } = Matter;

export function createLaundry(parts, frame, onPose) {
  const rests = parts.map(restOf);
  const still = () => parts.map(() => ({ dx: 0, dy: 0, da: 0 }));
  let poses = still();
  let engine = null, bodies = [], drum = null, paddles = null;
  // The heart rides on the torso (it overlaps it, so it can't be its own body).
  const torsoIx = parts.findIndex((s) => s.kind === 'tri');
  let raf = 0, state = 'home';

  function build() {
    engine = Engine.create({ gravity: { x: 0, y: 1, scale: 0.0012 } });
    const opts = { friction: 0.6, frictionAir: 0.004, restitution: 0.35, density: 0.002 };
    bodies = parts.map((s, i) => {
      const { c, angle } = rests[i];
      if (s.onTorso) return null;
      if (s.kind === 'circle') return Bodies.circle(c[0], c[1], s.r, opts);
      if (s.kind === 'bar') {
        const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
        return Bodies.rectangle(c[0], c[1], len, s.w, { ...opts, angle });
      }
      const verts = s.pts.map(([x, y]) => ({ x, y }));
      const b = Bodies.fromVertices(c[0], c[1], [verts], opts);
      Body.setPosition(b, { x: c[0], y: c[1] });
      return b;
    });

    // The drum: the circle's inside wall, built from short segments, with three
    // small paddles that lift the parts and drop them, like a washer's baffles.
    const { cx, navelY: cy, R } = frame;
    const segs = [];
    const N = 60, T = 24;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const len = (2 * Math.PI * (R + T / 2)) / N + 2;
      segs.push(Bodies.rectangle(cx + Math.cos(a) * (R + T / 2), cy + Math.sin(a) * (R + T / 2), len, T, { angle: a + Math.PI / 2 }));
    }
    drum = Body.create({ parts: segs, isStatic: true, friction: 0.9 });
    // Paddles go in once the pile has settled at the bottom, clear of it.
    const pads = [];
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
      const d = R - 9;
      pads.push(Bodies.rectangle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 18, 30, { angle: a }));
    }
    paddles = Body.create({ parts: pads, isStatic: true, friction: 0.9 });
    Composite.add(engine.world, [drum, ...bodies.filter(Boolean)]);
  }

  function readPoses() {
    const t = bodies[torsoIx];
    poses = bodies.map((b, i) => {
      if (!b) {
        // Carried by the torso: its offset from the torso's centre, turned with it.
        const ox = rests[i].c[0] - rests[torsoIx].c[0], oy = rests[i].c[1] - rests[torsoIx].c[1];
        const co = Math.cos(t.angle), si = Math.sin(t.angle);
        return {
          dx: t.position.x + ox * co - oy * si - rests[i].c[0],
          dy: t.position.y + ox * si + oy * co - rests[i].c[1],
          da: t.angle,
        };
      }
      return {
        dx: b.position.x - rests[i].c[0],
        dy: b.position.y - rests[i].c[1],
        da: b.angle - (parts[i].kind === 'bar' ? rests[i].angle : 0),
      };
    });
  }

  function release() {
    if (state === 'released') return;
    cancelAnimationFrame(raf);
    // Start from wherever the parts are now (they may be mid-way home).
    build();
    bodies.forEach((b, i) => {
      if (!b) return;
      const p = poses[i];
      Body.setPosition(b, { x: rests[i].c[0] + p.dx, y: rests[i].c[1] + p.dy });
      Body.setAngle(b, (parts[i].kind === 'bar' ? rests[i].angle : 0) + p.da);
      // A light burst out from the middle of the body, then gravity takes over.
      const ox = b.position.x - frame.cx, oy = b.position.y - frame.navelY;
      const d = Math.hypot(ox, oy) || 1;
      const kick = 2.2 + Math.random() * 1.6;
      Body.setVelocity(b, { x: (ox / d) * kick, y: (oy / d) * kick - 1.2 });
      Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.12);
    });
    state = 'released';
    const t0 = performance.now();
    let last = t0;
    let paddlesIn = false;
    const step = (now) => {
      const dt = Math.min(32, now - last);
      last = now;
      // The drum sits still for a beat while things fall, then spins up.
      const ramp = (now - t0 - 1100) / 1500;
      if (ramp > 0 && !paddlesIn) { Composite.add(engine.world, paddles); paddlesIn = true; }
      const omega = Math.min(1, Math.max(0, ramp)) * 0.0016 * dt;
      for (const d of [drum, paddles]) {
        Body.setAngle(d, d.angle + omega);
        Body.setAngularVelocity(d, omega);
      }
      Engine.update(engine, dt);
      readPoses();
      onPose(poses);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function putBack() {
    if (state === 'home') return;
    cancelAnimationFrame(raf);
    state = 'returning';
    const from = poses.map((p) => ({ ...p, da: Math.atan2(Math.sin(p.da), Math.cos(p.da)) }));
    const t0 = performance.now();
    const ms = 1100;
    const ease = (k) => 1 - Math.pow(1 - k, 3);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = ease(k);
      poses = from.map((p) => ({ dx: p.dx * (1 - e), dy: p.dy * (1 - e), da: p.da * (1 - e) }));
      onPose(poses);
      if (k < 1) raf = requestAnimationFrame(step);
      else { state = 'home'; poses = still(); onPose(poses); }
    };
    raf = requestAnimationFrame(step);
  }

  return { release, putBack, get state() { return state; }, get poses() { return poses; } };
}
