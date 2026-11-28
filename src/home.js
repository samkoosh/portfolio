import { createFigure } from './figure.js';

// Landing: the adult figure with four indicator lines, all running out to a
// column of labels on the right. Top to bottom: About, Timeline, Career, Projects.
const svg = document.getElementById('figure');
const figure = createFigure(svg, () => {}, { pins: false });
svg.querySelector('.body').classList.add('is-static');

document.querySelector('.home-nav').hidden = true;

const NS = 'http://www.w3.org/2000/svg';
const COLUMN = 450;   // where every line ends; labels start just past it

// About leaves from the top of the head, rises, then runs right above the arm.
// The others leave sideways from the heart, the right leg and the right foot.
const LINKS = [
  { href: '/about', label: 'About', from: 'headTop', rise: 48 },
  { href: '/timeline', label: 'Timeline', from: 'heart' },
  { href: '/career', label: 'Career', from: 'legs' },
  { href: '/projects', label: 'Projects', from: 'footR' },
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
  return { ...l, line, dot, text };
});

const anchors = figure.draw(30, 0);
for (const m of made) {
  const [x, y] = anchors[m.from];
  const ly = m.rise ? y - m.rise : y;
  const pts = m.rise ? [[x, y], [x, ly], [COLUMN, ly]] : [[x, y], [COLUMN, ly]];
  m.line.setAttribute('points', pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '));
  m.dot.setAttribute('cx', COLUMN);
  m.dot.setAttribute('cy', ly);
  m.text.setAttribute('x', COLUMN + 14);
  m.text.setAttribute('y', ly + 8);
}
