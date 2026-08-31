// The presence. A circle of living material.
//
// A state change crosses the WHOLE design, character knobs included, over
// TRANSITION_DURATION. That is what makes it read as one material rearranging
// itself rather than two materials swapped.
//
// The clock is the subtle part. `time` handed to the shader is not wall time;
// it is the integrated phase divided by the current tempo, so that time * speed
// -- which is what every species uses for its motion -- stays continuous while
// the tempo changes underneath it. See state.ts for why that matters. With a
// steady tempo, which is almost always, it reduces to elapsed seconds.
//
// Zero is when the presence is constructed. Arc species would measure
// tau = max(time - epoch, 0) and rezero on entering thinking or success; no
// glass hero is an arc species, so epoch is always 0 and the reset never fires.
// The code path stays because the roster flag is what decides it.

import type {
  ColorLike,
  Entry,
  MurmurOptions,
  Params,
  RGBA,
  State,
  Style,
} from './types.ts';
import { STATES } from './types.ts';
import { INK, parseColor, TONE } from './color.ts';
import { blendInto, completeParams, equalParams, resolveCharacter } from './params.ts';
import { hasArc, isStyle } from './styles.ts';
import {
  defaultEntry,
  ease,
  glowBoost,
  phase,
  phaseOffset,
  restartsArc,
  seedParameters,
  speedBoost,
  STATE_INDEX,
} from './state.ts';
import {
  ACTIVITY_SPEED_LIFT,
  LEVEL_GLOW_LIFT,
  SignalEnvelope,
} from './signals.ts';
import { Frame, sharedRenderer } from './renderer.ts';
import { gpuPossible, initGpu } from './gpu/renderer.ts';
import type { GpuHandle } from './gpu/renderer.ts';
import { hasShader } from './shaders/index.ts';
import type { Ticker } from './clock.ts';
import { join, leave, seconds } from './clock.ts';

export class Murmur implements Ticker {
  private readonly canvas: HTMLCanvasElement;
  /// Exactly one of these is live. WebGPU draws straight into the canvas
  /// through its own surface; the WebGL2 fallback draws into the shared
  /// context and blits through this 2D one.
  private ctx: CanvasRenderingContext2D | null = null;
  private gpu: GpuHandle | null = null;
  private readonly usesGpu: boolean;

  private _style: Style;
  private _state: State;
  private _ink: RGBA;
  private _tone: RGBA;
  private _tone2: RGBA | null;
  private readonly _states: Record<State, Params>;
  private readonly _entries: Record<State, Entry>;

  /// What we are crossing from, when it started, and the phase every segment
  /// before it produced.
  private previousState: State;
  private stateChangedAt: number;
  private phaseAtChange = 0;

  private readonly envelope = new SignalEnvelope();
  private targetLevel: number;
  private targetActivity: number;
  private tiltX: number;
  private tiltY: number;

  /// Preallocated: nothing in the frame loop is allowed to allocate.
  private readonly design: Params = {
    speed: 1,
    formScale: 1,
    depth: 1,
    glow: 1,
    hueShift: 0,
    character: [0.5, 0.5, 0.5, 0.5],
  };
  private readonly frame = new Frame();

  private _fps: number;
  private _maxPixelRatio: number;
  private _resolution: number;
  private animated: boolean;
  private stillTime: number;

  /// The shared clock's bookkeeping. See clock.ts.
  clockFps = 30;
  clockDue = 0;

  private running = false;
  private destroyed = false;
  private visible = true;
  private onScreen = true;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private pxW = 0;
  private pxH = 0;
  /// getBoundingClientRect forces layout, and eighteen presences reading it
  /// thirty times a second is the one place this loop could get expensive. The
  /// ResizeObserver already knows when the box changed, so the measurement only
  /// happens when it says so or when the display scale moves.
  private dirtySize = true;
  private lastDpr = 0;

  constructor(canvas: HTMLCanvasElement, options: MurmurOptions = {}) {
    this.canvas = canvas;
    // A canvas that has been given a 2D context can never be given a WebGPU
    // one, so when WebGPU is even possible the canvas is left alone until the
    // device resolves. If it refuses, the 2D context is taken then instead.
    this.usesGpu = gpuPossible();
    if (!this.usesGpu) this.ctx = canvas.getContext('2d', { alpha: false });

    const style = options.style ?? 'aura';
    if (!isStyle(style)) throw new Error(`murmur: unknown style "${String(style)}"`);
    if (!hasShader(style)) throw new Error(`murmur: no shader for style "${style}" yet`);
    this._style = style;
    this._state = options.state ?? 'thinking';

    this._ink = parseColor(options.ink ?? INK, INK);
    this._tone = parseColor(options.tone ?? TONE, TONE);
    this._tone2 = options.tone2 == null ? null : parseColor(options.tone2, this._tone);

    // A partial dictionary completes to a full one, filled from the seeds. That
    // keeps a hand-written or trimmed JSON usable and means the renderer can
    // never be handed a state with no design.
    this._states = {} as Record<State, Params>;
    this._entries = {} as Record<State, Entry>;
    for (const state of STATES) {
      this._states[state] = completeParams(
        options.states?.[state],
        seedParameters(state, style),
        style,
      );
      this._entries[state] = options.entries?.[state] ?? defaultEntry(state);
    }

    this.targetLevel = clamp01(options.level ?? 0);
    this.targetActivity = clamp01(options.activity ?? 0);
    this.tiltX = options.tilt?.x ?? 0;
    this.tiltY = options.tilt?.y ?? 0;

    this._fps = options.fps ?? 30;
    this.clockFps = this._fps;
    this._maxPixelRatio = options.maxPixelRatio ?? Infinity;
    this._resolution = options.resolution ?? 1;
    this.animated = options.animated ?? true;
    this.stillTime = options.stillTime ?? 4;

    // One instant for both, so the first frame is exactly tau zero. Nothing to
    // cross from on the first frame, so the design starts already arrived. The
    // entry still runs: appearing IS an arrival.
    this.stateChangedAt = now();
    this.previousState = this._state;

    this.observe();
    if (this.usesGpu) this.requestGpu();
    else this.measure();
    if (this.animated) this.start();
    else if (!this.usesGpu) this.render();
  }

  // MARK: Reading and editing

  /// Which renderer this presence ended up on. 'pending' until the device
  /// request settles, which is one turn of the event loop on a browser with
  /// WebGPU and immediate everywhere else. Exposed because "is this the
  /// WebGPU path?" is otherwise only answerable by looking at pixels, and the
  /// two paths are meant to look alike.
  get backend(): 'webgpu' | 'webgl2' | 'pending' {
    if (this.gpu) return 'webgpu';
    if (this.ctx) return 'webgl2';
    return 'pending';
  }

  get style(): Style {
    return this._style;
  }

  /// Switching style keeps every dial the designer set and takes the new
  /// style's character defaults, because the old knobs meant something else
  /// entirely. Colors and entries come across untouched.
  set style(next: Style) {
    if (!isStyle(next)) throw new Error(`murmur: unknown style "${String(next)}"`);
    if (!hasShader(next)) throw new Error(`murmur: no shader for style "${next}" yet`);
    if (next === this._style) return;
    this._style = next;
    for (const state of STATES) {
      this._states[state].character = resolveCharacter(undefined, next);
    }
    // On WebGPU a species IS a pipeline, so switching style swaps the species
    // pass inside this presence's chain; the surface and the rest of the chain
    // hold still. The WebGL2 path only swaps which cached program the shared
    // context draws with.
    this.gpu?.orb.setStyle(next);
    this.renderIfStill();
  }

  get state(): State {
    return this._state;
  }

  set state(next: State) {
    if (next === this._state) return;
    const at = now();
    const old = this._state;
    // Bank what the segment that is ending produced, so the phase carries
    // across the change instead of restarting.
    this.phaseAtChange += phase(
      at - this.stateChangedAt,
      this._states[this.previousState].speed,
      this._states[old].speed,
      this._entries[old],
    );
    this.previousState = old;
    this.stateChangedAt = at;
    this._state = next;
    // Thinking and success are arrivals. Restarting the clock is what makes an
    // arc style run its approach again, so it is limited to the styles that
    // have one: for everyone else, moving time backward would snap a field that
    // is mid-advection.
    if (restartsArc(next) && hasArc(this._style)) {
      this.phaseAtChange = 0;
      this.envelope.resetPhase();
    }
    this.renderIfStill();
  }

  get ink(): RGBA {
    return { ...this._ink };
  }

  set ink(value: ColorLike) {
    this._ink = parseColor(value, INK);
    this.renderIfStill();
  }

  get tone(): RGBA {
    return { ...this._tone };
  }

  set tone(value: ColorLike) {
    this._tone = parseColor(value, TONE);
    this.renderIfStill();
  }

  /// Null folds back onto `tone`, so the shader always has a value and classic
  /// reads as a duotone whose two anchors happen to match.
  get tone2(): RGBA | null {
    return this._tone2 ? { ...this._tone2 } : null;
  }

  set tone2(value: ColorLike | null) {
    this._tone2 = value == null ? null : parseColor(value, this._tone);
    this.renderIfStill();
  }

  /// The stored design for a state.
  params(state: State): Params {
    const p = this._states[state];
    return { ...p, character: p.character.slice() };
  }

  /// One state's dials, changed in place. Character may be a whole array or a
  /// sparse one; anything missing keeps what is there.
  set(state: State, changes: Partial<Params>): void {
    const p = this._states[state];
    if (typeof changes.speed === 'number') p.speed = changes.speed;
    if (typeof changes.formScale === 'number') p.formScale = changes.formScale;
    if (typeof changes.depth === 'number') p.depth = changes.depth;
    if (typeof changes.glow === 'number') p.glow = changes.glow;
    if (typeof changes.hueShift === 'number') p.hueShift = changes.hueShift;
    if (changes.character) {
      for (let i = 0; i < 4; i++) {
        const v = changes.character[i];
        if (typeof v === 'number' && Number.isFinite(v)) p.character[i] = v;
      }
    }
    this.renderIfStill();
  }

  /// Back to the seed for one state, design and entry both.
  reset(state: State): void {
    this._states[state] = seedParameters(state, this._style);
    this._entries[state] = defaultEntry(state);
    this.renderIfStill();
  }

  entry(state: State): Entry {
    return this._entries[state];
  }

  setEntry(state: State, entry: Entry): void {
    this._entries[state] = entry;
  }

  /// The live signals. Both 0...1; the runtime smooths them with a fast attack
  /// and a slow release, so a host can feed raw meter values every frame.
  signals(level: number, activity: number): void {
    this.targetLevel = clamp01(level);
    this.targetActivity = clamp01(activity);
  }

  /// Device attitude, roughly -1...1 per axis. The INTERIOR parallaxes with it
  /// while the body holds, so the orb reads as physically real in the hand.
  tilt(x: number, y: number): void {
    this.tiltX = Number.isFinite(x) ? Math.min(Math.max(x, -1), 1) : 0;
    this.tiltY = Number.isFinite(y) ? Math.min(Math.max(y, -1), 1) : 0;
    this.renderIfStill();
  }

  /// The states whose design or entry has been moved off its seed, in roster
  /// order. An export prints exactly these.
  customizedStates(): State[] {
    return STATES.filter(
      (state) =>
        !equalParams(this._states[state], seedParameters(state, this._style)) ||
        this._entries[state] !== defaultEntry(state),
    );
  }

  /// The configuration in the shape the Swift lab's JSON uses, so a design can
  /// go back the way it came.
  toJSON(): Record<string, unknown> {
    const states: Record<string, Params> = {};
    const entries: Record<string, Entry> = {};
    for (const state of STATES) {
      states[state] = this.params(state);
      entries[state] = this._entries[state];
    }
    return {
      style: this._style,
      ink: { ...this._ink },
      tone: { ...this._tone },
      ...(this._tone2 ? { tone2: { ...this._tone2 } } : {}),
      states,
      entries,
    };
  }

  // MARK: The loop

  start(): void {
    if (this.destroyed || this.running) return;
    this.animated = true;
    this.running = true;
    this.envelope.resync(now());
    join(this);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    leave(this);
  }

  /// One frame on the shared clock. See clock.ts for why the instant is handed
  /// in rather than read here.
  tick(at: number): void {
    if (!this.running) return;
    this.measure();
    this.renderAnimated(at);
  }

  destroy(): void {
    this.destroyed = true;
    this.stop();
    this.gpu?.destroy();
    this.gpu = null;
    this.observer?.disconnect();
    this.observer = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
  }

  /// Ask for the shared device. Resolves once for the page; if it refuses,
  /// this presence takes the 2D context and the WebGL2 fallback instead, which
  /// is still possible because the canvas has not been touched.
  private async requestGpu(): Promise<void> {
    const backend = await initGpu();
    if (this.destroyed) return;
    if (backend) {
      this.gpu = backend.attach(this.canvas, this._style, undefined);
    } else {
      this.ctx = this.canvas.getContext('2d', { alpha: false });
    }
    this.dirtySize = true;
    this.measure();
    if (!this.running) this.render();
  }

  /// One frame, now. A host that drives its own clock can call this instead of
  /// letting the runtime schedule.
  render(): void {
    if (this.destroyed) return;
    this.measure();
    if (this.animated) this.renderAnimated(now());
    else this.renderStill();
  }

  private renderAnimated(at: number): void {
    const tau = at - this.stateChangedAt;
    const from = this._states[this.previousState];
    const to = this._states[this._state];
    // The entry belongs to the state being entered, so it does not average with
    // anything.
    const entry = this._entries[this._state];
    const design = blendInto(this.design, from, to, ease(tau));

    // What the shader is told the tempo is, and what the phase is divided by.
    // The two cancel, which is the whole trick.
    const tempo = design.speed * speedBoost(entry, tau);

    // Everything banked, plus this segment so far, plus the stutter's lag. The
    // lag scales with the state's own tempo so a catch feels the same size
    // whatever speed the designer set.
    const run = this.phaseAtChange + phase(tau, from.speed, to.speed, entry);
    const base = Math.max(run + phaseOffset(entry, tau) * to.speed, 0);

    // The live signals ride on top of the finished state design. Activity
    // quickens, level lifts the light. Both are small on purpose: this is the
    // generic response every species gets, and each species builds its real
    // reaction from the raw uniforms in the shader.
    this.envelope.step(this.targetLevel, this.targetActivity, at, tempo);
    const quickened = tempo * (1 + ACTIVITY_SPEED_LIFT * this.envelope.activity);

    const f = this.frame;
    // The activity lift is integrated, not multiplied onto the clock, so a
    // moving signal cannot drag the field forward.
    f.time = (base + this.envelope.extraPhase) / Math.max(quickened, 1e-6);
    f.speed = quickened;
    f.glow =
      design.glow * glowBoost(entry, tau) * (1 + LEVEL_GLOW_LIFT * this.envelope.level);
    f.stateTau = Math.max(tau, 0);
    f.level = this.envelope.level;
    f.activity = this.envelope.activity;
    this.commit(design);
  }

  private renderStill(): void {
    // One deterministic frame, design fully arrived and no entry running.
    // stillTime doubles as the state age, so a still can be taken half a second
    // in to catch a success flash or four seconds in to show the settled look.
    const design = blendInto(
      this.design,
      this._states[this._state],
      this._states[this._state],
      1,
    );
    const f = this.frame;
    // Raw, unsmoothed: a still frame has no previous frame to smooth from, and
    // a screenshot rig wants exactly what it asked for.
    f.time = this.stillTime;
    f.speed = design.speed * (1 + ACTIVITY_SPEED_LIFT * this.targetActivity);
    f.glow = design.glow * (1 + LEVEL_GLOW_LIFT * this.targetLevel);
    f.stateTau = this.stillTime;
    f.level = this.targetLevel;
    f.activity = this.targetActivity;
    this.commit(design);
  }

  /// The half of a frame that is the same either way: the dials the design
  /// carries, the colors, and the draw.
  private commit(design: Params): void {
    const f = this.frame;
    f.depth = design.depth;
    f.hueShift = design.hueShift;
    f.formScale = design.formScale;
    f.c0 = design.character[0];
    f.c1 = design.character[1];
    f.c2 = design.character[2];
    f.c3 = design.character[3];
    f.stateIndex = STATE_INDEX[this._state];
    f.ink = this._ink;
    f.tone = this._tone;
    // Absent folds onto tone: the shader sees "tone2 equals tone" and behaves
    // exactly as the single-anchor rail does.
    f.tone2 = this._tone2 ?? this._tone;
    f.tiltX = this.tiltX;
    f.tiltY = this.tiltY;
    f.epoch = 0;

    if (this.pxW < 1 || this.pxH < 1) return;

    // WebGPU: the values go into this presence's uniform block and the shared
    // backend records every orb on the page into one command buffer at the end
    // of the tick. Nothing is drawn here.
    if (this.gpu) {
      // The adaptive controller resizes the surface behind this runtime's
      // back, so the scale the shader is told is derived from the target it
      // will actually land on rather than from devicePixelRatio. When the two
      // disagree the body's whole coordinate frame slides: resolution divided
      // by this value must equal the size in points, always.
      const rendered = this.gpu.orb.renderSize[0];
      const scale = rendered > 0 && f.sizeW > 0 ? rendered / f.sizeW : f.pixelScale;
      this.gpu.orb.globals.set({
        ink: [f.ink.r, f.ink.g, f.ink.b, f.ink.a],
        tone: [f.tone.r, f.tone.g, f.tone.b, f.tone.a],
        tone2: [f.tone2.r, f.tone2.g, f.tone2.b, f.tone2.a],
        size: [f.sizeW, f.sizeH],
        tilt: [f.tiltX, f.tiltY],
        time: f.time,
        pixelScale: scale,
        hueShift: f.hueShift,
        formScale: f.formScale,
        speed: f.speed,
        depth: f.depth,
        glow: f.glow,
        c0: f.c0,
        c1: f.c1,
        c2: f.c2,
        c3: f.c3,
        epoch: f.epoch,
        stateIndex: f.stateIndex,
        stateTau: f.stateTau,
        level: f.level,
        activity: f.activity,
        taps: f.taps,
        tapsHi: f.tapsHi,
      });
      return;
    }

    const renderer = sharedRenderer();
    if (!renderer || !this.ctx) return;
    const source = renderer.render(this._style, f);
    if (!source) return;
    // The orb rendered into the bottom-left of the shared buffer; WebGL's
    // origin is bottom-left and a canvas source rectangle is measured from the
    // top, so the row to copy from is the far end of the shared canvas.
    this.ctx.drawImage(
      source,
      0,
      source.height - this.pxH,
      this.pxW,
      this.pxH,
      0,
      0,
      this.pxW,
      this.pxH,
    );
  }

  private renderIfStill(): void {
    // An edit while the loop is running lands on the next frame anyway; an edit
    // to a paused or still presence has to be drawn or it is invisible.
    if (!this.running && !this.destroyed) this.render();
  }

  // MARK: Size, resolution and visibility

  get fps(): number {
    return this._fps;
  }

  set fps(value: number) {
    this._fps = Number.isFinite(value) && value > 0 ? value : 30;
    this.clockFps = this._fps;
  }

  /// HOW MUCH SMALLER THE ORB IS DRAWN THAN IT IS SHOWN, and it is the cheapest
  /// dial in the library. The glass is soft everywhere except the rim and the
  /// specular, and both of those are already anti-aliased against the rendered
  /// grid rather than the CSS one, so drawing at seven tenths and letting the
  /// browser scale up costs about half the fragments for a difference you have
  /// to go looking for. 1 renders at full device resolution.
  get resolution(): number {
    return this._resolution;
  }

  set resolution(value: number) {
    const next = Number.isFinite(value) ? Math.min(Math.max(value, 0.25), 2) : 1;
    if (next === this._resolution) return;
    this._resolution = next;
    this.dirtySize = true;
    this.renderIfStill();
  }

  /// The ceiling on devicePixelRatio. 1.5 rather than 2: past that a body this
  /// small buys nothing the eye can see and costs another 78 per cent of the
  /// fragments.
  get pixelRatioCap(): number {
    return this._maxPixelRatio;
  }

  set pixelRatioCap(value: number) {
    const next = Number.isFinite(value) ? Math.min(Math.max(value, 0.5), 4) : Infinity;
    if (next === this._maxPixelRatio) return;
    this._maxPixelRatio = next;
    this.dirtySize = true;
    this.renderIfStill();
  }

  private measure(): void {
    const dpr = currentPixelRatio(this._maxPixelRatio) * this._resolution;
    if (!this.dirtySize && dpr === this.lastDpr) return;
    this.dirtySize = false;
    this.lastDpr = dpr;

    const rect = this.canvas.getBoundingClientRect();
    let width = rect.width;
    let height = rect.height;
    if (!(width > 0) || !(height > 0)) {
      // A canvas with no layout box yet: fall back to its attributes so an
      // off-document orb still renders something sensible.
      width = this.canvas.width || 1;
      height = this.canvas.height || 1;
    }
    const pxW = Math.max(1, Math.round(width * dpr));
    const pxH = Math.max(1, Math.round(height * dpr));
    if (pxW !== this.pxW || pxH !== this.pxH) {
      this.pxW = pxW;
      this.pxH = pxH;
      // The WebGPU surface owns the canvas's backing store; setting width or
      // height here would reconfigure the context out from under it.
      if (!this.gpu) {
        this.canvas.width = pxW;
        this.canvas.height = pxH;
      }
    }
    this.gpu?.resize(pxW, pxH);
    const f = this.frame;
    f.width = pxW;
    f.height = pxH;
    f.sizeW = width;
    f.sizeH = height;
    // The scale the shader is told is the RENDERED one, not the display's: the
    // dither, the silhouette's anti-aliasing and the mh_aa gate are all about
    // the grid the fragments actually land on.
    f.pixelScale = dpr;

    // THE TAP SCHEDULE. The interior march is the whole fragment cost of this
    // family, and how much of it is worth paying is a question about pixels
    // rather than points. Five is the designed count and what a 120 pt mount
    // still gets. Below that the spacing between sample planes stops being
    // something the eye can resolve, so the taps come off. Under 24 rendered
    // pixels the march goes entirely: what is left is the rim, the specular and
    // whatever the species solves in closed form, which at that size is the
    // whole picture anyway.
    const short = Math.min(pxW, pxH);
    f.taps = short >= 96 ? 5 : short >= 48 ? 4 : short >= 24 ? 3 : 1;
    // Helix is the exception: its two strands ARE the march, so its count comes
    // down with the rest but never to nothing.
    f.tapsHi = short >= 96 ? 20 : short >= 48 ? 16 : short >= 24 ? 12 : 9;
  }

  private observe(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibility);
      this.visible = !document.hidden;
    }
    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(this.onIntersect, { threshold: 0 });
      this.observer.observe(this.canvas);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(this.canvas);
    }
  }

  private onIntersect = (entries: IntersectionObserverEntry[]) => {
    for (const entry of entries) {
      if (entry.target === this.canvas) this.onScreen = entry.isIntersecting;
    }
    this.sync();
  };

  private onVisibility = () => {
    this.visible = typeof document === 'undefined' ? true : !document.hidden;
    this.sync();
  };

  private onResize = () => {
    this.dirtySize = true;
    if (!this.running && !this.destroyed) this.render();
  };

  /// Offscreen or backgrounded costs nothing: the clock keeps wall time, so a
  /// presence that comes back picks up where the world got to rather than where
  /// it left off.
  private sync(): void {
    if (this.destroyed || !this.animated) return;
    const shouldRun = this.visible && this.onScreen;
    if (shouldRun && !this.running) this.start();
    else if (!shouldRun && this.running) this.stop();
  }
}

function now(): number {
  return seconds();
}

function currentPixelRatio(max: number): number {
  const dpr =
    typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(dpr, Math.max(max, 1));
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : 0;
}
