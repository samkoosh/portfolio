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

// One project's own page: name, dates, role, a few paragraphs, a video,
// pictures, links out, and (for "assorted") a list of smaller things.
export function projectHTML(p) {
  const tab = { games: 'games', products: 'products', random: 'random things' }[String(p.type || 'random').toLowerCase()] || 'projects';
  // The trailer and the pictures share one carousel (the trailer first), on the
  // left; the words sit on the right. Phones stack them, pictures first.
  const media = imagesHTML(p.images, p.video);
  const text = `${p.when ? `<p class="project-when">${esc(p.when)}</p>` : ''}
    ${p.role ? `<p class="project-role">${rich(p.role)}</p>` : ''}
    ${parasHTML(p.about)}
    ${linksHTML(p)}
    ${(p.items || []).length ? `<ul class="project-items">${p.items.map(itemHTML).join('')}</ul>` : ''}`;
  return `
    <p class="project-top"><a class="back-button" href="/projects">All ${tab}</a></p>
    <h1 class="project-name">${esc(p.name)}</h1>
    ${media ? `<div class="project-body">
      <div class="project-media">${media}</div>
      <div class="project-text">${text}</div>
    </div>` : text}
    <p class="project-back"><a href="/projects">All ${tab}</a></p>`;
}

const parasHTML = (t) => String(t || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  .map((x) => `<p${todo(x) ? ' class="todo"' : ''}>${rich(x)}</p>`).join('');

// A YouTube video: its still and a play button; the player only loads on a click.
const ytId = (v) => String(v || '').match(/(?:v=|youtu\.be\/|embed\/)?([\w-]{11})(?:$|[?&#])/)?.[1];
function videoSlide(v) {
  const id = ytId(typeof v === 'object' && v ? v.youtube : v);
  if (!id) return null;
  return { video: id, caption: typeof v === 'object' && v.caption ? v.caption : '' };
}

// Pictures: a list of paths (under public/) or { src, alt, caption, tall },
// shown one at a time in a carousel (swipe, the arrows, the dots or the arrow keys).
function imagesHTML(list, video) {
  const vid = videoSlide(video);
  const imgs = [...(vid ? [vid] : []), ...(list || []).map((i) => (typeof i === 'string' ? { src: i } : i)).filter((i) => i && i.src)];
  if (!imgs.length) return '';
  const many = imgs.length > 1;
  const tall = imgs.every((i) => i.tall);
  const slide = (i, n) => (i.video
    ? `<button type="button" class="yt" data-yt="${esc(i.video)}" aria-label="Play video${i.caption ? `: ${esc(i.caption)}` : ''}">
        <img src="https://i.ytimg.com/vi/${esc(i.video)}/hqdefault.jpg" alt=""${n ? ' loading="lazy"' : ''}>
        <span class="yt-play" aria-hidden="true"></span>
      </button>`
    : `<img src="${esc(i.src)}" alt="${esc(i.alt || '')}"${n ? ' loading="lazy"' : ''}>`);   // all phone screenshots: a taller window
  return `<section class="carousel${many ? '' : ' is-single'}${tall ? ' is-tall' : ''}" aria-roledescription="carousel" aria-label="Pictures">
      <div class="carousel-track" tabindex="0">${imgs.map((i, n) => `<figure class="slide${i.tall ? ' tall' : ''}${i.video ? ' is-video' : ''}" aria-roledescription="slide" aria-label="${n + 1} of ${imgs.length}">
        ${slide(i, n)}
        ${i.caption ? `<figcaption>${rich(i.caption)}</figcaption>` : ''}
      </figure>`).join('')}</div>
      ${many ? `<div class="carousel-bar">
        <button type="button" class="carousel-prev" aria-label="Previous picture"></button>
        <span class="carousel-dots">${imgs.map((_, n) => `<button type="button" class="carousel-dot" aria-label="Picture ${n + 1}"${n ? '' : ' aria-current="true"'}></button>`).join('')}</span>
        <span class="carousel-count" aria-live="polite">1 / ${imgs.length}</span>
        <button type="button" class="carousel-next" aria-label="Next picture"></button>
      </div>` : ''}
    </section>`;
}

// Links out: `link` (one URL) and/or `links` (a list of { text, url }).
function linksHTML(p) {
  const all = [...(p.link ? [{ url: p.link }] : []), ...(p.links || [])].filter((l) => l && l.url);
  if (!all.length) return '';
  return `<ul class="project-links">${all.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.text || linkText(l.url))}</a></li>`).join('')}</ul>`;
}

// The Projects page: a scrapbook of each project's key picture and title,
// each one opening that project's page. The Random tab shows the smaller
// things from "assorted", each opening that page at its entry.
const ytStill = (v) => { const id = ytId(typeof v === 'object' && v ? v.youtube : v); return id ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : ''; };
const firstImage = (p) => { const i = (p.images || [])[0]; return typeof i === 'string' ? { src: i } : i || null; };
export const itemSlug = (name) => slugOf(name);
export function scrapbookHTML(type, keys) {
  const scraps = [];
  for (const k of keys) {
    const p = projects[k];
    if (p.items && p.items.length) {
      for (const it of p.items) scraps.push({ k, hash: itemSlug(it.name), name: it.name, when: it.when, line: '', img: it.image ? { src: it.image } : null });
    } else {
      const img = p.cover ? { src: p.cover } : firstImage(p) || (ytStill(p.video) ? { src: ytStill(p.video) } : null);
      // A scrap with no picture is a note card: it carries the first line of the text instead.
      const first = String(p.about || '').split(/\n\s*\n/)[0].replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*/g, '').trim();
      scraps.push({ k, name: p.name, when: p.when, line: img ? '' : first, img });
    }
  }
  // Every few scraps one is wide (pictures only), so the sizes vary but a tab still fits on a screen.
  return `<ul class="scrapbook">${scraps.map((s, n) => `<li class="scrap${s.img ? '' : ' is-note'}${s.img && !s.img.tall && n % 6 === 0 && scraps.length > 2 ? ' is-wide' : ''}${s.img && s.img.tall ? ' is-tall' : ''}" style="--tilt: ${TILTS[n % TILTS.length]}deg; --dx: ${NUDGE[n % NUDGE.length][0]}px; --dy: ${NUDGE[n % NUDGE.length][1]}px">
      <a href="/projects/${esc(projects[s.k].slug)}${s.hash ? `#${esc(s.hash)}` : ''}" data-k="${s.k}"${s.hash ? ` data-hash="${esc(s.hash)}"` : ''}>
        <span class="tape" aria-hidden="true"></span>
        ${s.img ? `<img src="${esc(s.img.src)}" alt="" loading="lazy">` : ''}
        <span class="scrap-label">
          <span class="scrap-name">${esc(s.name)}</span>
          ${s.when ? `<span class="scrap-when">${esc(s.when)}</span>` : ''}
          ${s.line ? `<span class="scrap-line">${esc(s.line)}</span>` : ''}
        </span>
      </a>
    </li>`).join('')}</ul>`;
}
const TILTS = [-1.8, 1.4, -0.7, 2, -1.3, 0.8, -2.2, 1.1];
// On desktop the scraps overlap a little, so the page reads as a pile; these scatter them.
const NUDGE = [[10, 6], [-22, 34], [16, -18], [-8, 26], [24, -4], [-18, 18], [6, -22], [-26, 10], [18, 30], [-10, -12]];

// One smaller project in a list (the "assorted" page).
function itemHTML(it) {
  return `<li class="project-item" id="${esc(itemSlug(it.name))}">
      ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy">` : ''}
      <div>
        <h2>${it.link ? `<a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.name)}</a>` : esc(it.name)}${it.when ? ` <span class="when">${esc(it.when)}</span>` : ''}</h2>
        ${parasHTML(it.about)}
      </div>
    </li>`;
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
