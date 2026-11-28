import { createFigure } from './figure.js';

// Landing: the adult figure with four indicator lines, all running out to a
// column of labels on the right. Top to bottom: About, Timeline, Career, Projects.
const svg = document.getElementById('figure');
const figure = createFigure(svg, () => {}, { pins: false });
svg.querySelector('.body').classList.add('is-static');

document.querySelector('.home-nav').hidden = true;

const NS = 'http://www.w3.org/2000/svg';
const COLUMN = 450;   // where every line ends; labels start just past it

// Every line leaves its body part on a 45-degree diagonal, then runs straight
// out to the column. `rise` is how far the diagonal climbs (negative drops).
const LINKS = [
  { href: '/about', label: 'About', from: 'headTop', rise: 32 },
  { href: '/timeline', label: 'Timeline', from: 'heart', rise: -36 },
  { href: '/career', label: 'Career', from: 'legs', rise: 30 },
  { href: '/projects', label: 'Projects', from: 'footR', rise: 40 },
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
  const ly = y - m.rise;
  const pts = [[x, y], [x + Math.abs(m.rise), ly], [COLUMN, ly]];
  m.line.setAttribute('points', pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '));
  m.dot.setAttribute('cx', COLUMN);
  m.dot.setAttribute('cy', ly);
  m.text.setAttribute('x', COLUMN + 14);
  m.text.setAttribute('y', ly + 8);
}

// A small circle orbiting the outer Vitruvian circle, one lap every 24 seconds.
// It sits behind the figure, and holds still for people who turn off motion.
const [ox, oy, oR] = anchors.ring;
const moon = document.createElementNS(NS, 'circle');
moon.setAttribute('class', 'orbit');
moon.setAttribute('r', 6);
svg.querySelector('.backdrop').appendChild(moon);
const LAP = 24000;
const placeMoon = (a) => {
  moon.setAttribute('cx', (ox + oR * Math.cos(a)).toFixed(2));
  moon.setAttribute('cy', (oy + oR * Math.sin(a)).toFixed(2));
};
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  placeMoon(-Math.PI / 4);
} else {
  const spin = (now) => {
    placeMoon(-Math.PI / 2 + ((now % LAP) / LAP) * Math.PI * 2);
    requestAnimationFrame(spin);
  };
  requestAnimationFrame(spin);
}
