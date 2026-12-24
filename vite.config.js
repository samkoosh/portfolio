import { defineConfig } from 'vite';
import { resolve, join, basename, extname } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import sharp from 'sharp';

// The site (index: landing, about, career and projects as one evolving page),
// and the plain no-JS page. The life timeline (timeline.html, src/timeline.js)
// is cut for now: kept in the repo, but not built or linked.
// Two versions of the site come out of this one codebase:
// - the public site (samkushell.com), built from `main`: the whole site, open
//   to everyone (it used to hide Projects; PUBLIC_SITE=1 still builds that);
// - the preview (preview.samkushell.com), built from the `preview` branch:
//   everything, behind the password (see functions/_middleware.js).
// Cloudflare Pages sets CF_PAGES_BRANCH; PUBLIC_SITE=1 forces the public build
// locally (npm run dev:public / build:public).
// Since 2026-12-04 the public site is the whole site, just like the preview (Sam);
// only PUBLIC_SITE=1 still builds the old cut-down version.
const PUBLIC = process.env.PUBLIC_SITE === '1';
const PUBLIC_DIR = resolve(import.meta.dirname, 'public');

// `import data from './x.yaml'`: parsed here, so the browser gets plain data
// and never needs a YAML parser. (`?raw` still gives the text.)
const yamlData = {
  name: 'yaml-data',
  transform(code, id) {
    if (id.endsWith('.yaml')) return { code: `export default ${JSON.stringify(parse(code))}`, map: null };
  },
};

// `import pictures from 'virtual:pictures'`: for each JPEG or PNG under
// public/projects, { src, srcset } of WebP copies at the widths below (never
// bigger than the original), made when the site is built. The originals stay
// where they are, and in development they're used as they come: add a picture as
// before, and the build does the rest.
const WIDTHS = [400, 800];
const QUALITY = 84;
function pictures() {
  const id = '\0virtual:pictures';
  let building = false;
  return {
    name: 'pictures',
    configResolved(c) { building = c.command === 'build'; },
    resolveId(x) { return x === 'virtual:pictures' ? id : null; },
    async load(x) {
      if (x !== id) return null;
      if (!building) return 'export default {}';
      const files = readdirSync(join(PUBLIC_DIR, 'projects'), { recursive: true }).map(String).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
      const entries = await Promise.all(files.map(async (f) => {
        const original = readFileSync(join(PUBLIC_DIR, 'projects', f));
        const { width, orientation = 1 } = await sharp(original).metadata();
        if (orientation > 1) return null;   // turned by its EXIF data: leave it be
        const copies = await Promise.all([...WIDTHS.filter((w) => w < width), width].map(async (w) => {
          const source = await sharp(original).resize({ width: w }).keepIccProfile().webp({ quality: QUALITY, smartSubsample: true, effort: 6 }).toBuffer();
          return { w, size: source.length, ref: this.emitFile({ type: 'asset', name: `${basename(f, extname(f))}-${w}.webp`, source }) };
        }));
        const full = copies.at(-1);
        if (full.size >= original.length) return null;   // no gain
        const url = (c) => `__VITE_ASSET__${c.ref}__`;   // Vite swaps in the copy's address
        const data = { src: url(full), srcset: copies.map((c) => `${url(c)} ${c.w}w`).join(', ') };
        return `${JSON.stringify(`/projects/${f.replaceAll('\\', '/')}`)}: ${JSON.stringify(data)}`;
      }));
      return `export default {\n${entries.filter(Boolean).join(',\n')}\n}`;
    },
  };
}

// On the public site the built files (/assets/*) are the same for everyone, so
// Cloudflare can serve them straight from its cache without first running the
// password check. The preview has no such file, so all of it stays behind the password.
const routes = {
  name: 'cloudflare-routes',
  generateBundle() {
    if (process.env.CF_PAGES_BRANCH !== 'main') return;
    this.emitFile({ type: 'asset', fileName: '_routes.json', source: JSON.stringify({ version: 1, include: ['/*'], exclude: ['/assets/*'] }) });
  },
};

export default defineConfig({
  define: { __PUBLIC__: JSON.stringify(PUBLIC) },
  plugins: [yamlData, pictures(), routes],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plain: resolve(import.meta.dirname, 'plain.html'),
      },
    },
  },
});
