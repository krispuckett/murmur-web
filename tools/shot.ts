// Headless renderer. Same engine, same WGSL, same kit as the browser build:
// only the adapter and the output target differ. This loop, not a browser, is
// how the port is checked -- render a frame, read the pixels, look at them.
//
//   node tools/shot.ts                 every species at 512
//   node tools/shot.ts aura --size 512
//   node tools/shot.ts --state success --time 0.5

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { frame, sampler, target } from 'vgpu/node';
import { init } from 'vgpu/node';
import { GpuOrb } from '../src/gpu/orb.ts';
import { loadSources } from '../src/gpu/sources.node.ts';
import { seedParameters, STATE_INDEX } from '../src/state.ts';
import { STYLES } from '../src/styles.ts';
import { INK, parseColor, TONE } from '../src/color.ts';
import type { State, Style } from '../src/types.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export interface ShotOptions {
  size?: number;
  state?: State;
  time?: number;
  level?: number;
  activity?: number;
  ink?: string;
  tone?: string;
  tone2?: string | null;
  tilt?: [number, number];
}

/** Taps by rendered size, the same schedule the runtime uses. */
export function tapsFor(px: number): [number, number] {
  if (px >= 96) return [5, 20];
  if (px >= 48) return [4, 16];
  if (px >= 24) return [3, 12];
  return [1, 9];
}

export async function renderSpecies(
  styles: Style[],
  options: ShotOptions = {},
): Promise<Map<Style, { width: number; height: number; pixels: Uint8Array }>> {
  const size = options.size ?? 512;
  const state = options.state ?? 'thinking';
  const time = options.time ?? 4;
  const gpu = await init();
  const out = new Map<Style, { width: number; height: number; pixels: Uint8Array }>();
  try {
    const wgsl = await loadSources(join(root, 'src/shaders/wgsl'));
    const linear = sampler(gpu, {
      minFilter: 'linear',
      magFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    });
    const ink = parseColor(options.ink ?? INK, INK);
    const tone = parseColor(options.tone ?? TONE, TONE);
    const tone2 = options.tone2 == null ? tone : parseColor(options.tone2, tone);
    const [taps, tapsHi] = tapsFor(size);

    for (const style of styles) {
      const output = target(gpu, { size: [size, size], format: 'rgba8unorm', label: style });
      const orb = new GpuOrb({ gpu, wgsl, linear, output, style });
      orb.resize(size, size);
      const design = seedParameters(state, style);
      orb.globals.set({
        ink: [ink.r, ink.g, ink.b, ink.a],
        tone: [tone.r, tone.g, tone.b, tone.a],
        tone2: [tone2.r, tone2.g, tone2.b, tone2.a],
        // Headless renders one point per pixel: the still is the design at its
        // stated size, not at some display's scale.
        size: [size, size],
        resolution: [size, size],
        tilt: options.tilt ?? [0, 0],
        time,
        pixelScale: 1,
        hueShift: design.hueShift,
        formScale: design.formScale,
        speed: design.speed,
        depth: design.depth,
        glow: design.glow,
        c0: design.character[0],
        c1: design.character[1],
        c2: design.character[2],
        c3: design.character[3],
        epoch: 0,
        stateIndex: STATE_INDEX[state],
        stateTau: time,
        level: options.level ?? 0,
        activity: options.activity ?? 0,
        taps,
        tapsHi,
      });
      await orb.warm();
      frame(gpu, (f) => orb.record(f));
      out.set(style, { width: size, height: size, pixels: await output.read() });
      orb.dispose();
    }
  } finally {
    gpu.dispose();
  }
  return out;
}

export async function savePng(path: string, width: number, height: number, pixels: Uint8Array) {
  const png = new PNG({ width, height });
  png.data.set(pixels);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, PNG.sync.write(png));
}

export function stats(pixels: Uint8Array) {
  let sum = 0;
  let peak = 0;
  let clipped = 0;
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    const l = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    sum += l;
    if (l > peak) peak = l;
    if (l >= 250) clipped++;
  }
  return { mean: sum / count, peak, clipped: (clipped / count) * 100 };
}

function flag(name: string, fallback: number): number {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : Number(process.argv[at + 1]);
}
function flagStr(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : String(process.argv[at + 1]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const which = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'all';
  const styles = which === 'all' ? [...STYLES] : [which as Style];
  const size = flag('size', 512);
  const state = flagStr('state', 'thinking') as State;
  const time = flag('time', 4);
  const rendered = await renderSpecies(styles, {
    size,
    state,
    time,
    level: flag('level', 0),
    activity: flag('activity', 0),
  });
  for (const [style, { width, height, pixels }] of rendered) {
    const path = join(root, 'out', `${style}.png`);
    await savePng(path, width, height, pixels);
    const s = stats(pixels);
    console.log(
      `${style.padEnd(9)} mean ${s.mean.toFixed(1).padStart(5)}  peak ${String(s.peak).padStart(3)}  clipped ${s.clipped.toFixed(2)}%  ${path}`,
    );
  }
}
