// Both files are turned into plain data when the site is built (vite.config.js).
import careerData from './data/career.yaml';
import projectsData from './data/projects.yaml';
import pictures from 'virtual:pictures';

// The companies on the Career timeline, from src/data/career.yaml.
export const companies = careerData.companies || [];

// The projects under the shapes on Projects, from src/data/projects.yaml.
const slugOf = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const projects = (projectsData.projects || []).map((p) => ({ ...p, name: String(p.name ?? ''), slug: p.slug || slugOf(p.name ?? '') }));
export const projectNames = projects.map((p) => p.name);
export const projectSlugs = projects.map((p) => p.slug);
// The Projects tabs, in order, and which projects (by index) sit under each.
export const projectTypes = ['games', 'products', 'random', 'interviews'];
export const projectsOfType = (t) => projects.map((p, k) => (String(p.type || 'random').toLowerCase() === t ? k : -1)).filter((k) => k >= 0);

// A link's text: "Steam page" for a Steam store link, else the address without https://.
const linkText = (u) => (/store\.steampowered\.com/.test(u) ? 'Steam page' : u.replace(/^https?:\/\//, '').replace(/\/$/, ''));

// `pile` (optional) sets where a project sits in its tab; the file's order otherwise.
const pileOf = (k) => projects[k].pile ?? 100 + k;
const byPile = (keys) => [...keys].sort((a, b) => pileOf(a) - pileOf(b));
// The project after this one in its tab, in the scrapbook's order, wrapping round.
function nextInTab(p) {
  const list = byPile(projectsOfType(String(p.type || 'random').toLowerCase()));
  if (list.length < 2) return -1;
  return list[(list.indexOf(projects.indexOf(p)) + 1) % list.length];
}

// One project's own page: name, dates, role, a few paragraphs, a video,
// pictures, links out, and (for "assorted") a list of smaller things.
const ONE = { games: 'game', products: 'product', random: 'thing', interviews: 'interview' };
function nextHTML(p) {
  const k = nextInTab(p);
  if (k < 0) return '';
  const one = ONE[String(p.type || 'random').toLowerCase()] || 'project';
  return `<a class="back-button next-button" href="/projects/${projects[k].slug}" data-k="${k}">Next ${one}</a>`;
}
export function projectHTML(p) {
  const tab = { games: 'projects', products: 'products', random: 'random things', interviews: 'interviews' }[String(p.type || 'random').toLowerCase()] || 'projects';
  // The trailer and the pictures share one carousel (the trailer first), on the
  // left; the words sit on the right. Phones stack them, pictures first.
  const media = imagesHTML(p.images, p.video);
  const text = `${p.when ? `<p class="project-when">${esc(p.when)}</p>` : ''}
    ${p.role ? `<p class="project-role">${rich(p.role)}</p>` : ''}
    ${parasHTML(p.about)}
    ${linksHTML(p)}
    ${(p.items || []).length ? `<ul class="project-items">${p.items.map(itemHTML).join('')}</ul>` : ''}`;
  return `
    <p class="project-top"><a class="back-button" href="/projects">All ${tab}</a>${nextHTML(p)}</p>
    <h1 class="project-name">${esc(p.name)}</h1>
    ${media ? `<div class="project-body">
      <div class="project-media">${media}</div>
      <div class="project-text">${text}</div>
    </div>` : text}
    <p class="project-back"><a href="/projects">All ${tab}</a></p>`;
}

// Paragraphs, split by blank lines. Lines starting "* " or "- " make a bulleted
// list and lines starting "1. " a numbered one; a line of text just above a list
// stays its own paragraph.
const ITEM = /^(?:[*-]|\d+\.)\s+/;
function parasHTML(t) {
  const out = [];
  for (const block of String(t || '').split(/\n\s*\n/).filter((x) => x.trim())) {
    let text = [], items = [];
    const flush = () => {
      if (text.length) { const x = text.join(' '); if (!todo(x)) out.push(`<p>${rich(x)}</p>`); text = []; }   // TODO notes stay in the data, off the page (Sam)
      if (items.length) { out.push(nestedListHTML(items)); items = []; }
    };
    for (const raw of block.split('\n')) {
      if (!raw.trim()) continue;
      const indent = raw.match(/^\s*/)[0].length, line = raw.trim();
      const m = line.match(ITEM);
      if (m) {
        if (text.length) flush();
        items.push({ indent, tag: /\d/.test(m[0]) ? 'ol' : 'ul', text: line.slice(m[0].length) });
      } else {
        if (items.length) flush();
        text.push(line);
      }
    }
    flush();
  }
  return out.join('');
}
// Indented items nest under the item above them.
function nestedListHTML(items) {
  const base = Math.min(...items.map((i) => i.indent));
  let html = '', n = 0;
  while (n < items.length) {
    const tag = items[n].tag;
    html += `<${tag} class="project-list">`;
    while (n < items.length && items[n].tag === tag && items[n].indent === base) {
      const it = items[n++], kids = [];
      while (n < items.length && items[n].indent > base) kids.push(items[n++]);
      html += `<li>${rich(it.text)}${kids.length ? nestedListHTML(kids) : ''}</li>`;
    }
    html += `</${tag}>`;
    if (n < items.length && items[n].indent > base) n++;   // stray deeper item with no parent
  }
  return html;
}

// A YouTube video: its still and a play button; the player only loads on a click.
const ytId = (v) => String(v || '').match(/(?:v=|youtu\.be\/|embed\/)?([\w-]{11})(?:$|[?&#])/)?.[1];
// Twitch videos ({ twitch: <video id>, still: <picture> }) embed too; Twitch
// needs every domain the player sits on named as a parent.
const TWITCH_PARENTS = ['samkushell.com', 'www.samkushell.com', 'preview.samkushell.com', 'samkushell.pages.dev', 'localhost'];
function videoSlide(v) {
  const caption = typeof v === 'object' && v && v.caption ? v.caption : '';
  if (typeof v === 'object' && v && v.twitch) {
    const parents = TWITCH_PARENTS.map((p) => `&parent=${p}`).join('');
    return { video: String(v.twitch), still: v.still || '', embed: `https://player.twitch.tv/?video=v${String(v.twitch).replace(/^v/, '')}${parents}&autoplay=true`, caption };
  }
  const id = ytId(typeof v === 'object' && v ? v.youtube : v);
  if (!id) return null;
  return { video: id, caption };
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
    ? `<button type="button" class="yt" data-yt="${esc(i.video)}"${i.embed ? ` data-src="${esc(i.embed)}"` : ''} aria-label="Play video${i.caption ? `: ${esc(i.caption)}` : ''}">
        <img ${srcAttrs(i.still || `https://i.ytimg.com/vi/${i.video}/hqdefault.jpg`, SLIDE_SIZES)} alt=""${n ? ' loading="lazy"' : ''}>
        <span class="yt-play" aria-hidden="true"></span>
      </button>`
    : `<img ${srcAttrs(i.src, SLIDE_SIZES)} alt="${esc(i.alt || '')}"${n ? ' loading="lazy"' : ''}>`);   // all phone screenshots: a taller window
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

// The built site serves each picture under public/projects as smaller WebP copies
// in a few widths (vite.config.js), and the browser takes the one that fits.
// `sizes` is how wide it's shown. In development, or for a picture from elsewhere,
// it's just the file itself.
function srcAttrs(src, sizes) {
  const p = pictures[src];
  return p ? `src="${esc(p.src)}" srcset="${esc(p.srcset)}" sizes="${sizes}"` : `src="${esc(src)}"`;
}
const SLIDE_SIZES = '(min-width: 1140px) 640px, (min-width: 861px) 56vw, 100vw';
const SCRAP_SIZES = '(min-width: 621px) 190px, 100vw';

// Brand marks for links out (paths from Simple Icons, CC0), matched by host.
const BRANDS = [
  { host: "twitch.tv", name: "Twitch", color: "#9146ff", d: "M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" },
  { host: "steampowered.com", name: "Steam", color: "#171a21", d: "M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z" },
  { host: "youtube.com", name: "YouTube", color: "#ff0000", d: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" },
  { host: "youtu.be", name: "YouTube", color: "#ff0000", d: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" },
  { host: "github.com", name: "GitHub", color: "#181717", d: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" },
  { host: "substack.com", name: "Substack", color: "#ff6719", d: "M22.539 8.242H1.46V5.406h21.08v2.836zM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46zM22.54 0H1.46v2.836h21.08V0z" },
  { host: "ea.com", name: "EA", color: "#000000", d: "M16.635 6.162l-5.928 9.377H4.24l1.508-2.3h4.024l1.474-2.335H2.264L.79 13.239h2.156L0 17.84h12.072l4.563-7.259 1.652 2.66h-1.401l-1.473 2.299h4.347l1.473 2.3H24zm-11.461.107L3.7 8.604l9.52-.035 1.474-2.3z" },
];
const brandOf = (url) => { let h = ''; try { h = new URL(url).hostname; } catch { return null; } return BRANDS.find((b) => h === b.host || h.endsWith(`.${b.host}`)) || null; };
const brandIcon = (b) => `<svg class="link-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${b.d}"/></svg>`;

// Links out: `link` (one URL) and/or `links` (a list of { text, url }).
function linksHTML(p) {
  const all = [...(p.link ? [{ url: p.link }] : []), ...(p.links || [])].filter((l) => l && l.url);
  if (!all.length) return '';
  return `<ul class="project-links">${all.map((l) => {
    const b = brandOf(l.url);
    return `<li${b ? ' class="is-brand"' : ''}><a href="${esc(l.url)}" target="_blank" rel="noopener"${b ? ` style="--brand: ${b.color}"` : ''}>${b ? brandIcon(b) : ''}<span>${esc(l.text || linkText(l.url))}</span></a></li>`;
  }).join('')}</ul>`;
}

// The Projects page: a scrapbook of each project's key picture and title,
// each one opening that project's page. The Random tab shows the smaller
// things from "assorted", each opening that page at its entry.
const ytStill = (v) => { const id = ytId(typeof v === 'object' && v ? v.youtube : v); return id ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : ''; };
const firstImage = (p) => { const i = (p.images || [])[0]; return typeof i === 'string' ? { src: i } : i || null; };
export const itemSlug = (name) => slugOf(name);
export function scrapbookHTML(type, keys) {
  const scraps = [];
  // `pile` (optional) sets where a project sits in the scrapbook; the file's
  // order can't change, because it picks each project's shape.
  for (const k of byPile(keys)) {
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
  return `<ul class="scrapbook" data-type="${esc(type)}">${scraps.map((s, n) => `<li class="scrap${s.img ? '' : ' is-note'}${s.img && s.img.tall ? ' is-tall' : ''}" style="--tilt: ${TILTS[n % TILTS.length]}deg; --s: ${SCALES[n % SCALES.length]}">
      <a href="/projects/${esc(projects[s.k].slug)}${s.hash ? `#${esc(s.hash)}` : ''}" data-k="${s.k}"${s.hash ? ` data-hash="${esc(s.hash)}"` : ''}>
        <span class="tape" aria-hidden="true"></span>
        ${s.img ? `<img ${srcAttrs(s.img.src, SCRAP_SIZES)} alt="" loading="lazy">` : ''}
        <span class="scrap-label">
          <span class="scrap-name">${esc(s.name)}</span>
          ${s.when ? `<span class="scrap-when">${esc(s.when)}</span>` : ''}
          ${s.line ? `<span class="scrap-line">${esc(s.line)}</span>` : ''}
        </span>
      </a>
    </li>`).join('')}</ul>`;
}
const TILTS = [-3.5, 2.5, -1.2, 4.5, -2.6, 1.4, -5, 3.4, -0.8, 5];   // degrees, -5 to 5
// On desktop the scraps overlap a little, so the page reads as a pile; these scatter them.
// Every scrap is the same shape; on desktop each is a touch bigger or smaller.
const SCALES = [1.02, 0.98, 1, 0.99, 1.03, 0.97, 1.01, 0.99, 0.98];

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
    ${paras.filter((p) => !todo(p)).map((p) => `<p>${esc(p)}</p>`).join('')}
    ${c.link ? `<p><a href="${esc(c.link)}">${esc(linkText(c.link))}</a></p>` : ''}`;
}

// Career: the timeline on the left (newest first, a point per company, each
// one clickable) and the open company's details on the right.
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
    ${paras.filter((p) => !todo(p)).map((p) => `<p>${rich(p)}</p>`).join('')}
    ${moreHTML(c)}
    ${c.link ? `<p><a href="${esc(c.link)}">${esc(linkText(c.link))}</a></p>` : ''}`;
}

// "More specifics here": links to this company's project pages.
function moreHTML(c) {
  if (__PUBLIC__) return '';   // no project pages on the public site yet
  const links = (c.projects || []).map((slug) => projects.find((p) => p.slug === slug)).filter(Boolean);
  if (!links.length) return '';
  return `<p class="job-more">More specifics here: ${links.map((p) => `<a class="project-link" href="/projects/${esc(p.slug)}">${esc(p.name)}</a>`).join(', ')}</p>`;
}
