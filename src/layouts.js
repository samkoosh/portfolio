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

// Career: the man's circles are the points on the timeline (newest first: the
// head, a hand, the other hand, and the heart, out of the torso for once), with
// the torso under the last one, point-up. The long leg pieces join the points as the line,
// and the arm pieces build a small icon just after the selected company's big title. Whatever
// is left over lies in a row under the timeline.
//
// `geo` comes from the page, in drawing units: `points[k]` is company k's
// point, `name` the right end and middle of the selected company's title.
export const CAREER_STRIP = 6;   // the drawing's own height on Career; the parts hang below it
export const CAREER_POINTS = 4;  // companies that get a circle (the rest keep a drawn dot)
function career(parts, frame, companies, selected, geo) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { gap, limbW } = size;
  const { put, done } = layout();
  const lenOf = (i) => { const s = parts[i]; return Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); };
  if (!geo || !geo.points.length) return { poses: done(), labels: [] };

  // Points, newest first.
  const order = companies.map((_, k) => k).reverse().filter((k) => geo.points[k]);
  const circles = [id.head, id.handR, id.handL, id.heart];
  const placed = [];   // { y, r } of each point that has a part, top to bottom
  order.slice(0, CAREER_POINTS).forEach((k, n) => {
    const { x, y } = geo.points[k];
    put(circles[n], x, y);
    const c = circles[n];
    placed.push({ x, y, r: parts[c].r, part: c, k });
  });

  // The selected company's icon, built from the arm pieces (short, all the
  // same length), so the long leg pieces are free for the line (Sam).
  const legs = [id.thighL, id.shinL, id.thighR, id.shinR];
  const arms = [id.upperL, id.foreL, id.upperR, id.foreR];
  const pitch = limbW + gap;
  const designs = [
    // four uprights
    (cx, cy, take) => take(4).forEach((b, n) => put(b, cx + (n - 1.5) * pitch, cy, Math.PI / 2)),
    // three rungs
    (cx, cy, take) => take(3).forEach((b, n) => put(b, cx, cy + (n - 1) * pitch)),
    // FuzzyBot: a square of four arm bars, set as a pinwheel so the corners
    // close without any bar crossing another, and a short foot bar coming
    // off its left side at an angle (Sam).
    (cx, cy, take, takeLong, takeShort) => {
      const sides = take(4), [nub] = takeShort(1);
      const S = lenOf(sides[0]), F = lenOf(nub), w = limbW, g = gap / 2;
      const half = (S + w) / 2 + g;   // centre to the outside edge
      const lean = F * Math.cos(Math.PI / 4);
      const W = lean + gap + 2 * half;
      const qx = cx - W / 2 + lean + gap + half;   // the square's centre
      const o = half - w / 2;                       // centre to each bar's centre line
      put(sides[0], qx - w / 2 - g, cy - o);                 // top, pushed left
      put(sides[1], qx + o, cy - w / 2 - g, Math.PI / 2);    // right, pushed up
      put(sides[2], qx + w / 2 + g, cy + o);                 // bottom, pushed right
      put(sides[3], qx - o, cy + w / 2 + g, Math.PI / 2);    // left, pushed down
      // Up and out from the left side.
      const ox = qx - half - gap * 0.7, oy = cy - S / 4;
      put(nub, ox - (F / 2) * Math.cos(Math.PI / 4), oy - (F / 2) * Math.sin(Math.PI / 4), Math.PI / 4);
    },
    // Cloaked's tent: a long bar rising to the peak on the left, and the
    // smallest bar coming down on the right, a small gap below the long one's
    // top end, its outer edge in line with that end (Sam).
    (cx, cy, take, takeLong, takeShort) => {
      const [long] = takeLong(1), [short] = takeShort(1);
      const L = lenOf(long), S = lenOf(short), w = limbW, g = gap * 0.6;
      const c = Math.cos(TENT), sn = Math.sin(TENT);
      const u = [c, -sn], v = [c, sn];   // up the long bar, down the short one
      // Build around the peak P = (0, 0) (the long bar's top end), then centre it.
      const longC = [-u[0] * L / 2, -u[1] * L / 2];
      // The short bar starts a small gap past the long bar's side, its outer
      // edge flush with the long bar's top end (Sam).
      const q = w / 2 + g;
      const shortC = [-u[0] * w / 2 + v[0] * (q + S / 2), -u[1] * w / 2 + v[1] * (q + S / 2)];
      const xs = [-u[0] * L - w, shortC[0] + v[0] * S / 2 + w];
      const ys = [-w, -u[1] * L + w];
      const ox = cx - (xs[0] + xs[1]) / 2, oy = cy - (ys[0] + ys[1]) / 2;
      put(long, ox + longC[0], oy + longC[1], -TENT);
      put(short, ox + shortC[0], oy + shortC[1], TENT);
    },
  ];
  const TENT = Math.PI / 4;   // the tent's slope
  const halfW = [1.5 * pitch + limbW / 2, size.armSeg / 2, (size.footLen * Math.cos(Math.PI / 4) + gap * 2 + size.armSeg + limbW) / 2, ((size.legSeg + size.footLen) * Math.cos(Math.PI / 4) + limbW * 2.5) / 2];
  const used = new Set(placed.map((p) => p.part));
  // The torso stands point-up under the last point. (The heart has left it to be a point of its own.)
  const lastPt = placed.at(-1);
  if (lastPt) {
    // Point-up, its tip a gap under the last point.
    put(id.torso, lastPt.x, lastPt.y + lastPt.r + gap * 2 + size.torsoH - torsoBaseBelow, Math.PI);
    // Placing the torso carries the heart along; put the heart back on its point.
    const h = placed.find((p) => p.part === id.heart);
    if (h) put(id.heart, h.x, h.y);
    used.add(id.torso);
  }
  if (geo.name && selected >= 0) {
    const d = selected % designs.length;
    let n0 = 0;
    const take = (n) => { const out = arms.slice(n0, n0 + n); n0 += n; out.forEach((b) => used.add(b)); return out; };
    // A long piece for the icon: the last leg bar (the line needs only one fewer than there are points).
    const takeLong = (n) => { const out = legs.slice(-n); out.forEach((b) => used.add(b)); return out; };
    const takeShort = (n) => { const out = [id.footL, id.footR].slice(0, n); out.forEach((b) => used.add(b)); return out; };
    designs[d](geo.name.x + 18 + halfW[d], geo.name.y, take, takeLong, takeShort);
  }

  // The line: one piece between each pair of points, centred, longest first.
  const spare = [...legs, ...arms, id.footL, id.footR].filter((i) => !used.has(i));
  for (let n = 0; n + 1 < placed.length; n++) {
    const a = placed[n], b = placed[n + 1];
    const room = b.y - a.y - a.r - b.r - gap * 2;
    const pick = spare.slice().sort((u, v) => lenOf(v) - lenOf(u))[0];   // the long pieces (Sam)
    if (pick === undefined) break;
    spare.splice(spare.indexOf(pick), 1);
    put(pick, a.x, a.y + a.r + gap + room / 2, Math.PI / 2);
  }

  // Leftovers stack beside the torso, left of it, within the timeline's column.
  const last = placed.at(-1);
  const tri = parts[id.torso].pts;
  const torsoHalf = (Math.max(...tri.map((p) => p[0])) - Math.min(...tri.map((p) => p[0]))) / 2;
  const right = last ? last.x - torsoHalf - gap * 4 : geo.left + 200;
  // ...starting under the last company's text.
  let y = Math.max(last ? last.y + last.r + gap * 4 + limbW / 2 : 0, (geo.textBottom || 0) + gap * 3 + limbW / 2);
  let x = right;
  for (const i of spare) {   // laid right to left, wrapping down a row when out of room
    if (x < right && x - lenOf(i) < geo.left) { x = right; y += limbW + gap * 3; }
    put(i, x - lenOf(i) / 2, y);
    x -= lenOf(i) + gap * 3;
  }
  return { poses: done(), labels: [], lit: placed.filter((p) => p.k === selected).map((p) => p.part) };
}

// Projects: a grid of glyphs across the whole width, each built from a few
// parts, with a name under each. The circle and square step aside.
export const PROJECTS_H = 330;   // the drawing's height on Projects

// Glyph k's parts, placed with its centre at (x, y). Returns the glyph's
// half-height, so a label can sit under it.
function glyph(k, x, y, put, id, size, torsoBaseBelow) {
  const { gap, limbW, legSeg, handR, torsoH } = size;
  const pair = limbW / 2 + gap / 2;
  const h = legSeg / 2 + gap / 2 + limbW / 2;
  switch (k) {
    case 0: {                                                                  // We Gotta Go: the torso with the feet for arms, the hands for eyes
      put(id.torso, x, y + torsoH / 2 - torsoBaseBelow, Math.PI);
      // Two eyes side by side over the triangle, just above the arms (Sam): wider
      // than it there, since parts never scale. The heart leaves the torso for the rows below.
      const ey = y - handR * 1.2, exx = handR + gap * 0.25;
      put(id.handL, x - exx, ey); put(id.handR, x + exx, ey);
      const { torsoW, footLen } = size, t = 0.45;   // arms tilt down and out
      const ox = torsoW / 4 + gap * 1.5 + (footLen / 2) * Math.cos(t), oy = (footLen / 2) * Math.sin(t) + gap;
      put(id.footL, x - ox, y + oy, -t); put(id.footR, x + ox, y + oy, t);
      return torsoH / 2;
    }
    case 1: {                                                                  // Lynked: the head with the hands for eyes
      const { headR } = size;
      put(id.head, x, y);
      // Parts never scale, and two hands only just fit across the head, so the eyes sit side by side, a hair apart.
      const ex = handR + gap * 0.25;
      put(id.handL, x - ex, y - headR * 0.2); put(id.handR, x + ex, y - headR * 0.2);
      return torsoH / 2;
    }
    case 2: {                                                                  // Kenta: the four arm bars in a 2x2 grid, like tiles
      const gx = size.armSeg / 2 + gap / 2, gy = limbW / 2 + gap / 2;
      put(id.upperL, x - gx, y - gy); put(id.upperR, x + gx, y - gy);
      put(id.foreL, x - gx, y + gy); put(id.foreR, x + gx, y + gy);
      return gy + limbW / 2;
    }
    case 3: put(id.foreL, x, y - pair); put(id.foreR, x, y + pair); break;     // forearms, an equals sign
    case 4: put(id.upperL, x - pair, y, Math.PI / 2); put(id.upperR, x + pair, y, Math.PI / 2); break;  // upper arms, a pause sign
    case 6: {                                                                  // leg pieces, a crosshair
      const o = limbW / 2 + gap * 1.5 + legSeg / 2;   // a clear gap in the middle
      put(id.thighL, x, y - o, Math.PI / 2); put(id.shinL, x, y + o, Math.PI / 2);
      put(id.thighR, x - o, y); put(id.shinR, x + o, y);
      return o + legSeg / 2;
    }
    case 7: {                                                                  // Koa, the game's hero (Sam): a wooden hood with a sprout,
      const { headR, footLen } = size;                                          // its round white face peeking out, two little feet
      const yb = y + torsoH / 2 - headR;                                       // the hood's base
      put(id.torso, x, yb - torsoBaseBelow, Math.PI);                          // point up
      put(id.head, x, yb - headR * 0.35);                                      // the face, over the hood's lower end
      const fy = yb + headR * 0.65 + handR * 0.7, fx = handR + gap * 0.5;
      put(id.handL, x - fx, fy); put(id.handR, x + fx, fy);                    // feet, tucked under the face
      const t = 0.7;                                                           // a foot for the sprout, leaning off the tip
      put(id.footL, x + (footLen / 2) * Math.cos(t) - limbW * 0.3, yb - torsoH + gap - (footLen / 2) * Math.sin(t), -t);
      return fy + handR - y;
    }
    default:                                                                   // a square of leg pieces, feet inside
      put(id.thighL, x, y - h); put(id.shinL, x, y + h);
      put(id.thighR, x - h, y, Math.PI / 2); put(id.shinR, x + h, y, Math.PI / 2);
      put(id.footL, x, y - pair); put(id.footR, x, y + pair);
  }
  return k < 3 ? torsoH / 2 : h + limbW / 2;
}
// Glyphs on different tabs may share parts (the crosshair reuses the square's
// legs, the koala the head and hands).
const GLYPH_PARTS = (id) => [[id.torso, id.footL, id.footR, id.handL, id.handR], [id.head, id.handL, id.handR], [id.upperL, id.foreL, id.upperR, id.foreR], [id.foreL, id.foreR], [id.upperL, id.upperR],
  [id.thighL, id.shinL, id.thighR, id.shinR, id.footL, id.footR], [id.thighL, id.shinL, id.thighR, id.shinR],
  [id.torso, id.head, id.handL, id.handR, id.footL]];
const ALL_PARTS = (id) => [...new Set(GLYPH_PARTS(id).flat())];

function projects(parts, frame, items, view = [10, 0, 640], keys = [0, 1, 2, 3, 4, 5]) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { put, done } = layout();
  const [vx, , vw] = view;
  // The tab's glyphs, in cells a third of the width wide, hung from the left.
  // On a narrow screen, two to a row, so the names have room.
  const cols = vw / 3 < 150 ? 2 : 3;
  const cell = Math.min(vw / cols, 260);
  const labels = [];
  const ROW = 200;
  keys.forEach((k, n) => {
    const x = vx + cell * ((n % cols) + 0.5), y = 80 + Math.floor(n / cols) * ROW;
    const half = glyph(k, x, y, put, id, size, torsoBaseBelow);
    // Each cell is a link to that project's page.
    labels.push({ hit: true, key: k, x: x - cell / 2 + 6, y: y - 75, w: cell - 12, h: 168 });
    if (items[k]) labels.push({ x, y: y + half + 18, text: items[k], anchor: 'middle', key: k, cls: 'project', maxW: cell - 12 });
  });
  // Every other part lies in rows under them.
  const mine = new Set(keys.flatMap((k) => GLYPH_PARTS(id)[k]));
  const glyphRows = Math.ceil(keys.length / cols);
  const rest = ALL_PARTS(id).filter((i) => !mine.has(i));
  if (mine.has(id.torso)) rest.push(id.heart);   // the heart lies with the rest when the torso is a glyph
  const height = restRows(parts, id, size, put, rest, vx, vw, 210 + (glyphRows - 1) * ROW);
  return { poses: done(), labels, height };
}

// Parts lying end to end in rows from (vx, y0), wrapping on a narrow screen
// since the parts never scale. Returns the height they reach.
function restRows(parts, id, size, put, rest, vx, vw, y0) {
  const { gap, limbW } = size;
  const along = (i) => {
    const s = parts[i];
    if (s.kind === 'circle') return s.r * 2;
    if (i === id.torso) return size.torsoH;
    return Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
  };
  const sp = gap * 3;
  const rows = [[]];
  let w = 0;
  for (const i of rest) {
    const need = along(i) + (rows.at(-1).length ? sp : 0);
    if (w + need > vw - 24 && rows.at(-1).length) { rows.push([]); w = 0; }
    w += along(i) + (rows.at(-1).length ? sp : 0);
    rows.at(-1).push(i);
  }
  const STEP = 52;
  rows.forEach((row, r) => {
    const y = y0 + r * STEP;
    let x = vx + 12;
    for (const i of row) {
      const s = parts[i];
      const a = along(i);
      if (i === id.torso) put(i, x + a / 3, y, -Math.PI / 2);
      else if (s.kind === 'circle') put(i, x + a / 2, y + limbW / 2 - s.r);
      else put(i, x + a / 2, y);
      x += a + sp;
    }
  });
  return y0 + (rows.length - 1) * STEP + 30;
}

// How far a glyph reaches from its centre: { l, r, t, b }, in drawing units.
export const hasGlyph = (k) => k >= 0 && k < 8;   // the first eight projects have a shape; later ones don't yet
export function glyphBox(parts, k) {
  const { id, size, torsoBaseBelow } = kit(parts);
  const box = { l: 0, r: 0, t: 0, b: 0 };
  if (!hasGlyph(k)) return box;
  const put = (i, x, y, a = 0) => {
    const s = parts[i];
    let ex, ey;
    if (s.kind === 'circle') ex = ey = s.r;
    else if (i === id.torso) { ex = size.torsoW / 2; ey = size.torsoH / 2; }
    else {
      const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      ex = Math.abs(Math.cos(a)) * L / 2 + Math.abs(Math.sin(a)) * size.limbW / 2;
      ey = Math.abs(Math.sin(a)) * L / 2 + Math.abs(Math.cos(a)) * size.limbW / 2;
    }
    box.l = Math.max(box.l, ex - x); box.r = Math.max(box.r, x + ex);
    box.t = Math.max(box.t, ey - y); box.b = Math.max(box.b, y + ey);
  };
  glyph(k, 0, 0, put, id, size, torsoBaseBelow);
  return box;
}

// One project's page: its glyph sits just after the title, top left, and
// every other part lies end to end in rows under the page's text.
//
// `geo` comes from the page, in drawing units: `title` the right end and middle
// of the title's last line, `left` the text's left edge, `bottom` the end of the text.
export const PROJECT_STRIP = 6;   // the drawing's own height on a project's page; the parts hang below it
function project(parts, frame, k, view = [10, 0, 640], geo = null) {
  const { id, size, layout, torsoBaseBelow } = kit(parts);
  const { put, done } = layout();
  const [vx, , vw] = view;
  const g = geo || { title: { x: vx + 300, y: 60 }, left: vx, bottom: 300 };
  const box = glyphBox(parts, k);
  if (hasGlyph(k)) glyph(k, g.title.x + 28 + box.l, g.title.y + (box.t - box.b) / 2, put, id, size, torsoBaseBelow);
  const mine = new Set(hasGlyph(k) ? GLYPH_PARTS(id)[k] : []);
  const rest = ALL_PARTS(id).filter((i) => !mine.has(i));
  if (mine.has(id.torso)) rest.push(id.heart);   // the heart rides the torso, unless the torso is a glyph: then it lies with the rest
  const top = g.bottom + 56;
  const end = restRows(parts, id, size, put, rest, g.left - 12, vw - (g.left - vx), top);
  return { poses: done(), labels: [], height: PROJECT_STRIP, below: end - g.bottom };
}

// Projects as a scrapbook: the drawing is a strip again, and every part lies
// end to end in rows under the scrapbook (`geo` as for a project's page).
function spare(parts, frame, view = [10, 0, 640], geo = null) {
  const { id, size, layout } = kit(parts);
  const { put, done } = layout();
  const [vx, , vw] = view;
  const g = geo || { left: vx, bottom: 300 };
  const top = g.bottom + 56;
  const end = restRows(parts, id, size, put, ALL_PARTS(id), g.left - 12, vw - (g.left - vx), top);
  return { poses: done(), labels: [], height: PROJECT_STRIP, below: end - g.bottom };
}

export const LAYOUTS = { about, career, projects, project, spare };
