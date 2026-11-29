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

// Career: a timeline across the top of a short strip. The limb pieces lie
// end to end as the line, the torso is the arrowhead pointing on to the future,
// and each company stands on the line as a part: the newest gets the head,
// then the hands, the feet and any arm pieces the line can spare. The selected
// company's part hops up. Labels carry `key` (the company's index) so the
// page can make them clickable.
export const CAREER_STRIP = 150;   // the drawing's height on Career, in its own units
function career(parts, frame, companies, selected, view = [10, 0, 640]) {
  const { id, size, layout } = kit(parts);
  const { gap, limbW, torsoH } = size;
  const { put, done } = layout();
  const n = companies.length;
  const pool = [id.head, id.handR, id.handL, id.footR, id.footL, id.upperR, id.upperL, id.foreR, id.foreL];
  const markers = pool.slice(0, Math.min(n, pool.length));
  const used = new Set(markers);
  const line = [id.thighL, id.shinL, id.thighR, id.shinR, id.upperL, id.upperR, id.foreL, id.foreR, id.footL, id.footR, id.handL, id.handR].filter((i) => !used.has(i));
  const lenOf = (i) => { const s = parts[i]; return Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); };

  // The parts never scale, so on a narrow screen the line is shorter and any
  // pieces that don't fit stack in rows under it.
  const AXIS_Y = 84;
  const [vx, , vw] = view;
  const axisLen = Math.min(560, vw - 24 - gap - torsoH);
  const total = axisLen + gap + torsoH;
  const x0 = vx + vw / 2 - total / 2;   // centred in the drawing
  const rows = [[]];
  let used0 = 0;
  for (const i of line) {
    const need = lenOf(i) + (rows.at(-1).length ? gap * 2 : 0);
    if (used0 + need > axisLen && rows.at(-1).length) { rows.push([]); used0 = 0; }
    used0 += lenOf(i) + (rows.at(-1).length ? gap * 2 : 0);
    rows.at(-1).push(i);
  }
  rows.forEach((row, r) => {
    // The first row is the line, spread evenly along it; the rest sit snug below.
    const sum = row.reduce((t, i) => t + lenOf(i), 0);
    const spacing = r === 0 && row.length > 1 ? (axisLen - sum) / (row.length - 1) : gap * 2;
    let x = r === 0 ? x0 : x0 + (axisLen - sum - spacing * (row.length - 1)) / 2;
    for (const i of row) {
      put(i, x + lenOf(i) / 2, AXIS_Y + r * (limbW + gap * 3));
      x += lenOf(i) + spacing;
    }
  });
  // Arrowhead: the torso turned point-right, its base a gap past the line.
  put(id.torso, x0 + axisLen + gap + torsoH / 3, AXIS_Y, -Math.PI / 2);

  const labels = [];
  companies.forEach((c, k) => {
    const cx = x0 + ((k + 0.5) / n) * axisLen;
    const m = markers[n - 1 - k];   // newest first
    const lift = k === selected ? 16 : 0;
    const top = AXIS_Y - limbW / 2 - gap - lift;
    if (m !== undefined) {
      const s = parts[m];
      if (s.kind === 'circle') put(m, cx, top - s.r);
      else put(m, cx, top - lenOf(m) / 2, Math.PI / 2);
    } else {
      labels.push({ x: cx, y: top - 4, dot: true, key: k });
    }
    labels.push({ x: cx, y: AXIS_Y + limbW / 2 + 22, text: c.name, anchor: 'middle', key: k, cls: 'company' });
    if (c.when && !String(c.when).startsWith('TODO')) {
      labels.push({ x: cx, y: AXIS_Y + limbW / 2 + 37, text: String(c.when), anchor: 'middle', cls: 'when' });
    }
  });
  return { poses: done(), labels };
}

// Projects: a grid of six glyphs across the whole width, each built from a few
// parts, with a name under each. The circle and square step aside.
export const PROJECTS_H = 330;   // the drawing's height on Projects

// Glyph k's parts, placed with its centre at (x, y). Returns the glyph's
// half-height, so a label can sit under it.
function glyph(k, x, y, put, id, size, torsoBaseBelow) {
  const { gap, limbW, legSeg, handR, torsoH } = size;
  const pair = limbW / 2 + gap / 2;
  const h = legSeg / 2 + gap / 2 + limbW / 2;
  switch (k) {
    case 0: put(id.head, x, y); break;                                        // the head
    case 1: put(id.torso, x, y + torsoH / 2 - torsoBaseBelow, Math.PI); break; // the torso, heart and all
    case 2: put(id.handL, x - handR - gap / 2, y); put(id.handR, x + handR + gap / 2, y); break;  // both hands
    case 3: put(id.foreL, x, y - pair); put(id.foreR, x, y + pair); break;     // forearms, an equals sign
    case 4: put(id.upperL, x - pair, y, Math.PI / 2); put(id.upperR, x + pair, y, Math.PI / 2); break;  // upper arms, a pause sign
    default:                                                                   // a square of leg pieces, feet inside
      put(id.thighL, x, y - h); put(id.shinL, x, y + h);
      put(id.thighR, x - h, y, Math.PI / 2); put(id.shinR, x + h, y, Math.PI / 2);
      put(id.footL, x, y - pair); put(id.footR, x, y + pair);
  }
  return k < 3 ? torsoH / 2 : h + limbW / 2;
}
const GLYPH_PARTS = (id) => [[id.head], [id.torso], [id.handL, id.handR], [id.foreL, id.foreR], [id.upperL, id.upperR],
  [id.thighL, id.shinL, id.thighR, id.shinR, id.footL, id.footR]];

function projects(parts, frame, items, view = [10, 0, 640]) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { put, done } = layout();
  const [vx, , vw] = view;
  const cols = [vx + vw / 6, vx + vw / 2, vx + (vw * 5) / 6];
  const rows = [80, 235];
  const labels = [];
  for (let k = 0; k < 6; k++) {
    const x = cols[k % 3], y = rows[Math.floor(k / 3)];
    const half = glyph(k, x, y, put, id, size, torsoBaseBelow);
    // Each cell is a link to that project's page.
    labels.push({ hit: true, key: k, x: x - vw / 6 + 6, y: y - 75, w: vw / 3 - 12, h: 168 });
    if (items[k]) labels.push({ x, y: y + half + 18, text: items[k], anchor: 'middle', key: k, cls: 'project' });
  }
  return { poses: done(), labels };
}

// One project's page: its glyph stands alone at the top, and every other part
// lies end to end in a row under it, a rule above the page's text.
function project(parts, frame, k, view = [10, 0, 640]) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { put, done } = layout();
  const { gap, limbW } = size;
  const [vx, , vw] = view;
  const cx = vx + vw / 2;
  glyph(k, cx, 80, put, id, size, torsoBaseBelow);
  const mine = new Set(GLYPH_PARTS(id)[k]);
  const rest = GLYPH_PARTS(id).flat().filter((i) => !mine.has(i));
  // Lengthwise size of a piece in the row: a bar's length, a circle's width,
  // the torso lying on its side.
  const along = (i) => {
    const s = parts[i];
    if (s.kind === 'circle') return s.r * 2;
    if (i === id.torso) return size.torsoH;
    return Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  };
  // Rows wrap on a narrow screen, since the parts never scale.
  const sp = gap * 3;
  const rows = [[]];
  let w = 0;
  for (const i of rest) {
    const need = along(i) + (rows.at(-1).length ? sp : 0);
    if (w + need > vw - 24 && rows.at(-1).length) { rows.push([]); w = 0; }
    w += along(i) + (rows.at(-1).length ? sp : 0);
    rows.at(-1).push(i);
  }
  const ROW_Y = 180, STEP = 52;
  rows.forEach((row, r) => {
    const y = ROW_Y + r * STEP;
    const total = row.reduce((t, i) => t + along(i), 0) + sp * (row.length - 1);
    let x = cx - total / 2;
    for (const i of row) {
      const s = parts[i];
      const a = along(i);
      if (i === id.torso) put(i, x + a / 3, y, -Math.PI / 2);
      else if (s.kind === 'circle') put(i, x + a / 2, y + limbW / 2 - s.r);
      else put(i, x + a / 2, y);
      x += a + sp;
    }
  });
  const height = ROW_Y + (rows.length - 1) * STEP + 30;
  return { poses: done(), labels: [], height };
}

export const LAYOUTS = { about, career, projects, project };
