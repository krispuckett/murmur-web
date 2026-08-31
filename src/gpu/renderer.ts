// The WebGPU backend: one device for the page, one surface per canvas, one
// command buffer per frame no matter how many presences are on it.
//
// ADAPTIVE RESOLUTION, the gallery's way. The orbs render at FULL native device
// pixel ratio and stay there unless the machine says otherwise. What says
// otherwise is a measurement: GPU milliseconds through `timer(gpu)` where the
// adapter has `timestamp-query`, frame time where it does not. The scale moves
// in small steps on a slow cadence, because a controller that reacts to one
// expensive frame makes the resolution pump, and a pumping resolution is more
// visible than the cost it is saving.

import { frame, init, sampler, surface, timer } from 'vgpu';
import type { Gpu, Surface, Timer } from 'vgpu';
import { GpuOrb } from './orb.ts';
import type { Look } from './orb.ts';
import { wgsl } from './sources.browser.ts';
import type { Style } from '../types.ts';

/// Where the controller is allowed to take the render scale. It never goes
/// above 1: native is the design target and the point of this rebuild.
const MIN_SCALE = 0.55;
/// One step, and it is deliberately small. Two tenths of a step per adjustment
/// is invisible; a half is a resolution change you watch happen.
const STEP = 0.06;
/// How often the controller is allowed to move, in seconds. Long enough that a
/// scroll, a tab switch or one unlucky frame cannot drive it.
const CADENCE = 0.9;
/// The budget, in milliseconds of GPU time per frame for the whole page. Half a
/// 30 fps frame: presences are decoration on somebody else's page and have no
/// business owning the frame.
const BUDGET_MS = 16;

export interface GpuHandle {
  readonly orb: GpuOrb;
  resize(width: number, height: number): void;
  destroy(): void;
}

class Backend {
  readonly gpu: Gpu;
  private readonly linear: GPUSampler;
  private readonly timer: Timer | null;
  private readonly handles = new Set<Handle>();
  private scale = 1;
  private lastAdjust = 0;
  private gpuMs = 0;
  private frameMs = 0;
  private lastFrameAt = 0;

  constructor(gpu: Gpu, useTimer: boolean) {
    this.gpu = gpu;
    this.linear = sampler(gpu, {
      minFilter: 'linear',
      magFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    });
    this.timer = useTimer ? timer(gpu) : null;
    this.timer?.onResults((spans) => {
      let total = 0;
      for (const name in spans) total += spans[name];
      // Exponential average: one frame is noise, a second of frames is a load.
      this.gpuMs = this.gpuMs === 0 ? total : this.gpuMs * 0.85 + total * 0.15;
    });
  }

  attach(canvas: HTMLCanvasElement, style: Style, look?: Partial<Look>): GpuHandle {
    const view = surface(this.gpu, canvas, { autoResize: false, alphaMode: 'opaque' });
    const orb = new GpuOrb({
      gpu: this.gpu,
      wgsl,
      linear: this.linear,
      output: view,
      style,
      look,
      span: this.timer ? (name) => this.timer!.span(`${style}:${name}`) : undefined,
    });
    const handle = new Handle(this, view, orb);
    this.handles.add(handle);
    void orb.warm();
    return handle;
  }

  detach(handle: Handle): void {
    this.handles.delete(handle);
  }

  /// The render scale the whole page is currently allowed. Applied by each
  /// presence on top of its own resolution option.
  get renderScale(): number {
    return this.scale;
  }

  /// One command buffer for every presence that has something to draw.
  flush(now: number): void {
    if (this.handles.size === 0) return;
    if (this.lastFrameAt > 0) {
      const dt = (now - this.lastFrameAt) * 1000;
      this.frameMs = this.frameMs === 0 ? dt : this.frameMs * 0.85 + dt * 0.15;
    }
    this.lastFrameAt = now;

    frame(this.gpu, (f) => {
      for (const handle of this.handles) handle.orb.record(f);
    });

    this.adapt(now);
  }

  private adapt(now: number): void {
    if (now - this.lastAdjust < CADENCE) return;
    this.lastAdjust = now;
    // GPU milliseconds where the adapter can measure them, frame time where it
    // cannot. Frame time is the weaker signal -- it includes everything else on
    // the page -- so it is given a wider band before it acts.
    const measured = this.timer && this.gpuMs > 0 ? this.gpuMs : this.frameMs;
    if (measured <= 0) return;
    const budget = this.timer && this.gpuMs > 0 ? BUDGET_MS : 1000 / 30;
    let next = this.scale;
    if (measured > budget * 1.15) next = this.scale - STEP;
    else if (measured < budget * 0.6) next = this.scale + STEP;
    next = Math.max(MIN_SCALE, Math.min(1, next));
    if (Math.abs(next - this.scale) < 0.001) return;
    this.scale = next;
    for (const handle of this.handles) handle.rescale();
  }
}

class Handle implements GpuHandle {
  private width = 0;
  private height = 0;
  constructor(
    private readonly backend: Backend,
    private readonly view: Surface,
    readonly orb: GpuOrb,
  ) {}

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.rescale();
  }

  rescale(): void {
    if (this.width === 0) return;
    const s = this.backend.renderScale;
    const w = Math.max(8, Math.round(this.width * s));
    const h = Math.max(8, Math.round(this.height * s));
    this.view.resize([w, h]);
    this.orb.resize(w, h);
  }

  destroy(): void {
    this.backend.detach(this);
    this.orb.dispose();
    this.view.dispose();
  }
}

let backend: Backend | null = null;
let pending: Promise<Backend | null> | null = null;

/// Whether this browser could have WebGPU at all. Synchronous, so the canvas
/// can be left untouched until the device resolves: a canvas that has been
/// given a 2D context can never be given a WebGPU one.
export function gpuPossible(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

export function gpuBackend(): Backend | null {
  return backend;
}

/// One device for the page, requested once. Resolves to null when WebGPU is
/// unavailable or the adapter refuses, and the caller falls back to WebGL2.
export function initGpu(): Promise<Backend | null> {
  if (pending) return pending;
  if (!gpuPossible()) {
    pending = Promise.resolve(null);
    return pending;
  }
  pending = (async () => {
    try {
      // Timestamps are asked for, never required: without them the resolution
      // controller reads frame time instead and everything else is identical.
      let gpu: Gpu;
      let useTimer = true;
      try {
        gpu = await init({ requiredFeatures: ['timestamp-query'] });
      } catch {
        gpu = await init();
        useTimer = false;
      }
      backend = new Backend(gpu, useTimer);
      return backend;
    } catch {
      return null;
    }
  })();
  return pending;
}

export function flushGpu(now: number): void {
  backend?.flush(now);
}

export type { Backend };
