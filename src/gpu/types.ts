import type { ShaderSource } from 'vgpu';

export type ShaderInput = string | ShaderSource;

/// The one uniform block every species shares. Mirrors `lib/glass.wgsl`'s Orb
/// struct, and through it the Metal argument list, one field for one argument.
export interface OrbGlobals {
  // vgpu's uniforms() is generic over a record, so the block declares one.
  [field: string]: number | [number, number] | [number, number, number, number];
  ink: [number, number, number, number];
  tone: [number, number, number, number];
  tone2: [number, number, number, number];
  size: [number, number];
  resolution: [number, number];
  tilt: [number, number];
  time: number;
  pixelScale: number;
  hueShift: number;
  formScale: number;
  speed: number;
  depth: number;
  glow: number;
  c0: number;
  c1: number;
  c2: number;
  c3: number;
  epoch: number;
  stateIndex: number;
  stateTau: number;
  level: number;
  activity: number;
  taps: number;
  tapsHi: number;
}
