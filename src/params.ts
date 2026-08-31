// One complete dial set, and the blend that crosses two of them.
//
// Every dial crosses, character knobs included. That is what makes a state
// change read as one material rearranging itself rather than as two materials
// swapped.

import type { Params, Style } from './types.ts';
import { characterDefaults } from './styles.ts';

/// Exactly four values, always. Missing entries fall back to the style's tuned
/// default, extra entries are dropped.
export function resolveCharacter(character: number[] | undefined, style: Style): number[] {
  const defaults = characterDefaults(style);
  const out = new Array<number>(4);
  for (let i = 0; i < 4; i++) {
    const value = character?.[i];
    out[i] = typeof value === 'number' && Number.isFinite(value) ? value : defaults[i];
  }
  return out;
}

/// A complete set from a partial one, with the seed underneath it. This is what
/// a config edit and a decoded JSON both go through, so nothing downstream ever
/// deals with a missing dial.
export function completeParams(
  partial: Partial<Params> | undefined,
  seed: Params,
  style: Style,
): Params {
  return {
    speed: value(partial?.speed, seed.speed),
    formScale: value(partial?.formScale, seed.formScale),
    depth: value(partial?.depth, seed.depth),
    glow: value(partial?.glow, seed.glow),
    hueShift: value(partial?.hueShift, seed.hueShift),
    character: resolveCharacter(partial?.character ?? seed.character, style),
  };
}

/// Written as `a * (1 - t) + b * t` rather than `a + (b - a) * t` so the ends
/// land exactly on the endpoints instead of near them.
///
/// Blends INTO a preallocated set: this runs once per frame per orb and the
/// runtime loop is not allowed to allocate.
export function blendInto(out: Params, from: Params, to: Params, amount: number): Params {
  const t = Math.min(Math.max(amount, 0), 1);
  const u = 1 - t;
  out.speed = from.speed * u + to.speed * t;
  out.formScale = from.formScale * u + to.formScale * t;
  out.depth = from.depth * u + to.depth * t;
  out.glow = from.glow * u + to.glow * t;
  out.hueShift = from.hueShift * u + to.hueShift * t;
  for (let i = 0; i < 4; i++) {
    out.character[i] = from.character[i] * u + to.character[i] * t;
  }
  return out;
}

export function equalParams(a: Params, b: Params): boolean {
  return (
    a.speed === b.speed &&
    a.formScale === b.formScale &&
    a.depth === b.depth &&
    a.glow === b.glow &&
    a.hueShift === b.hueShift &&
    a.character[0] === b.character[0] &&
    a.character[1] === b.character[1] &&
    a.character[2] === b.character[2] &&
    a.character[3] === b.character[3]
  );
}

function value(v: number | undefined, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}
