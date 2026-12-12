import { defineConfig } from 'vite';
// SINGLE=1 → everything inlined (images as data URIs) for the one-file Artifact build (the game only).
// Otherwise two pages: the game (index.html → /Rjukan/) and the storyboard editor (storyboard/index.html → /Rjukan/storyboard/),
// whose start page lists the team versions.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022', assetsInlineLimit: process.env.SINGLE ? 1e9 : 4096, chunkSizeWarningLimit: 1500, modulePreload: false, outDir: process.env.TUNER ? 'dist-tuner' : process.env.SINGLE ? 'dist-single' : 'dist',
    // 3D build loop (2026-10-29): LOOK=1 adds look.html (the bare 3D world for the critic views, not shipped); TUNER=1 builds the art-director tuner page
    rollupOptions: process.env.TUNER ? { input: { tuner: 'tuner.html' } } : process.env.SINGLE ? {} : { input: { main: 'index.html', storyboard: 'storyboard/index.html', ...(process.env.LOOK ? { look: 'look.html' } : {}), ...(process.env.RUN ? { run: 'run.html' } : {}) /* RUN=1: the playable run-to-the-cable-car test page (2026-12-02) */, ...(process.env.STREET ? { streetbuild: 'streetbuild.html' } : {}) /* STREET=1: the painted street build test page (2026-12-02) */ } },
  },
});
