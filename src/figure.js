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
  const ghostLegs = [0, 1].map(() => el('rect', { class: 'ghost' }, body));
  const ghostFeet = [0, 1].map(() => el('rect', { class: 'ghost' }, body));

  const legL = part('legs', 'rect', {});
  const legR = part('legs', 'rect', {});
  const footL = part('legs', 'rect', {});
  const footR = part('legs', 'rect', {});
  const armL = part('hands', 'rect', {});
  const armR = part('hands', 'rect', {});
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

  [head, torso, heart, armL, armR, handL, handR, legL, legR, footL, footR].forEach((n) => {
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
    const legLen = GROUND - hipY;

    // Vitruvian frame: square = height, circle centred on the navel.
    const R = (GROUND - navelY) * 1.0;
    set(ring, { cx, cy: navelY, r: R });
    set(sun, { cx, cy: navelY, r: R * 0.96 });
    set(square, { x: cx - H / 2, y: top, width: H, height: H });

    const gap = headR * 0.3;
    const limbW = limb * 1.3;

    // Shoulder line: no part drawn here, it only sets where the torso and arms start.
    const barY = headCy + headR + gap;
    const barH = limb * 0.5;

    // Torso: one long triangle, point down at the hips. Heart in the upper chest.
    const chestY = barY + barH + gap * 0.6;
    set(torso, { points: `${cx - sw},${chestY} ${cx + sw},${chestY} ${cx},${hipY}` });
    set(heart, { cx: cx + sw * 0.25, cy: chestY + (hipY - chestY) * 0.25, r: headR * 0.32 });

    // Arms: separate bars angled up and out, hands floating just past them.
    const raise = 0.38 + 0.15 * Math.sin(t);
    const armStart = sw * 1.1 + gap;
    const reach = armLen * 0.78;
    const ux = Math.cos(raise), uy = -Math.sin(raise);
    const shoulderMid = barY + barH / 2;
    const handR0 = limb * 0.95;
    const handDist = armStart + reach + gap + handR0;
    bar(armL, cx - armStart, shoulderMid, cx - armStart - ux * reach, shoulderMid + uy * reach, limbW);
    bar(armR, cx + armStart, shoulderMid, cx + armStart + ux * reach, shoulderMid + uy * reach, limbW);
    const hLx = cx - ux * handDist, hRx = cx + ux * handDist, hy = shoulderMid + uy * (handDist - armStart);
    set(handL, { cx: hLx, cy: hy, r: handR0 });
    set(handR, { cx: hRx, cy: hy, r: handR0 });

    // Legs: splayed bars from just under the torso's point, each with a foot bar set across its end.
    const spread = 0.62 + 0.04 * Math.cos(t);
    const sx = Math.sin(spread), sy = Math.cos(spread);
    const footLen = limb * 3;
    const footW = limbW;
    const legTop = hipY + gap;
    // Leg length chosen so the low end of each foot rests on the ground.
    const legL0 = (GROUND - legTop - gap * sy - footW * sy / 2 - (footLen / 2) * sx) / sy;
    const legStartX = limbW * 0.4;
    let footTip = [cx, GROUND];
    for (const [leg, foot, dir] of [[legL, footL, -1], [legR, footR, 1]]) {
      const x0 = cx + dir * legStartX;
      const x1 = x0 + dir * sx * legL0, y1 = legTop + sy * legL0;
      bar(leg, x0, legTop, x1, y1, limbW);
      // Foot centre sits a gap past the leg's end; the foot runs across the leg.
      const fcx = x1 + dir * sx * (gap + footW / 2), fcy = y1 + sy * (gap + footW / 2);
      const px = sy * (footLen / 2), py = -dir * sx * (footLen / 2);
      bar(foot, fcx - px, fcy - py, fcx + px, fcy + py, footW);
      if (dir > 0) footTip = [fcx + px + footW * 0.5 * sy, fcy + py + footW * 0.5 * sx];
    }
    const lx = sx * legL0, ly = sy * legL0;

    // Ghost pose: the other Vitruvian stance.
    const gFootH = limbW;
    // Two straight legs side by side, each on its own block foot, with a gap between.
    [-1, 1].forEach((dir, i) => {
      const apart = limbW * 0.9;     // half the space between the two legs
      const lx0 = cx + dir * (apart + limbW / 2);
      set(ghostLegs[i], { x: lx0 - limbW / 2, y: legTop, width: limbW, height: GROUND - gFootH - gap - legTop });
      const fw = limbW * 2;
      set(ghostFeet[i], { x: dir < 0 ? cx - apart - fw : cx + apart, y: GROUND - gFootH, width: fw, height: gFootH });
    });

    set(head, { cx, cy: headCy, r: headR });

    // Pins: a hairline from each part out to a label at the edge.
    const pin = (r, x, y, lx2, side) => {
      const g = labels[r];
      const [line, text] = g.children;
      set(line, { x1: x, y1: y, x2: lx2, y2: y });
      set(text, { x: side < 0 ? lx2 - 4 : lx2 + 4, y: y + 4, 'text-anchor': side < 0 ? 'end' : 'start' });
    };
    const anchors = {
      brain: [cx + headR, headCy],
      heart: [cx + sw * 0.25 + headR * 0.32, chestY + (hipY - chestY) * 0.25],
      core: [cx - sw * 0.5, (chestY + hipY) / 2 - 4],
      ground: [cx, GROUND + 1],
      ring: [cx, navelY, R],
      footR: footTip,
      headTop: [cx, headCy - headR],
      handL: [hLx - handR0, hy],
      handR: [hRx + handR0, hy],
      legs: [cx + legStartX + lx * 0.6 + limbW / 2, legTop + ly * 0.6],
    };
    if (!pins) return anchors;
    pin('brain', cx + headR, headCy, 330, 1);
    pin('heart', cx + sw * 0.25 + headR * 0.32, chestY + (hipY - chestY) * 0.25, 330, 1);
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
