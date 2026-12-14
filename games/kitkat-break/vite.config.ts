import { defineConfig } from 'vite';
export default defineConfig({
  base: './', // relative asset paths, so this game works from any subpath (e.g. /games/kitkat-break/)
  server: {
    port: 5199,
    open: false,
  },
  build: {
    // Output lands in the root site's dist/, under this game's own subfolder.
    outDir: '../../dist/games/kitkat-break',
    emptyOutDir: true,
  },
});
