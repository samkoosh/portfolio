import { frame as nextFrame, cancelFrame } from './frame.js';

// "Release": the figure's parts fall into the Vitruvian circle and get tumbled
// like clothes in a washing machine drum. "Put back" eases every part home.
//
// The simulation is 2D (matter.js) in the drawing's own units. It outputs one
// pose per part, { dx, dy, da }: how far the part's centre has moved from its
// resting centre and how far it has turned. The 2D drawing and the 3D model
// both apply the same poses, so the drum works in either mode.

import { restOf } from './rest.js';

// How fast the drum turns, in radians per millisecond (a lap in about 3.9 s).
const DRUM_SPEED = 0.0016;

// The physics only matters once the parts tumble, so it is fetched on its own
// (loadPhysics), and has to be in before release() is called.
let Matter, Engine, Bodies, Body, Composite;
let loading = null;
export function loadPhysics() {
  loading ??= import('matter-js').then((m) => {
    Matter = m.default;
    ({ Engine, Bodies, Body, Composite } = Matter);
  }).catch((e) => { loading = null; throw e; });
  loading.catch(() => {});   // whoever waits on it hears about it; nobody else needs to
  return loading;
}

// Every glide runs at this fraction of its listed time (Sam: 25% faster).
export const PACE = 0.75;

export function createLaundry(parts, frame, onPose, moonAngle = null, down = () => [0, 1], onGlide = () => {}) {
  const rests = parts.map(restOf);
  const still = () => parts.map(() => ({ dx: 0, dy: 0, da: 0 }));
  let poses = still();
  let engine = null, bodies = [], drum = null, moon = null;
  const MOON_R = 6;
  const moonAt = (t) => {
    const a = moonAngle(t);
    return { x: frame.cx + frame.R * Math.cos(a), y: frame.navelY + frame.R * Math.sin(a) };
  };
  // The heart starts inside the torso, so the two ignore each other until the
  // fall has pulled them apart; after that the heart is a part like any other.
  const torsoIx = parts.findIndex((s) => s.kind === 'tri');
  const heartIx = parts.findIndex((s) => s.onTorso);
  const LOOSE = -1;   // a shared negative group: never collide with each other
  let raf = 0, state = 'home';

  function build() {
    // More solver passes than the default, so a pile of parts stays solid
    // instead of sinking into itself.
    engine = Engine.create({
      gravity: { x: 0, y: 1, scale: 0.0012 },
      positionIterations: 14, velocityIterations: 10,
    });
    const opts = { friction: 0.5, frictionAir: 0.006, restitution: 0.2, density: 0.002, slop: 0.01 };
    bodies = parts.map((s, i) => {
      const { c, angle } = rests[i];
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
    // Paddles sit where no part is at rest (top, lower left, lower right).
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
      const d = R - 9;
      segs.push(Bodies.rectangle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 18, 30, { angle: a }));
    }
    // A moving body, not a static one: the solver then knows how fast the wall
    // is going and pushes parts out cleanly, instead of the wall teleporting
    // into them each step. It is far too heavy to be shoved, and is pinned to
    // the centre every step.
    if (heartIx >= 0) {
      bodies[heartIx].collisionFilter.group = LOOSE;
      bodies[torsoIx].collisionFilter.group = LOOSE;
    }
    drum = Body.create({ parts: segs, friction: 0.9, frictionAir: 0 });
    Body.setMass(drum, 1e7);
    Body.setInertia(drum, Infinity);
    // The little black ball riding the circle: it keeps to its orbit, but the
    // parts bump off it. Like the drum it is too heavy to shove, and the two
    // share a group so the ball passes through the wall it sits on.
    const WALL = -2;
    drum.collisionFilter.group = WALL;
    const extra = [];
    if (moonAngle) {
      const at = moonAt(performance.now());
      moon = Bodies.circle(at.x, at.y, MOON_R, { friction: 0.3, frictionAir: 0, restitution: 0.4 });
      Body.setMass(moon, 1e7);
      Body.setInertia(moon, Infinity);
      moon.collisionFilter.group = WALL;
      extra.push(moon);
    }
    Composite.add(engine.world, [drum, ...extra, ...bodies.filter(Boolean)]);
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
    cancelFrame(raf);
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
    let last = t0, simT = t0;
    // Fixed small steps, whatever the frame rate, so fast parts can't pass
    // through each other or the drum wall between frames.
    const STEP = 1000 / 240;
    let acc = 0;
    const step = (now) => {
      acc += Math.min(50, now - last);
      last = now;
      while (acc >= STEP) {
        acc -= STEP;
        simT = now - acc - STEP;
        // The drum starts turning at once and reaches full speed in under a second.
        const ramp = Math.min(1, (now - t0) / 800);
        const rate = ramp * DRUM_SPEED;   // radians per millisecond
        // Gravity always pulls toward the bottom of the screen, however the 3D view is turned.
        [engine.gravity.x, engine.gravity.y] = down();
        Body.setPosition(drum, { x: frame.cx, y: frame.navelY });
        Body.setVelocity(drum, { x: 0, y: 0 });
        Body.setAngularVelocity(drum, rate * (1000 / 60));   // matter.js counts per 1/60 s
        if (moon) {
          // Back onto its orbit, moving as fast as the orbit carries it.
          const at = moonAt(simT), next = moonAt(simT + STEP), k = (1000 / 60) / STEP;
          Body.setPosition(moon, at);
          Body.setVelocity(moon, { x: (next.x - at.x) * k, y: (next.y - at.y) * k });
        }
        Engine.update(engine, STEP);
        // Once the heart is clear of the torso, the two collide like the rest.
        if (heartIx >= 0 && bodies[heartIx].collisionFilter.group === LOOSE) {
          const h = bodies[heartIx], t = bodies[torsoIx];
          if (!Matter.Collision.collides(h, t)?.collided) {
            h.collisionFilter.group = 0;
            t.collisionFilter.group = 0;
          }
        }
      }
      readPoses();
      onPose(poses);
      raf = nextFrame(step);
    };
    raf = nextFrame(step);
  }

  // Ease every part from where it is now to a set of target poses, turning
  // each the short way round.
  //
  // Every part that moves also twists a little about one of its own axes on
  // the way (Sam: "to show that they're 3D"), as pose.tw, an angle the 3D
  // model rolls it by: a bar turns a quarter of the way round its own length,
  // which leaves its square section looking just as it started; the torso
  // turns a little about its height and back. The flat drawing ignores tw.
  const TWIST_TORSO = 0.35;
  function twistOf(i, from, to) {
    const moved = Math.hypot(to.dx - from.dx, to.dy - from.dy) > 2 || Math.abs(to.da - from.da) > 0.02;
    if (!moved) return () => 0;
    // Which way round follows the way it travels, so neighbours don't all turn alike.
    const sign = (to.dx - from.dx) + (to.dy - from.dy) >= 0 ? 1 : -1;
    if (parts[i].kind === 'bar') return (e) => sign * (Math.PI / 2) * e;
    if (parts[i].kind === 'tri') return (e) => sign * TWIST_TORSO * Math.sin(Math.PI * e);
    return () => 0;   // a ball looks the same however it turns
  }
  function glide(targets, ms, endState) {
    ms *= PACE;
    cancelFrame(raf);
    const from = poses.map((p, i) => {
      const turn = Math.atan2(Math.sin(targets[i].da - p.da), Math.cos(targets[i].da - p.da));
      return { ...p, da: targets[i].da - turn, tw: p.tw || 0 };
    });
    const twists = from.map((p, i) => twistOf(i, p, targets[i]));
    const t0 = performance.now();
    const ease = (k) => 1 - Math.pow(1 - k, 3);
    // The twist runs on a gentler curve than the move, so it is still turning
    // as the part slows into place rather than all over at the start.
    const soft = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    onGlide('start', ms);
    const step = (now) => {
      const k = ms > 0 ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;   // 0 ms: straight there
      const e = ease(k), s = soft(k);
      poses = from.map((p, i) => {
        const q = targets[i];
        return {
          dx: p.dx + (q.dx - p.dx) * e, dy: p.dy + (q.dy - p.dy) * e, da: p.da + (q.da - p.da) * e,
          // A twist cut short by a new move eases out as the new one begins.
          tw: p.tw * (1 - s) + twists[i](s),
        };
      });
      onPose(poses);
      if (k < 1) raf = nextFrame(step);
      else { state = endState; poses = targets.map((q) => ({ ...q, tw: 0 })); onPose(poses); onGlide('end'); }
    };
    raf = nextFrame(step);
  }

  function putBack() {
    if (state === 'home') return;
    state = 'returning';
    glide(still(), 1100, 'home');
  }

  // Glide into any arrangement, such as the parts spelling a name.
  function arrange(targets, ms = 1400) {
    state = 'arranging';
    glide(targets, ms, 'arranged');
  }

  // A toss of the 3D model while the parts are in the drum: every part takes
  // the toss's momentum, a push the way it was thrown (vx, vy, drawing units
  // per 1/60 s) plus a swirl about the middle (w, radians per 1/60 s).
  function fling(vx, vy, w) {
    if (state !== 'released' || !engine) return;
    const cap = 14;
    bodies.forEach((b) => {
      if (!b) return;
      const rx = b.position.x - frame.cx, ry = b.position.y - frame.navelY;
      let ux = b.velocity.x + vx - w * ry, uy = b.velocity.y + vy + w * rx;
      const m = Math.hypot(ux, uy);
      if (m > cap) { ux *= cap / m; uy *= cap / m; }
      Body.setVelocity(b, { x: ux, y: uy });
      Body.setAngularVelocity(b, b.angularVelocity + w * 0.5 + (Math.random() - 0.5) * 0.1);
    });
  }

  return {
    release, putBack, arrange, fling,
    get state() { return state; },
    get poses() { return poses; },
    // For tests: the deepest overlap right now, between two parts and between a part and the drum.
    get overlap() {
      if (!engine) return { parts: 0, wall: 0 };
      const live = engine.pairs.list.filter((p) => p.isActive);
      const isDrum = (p) => p.bodyA.parent === drum || p.bodyB.parent === drum;
      const deepest = (list) => Math.max(0, ...list.map((p) => p.collision.depth));
      return { parts: deepest(live.filter((p) => !isDrum(p))), wall: deepest(live.filter(isDrum)) };
    },
  };
}
