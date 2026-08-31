import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Library mode. The demo page is served by `vite dev` from /demo/ and is never
// part of the build: what ships is one ESM file plus the .d.ts tsc emits
// alongside it.
//
// The Svelte plugin is here for the demo's parameter panel alone. DialKit needs
// a framework host and Svelte is the lightest one it supports: it compiles to
// plain JS, and dialkit/svelte pulls in no motion runtime the way the React and
// Vue entries do. The library itself has no .svelte files, so the plugin is
// inert during `vite build` and nothing about it reaches dist/.
export default defineConfig({
  plugins: [svelte()],
  build: {
    target: 'es2020',
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: () => 'murmur.js',
    },
    rollupOptions: {
      // Nothing external: there are no runtime dependencies to externalize.
      external: [],
    },
    emptyOutDir: true,
  },
  server: {
    open: false,
  },
});
