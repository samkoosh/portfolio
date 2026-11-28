import { kit } from './kit.js';

// Each section of the site is a new arrangement of the same parts. A layout
// returns { poses, labels }: one pose per part, and any text that goes with
// the arrangement, in the drawing's own units.

const GROUND = 392;

// About: a portrait on an easel. The arm pieces frame the head, the torso is
// the easel's peak, the feet are the ledge with a hand capping each end, and
// the legs splay down to the floor.
function about(parts, frame) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { gap, limbW, legSeg, footLen, handR, headR } = size;
  const { put, done } = layout();
  const cx = frame.cx;
  const splay = 0.2;
  const legRun = (legSeg * 2 + gap) * Math.cos(splay);
  const ledgeY = GROUND - 1 - legRun - gap - limbW / 2;
  const edge = headR + gap + limbW / 2;              // frame bars, out from the head's centre
  const headY = ledgeY - limbW / 2 - gap - limbW / 2 - edge;

  put(id.head, cx, headY);
  put(id.foreL, cx, headY - edge);
  put(id.foreR, cx, headY + edge);
  put(id.upperL, cx - edge, headY, Math.PI / 2);
  put(id.upperR, cx + edge, headY, Math.PI / 2);
  put(id.torso, cx, headY - edge - limbW / 2 - gap - torsoBaseBelow, Math.PI);

  put(id.footL, cx - footLen / 2 - gap / 2, ledgeY);
  put(id.footR, cx + footLen / 2 + gap / 2, ledgeY);
  const capX = footLen + gap / 2 + gap + handR;
  put(id.handL, cx - capX, ledgeY);
  put(id.handR, cx + capX, ledgeY);

  const top = ledgeY + limbW / 2 + gap;
  for (const [thigh, shin, side] of [[id.thighL, id.shinL, -1], [id.thighR, id.shinR, 1]]) {
    const ux = Math.sin(splay) * side, uy = Math.cos(splay);
    const x0 = cx + side * (footLen * 0.55);
    const ang = Math.atan2(uy, ux);
    put(thigh, x0 + ux * legSeg / 2, top + uy * legSeg / 2, ang);
    const s0 = legSeg + gap + legSeg / 2;
    put(shin, x0 + ux * s0, top + uy * s0, ang);
  }
  return { poses: done(), labels: [] };
}

// Career: a ladder. The legs are the rails, the arm pieces are the rungs (one
// per job, newest at the top), the feet are its footings, and the head and
// torso stand at the top with the hands on the rails.
function career(parts, frame, items) {
  const { id, size, layout } = kit(parts);
  const { gap, limbW, legSeg, armSeg, handR, headR, torsoH } = size;
  const { put, done } = layout();
  const cx = frame.cx;
  const railX = armSeg / 2 + gap + limbW / 2;
  const railH = legSeg * 2 + gap;
  const footY = GROUND - 1 - limbW / 2;
  const bottom = footY - limbW / 2 - gap;
  const top = bottom - railH;

  for (const [thigh, shin, foot, side] of [[id.thighL, id.shinL, id.footL, -1], [id.thighR, id.shinR, id.footR, 1]]) {
    const x = cx + side * railX;
    put(thigh, x, top + legSeg / 2, Math.PI / 2);
    put(shin, x, bottom - legSeg / 2, Math.PI / 2);
    put(foot, x + side * (size.footLen / 2 - limbW / 2), footY);
  }
  const rungs = [id.foreL, id.foreR, id.upperL, id.upperR];
  const labels = [];
  rungs.forEach((r, k) => {
    const y = top + ((k + 0.5) * railH) / rungs.length;
    put(r, cx, y);
    if (items[k]) labels.push({ x: cx + railX + limbW / 2 + gap * 2, y: y + 4, text: items[k] });
  });
  // The climber, standing on the top of the ladder.
  const apex = top - gap;
  const torsoC = apex - (torsoH * 2) / 3;
  put(id.torso, cx, torsoC);
  put(id.head, cx, torsoC - torsoH / 3 - gap - headR);
  put(id.handL, cx - railX, top - gap - handR);
  put(id.handR, cx + railX, top - gap - handR);
  return { poses: done(), labels };
}

// Projects: a grid of six glyphs, each built from a few parts, with a name
// under each.
function projects(parts, frame, items) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { gap, limbW, legSeg, handR, torsoH } = size;
  const { put, done } = layout();
  const cols = [frame.cx - 110, frame.cx, frame.cx + 110];
  const rows = [frame.navelY - 62, frame.navelY + 63];
  const labels = [];
  const label = (k, x, y) => { if (items[k]) labels.push({ x, y, text: items[k], anchor: 'middle' }); };

  // 1: the head.
  put(id.head, cols[0], rows[0]);
  // 2: the torso, point up, heart and all.
  put(id.torso, cols[1], rows[0] + torsoH / 2 - torsoBaseBelow, Math.PI);
  // 3: both hands, side by side.
  put(id.handL, cols[2] - handR - gap / 2, rows[0]);
  put(id.handR, cols[2] + handR + gap / 2, rows[0]);
  const row0Label = rows[0] + torsoH / 2 + 18;
  [0, 1, 2].forEach((k) => label(k, cols[k], row0Label));

  // 4: forearms, an equals sign.
  const pair = limbW / 2 + gap / 2;
  put(id.foreL, cols[0], rows[1] - pair);
  put(id.foreR, cols[0], rows[1] + pair);
  // 5: upper arms, a pause sign.
  put(id.upperL, cols[1] - pair, rows[1], Math.PI / 2);
  put(id.upperR, cols[1] + pair, rows[1], Math.PI / 2);
  // 6: a square of leg pieces with the feet inside.
  const h = legSeg / 2 + gap / 2 + limbW / 2;
  put(id.thighL, cols[2], rows[1] - h);
  put(id.shinL, cols[2], rows[1] + h);
  put(id.thighR, cols[2] - h, rows[1], Math.PI / 2);
  put(id.shinR, cols[2] + h, rows[1], Math.PI / 2);
  put(id.footL, cols[2], rows[1] - pair);
  put(id.footR, cols[2], rows[1] + pair);
  const row1Label = rows[1] + h + limbW / 2 + 18;
  [3, 4, 5].forEach((k) => label(k, cols[k - 3], row1Label));
  return { poses: done(), labels };
}

export const LAYOUTS = { about, career, projects };
