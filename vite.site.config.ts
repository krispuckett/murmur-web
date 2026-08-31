import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// The deployable demo site: same page `vite dev` serves from /demo/, built
// static for murmur.krispuckett.com. The library build stays vite.config.ts.
export default defineConfig({
  plugins: [svelte()],
  root: 'demo',
  base: '/',
  build: {
    target: 'es2020',
    outDir: '../dist-site',
    emptyOutDir: true,
  },
});
