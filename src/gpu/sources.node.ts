// Node has no bundler, so resolve every entry shader's import graph up front
// and hand back the same synchronous lookup the browser build uses. Mirrors the
// vgpu-shaders gallery: the headless renderer and the browser run identical
// WGSL, which is the property the whole verification loop rests on.
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { resolveShader } from '@vgpu/wgsl/runtime';
import type { ShaderInput } from './types.ts';

async function walk(dir: string, out: string[] = []): Promise<string[]> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'lib') await walk(full, out);
    } else if (entry.name.endsWith('.wgsl')) {
      out.push(full);
    }
  }
  return out;
}

export async function loadSources(shaderDir: string): Promise<(name: string) => ShaderInput> {
  const files = await walk(shaderDir);
  const byName = new Map<string, string>();
  await Promise.all(files.map(async (file) => {
    const resolved = await resolveShader({ entry: file, rootDir: shaderDir });
    byName.set(relative(shaderDir, file).replace(/\.wgsl$/, '').split(sep).join('/'), resolved.wgsl);
  }));
  return (name: string) => {
    const source = byName.get(name);
    if (!source) throw new Error(`murmur: unknown shader "${name}". Known: ${[...byName.keys()].join(', ')}`);
    return source;
  };
}
