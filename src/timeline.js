import { parse } from 'yaml';
import raw from './data/timeline.yaml?raw';
import { createFigure } from './figure.js';

const data = parse(raw);
const NOW = new Date().getFullYear() + new Date().getMonth() / 12;

// TODO(Sam): birth year is still a placeholder in timeline.yaml.
const born = Number(data.person.born) || 1998;

const REGIONS = {
  brain: { label: 'Brain', blurb: 'What I know' },
  hands: { label: 'Hands', blurb: 'What I made' },
  legs: { label: 'Legs', blurb: 'What my body did' },
  heart: { label: 'Heart', blurb: 'What I love doing with people' },
  core: { label: 'Core', blurb: 'Where I worked' },
};

const isTodo = (v) => typeof v === 'string' && v.startsWith('TODO');

function toYear(v) {
  if (v === undefined || v === null || isTodo(v)) return null;
  if (v === 'now') return NOW;
  const [y, m] = String(v).split('-').map(Number);
  return y + (m ? (m - 1) / 12 : 0);
}

const entries = data.entries
  .filter((e) => e.status !== 'private')
  .map((e) => {
    const start = toYear(e.start);
    let end = e.end === undefined ? (start === null ? null : start + 11 / 12) : toYear(e.end);
    return { ...e, startY: start, endY: end, ongoing: e.end === 'now' };
  });

const dated = entries.filter((e) => e.startY !== null);
const undated = entries.filter((e) => e.startY === null);

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const slider = $('slider');
const yearEl = $('year');
const ageEl = $('age');
const detail = $('detail');
const playBtn = $('play');

const firstYear = born;
const lastYear = NOW;
slider.min = firstYear;
slider.max = lastYear.toFixed(3);
slider.step = 1 / 12;
slider.value = lastYear.toFixed(3);

// Tick marks under the slider for each dated entry, coloured by region.
const ticks = $('ticks');
for (const e of dated) {
  const t = document.createElement('i');
  t.className = `tick tick-${e.region}`;
  t.style.left = `${((e.startY - firstYear) / (lastYear - firstYear)) * 100}%`;
  t.title = e.title;
  ticks.appendChild(t);
}

const legend = $('legend');
for (const [key, r] of Object.entries(REGIONS)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `chip chip-${key}`;
  b.dataset.region = key;
  b.innerHTML = `<span class="dot"></span>${r.label}`;
  b.addEventListener('click', () => pick(key));
  legend.appendChild(b);
}

let selected = null;
const figure = createFigure($('figure'), (r) => pick(r));

function pick(region) {
  selected = selected === region ? null : region;
  render();
}

const fmt = (y) => {
  if (y === null) return '';
  const yr = Math.floor(y + 1e-6);
  return String(yr);
};

function span(e) {
  if (e.startY === null) return 'date tbd';
  const s = fmt(e.startY);
  if (e.ongoing) return `${s}–now`;
  if (e.end === undefined) return s;
  const f = fmt(e.endY);
  return f === s ? s : `${s}–${f}`;
}

function linkify(e) {
  if (!e.links?.length) return '';
  return e.links
    .map((u) => `<a href="${u}" target="_blank" rel="noopener">${new URL(u).hostname.replace('www.', '')}${new URL(u).pathname.length > 1 ? new URL(u).pathname : ''}</a>`)
    .join(' ');
}

function card(e, state) {
  const todo = isTodo(e.blurb);
  const blurb = todo ? e.blurb.replace(/^TODO\(Sam\):?\s*/, '') : e.blurb;
  const roles = e.roles
    ? `<ol class="roles">${e.roles.map((r) => `<li><span>${r.title}</span><span class="when">${String(r.start).slice(0, 4)}</span></li>`).join('')}</ol>`
    : '';
  return `<article class="card card-${e.region} ${state}">
    <header><span class="dot"></span><h3>${e.title}</h3>${e.status === 'guess' ? '<span class="flag" title="Draft: Sam still needs to confirm this">?</span>' : ''}<span class="when">${span(e)}</span></header>
    ${blurb ? `<p class="${todo ? 'todo' : ''}">${todo ? `<em>Sam to write.</em> ${blurb}` : blurb}</p>` : `<p class="todo"><em>Sam to write.</em></p>`}
    ${roles}
    ${linkify(e) ? `<p class="links">${linkify(e)}</p>` : ''}
  </article>`;
}

function render(year = Number(slider.value)) {
  const age = year - born;
  yearEl.textContent = Math.floor(year);
  ageEl.textContent = age < 1 ? 'newborn' : `age ${Math.floor(age)}`;

  const active = dated.filter((e) => e.startY <= year && year <= e.endY);
  const activeRegions = new Set(active.map((e) => e.region));
  figure.highlight(activeRegions, selected);
  legend.querySelectorAll('.chip').forEach((c) => {
    c.classList.toggle('is-active', activeRegions.has(c.dataset.region));
    c.classList.toggle('is-selected', c.dataset.region === selected);
  });

  let html;
  if (selected) {
    const r = REGIONS[selected];
    const mine = dated.filter((e) => e.region === selected && e.startY <= year).sort((a, b) => b.startY - a.startY);
    const later = undated.filter((e) => e.region === selected);
    html = `<h2 class="region-title region-${selected}">${r.label} <small>${r.blurb}</small></h2>`;
    html += mine.length
      ? mine.map((e) => card(e, e.endY >= year ? 'is-now' : 'is-past')).join('')
      : `<p class="empty">Nothing here yet at ${Math.floor(year)}. Drag forward.</p>`;
    if (later.length) html += `<h4 class="sub">Undated</h4>` + later.map((e) => card(e, 'is-past')).join('');
  } else {
    html = `<h2 class="region-title">In ${Math.floor(year)}</h2>`;
    html += active.length
      ? active.sort((a, b) => b.startY - a.startY).map((e) => card(e, 'is-now')).join('')
      : `<p class="empty">${age < 16 ? 'Mostly just growing. Drag forward, or click a body part.' : 'A quiet year on the record. Drag around.'}</p>`;
  }
  detail.innerHTML = html;
}

// Gentle idle sway so the figure feels alive (skipped for reduced motion).
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let t = 0;
function frame() {
  figure.draw(Number(slider.value) - born, t);
  if (!still) {
    t += 0.012;
    requestAnimationFrame(frame);
  }
}

slider.addEventListener('input', () => {
  render();
  if (still) figure.draw(Number(slider.value) - born, t);
});

// Play: run from birth to today in about eight seconds.
let playing = null;
playBtn.addEventListener('click', () => {
  if (playing) return stop();
  if (Number(slider.value) >= lastYear - 0.01) slider.value = firstYear;
  playBtn.textContent = '❚❚';
  const startVal = Number(slider.value);
  const startT = performance.now();
  const dur = ((lastYear - startVal) / (lastYear - firstYear)) * 8000;
  const tick = (now) => {
    const k = Math.min(1, (now - startT) / dur);
    slider.value = startVal + (lastYear - startVal) * k;
    render();
    if (still) figure.draw(Number(slider.value) - born, t);
    if (k < 1 && playing) playing = requestAnimationFrame(tick);
    else stop();
  };
  playing = requestAnimationFrame(tick);
});
function stop() {
  cancelAnimationFrame(playing);
  playing = null;
  playBtn.textContent = '▶';
}

render();
frame();
