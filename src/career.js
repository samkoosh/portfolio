import { parse } from 'yaml';
import raw from './data/career.yaml?raw';

// The companies on the Career timeline, from src/data/career.yaml.
export const companies = parse(raw).companies || [];

// The projects under the shapes on Projects, from src/data/projects.yaml.
import projectsRaw from './data/projects.yaml?raw';
const slugOf = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const projects = (parse(projectsRaw).projects || []).map((p) => ({ ...p, name: String(p.name ?? ''), slug: p.slug || slugOf(p.name ?? '') }));
export const projectNames = projects.map((p) => p.name);
export const projectSlugs = projects.map((p) => p.slug);
// The Projects tabs, in order, and which projects (by index) sit under each.
export const projectTypes = ['games', 'products', 'random'];
export const projectsOfType = (t) => projects.map((p, k) => (String(p.type || 'random').toLowerCase() === t ? k : -1)).filter((k) => k >= 0);

// A link's text: "Steam page" for a Steam store link, else the address without https://.
const linkText = (u) => (/store\.steampowered\.com/.test(u) ? 'Steam page' : u.replace(/^https?:\/\//, '').replace(/\/$/, ''));

// One project's own page: its name, dates, a few paragraphs and a link.
export function projectHTML(p) {
  const paras = String(p.about || '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  return `
    <h1 class="project-name">${esc(p.name)}</h1>
    ${p.when ? `<p class="project-when">${esc(p.when)}</p>` : ''}
    ${paras.map((t) => `<p${todo(t) ? ' class="todo"' : ''}>${esc(t)}</p>`).join('')}
    ${p.link ? `<p><a href="${esc(p.link)}">${esc(linkText(p.link))}</a></p>` : ''}
    <p class="project-back"><a href="/projects">All projects</a></p>`;
}

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const todo = (t) => typeof t === 'string' && t.startsWith('TODO');

// The details shown under the timeline for one company.
export function detailsHTML(c) {
  const paras = String(c.details || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return `
    <h2>${esc(c.name)}${c.when && !todo(c.when) ? ` <span class="when">${esc(c.when)}</span>` : ''}</h2>
    ${c.role && !todo(c.role) ? `<p class="lede">${esc(c.role)}</p>` : ''}
    ${paras.map((p) => `<p${todo(p) ? ' class="todo"' : ''}>${esc(p)}</p>`).join('')}
    ${c.link ? `<p><a href="${esc(c.link)}">${esc(linkText(c.link))}</a></p>` : ''}`;
}

// Career: the timeline on the left (newest first, a point per company, each
// one clickable) and the open company's details on the right, with
// placeholders where its images will go.
export function listHTML(open) {
  const items = companies.map((c, k) => ({ c, k })).reverse();
  return `<div class="career-grid">
    <ol class="jobs">${items.map(({ c, k }, n) => `<li class="job${k === open ? ' is-open' : ''}${n >= 4 ? ' no-part' : ''}">
      <button type="button" class="job-pick" data-k="${k}" aria-pressed="${k === open}">
        <span class="job-side">
          <span class="job-name">${esc(c.name)}</span>
          ${c.title && !todo(c.title) ? `<span class="job-title-line">${esc(c.title)}</span>` : ''}
          ${c.when && !todo(c.when) ? `<span class="job-when">${esc(c.when)}</span>` : ''}
        </span>
        <span class="job-mark" aria-hidden="true"></span>
      </button>
    </li>`).join('')}</ol>
    <article class="job-content">${companies[open] ? contentHTML(companies[open]) : ''}</article>
  </div>`;
}

// Plain text with *stars* for italics.
// [text](https://...) makes an outside link, opened in a new tab.
const rich = (t) => esc(t)
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/\*([^*]+)\*/g, '<em>$1</em>');

function contentHTML(c) {
  const paras = String(c.details || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return `
    <h2 class="job-title">${esc(c.name)}</h2>
    ${c.title && !todo(c.title) ? `<p class="job-role">${esc(c.title)}</p>` : ''}
    ${c.when && !todo(c.when) ? `<p class="job-when">${esc(c.when)}</p>` : ''}
    ${c.role && !todo(c.role) && c.role !== c.title ? `<p>${esc(c.role)}</p>` : ''}
    ${paras.map((p) => `<p${todo(p) ? ' class="todo"' : ''}>${rich(p)}</p>`).join('')}
    ${moreHTML(c)}
    ${c.link ? `<p><a href="${esc(c.link)}">${esc(linkText(c.link))}</a></p>` : ''}
    ${__PUBLIC__ ? '' : `<div class="job-images">${[1, 2, 3].map((n) => `<div class="img-ph" role="img" aria-label="Image placeholder ${n}"><span>image</span></div>`).join('')}</div>`}`;
}

// "More specifics here": links to this company's project pages.
function moreHTML(c) {
  if (__PUBLIC__) return '';   // no project pages on the public site yet
  const links = (c.projects || []).map((slug) => projects.find((p) => p.slug === slug)).filter(Boolean);
  if (!links.length) return '';
  return `<p class="job-more">More specifics here: ${links.map((p) => `<a class="project-link" href="/projects/${esc(p.slug)}">${esc(p.name)}</a>`).join(', ')}</p>`;
}
