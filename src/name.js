import { restOf } from './rest.js';

// "SAM", spelled with the figure's own parts, from Sam's sketch:
//   S: a hand and a forearm on top, the head in the middle, a forearm and a
//      hand at the bottom.
//   A: the torso turned point-up, with the heart still on it.
//   M: two legs as the uprights (thigh over shin), the feet as the V.
//   The two upper arms sit on either side of the word, like dashes.
// Returns one pose { dx, dy, da } per part, the same shape the laundry uses.

const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function nameTargets(parts, frame) {
  const rests = parts.map(restOf);
  const ix = (pred) => parts.findIndex(pred);
  const all = (pred) => parts.map((s, i) => (pred(s) ? i : -1)).filter((i) => i >= 0);
  const len = (s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);

  const torso = ix((s) => s.kind === 'tri');
  const heart = ix((s) => s.onTorso);
  const head = ix((s) => s.region === 'brain');
  const [handL, handR] = all((s) => s.kind === 'circle' && s.region === 'hands');
  const [upperL, foreL, upperR, foreR] = all((s) => s.kind === 'bar' && s.region === 'hands');
  // Legs come in order: left thigh, left shin, left foot, right thigh, right shin, right foot.
  const [thighL, shinL, footL, thighR, shinR, footR] = all((s) => s.kind === 'bar' && s.region === 'legs');

  const T = parts[torso];
  const gap = parts[head].r * 0.3;
  const limbW = parts[thighL].w;
  const legSeg = len(parts[thighL]);
  const footLen = len(parts[footL]);
  const armSeg = len(parts[upperL]);
  const handR0 = parts[handL].r;
  const headR = parts[head].r;

  // Letter height: the M's uprights, two leg segments and a knee gap.
  const H = legSeg * 2 + gap;
  const mid = frame.navelY + 6;
  const top = mid - H / 2, bottom = mid + H / 2;
  const space = gap * 2.5;   // between letters

  const out = parts.map(() => null);
  // Place part i with its centre at (x, y), at absolute angle `angle`.
  const put = (i, x, y, angle = 0) => {
    const r = rests[i];
    out[i] = { dx: x - r.c[0], dy: y - r.c[1], da: norm(angle - r.angle) };
  };

  // Widths, to centre the word.
  const sHalf = armSeg / 2 + 0.28 * armSeg + gap + handR0 * 2;   // S reaches this far either side of its centre
  const aW = Math.abs(T.pts[1][0] - T.pts[0][0]);
  const th = (60 * Math.PI) / 180;                                 // feet slope in the M
  const vHalf = Math.cos(th) * footLen + gap / 2 + Math.sin(th) * limbW; // half-width of the V
  const mInner = vHalf + gap;                                       // V centre to an upright's inner edge
  const mW = (mInner + limbW) * 2;
  const total = armSeg + space + sHalf * 2 + space + aW + space + mW + space + armSeg;
  let x = frame.cx - total / 2;

  // Dash on the left.
  put(upperL, x + armSeg / 2, mid);
  x += armSeg + space;

  // S.
  const sx = x + sHalf;
  const shift = 0.28 * armSeg;
  const barY = top + limbW / 2, barY2 = bottom - limbW / 2;
  put(foreR, sx + shift, barY);
  put(handL, sx + shift - armSeg / 2 - gap - handR0, barY);
  put(head, sx, mid);
  put(foreL, sx - shift, barY2);
  put(handR, sx - shift + armSeg / 2 + gap + handR0, barY2);
  x += sHalf * 2 + space;

  // A: the torso turned half a turn about its centre, so the base sits on the line.
  const tc = rests[torso].c;
  const baseBelow = tc[1] - T.pts[0][1];          // after the turn, the base is this far below the centre
  const ac = [x + aW / 2, bottom - baseBelow];
  put(torso, ac[0], ac[1], Math.PI);
  // The heart rides the torso: same turn, carried with it.
  const hc = rests[heart].c;
  put(heart, ac[0] - (hc[0] - tc[0]), ac[1] - (hc[1] - tc[1]), Math.PI);
  x += aW + space;

  // M.
  const mc = x + mW / 2;
  for (const [thigh, shin, foot, side] of [[thighL, shinL, footL, -1], [thighR, shinR, footR, 1]]) {
    const ux = mc + side * (mInner + limbW / 2);
    put(thigh, ux, top + legSeg / 2, Math.PI / 2);
    put(shin, ux, bottom - legSeg / 2, Math.PI / 2);
    // Each foot runs from the top of its upright down towards the middle,
    // stopping a gap short of the other foot.
    const fx = mc + side * (Math.cos(th) * footLen / 2 + gap / 2 + Math.sin(th) * limbW / 2);
    const fy = top + Math.sin(th) * footLen / 2 + limbW / 2;
    put(foot, fx, fy, side < 0 ? th : -th);
  }
  x += mW + space;

  // Dash on the right.
  put(upperR, x + armSeg / 2, mid);

  return out.map((p) => p || { dx: 0, dy: 0, da: 0 });
}
