import { defineConfig } from 'vite';
export default defineConfig({
  base: './', // relative asset paths, so this game works from any subpath (e.g. /games/mixology/)
  server: {
    port: 5198,
    open: false,
  },
  build: {
    // Output lands in the root site's dist/, under this game's own subfolder.
    outDir: '../../dist/games/mixology',
    emptyOutDir: true,
  },
});
