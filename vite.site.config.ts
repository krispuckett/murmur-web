import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import wgsl from '@vgpu/wgsl/loader-vite';

// The deployable demo site: same page `vite dev` serves from /demo/, built
// static for murmur.krispuckett.com. The library build stays vite.config.ts.
export default defineConfig({
  plugins: [svelte(), wgsl({ minify: true })],
  root: 'demo',
  base: '/',
  build: {
    // WebGPU and the WGSL loader both want a modern target.
    target: 'esnext',
    outDir: '../dist-site',
    emptyOutDir: true,
  },
});
