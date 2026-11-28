import { createFigure } from './figure.js';

// Landing: the adult figure, centred, with four indicator lines out to the sections.
// Each line runs from a body part to an elbow, then flat out to its label.
const svg = document.getElementById('figure');
const figure = createFigure(svg, () => {}, { pins: false });
svg.querySelector('.body').classList.add('is-static');

document.querySelector('.home-nav').hidden = true;

const NS = 'http://www.w3.org/2000/svg';
// On a phone the side labels sit above the hands instead of out to the sides.
const narrow = window.matchMedia('(max-width: 560px)').matches;
if (narrow) svg.setAttribute('viewBox', '-130 -50 660 520');
const LINKS = narrow ? [
  { href: '/about', label: 'About', from: 'brain', end: [200, 44], anchor: 'middle', top: true },
  { href: '/projects', label: 'Projects', from: 'handL', elbow: [10, 10], end: [10, -4], anchor: 'middle', above: true },
  { href: '/career', label: 'Career', from: 'handR', elbow: [390, 10], end: [390, -4], anchor: 'middle', above: true },
  { href: '/timeline', label: 'Timeline', from: 'ground', end: [200, 430], anchor: 'middle', bottom: true },
] : [
  { href: '/about', label: 'About', from: 'brain', elbow: [200, 44], end: [200, 44], anchor: 'middle', top: true },
  { href: '/projects', label: 'Projects', from: 'handL', elbow: [-10, 64], end: [-60, 64], anchor: 'end' },
  { href: '/career', label: 'Career', from: 'handR', elbow: [410, 64], end: [460, 64], anchor: 'start' },
  { href: '/timeline', label: 'Timeline', from: 'ground', end: [200, 424], anchor: 'middle', bottom: true },
];

const made = LINKS.map((l) => {
  const a = document.createElementNS(NS, 'a');
  a.setAttribute('href', l.href);
  a.setAttribute('class', 'lead');
  const line = document.createElementNS(NS, 'polyline');
  const dot = document.createElementNS(NS, 'circle');
  const text = document.createElementNS(NS, 'text');
  text.textContent = l.label;
  dot.setAttribute('r', 5);
  a.append(line, dot, text);
  svg.appendChild(a);
  return { ...l, a, line, dot, text };
});

const x0 = (m, x) => (m.top ? 200 : x);

function place(anchors) {
  for (const m of made) {
    let [x, y] = anchors[m.from];
    if (m.top) y = anchors.brain[1] - (anchors.brain[0] - 200); // top of the head
    const pts = m.top || m.bottom ? [[x0(m, x), y], m.end] : [[x, y], m.elbow, m.end];
    m.line.setAttribute('points', pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '));
    m.dot.setAttribute('cx', m.end[0]);
    m.dot.setAttribute('cy', m.end[1]);
    const dx = m.anchor === 'end' ? -12 : m.anchor === 'start' ? 12 : 0;
    const dy = m.top || m.above ? -14 : m.bottom ? 30 : 7;
    m.text.setAttribute('x', m.end[0] + dx);
    m.text.setAttribute('y', m.end[1] + dy);
    m.text.setAttribute('text-anchor', m.anchor);
  }
}

// Static pose, drawn once.
place(figure.draw(30, 0));
