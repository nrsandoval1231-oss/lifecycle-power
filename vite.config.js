import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths: dist/ can be hosted from any folder
  build: {
    target: 'es2020',
    // three.js alone is ~550 kB minified (~140 kB gzipped). It is split into
    // its own long-cacheable chunk; raise the warning threshold to match.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
        },
      },
    },
  },
});
