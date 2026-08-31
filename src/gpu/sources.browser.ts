// The Vite loader resolves each entry file's import graph at build time and
// hands back minified WGSL. `lib/` holds pure modules that are inlined into the
// entries, so they are never loaded on their own.
import type { ShaderSource } from 'vgpu';
import type { ShaderInput } from './types.ts';

const modules = import.meta.glob<{ default: ShaderSource }>(
  ['../shaders/wgsl/**/*.wgsl', '!../shaders/wgsl/lib/**'],
  { eager: true },
);

const byName = new Map<string, ShaderSource>();
for (const [path, module] of Object.entries(modules)) {
  byName.set(path.replace('../shaders/wgsl/', '').replace(/\.wgsl$/, ''), module.default);
}

export function wgsl(name: string): ShaderInput {
  const source = byName.get(name);
  if (!source) {
    throw new Error(`murmur: unknown shader "${name}". Known: ${[...byName.keys()].join(', ')}`);
  }
  return source;
}
