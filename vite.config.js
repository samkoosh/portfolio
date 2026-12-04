import { defineConfig } from 'vite';
import { resolve } from 'node:path';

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

export default defineConfig({
  define: { __PUBLIC__: JSON.stringify(PUBLIC) },
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plain: resolve(import.meta.dirname, 'plain.html'),
      },
    },
  },
});
