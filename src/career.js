import { parse } from 'yaml';
import raw from './data/career.yaml?raw';

// The companies on the Career timeline, from src/data/career.yaml.
export const companies = parse(raw).companies || [];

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
