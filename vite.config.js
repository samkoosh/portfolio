import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Two pages: the interactive figure (index) and the plain, no-JS page (plain).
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
