// The mount. One fullscreen triangle, one draw call per frame per orb, and no
// allocation anywhere inside a frame.
//
// WHY ONE SHARED CONTEXT AND A BLIT, rather than a WebGL context per canvas.
// Browsers cap the number of live WebGL contexts per page at around sixteen and
// drop the oldest when a new one is made. The gallery this library exists for
// puts eighteen presences on one page plus a featured one, so per-canvas
// contexts would silently lose the first few orbs. Instead there is exactly one
// WebGL2 context, off the DOM, sized to the largest orb on the page; each frame
// an orb renders into the bottom-left of it and copies that rectangle onto its
// own 2D canvas. The copy is a hardware blit of at most a few tens of thousands
// of pixels, and one context means one program cache, one compile per species
// for the whole page rather than one per orb.
//
// preserveDrawingBuffer is on because the shared canvas is never composited --
// it is not in the document -- so the flag costs nothing here and removes the
// only ordering assumption the blit would otherwise rest on.

import type { RGBA, Style } from './types.ts';
import { fragmentSource, VERTEX } from './shaders/index.ts';

/// Everything one draw needs. Allocated once per orb and mutated in place: the
/// runtime loop is not allowed to allocate.
export class Frame {
  /// Drawing-buffer size in device pixels.
  width = 1;
  height = 1;
  /// View size in points, which is what every species normalizes against.
  sizeW = 1;
  sizeH = 1;
  time = 0;
  pixelScale = 1;
  ink: RGBA = { r: 0, g: 0, b: 0, a: 1 };
  tone: RGBA = { r: 1, g: 1, b: 1, a: 1 };
  tone2: RGBA = { r: 1, g: 1, b: 1, a: 1 };
  hueShift = 0;
  formScale = 1;
  speed = 1;
  depth = 1;
  glow = 1;
  c0 = 0.5;
  c1 = 0.5;
  c2 = 0.5;
  c3 = 0.5;
  /// Always 0: time is already zeroed at birth, and no glass hero reads it.
  epoch = 0;
  stateIndex = 2;
  stateTau = 0;
  level = 0;
  activity = 0;
  tiltX = 0;
  tiltY = 0;
  /// Interior tap counts, scaled by rendered size. See the note on u_taps.
  taps = 5;
  tapsHi = 20;
}

interface ProgramInfo {
  program: WebGLProgram;
  resolution: WebGLUniformLocation | null;
  size: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  pixelScale: WebGLUniformLocation | null;
  ink: WebGLUniformLocation | null;
  tone: WebGLUniformLocation | null;
  hueShift: WebGLUniformLocation | null;
  formScale: WebGLUniformLocation | null;
  speed: WebGLUniformLocation | null;
  depth: WebGLUniformLocation | null;
  glow: WebGLUniformLocation | null;
  c0: WebGLUniformLocation | null;
  c1: WebGLUniformLocation | null;
  c2: WebGLUniformLocation | null;
  c3: WebGLUniformLocation | null;
  epoch: WebGLUniformLocation | null;
  stateIndex: WebGLUniformLocation | null;
  stateTau: WebGLUniformLocation | null;
  level: WebGLUniformLocation | null;
  activity: WebGLUniformLocation | null;
  tilt: WebGLUniformLocation | null;
  tone2: WebGLUniformLocation | null;
  taps: WebGLUniformLocation | null;
  tapsHi: WebGLUniformLocation | null;
  /// What was last uploaded to this program, so a value that has not moved is
  /// not sent again. Uniform state belongs to the program, so caching it here
  /// is exactly right, and on a gallery it pays: every orb on the page shares
  /// one ink, one tone and one tone2, and most of them share their dials too.
  /// Seeded with NaN, which compares unequal to everything including itself,
  /// so the first draw always uploads.
  cache: Float32Array;
  cachei: Int32Array;
}

// Slots in the float cache, in the Metal's argument order.
const U_RES = 0;
const U_SIZE = 2;
const U_TIME = 4;
const U_PIXEL = 5;
const U_INK = 6;
const U_TONE = 10;
const U_HUE = 14;
const U_FORM = 15;
const U_SPEED = 16;
const U_DEPTH = 17;
const U_GLOW = 18;
const U_C0 = 19;
const U_EPOCH = 23;
const U_STATE = 24;
const U_TAU = 25;
const U_LEVEL = 26;
const U_ACT = 27;
const U_TILT = 28;
const U_TONE2 = 30;
const U_FLOATS = 34;

class SharedRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null;
  private programs = new Map<Style, ProgramInfo>();
  private vertex: WebGLShader | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private lost = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1;
    this.canvas.height = 1;
    this.gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
      desynchronized: false,
    });
    this.canvas.addEventListener('webglcontextlost', this.onLost);
    this.canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  get available(): boolean {
    return this.gl !== null && !this.lost;
  }

  /// Renders one orb into the bottom-left of the shared buffer and returns the
  /// canvas to copy from, or null when there is no context to draw with.
  render(style: Style, f: Frame): HTMLCanvasElement | null {
    const gl = this.gl;
    if (!gl || this.lost) return null;

    const width = Math.max(1, f.width | 0);
    const height = Math.max(1, f.height | 0);
    if (this.canvas.width < width || this.canvas.height < height) {
      // Grow only: a shrink would thrash the buffer every time a small orb
      // drew after a large one.
      this.canvas.width = Math.max(this.canvas.width, width);
      this.canvas.height = Math.max(this.canvas.height, height);
    }

    const info = this.program(style);
    if (!info) return null;

    gl.useProgram(info.program);
    if (this.vao) gl.bindVertexArray(this.vao);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    // The uniforms, in the Metal's argument order. Each one is compared against
    // what this program was last given and skipped when it has not moved.
    const c = info.cache;
    this.f2(info.resolution, c, U_RES, width, height);
    this.f2(info.size, c, U_SIZE, f.sizeW, f.sizeH);
    this.f1(info.time, c, U_TIME, f.time);
    this.f1(info.pixelScale, c, U_PIXEL, f.pixelScale);
    this.f4(info.ink, c, U_INK, f.ink.r, f.ink.g, f.ink.b, f.ink.a);
    this.f4(info.tone, c, U_TONE, f.tone.r, f.tone.g, f.tone.b, f.tone.a);
    this.f1(info.hueShift, c, U_HUE, f.hueShift);
    this.f1(info.formScale, c, U_FORM, f.formScale);
    this.f1(info.speed, c, U_SPEED, f.speed);
    this.f1(info.depth, c, U_DEPTH, f.depth);
    this.f1(info.glow, c, U_GLOW, f.glow);
    this.f1(info.c0, c, U_C0, f.c0);
    this.f1(info.c1, c, U_C0 + 1, f.c1);
    this.f1(info.c2, c, U_C0 + 2, f.c2);
    this.f1(info.c3, c, U_C0 + 3, f.c3);
    this.f1(info.epoch, c, U_EPOCH, f.epoch);
    this.f1(info.stateIndex, c, U_STATE, f.stateIndex);
    this.f1(info.stateTau, c, U_TAU, f.stateTau);
    this.f1(info.level, c, U_LEVEL, f.level);
    this.f1(info.activity, c, U_ACT, f.activity);
    this.f2(info.tilt, c, U_TILT, f.tiltX, f.tiltY);
    this.f4(info.tone2, c, U_TONE2, f.tone2.r, f.tone2.g, f.tone2.b, f.tone2.a);
    this.i1(info.taps, info.cachei, 0, f.taps);
    this.i1(info.tapsHi, info.cachei, 1, f.tapsHi);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.canvas;
  }

  private f1(
    loc: WebGLUniformLocation | null,
    c: Float32Array,
    i: number,
    v: number,
  ): void {
    if (!loc || c[i] === v) return;
    c[i] = v;
    this.gl!.uniform1f(loc, v);
  }

  private f2(
    loc: WebGLUniformLocation | null,
    c: Float32Array,
    i: number,
    x: number,
    y: number,
  ): void {
    if (!loc || (c[i] === x && c[i + 1] === y)) return;
    c[i] = x;
    c[i + 1] = y;
    this.gl!.uniform2f(loc, x, y);
  }

  private f4(
    loc: WebGLUniformLocation | null,
    c: Float32Array,
    i: number,
    x: number,
    y: number,
    z: number,
    w: number,
  ): void {
    if (!loc || (c[i] === x && c[i + 1] === y && c[i + 2] === z && c[i + 3] === w)) return;
    c[i] = x;
    c[i + 1] = y;
    c[i + 2] = z;
    c[i + 3] = w;
    this.gl!.uniform4f(loc, x, y, z, w);
  }

  private i1(
    loc: WebGLUniformLocation | null,
    c: Int32Array,
    i: number,
    v: number,
  ): void {
    if (!loc || c[i] === v) return;
    c[i] = v;
    this.gl!.uniform1i(loc, v);
  }

  private program(style: Style): ProgramInfo | null {
    const cached = this.programs.get(style);
    if (cached) return cached;
    const gl = this.gl;
    if (!gl) return null;

    if (!this.vertex) {
      this.vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
      if (!this.vertex) return null;
      // A bound vertex array object, with nothing in it: the triangle comes
      // from gl_VertexID, so there are no attributes and no buffers.
      this.vao = gl.createVertexArray();
    }

    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource(style));
    if (!fragment) return null;

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(fragment);
      return null;
    }
    gl.attachShader(program, this.vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`murmur: link failed for "${style}": ${log ?? 'unknown'}`);
    }

    const u = (name: string) => gl.getUniformLocation(program, name);
    const info: ProgramInfo = {
      program,
      resolution: u('u_resolution'),
      size: u('u_size'),
      time: u('u_time'),
      pixelScale: u('u_pixelScale'),
      ink: u('u_ink'),
      tone: u('u_tone'),
      hueShift: u('u_hueShift'),
      formScale: u('u_formScale'),
      speed: u('u_speed'),
      depth: u('u_depth'),
      glow: u('u_glow'),
      c0: u('u_c0'),
      c1: u('u_c1'),
      c2: u('u_c2'),
      c3: u('u_c3'),
      // Present in the signature and unread by every glass hero, exactly as in
      // the Metal: the driver optimizes it out and the location comes back
      // null, which the setter above steps over.
      epoch: u('u_epoch'),
      stateIndex: u('u_stateIndex'),
      stateTau: u('u_stateTau'),
      level: u('u_level'),
      activity: u('u_activity'),
      tilt: u('u_tilt'),
      tone2: u('u_tone2'),
      taps: u('u_taps'),
      tapsHi: u('u_tapsHi'),
      cache: new Float32Array(U_FLOATS).fill(NaN),
      cachei: new Int32Array(2).fill(-1),
    };
    this.programs.set(style, info);
    return info;
  }

  private onLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.programs.clear();
    this.vertex = null;
    this.vao = null;
  };

  private onRestored = () => {
    this.lost = false;
  };
}

function compile(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`murmur: shader compile failed: ${log ?? 'unknown'}`);
  }
  return shader;
}

let shared: SharedRenderer | null = null;

export function sharedRenderer(): SharedRenderer | null {
  if (typeof document === 'undefined') return null;
  if (!shared) shared = new SharedRenderer();
  return shared;
}

export type { SharedRenderer };
