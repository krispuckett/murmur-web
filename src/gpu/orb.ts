// One presence, as a chain of passes.
//
// THE DOCTRINE, from the vgpu-shaders gallery: the species renders RADIANCE
// into an rgba16float target and nothing writes to the canvas except a single
// present pass, which owns exposure, bloom, the tone curve, the dither and the
// sRGB encode. A species only has to output light.
//
// Why the chain is per orb rather than shared: a page can hold eighteen of
// these at eighteen sizes, and a shared chain would have to be resized between
// every one of them, every frame. An orb's chain is small -- a 120 px body is
// 115 kB of HDR and three mips under 40 kB -- so eighteen of them cost less
// than one full-screen scene does in the gallery this is modelled on.

import { effect, target, uniforms } from 'vgpu';
import type { Effect, Frame, Gpu, SharedUniforms, Target, TimerSpan } from 'vgpu';
import type { OrbGlobals, ShaderInput } from './types.ts';

/// The grade. Held on the conservative side of the gallery's defaults, because
/// an orb is a small object on a page rather than a scene: the bloom is here to
/// give the glass emission somewhere to go, not to fog the page.
export interface Look {
  exposure: number;
  bloom: number;
  bloomThreshold: number;
  bloomKnee: number;
  bloomRadius: number;
  vignette: number;
  grain: number;
  saturation: number;
}

export const DEFAULT_LOOK: Look = {
  exposure: 0,
  // The rail's specular stop lands a little over 1 and the emission term lifts
  // it further, so a threshold under that is what makes the catchlight and the
  // hottest interior cores throw light into the glass around them. This is the
  // single largest visible difference from the 8-bit path, where the same
  // energy was flattened by a knee at 1.0 and went nowhere.
  bloom: 0.55,
  bloomThreshold: 0.58,
  bloomKnee: 0.30,
  bloomRadius: 1.0,
  // Zero, and see the note in present.wgsl: a vignette would eat the rim.
  vignette: 0,
  grain: 0,
  saturation: 1.0,
};

const MAX_LEVELS = 4;

/// Labels are debug strings rather than keys, so duplicates are legal -- but
/// this incident was diagnosed from a label, and a page with five aura orbs on
/// it should not report five identically named targets. Every instance gets a
/// number.
let instances = 0;

export interface GpuOrbOptions {
  gpu: Gpu;
  wgsl: (name: string) => ShaderInput;
  linear: GPUSampler;
  output: Target;
  style: string;
  look?: Partial<Look>;
  span?: (name: string) => TimerSpan | undefined;
}

export class GpuOrb {
  readonly globals: SharedUniforms<OrbGlobals>;
  private readonly gpu: Gpu;
  private readonly wgsl: (name: string) => ShaderInput;
  private readonly id: number;
  private readonly output: Target;
  private readonly hdr: Target;
  private readonly noBloom: Target;
  private readonly mips: Target[] = [];
  private species: Effect;
  private readonly bright: Effect;
  private readonly downs: Effect[] = [];
  private readonly ups: Effect[] = [];
  private readonly present: Effect;
  private readonly span: (name: string) => TimerSpan | undefined;
  private look: Look;
  private levels = 1;
  private width = 0;
  private height = 0;
  private frameIndex = 0;
  private disposed = false;

  constructor(options: GpuOrbOptions) {
    const { gpu, wgsl, linear, output, style } = options;
    const id = ++instances;
    const tag = `${style}#${id}`;
    this.gpu = gpu;
    this.wgsl = wgsl;
    this.id = id;
    this.output = output;
    this.span = options.span ?? (() => undefined);
    this.look = { ...DEFAULT_LOOK, ...options.look };

    this.globals = uniforms<OrbGlobals>(gpu, {
      ink: [0.039, 0.039, 0.043, 1],
      tone: [0.424, 0.388, 0.91, 1],
      tone2: [0.424, 0.388, 0.91, 1],
      size: [1, 1],
      resolution: [1, 1],
      tilt: [0, 0],
      time: 0,
      pixelScale: 1,
      hueShift: 0,
      formScale: 1,
      speed: 1,
      depth: 1,
      glow: 1,
      c0: 0.5,
      c1: 0.5,
      c2: 0.5,
      c3: 0.5,
      epoch: 0,
      stateIndex: 2,
      stateTau: 0,
      level: 0,
      activity: 0,
      taps: 5,
      tapsHi: 20,
    });

    this.hdr = target(gpu, { size: [16, 16], format: 'rgba16float', label: `murmur-hdr-${tag}` });
    this.noBloom = target(gpu, { size: [1, 1], format: 'rgba16float', label: `murmur-bloom-off-${tag}` });
    for (let i = 0; i < MAX_LEVELS; i++) {
      this.mips.push(target(gpu, { size: [8, 8], format: 'rgba16float', label: `murmur-bloom-${tag}-${i}` }));
    }

    this.species = effect(gpu, wgsl(`species/${style}`), {
      label: `murmur-species-${tag}`,
      set: { orb: this.globals },
    });

    this.bright = effect(gpu, wgsl('post/bright'), {
      label: `murmur-bloom-bright-${tag}`,
      set: {
        params: { srcTexel: [1, 1], threshold: this.look.bloomThreshold, knee: this.look.bloomKnee },
        src: this.hdr,
        samp: linear,
      },
    });
    // One effect per level: a frame records into a single command buffer, so
    // two passes sharing an effect would both read whichever uniforms were
    // written last.
    for (let i = 1; i < MAX_LEVELS; i++) {
      this.downs.push(effect(gpu, wgsl('post/down'), {
        label: `murmur-bloom-down-${tag}-${i}`,
        set: { params: { srcTexel: [1, 1] }, src: this.mips[i - 1], samp: linear },
      }));
    }
    for (let i = 0; i < MAX_LEVELS - 1; i++) {
      this.ups.push(effect(gpu, wgsl('post/up'), {
        label: `murmur-bloom-up-${tag}-${i}`,
        blend: 'additive',
        set: { params: { srcTexel: [1, 1], radius: this.look.bloomRadius, weight: 1 }, src: this.mips[i + 1], samp: linear },
      }));
    }

    this.present = effect(gpu, wgsl('post/present'), {
      label: `murmur-present-${tag}`,
      set: {
        params: {
          resolution: [1, 1],
          exposure: this.look.exposure,
          bloom: this.look.bloom,
          vignette: this.look.vignette,
          grain: this.look.grain,
          saturation: this.look.saturation,
          frame: 0,
        },
        scene: this.hdr,
        bloom: this.look.bloom > 0 ? this.mips[0] : this.noBloom,
        samp: linear,
      },
    });
  }

  /// Swap which species draws into the chain. Everything downstream of the
  /// species pass is style-blind, so the HDR target, the bloom pyramid, the
  /// present pass and the canvas surface all stay exactly where they are.
  /// Rebuilding the whole chain for a style change meant disposing and
  /// reconfiguring a live canvas surface, and that is the path that went
  /// black; this one touches nothing the canvas can see.
  setStyle(style: string): void {
    if (this.disposed) return;
    this.species = effect(this.gpu, this.wgsl(`species/${style}`), {
      label: `murmur-species-${style}#${this.id}`,
      set: { orb: this.globals },
    });
    void this.species.compile({ colors: ['rgba16float'], sampleCount: 1 });
  }

  setLook(look: Partial<Look>): void {
    this.look = { ...this.look, ...look };
    this.bright.set({ params: { threshold: this.look.bloomThreshold, knee: this.look.bloomKnee } });
    this.present.set({
      params: {
        exposure: this.look.exposure,
        bloom: this.look.bloom,
        vignette: this.look.vignette,
        grain: this.look.grain,
        saturation: this.look.saturation,
      },
      bloom: this.look.bloom > 0 ? this.mips[0] : this.noBloom,
    });
  }

  /// Render size in device pixels. The canvas surface is sized by its owner.
  resize(width: number, height: number): void {
    if (this.disposed) return;
    const w = Math.max(8, Math.round(width));
    const h = Math.max(8, Math.round(height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;

    this.hdr.resize([w, h]);
    // One level per halving down to about eight pixels. A 120 px orb gets
    // three, a 320 px one four; below that the pyramid is the whole body and
    // the bloom stops being a glow and becomes a wash.
    this.levels = Math.max(1, Math.min(MAX_LEVELS, Math.floor(Math.log2(Math.min(w, h))) - 3));
    this.bright.set({ params: { srcTexel: [1 / w, 1 / h] } });
    for (let i = 0; i < this.levels; i++) {
      const mw = Math.max(1, w >> (i + 1));
      const mh = Math.max(1, h >> (i + 1));
      this.mips[i].resize([mw, mh]);
      if (i > 0) this.downs[i - 1].set({ params: { srcTexel: [2 / mw, 2 / mh] } });
    }
    for (let i = 0; i < this.levels - 1; i++) {
      const mw = Math.max(1, w >> (i + 2));
      const mh = Math.max(1, h >> (i + 2));
      this.ups[i].set({ params: { srcTexel: [1 / mw, 1 / mh], radius: this.look.bloomRadius, weight: 1 } });
    }
    // Re-bind every sampled target after the resize. A target keeps its
    // identity across a resize but its texture is recreated underneath, and an
    // effect bound before the first resize is still pointing at the 8x8
    // placeholder it was constructed with -- which is why the bloom chain read
    // as entirely black until this line existed.
    this.bright.set({ src: this.hdr });
    for (let i = 1; i < MAX_LEVELS; i++) this.downs[i - 1].set({ src: this.mips[i - 1] });
    for (let i = 0; i < MAX_LEVELS - 1; i++) this.ups[i].set({ src: this.mips[i + 1] });
    this.present.set({
      params: { resolution: [w, h] },
      scene: this.hdr,
      bloom: this.look.bloom > 0 ? this.mips[0] : this.noBloom,
    });
    this.globals.set({ resolution: [w, h] });
  }

  /// Compile every pipeline before the first visible frame.
  async warm(): Promise<void> {
    const hdrSignature = { colors: ['rgba16float' as GPUTextureFormat], sampleCount: 1 as const };
    await this.species.compile(hdrSignature);
    await this.bright.compile(hdrSignature);
    for (const down of this.downs) await down.compile(hdrSignature);
    for (const up of this.ups) await up.compile(hdrSignature);
    await this.present.compile({ colors: [this.output.format], sampleCount: 1 });
  }

  /// Record this orb's whole chain into a shared frame.
  record(f: Frame): void {
    if (this.disposed || this.width === 0) return;
    this.frameIndex += 1;
    this.present.set({ params: { frame: this.frameIndex } });

    f.pass({ target: this.hdr, clear: [0, 0, 0, 1], timer: this.span('species') }, (p) => p.draw(this.species));
    if (this.look.bloom > 0) {
      f.pass({ target: this.mips[0], clear: [0, 0, 0, 1], timer: this.span('bloom') }, (p) => p.draw(this.bright));
      for (let i = 1; i < this.levels; i++) {
        f.pass({ target: this.mips[i], clear: [0, 0, 0, 1] }, (p) => p.draw(this.downs[i - 1]));
      }
      // Back up the pyramid, adding each level into the one above it.
      // `clear: false` is load-and-blend: clearing here would throw away the
      // level being added into and collapse the pyramid to its smallest mip.
      for (let i = this.levels - 2; i >= 0; i--) {
        f.pass({ target: this.mips[i], clear: false }, (p) => p.draw(this.ups[i]));
      }
    }
    f.pass({ target: this.output, clear: [0, 0, 0, 1], timer: this.span('present') }, (p) => p.draw(this.present));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
  }

  get renderSize(): readonly [number, number] {
    return [this.width, this.height];
  }
}
