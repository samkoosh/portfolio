import { restOf } from './rest.js';

// The figure's parts as a kit: which index is which part, their sizes, and a
// helper to place each one. Every arrangement (SAM, the easel, the ladder...)
// is built from this. A layout returns one pose { dx, dy, da } per part.

const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function kit(parts) {
  const rests = parts.map(restOf);
  const ix = (pred) => parts.findIndex(pred);
  const all = (pred) => parts.map((s, i) => (pred(s) ? i : -1)).filter((i) => i >= 0);
  const len = (s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);

  const id = {};
  id.torso = ix((s) => s.kind === 'tri');
  id.heart = ix((s) => s.onTorso);
  id.head = ix((s) => s.region === 'brain');
  [id.handL, id.handR] = all((s) => s.kind === 'circle' && s.region === 'hands');
  [id.upperL, id.foreL, id.upperR, id.foreR] = all((s) => s.kind === 'bar' && s.region === 'hands');
  // Legs come in order: left thigh, left shin, left foot, right thigh, right shin, right foot.
  [id.thighL, id.shinL, id.footL, id.thighR, id.shinR, id.footR] = all((s) => s.kind === 'bar' && s.region === 'legs');

  const T = parts[id.torso];
  const size = {
    gap: parts[id.head].r * 0.3,
    limbW: parts[id.thighL].w,
    legSeg: len(parts[id.thighL]),
    footLen: len(parts[id.footL]),
    armSeg: len(parts[id.upperL]),
    handR: parts[id.handL].r,
    headR: parts[id.head].r,
    torsoW: Math.abs(T.pts[1][0] - T.pts[0][0]),
    torsoH: Math.abs(T.pts[2][1] - T.pts[0][1]),
  };

  // A fresh layout: put(part, x, y, angle) places a part's centre at (x, y),
  // turned to `angle` (bars lie along their angle). The heart always rides
  // the torso, so placing the torso places the heart too.
  function layout() {
    const out = parts.map(() => null);
    const put = (i, x, y, angle = 0) => {
      const r = rests[i];
      out[i] = { dx: x - r.c[0], dy: y - r.c[1], da: norm(angle - r.angle) };
      if (i === id.torso) {
        const tc = r.c, hc = rests[id.heart].c;
        const ox = hc[0] - tc[0], oy = hc[1] - tc[1];
        const co = Math.cos(angle), si = Math.sin(angle);
        const hr = rests[id.heart];
        out[id.heart] = { dx: x + ox * co - oy * si - hr.c[0], dy: y + ox * si + oy * co - hr.c[1], da: norm(angle) };
      }
    };
    const done = () => out.map((p) => p || { dx: 0, dy: 0, da: 0 });
    return { put, done };
  }

  // How far the torso's centre sits above its base when turned point-up.
  const torsoBaseBelow = rests[id.torso].c[1] - T.pts[0][1];

  // Where the heart sits from the torso's centre, at rest (torso point-down).
  const heartOffset = [rests[id.heart].c[0] - rests[id.torso].c[0], rests[id.heart].c[1] - rests[id.torso].c[1]];

  return { id, size, layout, torsoBaseBelow, heartOffset };
}
