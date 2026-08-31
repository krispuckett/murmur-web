import { defineConfig } from 'vite';

// Library mode. The demo page is served by `vite dev` from /demo/ and is never
// part of the build: what ships is one ESM file plus the .d.ts tsc emits
// alongside it.
export default defineConfig({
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
