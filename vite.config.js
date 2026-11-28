import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Landing (index), three section pages, the life timeline, and the plain no-JS page.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plain: resolve(import.meta.dirname, 'plain.html'),
        timeline: resolve(import.meta.dirname, 'timeline.html'),
        about: resolve(import.meta.dirname, 'about.html'),
        portfolio: resolve(import.meta.dirname, 'portfolio.html'),
        projects: resolve(import.meta.dirname, 'projects.html'),
      },
    },
  },
});
