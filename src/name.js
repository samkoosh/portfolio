import { restOf } from './rest.js';

// "SAM", spelled with the figure's own parts, from Sam's sketch:
//   S: a hand (the top corner) and a forearm along the top, a foot down the
//      left, the head in the middle, a foot down the right, and a forearm and
//      a hand (the bottom corner) along the bottom.
//   A: the torso turned point-up, with the heart still on it.
//   M: two legs as the uprights (thigh over shin), the upper arms as the V.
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
  const sCol = headR + gap + limbW / 2;     // the S's sides, either side of the head
  const sHalf = sCol + handR0;             // S reaches this far either side of its centre
  const aW = Math.abs(T.pts[1][0] - T.pts[0][0]);
  const th = (60 * Math.PI) / 180;                                 // feet slope in the M
  const vHalf = Math.cos(th) * armSeg + gap / 2 + Math.sin(th) * limbW; // half-width of the V
  const mInner = vHalf + gap;                                       // V centre to an upright's inner edge
  const mW = (mInner + limbW) * 2;
  const total = sHalf * 2 + space + aW + space + mW;
  let x = frame.cx - total / 2;

  // S.
  const sx = x + sHalf;
  const barY = top + limbW / 2, barY2 = bottom - limbW / 2;
  const barX = handR0 + gap + armSeg / 2;   // from a corner hand to its forearm's centre
  put(handL, sx - sCol, barY);
  put(foreR, sx - sCol + barX, barY);
  put(footL, sx - sCol, barY + handR0 + gap + footLen / 2, Math.PI / 2);
  put(head, sx, mid);
  put(footR, sx + sCol, barY2 - handR0 - gap - footLen / 2, Math.PI / 2);
  put(handR, sx + sCol, barY2);
  put(foreL, sx + sCol - barX, barY2);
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
  for (const [thigh, shin, inner, side] of [[thighL, shinL, upperL, -1], [thighR, shinR, upperR, 1]]) {
    const ux = mc + side * (mInner + limbW / 2);
    put(thigh, ux, top + legSeg / 2, Math.PI / 2);
    put(shin, ux, bottom - legSeg / 2, Math.PI / 2);
    // Each inner stroke runs from the top of its upright down towards the
    // middle, stopping a gap short of the other.
    const fx = mc + side * (Math.cos(th) * armSeg / 2 + gap / 2 + Math.sin(th) * limbW / 2);
    const fy = top + Math.sin(th) * armSeg / 2 + limbW / 2;
    put(inner, fx, fy, side < 0 ? th : -th);
  }

  return out.map((p) => p || { dx: 0, dy: 0, da: 0 });
}
