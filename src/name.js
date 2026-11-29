import { kit } from './kit.js';

// "SAM", spelled with the figure's own parts, from Sam's sketch:
//   S: a hand (the top corner) and a forearm along the top, a foot down the
//      left, the head in the middle, a foot down the right, and a forearm and
//      a hand (the bottom corner) along the bottom.
//   A: the torso turned point-up, with the heart still on it.
//   M: two legs as the uprights (thigh over shin), the upper arms as the V.
// Returns one pose { dx, dy, da } per part, the same shape the laundry uses.

export function nameTargets(parts, frame) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { torso, head, handL, handR, upperL, foreL, upperR, foreR, thighL, shinL, footL, thighR, shinR, footR } = id;
  const { gap, limbW, legSeg, footLen, armSeg, handR: handR0, headR, torsoW: aW } = size;
  const { put, done } = layout();

  // Letter height: the M's uprights, two leg segments and a knee gap.
  const H = legSeg * 2 + gap;
  const mid = frame.navelY + 6;
  const top = mid - H / 2, bottom = mid + H / 2;
  const space = gap * 2.5;   // between letters

  // Widths, to centre the word.
  const sCol = headR + gap + limbW / 2;     // the S's sides, either side of the head
  const sHalf = sCol + handR0;             // S reaches this far either side of its centre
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
  put(torso, x + aW / 2, bottom - torsoBaseBelow, Math.PI);   // the heart comes with it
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

  return done();
}
