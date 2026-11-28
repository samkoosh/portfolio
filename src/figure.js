// The Vitruvian figure, built from Bauhaus primitives.
// Aging is only a change of proportion: total height grows, and the head
// takes up less of it (about 4 heads tall as a baby, 7.5 as an adult).

const NS = 'http://www.w3.org/2000/svg';
const GROUND = 392;          // feet stay planted here
const ADULT_HEIGHT = 300;

// [age, height as a share of adult height, heads tall]
const GROWTH = [
  [0, 0.28, 4.0],
  [2, 0.42, 4.6],
  [6, 0.58, 5.6],
  [12, 0.8, 6.6],
  [18, 1.0, 7.4],
  [99, 1.0, 7.5],
];

function lerp(a, b, t) { return a + (b - a) * t; }

function growth(age) {
  const a = Math.max(0, age);
  for (let i = 0; i < GROWTH.length - 1; i++) {
    const [a0, h0, k0] = GROWTH[i];
    const [a1, h1, k1] = GROWTH[i + 1];
    if (a <= a1) {
      const t = (a - a0) / (a1 - a0);
      return { scale: lerp(h0, h1, t), heads: lerp(k0, k1, t) };
    }
  }
  return { scale: 1, heads: 7.5 };
}

function el(name, attrs = {}, parent) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
}

function set(node, attrs) {
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : v);
}

// A limb: a rectangle of width w laid from (x1, y1) to (x2, y2).
function bar(node, x1, y1, x2, y2, w) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  set(node, { x: x1, y: y1 - w / 2, width: len, height: w, transform: `rotate(${deg.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)})` });
}

export function createFigure(svg, onPick, { pins = true } = {}) {
  const defs = el('defs', {}, svg);
  // Retro sun: warm gradient cut by horizontal slits that get fatter toward the bottom.
  const grad = el('linearGradient', { id: 'sun', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: '0%', 'stop-color': 'var(--yellow)' }, grad);
  el('stop', { offset: '55%', 'stop-color': '#f08a5d' }, grad);
  el('stop', { offset: '100%', 'stop-color': 'var(--pink)' }, grad);
  const mask = el('mask', { id: 'slits' }, defs);
  el('rect', { x: 0, y: 0, width: 400, height: 420, fill: '#fff' }, mask);
  for (let i = 0; i < 7; i++) {
    el('rect', { x: 0, y: 238 + i * 22 + i * i, width: 400, height: 2 + i * 1.6, fill: '#000' }, mask);
  }

  const backdrop = el('g', { class: 'backdrop' }, svg);
  const sun = el('circle', { class: 'sun', fill: 'url(#sun)', mask: 'url(#slits)', opacity: 0.55 }, backdrop);
  const ring = el('circle', { class: 'ring' }, backdrop);
  const square = el('rect', { class: 'ring' }, backdrop);
  el('line', { x1: 20, x2: 380, y1: GROUND + 1, y2: GROUND + 1, class: 'ground' }, backdrop);

  const body = el('g', { class: 'body' }, svg);

  const part = (region, shape, attrs) => {
    const node = el(shape, { ...attrs, 'data-region': region, class: `part part-${region}`, tabindex: 0, role: 'button' }, body);
    node.addEventListener('click', () => onPick(region));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(region); }
    });
    return node;
  };

  // Drawn from Sam's sketch: only circles, rectangles and triangles, each part
  // separate with a small gap. Ghost: the other Vitruvian pose, legs straight down.
  const ghostLegs = [0, 1, 2, 3].map(() => el('rect', { class: 'ghost' }, body));
  const ghostFeet = [0, 1].map(() => el('rect', { class: 'ghost' }, body));
  // The other arm pose too: straight out to the sides, touching the square.
  const ghostArms = [0, 1, 2, 3].map(() => el('rect', { class: 'ghost' }, body));
  const ghostHands = [0, 1].map(() => el('circle', { class: 'ghost' }, body));

  // Each arm and leg is two bars, upper and lower, with an elbow or knee gap.
  const legL = [part('legs', 'rect', {}), part('legs', 'rect', {})];
  const legR = [part('legs', 'rect', {}), part('legs', 'rect', {})];
  const footL = part('legs', 'rect', {});
  const footR = part('legs', 'rect', {});
  const armL = [part('hands', 'rect', {}), part('hands', 'rect', {})];
  const armR = [part('hands', 'rect', {}), part('hands', 'rect', {})];
  const torso = part('core', 'polygon', {});
  const heart = part('heart', 'circle', {});
  const handL = part('hands', 'circle', {});
  const handR = part('hands', 'circle', {});
  const head = part('brain', 'circle', {});

  const labels = {};
  for (const r of pins ? ['brain', 'core', 'heart', 'hands', 'legs'] : []) {
    labels[r] = el('g', { class: 'pin', 'data-region': r }, svg);
    el('line', {}, labels[r]);
    el('text', {}, labels[r]).textContent = r;
    labels[r].addEventListener('click', () => onPick(r));
  }

  [head, torso, heart, ...armL, ...armR, handL, handR, ...legL, ...legR, footL, footR].forEach((n) => {
    const t = el('title', {}, n);
    t.textContent = { brain: 'brain: what I know', core: 'core: where I worked', heart: 'heart: people and parties', hands: 'hands: what I made', legs: 'legs: what my body did' }[n.dataset.region];
  });

  function draw(age, t = 0) {
    const { scale, heads } = growth(age);
    const H = ADULT_HEIGHT * scale;
    const top = GROUND - H;
    const cx = 200;
    const headR = H / heads / 2;
    const headCy = top + headR;
    const shoulderY = top + headR * 2.35;
    const navelY = GROUND - H * 0.6;
    const hipY = GROUND - H * 0.47;
    const sw = headR * 1.25;          // half shoulder width
    const hw = headR * 0.85;          // half hip width
    const limb = Math.max(4, headR * 0.55);
    const span = H / 2;               // arm span equals height
    const armLen = span - sw;

    // Vitruvian frame: square = height, circle centred on the navel.
    const R = (GROUND - navelY) * 1.0;
    set(ring, { cx, cy: navelY, r: R });
    set(sun, { cx, cy: navelY, r: R * 0.96 });
    set(square, { x: cx - H / 2, y: top, width: H, height: H });

    // One gap size between every pair of neighbouring shapes.
    const gap = headR * 0.3;
    const limbW = limb * 1.3;
    const shapes = [];   // every visible primitive, for the 3D version

    // A limb from (x0, y0) to (x1, y1), split in two at the elbow or knee,
    // with the same gap as everywhere else.
    const jointed = ([upper, lower], region, x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const k = (len - gap) / 2 / len;
      const mx = x0 + (x1 - x0) * k, my = y0 + (y1 - y0) * k;
      const nx = x1 - (x1 - x0) * k, ny = y1 - (y1 - y0) * k;
      bar(upper, x0, y0, mx, my, limbW);
      bar(lower, nx, ny, x1, y1, limbW);
      shapes.push({ kind: 'bar', region, a: [x0, y0], b: [mx, my], w: limbW, el: upper });
      shapes.push({ kind: 'bar', region, a: [nx, ny], b: [x1, y1], w: limbW, el: lower });
    };

    // Torso: one long triangle, point down at the hips, a gap under the head.
    const chestY = headCy + headR + gap;
    const torsoPts = [[cx - sw, chestY], [cx + sw, chestY], [cx, hipY]];
    set(torso, { points: torsoPts.map((p) => p.join(',')).join(' ') });
    shapes.push({ kind: 'tri', region: 'core', pts: torsoPts, el: torso });
    const heartC = [cx + sw * 0.25, chestY + (hipY - chestY) * 0.25];
    const heartR = headR * 0.32;
    set(heart, { cx: heartC[0], cy: heartC[1], r: heartR });
    shapes.push({ kind: 'circle', region: 'heart', c: heartC, r: heartR, onTorso: true, el: heart });

    // Arms: bars angled up and out, starting a gap past the torso's top corners.
    const raise = 0.38 + 0.15 * Math.sin(t);
    const ux = Math.cos(raise), uy = -Math.sin(raise);
    const armY = chestY + limbW / 2;               // arm's centre line meets the chest corner
    const armStart = sw + gap + limbW / 2 * Math.abs(uy);
    const reach = armLen * 0.74;
    const handR0 = limb * 0.95;
    const handDist = reach + gap + handR0;
    const arms = [];
    for (const [arm, dir] of [[armL, -1], [armR, 1]]) {
      const x0 = cx + dir * armStart;
      const x1 = x0 + dir * ux * reach, y1 = armY + uy * reach;
      jointed(arm, 'hands', x0, armY, x1, y1);
      arms.push([x0 + dir * ux * handDist, armY + uy * handDist]);
    }
    const [[hLx, hy], [hRx]] = arms;
    set(handL, { cx: hLx, cy: hy, r: handR0 });
    set(handR, { cx: hRx, cy: hy, r: handR0 });
    shapes.push({ kind: 'circle', region: 'hands', c: [hLx, hy], r: handR0, el: handL });
    shapes.push({ kind: 'circle', region: 'hands', c: [hRx, hy], r: handR0, el: handR });

    // Legs: splayed bars from just under the torso's point, a gap apart.
    // Each foot's heel starts at the bottom of its leg and the toes point out;
    // the leg length is solved so the bottom of the foot lands on the circle,
    // like the open stance in the original drawing.
    const spread = 0.5;
    const sx = Math.sin(spread), sy = Math.cos(spread);
    const footLen = limb * 3;
    const footW = limbW;
    const legTop = hipY + gap;
    const legStartX = gap / 2 + limbW / 2 / sy;
    // Distance along the leg's axis from its top to the foot's sole.
    const toSole = (L) => L + gap + footW;
    // Solve |P(L) - centre| = R, where P is the point on the leg axis at toSole(L).
    const px0 = legStartX, py0 = legTop - navelY;
    const bq = 2 * (px0 * sx + py0 * sy);
    const cq = px0 * px0 + py0 * py0 - R * R;
    const dist = (-bq + Math.sqrt(bq * bq - 4 * cq)) / 2;
    const legL0 = dist - gap - footW;
    let footTip = [cx, GROUND];
    for (const [leg, foot, dir] of [[legL, footL, -1], [legR, footR, 1]]) {
      const x0 = cx + dir * legStartX;
      const x1 = x0 + dir * sx * legL0, y1 = legTop + sy * legL0;
      jointed(leg, 'legs', x0, legTop, x1, y1);
      // Foot: a gap below the leg's end, heel under the leg's inner edge, toes out.
      const ox = dir * sy, oy = -sx;                    // outward, across the leg
      const fy = gap + footW / 2;                       // down the leg to the foot's centre line
      const hx = x1 + dir * sx * fy - ox * (limbW / 2), hyy = y1 + sy * fy - oy * (limbW / 2);
      const tx = hx + ox * footLen, ty = hyy + oy * footLen;
      bar(foot, hx, hyy, tx, ty, footW);
      shapes.push({ kind: 'bar', region: 'legs', a: [hx, hyy], b: [tx, ty], w: footW, el: foot });
      if (dir > 0) footTip = [tx + ox * 2, ty + oy * 2];
    }
    const lx = sx * legL0, ly = sy * legL0;

    // Ghost pose: the other Vitruvian stance, two straight legs on the square's base.
    const gFootH = limbW;
    [-1, 1].forEach((dir, i) => {
      const apart = gap / 2;
      const gx = dir < 0 ? cx - apart - limbW : cx + apart;
      const gh = GROUND - gFootH - gap - legTop;
      const seg = (gh - gap) / 2;
      set(ghostLegs[i * 2], { x: gx, y: legTop, width: limbW, height: seg });
      set(ghostLegs[i * 2 + 1], { x: gx, y: legTop + seg + gap, width: limbW, height: seg });
      const fw = limbW * 2;
      const fx = dir < 0 ? cx - apart - fw : cx + apart;
      set(ghostFeet[i], { x: fx, y: GROUND - gFootH, width: fw, height: gFootH });
      shapes.push({ kind: 'rect', ghost: true, x: gx, y: legTop, w: limbW, h: seg });
      shapes.push({ kind: 'rect', ghost: true, x: gx, y: legTop + seg + gap, w: limbW, h: seg });
      shapes.push({ kind: 'rect', ghost: true, x: fx, y: GROUND - gFootH, w: fw, h: gFootH });
    });

    // Ghost arms: level with the shoulders, split at the elbow, the hands
    // reaching the square's sides, as in the original drawing.
    [-1, 1].forEach((dir, i) => {
      const hcx = cx + dir * (H / 2 - handR0);
      const x0 = cx + dir * (sw + gap);
      const x1 = hcx - dir * (handR0 + gap);
      const seg = (Math.abs(x1 - x0) - gap) / 2;
      const y = armY - limbW / 2;
      const near = dir < 0 ? x0 - seg : x0;
      const far = dir < 0 ? x1 : x1 - seg;
      set(ghostArms[i * 2], { x: near, y, width: seg, height: limbW });
      set(ghostArms[i * 2 + 1], { x: far, y, width: seg, height: limbW });
      set(ghostHands[i], { cx: hcx, cy: armY, r: handR0 });
      shapes.push({ kind: 'rect', ghost: true, x: near, y, w: seg, h: limbW });
      shapes.push({ kind: 'rect', ghost: true, x: far, y, w: seg, h: limbW });
    });

    set(head, { cx, cy: headCy, r: headR });
    shapes.push({ kind: 'circle', region: 'brain', c: [cx, headCy], r: headR, el: head });

    // Pins: a hairline from each part out to a label at the edge.
    const pin = (r, x, y, lx2, side) => {
      const g = labels[r];
      const [line, text] = g.children;
      set(line, { x1: x, y1: y, x2: lx2, y2: y });
      set(text, { x: side < 0 ? lx2 - 4 : lx2 + 4, y: y + 4, 'text-anchor': side < 0 ? 'end' : 'start' });
    };
    const anchors = {
      brain: [cx + headR, headCy],
      heart: [heartC[0] + heartR, heartC[1]],
      core: [cx - sw * 0.5, (chestY + hipY) / 2 - 4],
      ground: [cx, GROUND + 1],
      ring: [cx, navelY, R],
      shapes,
      frame: { cx, navelY, R, top, H, ground: GROUND },
      footR: footTip,
      headTop: [cx, headCy - headR],
      handL: [hLx - handR0, hy],
      handR: [hRx + handR0, hy],
      legs: [cx + legStartX + lx * 0.6 + limbW / 2, legTop + ly * 0.6],
    };
    if (!pins) return anchors;
    pin('brain', cx + headR, headCy, 330, 1);
    pin('heart', heartC[0] + heartR, heartC[1], 330, 1);
    pin('core', cx - sw * 0.5, (chestY + hipY) / 2 - 4, 70, -1);
    pin('hands', hLx - handR0, hy, 34, -1);
    pin('legs', cx + legStartX + lx * 0.6 + limbW / 2, legTop + ly * 0.6, 330, 1);
    return anchors;
  }

  function highlight(activeRegions, selected) {
    svg.querySelectorAll('[data-region]').forEach((n) => {
      const r = n.dataset.region;
      n.classList.toggle('is-active', activeRegions.has(r));
      n.classList.toggle('is-selected', r === selected);
      n.classList.toggle('is-dim', !!selected && r !== selected);
    });
  }

  return { draw, highlight };
}
