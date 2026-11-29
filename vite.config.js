import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// The site (index: landing, about, career and projects as one evolving page),
// and the plain no-JS page. The life timeline (timeline.html, src/timeline.js)
// is cut for now: kept in the repo, but not built or linked.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plain: resolve(import.meta.dirname, 'plain.html'),
      },
    },
  },
});
