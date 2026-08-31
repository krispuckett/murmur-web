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
import type { Gpu, Surface, Timer, TimerSpan } from 'vgpu';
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

/// How long the device request is given before the page stops waiting for it.
/// A browser that exposes `navigator.gpu` but cannot actually produce an
/// adapter -- WebGPU disabled by flag or policy, a blocklisted driver -- can
/// leave `requestAdapter` pending indefinitely, and a presence that is still
/// waiting is a presence that has drawn nothing. Three seconds, then WebGL2.
const ADAPTER_TIMEOUT_MS = 3000;

export interface GpuHandle {
  readonly orb: GpuOrb;
  resize(width: number, height: number): void;
  destroy(): void;
}

class Backend {
  readonly gpu: Gpu;
  private readonly linear: GPUSampler;
  private timer: Timer | null;
  private readonly handles = new Set<Handle>();
  /// EXACTLY ONE PRESENCE IS INSTRUMENTED. A timer result key holds a single
  /// begin/end pair per frame, so two passes asking for the same span name in
  /// one frame is an error -- and a page that shows one species more than once
  /// (a featured orb, its size row, its grid tile) does exactly that. Keying by
  /// instance would make the names unique but would also put every orb's passes
  /// in the query set for a number nobody reads. One probe is the measurement,
  /// and the rest of the page is uninstrumented.
  private probe: Handle | null = null;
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

  /// A span, or nothing. Nothing is always a safe answer: the resolution
  /// controller falls back to frame time and every other behaviour is
  /// identical. Timing is a measurement, never a dependency.
  private span(handle: Handle, name: string): TimerSpan | undefined {
    if (!this.timer || this.probe !== handle) return undefined;
    try {
      return this.timer.span(name);
    } catch {
      this.dropTimer();
      return undefined;
    }
  }

  /// Give up on GPU timing for the life of the page and carry on with frame
  /// time. Called from anywhere the timer misbehaves.
  private dropTimer(): void {
    if (!this.timer) return;
    const t = this.timer;
    this.timer = null;
    this.gpuMs = 0;
    try {
      t.dispose();
    } catch {
      // Disposing a timer that has already failed is not worth a second error.
    }
  }

  attach(canvas: HTMLCanvasElement, style: Style, look?: Partial<Look>): GpuHandle {
    const view = surface(this.gpu, canvas, { autoResize: false, alphaMode: 'opaque' });
    let handle: Handle;
    const orb = new GpuOrb({
      gpu: this.gpu,
      wgsl,
      linear: this.linear,
      output: view,
      style,
      look,
      // Read through the handle at call time, so promoting a new probe after
      // the old one is destroyed needs no rebuild.
      span: (name) => this.span(handle, name),
    });
    handle = new Handle(this, view, orb);
    this.handles.add(handle);
    if (!this.probe) this.probe = handle;
    void orb.warm();
    return handle;
  }

  detach(handle: Handle): void {
    this.handles.delete(handle);
    if (this.probe === handle) {
      // Promote whoever is left, so the page keeps a measurement.
      this.probe = this.handles.values().next().value ?? null;
    }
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

    // A frame must never take the page down with it. The one failure seen in
    // the wild was the timer, so that is what gets dropped first; anything else
    // costs this frame and the next one starts clean.
    try {
      frame(this.gpu, (f) => {
        for (const handle of this.handles) handle.orb.record(f);
      });
    } catch (error) {
      if (this.timer) {
        this.dropTimer();
      } else {
        console.warn('murmur: frame failed, continuing', error);
      }
      return;
    }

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
    // The probe measures ONE presence, so its budget is the page's cut by the
    // share of rendered pixels that presence owns. Dividing by headcount was
    // wrong in a way that punished everybody: the probe is the featured orb,
    // the largest body on the page, and holding it to an average-sized budget
    // drove the scale to the floor on machines with room to spare.
    let probePx = 0;
    let totalPx = 0;
    for (const handle of this.handles) {
      totalPx += handle.pixels;
      if (handle === this.probe) probePx = handle.pixels;
    }
    const share = totalPx > 0 && probePx > 0 ? probePx / totalPx : 1 / Math.max(this.handles.size, 1);
    const budget = this.timer && this.gpuMs > 0 ? BUDGET_MS * share : 1000 / 30;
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

  /// Unscaled device pixels: the budget share must not shrink with the scale,
  /// or downscaling would loosen the very budget that caused it.
  get pixels(): number {
    return this.width * this.height;
  }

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
    let timedOut = false;
    try {
      // Timestamps are asked for, never required: without them the resolution
      // controller reads frame time instead and everything else is identical.
      const request = (async () => {
        try {
          return { gpu: await init({ requiredFeatures: ['timestamp-query'] }), useTimer: true };
        } catch {
          return { gpu: await init(), useTimer: false };
        }
      })();
      const settled = await Promise.race([
        request,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), ADAPTER_TIMEOUT_MS)),
      ]);
      if (!settled) {
        timedOut = true;
        // A device that turns up after the page gave up is not wanted; let it
        // go rather than leaving an orphan holding GPU memory.
        void request.then(({ gpu }) => gpu.dispose()).catch(() => {});
        return null;
      }
      backend = new Backend(settled.gpu, settled.useTimer);
      return backend;
    } catch {
      return null;
    } finally {
      if (timedOut) console.warn('murmur: no WebGPU adapter in time, using WebGL2');
    }
  })();
  return pending;
}

export function flushGpu(now: number): void {
  backend?.flush(now);
}

export type { Backend };
