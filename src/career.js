import { parse } from 'yaml';
import raw from './data/career.yaml?raw';

// The companies on the Career timeline, from src/data/career.yaml.
export const companies = parse(raw).companies || [];

// The projects under the shapes on Projects, from src/data/projects.yaml.
import projectsRaw from './data/projects.yaml?raw';
export const projectNames = (parse(projectsRaw).projects || []).map((p) => String(p.name ?? ''));

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const todo = (t) => typeof t === 'string' && t.startsWith('TODO');

// The details shown under the timeline for one company.
export function detailsHTML(c) {
  const paras = String(c.details || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return `
    <h2>${esc(c.name)}${c.when && !todo(c.when) ? ` <span class="when">${esc(c.when)}</span>` : ''}</h2>
    ${c.role && !todo(c.role) ? `<p class="lede">${esc(c.role)}</p>` : ''}
    ${paras.map((p) => `<p${todo(p) ? ' class="todo"' : ''}>${esc(p)}</p>`).join('')}
    ${c.link ? `<p><a href="${esc(c.link)}">${esc(c.link.replace(/^https?:\/\//, ''))}</a></p>` : ''}`;
}

// The jobs as a vertical stack, newest first, on a line with a circle for
// each (like a LinkedIn experience list): just the company and its dates.
export function listHTML() {
  // Company and dates sit right-aligned to the left of the line; the right
  // side is kept free for more info later.
  return `<ol class="jobs">${[...companies].reverse().map((c) => `<li class="job">
      <div class="job-side">
        <span class="job-name">${esc(c.name)}</span>
        ${c.when && !todo(c.when) ? `<span class="job-when">${esc(c.when)}</span>` : ''}
      </div>
      <span class="job-mark" aria-hidden="true"></span>
      <div class="job-info"></div>
    </li>`).join('')}</ol>`;
}
