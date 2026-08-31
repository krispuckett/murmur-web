// Colors in, hex out. The shader is handed sRGB components in 0...1, exactly
// as SwiftUI hands Metal a half4, so nothing here converts spaces: the rail
// does that in the shader and it is the only place that should.

import type { ColorLike, RGBA } from './types.ts';

/// The house ink. Not black: black is a hole, this is a ground.
export const INK: RGBA = { r: 0.039, g: 0.039, b: 0.043, a: 1 };
/// The default hue family anchor. Violet-indigo, in the reference class.
export const TONE: RGBA = { r: 0.424, g: 0.388, b: 0.91, a: 1 };
/// The founding tone. Kept because much of the archive was tuned against it.
export const AMBER: RGBA = { r: 0.878, g: 0.545, b: 0.235, a: 1 };
/// The light-scheme chip. A paper neutral so the pill is not a slab of white.
export const PAPER: RGBA = { r: 0.925, g: 0.925, b: 0.937, a: 1 };

const HEX = /^#?([0-9a-f]{3,8})$/i;

/// Accepts "#RGB", "#RGBA", "#RRGGBB", "#RRGGBBAA" and the {r,g,b,a} object
/// the Swift lab's JSON carries, so an exported design drops in unchanged.
export function parseColor(value: ColorLike, fallback: RGBA): RGBA {
  if (value == null) return { ...fallback };
  if (typeof value === 'object') {
    return {
      r: num(value.r, fallback.r),
      g: num(value.g, fallback.g),
      b: num(value.b, fallback.b),
      a: num(value.a, 1),
    };
  }
  const match = HEX.exec(String(value).trim());
  if (!match) return { ...fallback };
  let hex = match[1];
  if (hex.length === 3 || hex.length === 4) {
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (hex.length !== 6 && hex.length !== 8) return { ...fallback };
  const int = parseInt(hex, 16);
  const hasAlpha = hex.length === 8;
  return {
    r: ((int >>> (hasAlpha ? 24 : 16)) & 0xff) / 255,
    g: ((int >>> (hasAlpha ? 16 : 8)) & 0xff) / 255,
    b: ((int >>> (hasAlpha ? 8 : 0)) & 0xff) / 255,
    a: hasAlpha ? (int & 0xff) / 255 : 1,
  };
}

/// "#RRGGBB", or "#RRGGBBAA" when the color is not fully opaque.
export function hexString(color: RGBA): string {
  const byte = (v: number) =>
    Math.round(Math.min(Math.max(v, 0), 1) * 255)
      .toString(16)
      .padStart(2, '0');
  const base = `#${byte(color.r)}${byte(color.g)}${byte(color.b)}`;
  return color.a >= 1 ? base : base + byte(color.a);
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
