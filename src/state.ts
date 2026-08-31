// AI states. One indicator should be able to say what the agent is doing
// without becoming a different object, and it has to say it as MOTION. Someone
// who cannot read the label should still know idle from thinking from
// responding from success from error.
//
// A state is a full design. The configuration carries a Params set per state,
// seeded here and then editable one dial at a time, plus an entry that says
// what the change itself looks like. Nothing in this file reaches the GLSL as a
// special case: the shader gets the ordinary uniforms, plus stateIndex and
// stateTau so a species can add its own expression for the two states that
// earn one.

import type { Entry, Params, State, Style } from './types.ts';
import { characterDefaults } from './styles.ts';

/// What the shader is told. Fixed by the contract in SPEC.md; a species
/// branches on it, so these numbers are not free to move.
export const STATE_INDEX: Record<State, number> = {
  idle: 0,
  listening: 1,
  thinking: 2,
  responding: 3,
  success: 4,
  error: 5,
};

/// Entering these is an arrival, so the arc styles run their approach again
/// from that moment. Thinking is a thought starting; success is the completion.
export function restartsArc(state: State): boolean {
  return state === 'thinking' || state === 'success';
}

/// How long a state change takes to cross. A cut reads as a different
/// indicator; this reads as a change of mind.
export const TRANSITION_DURATION = 0.6;

interface Seed {
  speed: number;
  glow: number;
  depth: number;
  hueShift: number;
  entry: Entry;
}

/// Retuned on Kris's second device pass: the first table was too narrow to
/// read. Idle and thinking have to be distinguishable from across a room, so
/// idle sits at about a quarter of thinking's tempo.
const SEEDS: Record<State, Seed> = {
  // Nearly still, dim, unmistakably resting. Never actually stopped: a frozen
  // indicator reads as a broken shader. Nothing announces idle, so there is no
  // entry.
  idle: { speed: 0.3, glow: 0.65, depth: 0.75, hueShift: 0, entry: 'none' },
  // Attentive, not busy. Awake and open compared to idle, but well under
  // thinking, because the voice is what should move here: a design that is
  // already loud has nothing left to say when someone speaks.
  listening: { speed: 0.9, glow: 1.1, depth: 1.1, hueShift: 0, entry: 'none' },
  // The out-of-box look, because thinking is the default state. It does MORE
  // than the raw material rather than passing it through.
  thinking: { speed: 1.15, glow: 1.2, depth: 1.25, hueShift: 0, entry: 'wake' },
  // The one state the eye should notice changing. No entry, because streaming
  // is a continuation of thinking rather than an event; the shaders give it a
  // directional drive instead.
  responding: { speed: 1.45, glow: 1.3, depth: 1.25, hueShift: 0, entry: 'none' },
  // The completion breath. Everything relaxes back toward the raw material
  // while the light holds, so arrival reads as settling rather than stopping.
  success: { speed: 0.55, glow: 1.05, depth: 1.0, hueShift: 0, entry: 'swell' },
  // Down the rail, not off it. The negative hue walk takes the amber family
  // toward dark ember; the stutter is the material catching.
  error: { speed: 0.65, glow: 0.8, depth: 1.2, hueShift: -0.35, entry: 'stutter' },
};

/// The starting design for a style: the style's own tuned character with this
/// state's dials.
export function seedParameters(state: State, style: Style): Params {
  const seed = SEEDS[state];
  return {
    speed: seed.speed,
    formScale: 1,
    depth: seed.depth,
    glow: seed.glow,
    hueShift: seed.hueShift,
    character: characterDefaults(style),
  };
}

/// What a state change looks like out of the box.
export function defaultEntry(state: State): Entry {
  return SEEDS[state].entry;
}

// MARK: - Entry envelopes
//
// Every envelope is a pure function of tau, the seconds since the change, so
// any frame can be rendered from the timestamp alone.

// The tuned constants, all in one place.
const WAKE_OVERSHOOT = 0.6;
const WAKE_DECAY = 0.4;
const SWELL_PEAK = 0.4;
const SWELL_POWER = 2.0;
const SWELL_AMOUNT = 0.35;
const FIRST_CATCH_DEPTH = 0.03;
const SECOND_CATCH_DEPTH = 0.018;

/// When the envelope is finished. Past this the steady design is all that is
/// left, so the phase integral can stop working and run out at a constant rate.
export function entryDuration(entry: Entry): number {
  switch (entry) {
    case 'wake':
      return 2.5;
    case 'swell':
      return 1.5;
    case 'stutter':
      return 0.5;
    default:
      return 0;
  }
}

/// Multiplier on the tempo at tau. The material wakes up.
export function speedBoost(entry: Entry, tau: number): number {
  if (entry !== 'wake' || tau <= 0 || tau >= entryDuration(entry)) return 1;
  return 1 + WAKE_OVERSHOOT * Math.exp(-tau / WAKE_DECAY);
}

/// Multiplier on the emission at tau. The arrival breath.
export function glowBoost(entry: Entry, tau: number): number {
  const duration = entryDuration(entry);
  if (entry !== 'swell' || tau <= 0 || tau >= duration) return 1;
  // Gamma shape: exactly zero at the change, exactly 1 at the peak, long soft
  // tail. The taper takes the tail's last few percent to zero at the duration
  // so the envelope truly ends.
  const x = tau / SWELL_PEAK;
  const shape = Math.pow(x, SWELL_POWER) * Math.exp(SWELL_POWER * (1 - x));
  const taper = 1 - smoothstep01((tau - (duration - 0.4)) / 0.4);
  return 1 + SWELL_AMOUNT * shape * taper;
}

/// Additive offset on the phase, in seconds of shader time at the current
/// tempo. Negative: the clock lags, then catches back up.
///
/// Two arches rather than a square hold, because a hold has infinite
/// acceleration at both ends and that is what reads as a glitch. The depths are
/// picked so the instantaneous rate dips to about half and overshoots to about
/// one and a half, which the eye reads as the material snagging on something.
export function phaseOffset(entry: Entry, tau: number): number {
  if (entry !== 'stutter' || tau <= 0 || tau >= entryDuration(entry)) return 0;
  return -(
    FIRST_CATCH_DEPTH * arch(tau, 0.05, 0.2) +
    SECOND_CATCH_DEPTH * arch(tau, 0.28, 0.16)
  );
}

/// A single smooth bump: zero at both ends, 1 in the middle.
function arch(tau: number, start: number, width: number): number {
  const u = (tau - start) / width;
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(Math.PI * u);
}

function smoothstep01(x: number): number {
  const t = Math.min(Math.max(x, 0), 1);
  return t * t * (3 - 2 * t);
}

// MARK: - The clock
//
// Turning a state change into a shader clock.
//
// The reason this is more than a multiply: the shaders receive `time` and
// `speed` separately and use the product as their phase. If speed changes while
// time is large, the product jumps, and every past second is retroactively
// rescaled. At twenty seconds in, thinking to responding would shove the field
// forward by several seconds in one frame. That is the exact cut the eased
// crossfade exists to avoid.
//
// So the runtime integrates the tempo into a PHASE and hands the shader
// `phase / speed`. The product is then the phase itself, which is continuous by
// construction. When the tempo is steady, which is almost always, the integral
// is just elapsed time and nothing changes.

/// Smoothstep, so the parameter crossfade has no corners at either end.
export function ease(elapsed: number): number {
  return smoothstep01(elapsed / TRANSITION_DURATION);
}

/// The tempo at tau: the crossfading speed times the entry's overshoot.
export function tempo(
  tau: number,
  fromSpeed: number,
  toSpeed: number,
  entry: Entry,
): number {
  const t = ease(tau);
  return (fromSpeed * (1 - t) + toSpeed * t) * speedBoost(entry, tau);
}

/// Where the phase has got to, tau seconds into a segment.
///
/// Past the horizon the tempo is constant, so that part is exact. Inside it the
/// integrand is a smoothstep times an exponential, and Simpson on a fixed
/// number of steps is both cheaper and clearer than the closed form of that
/// product. Fixed steps also keep it deterministic: the same tau always returns
/// the same phase.
///
/// Written out rather than passed a closure: this runs every frame for every
/// orb on the page, and a closure per frame is an allocation per frame.
export function phase(
  tau: number,
  fromSpeed: number,
  toSpeed: number,
  entry: Entry,
): number {
  if (tau <= 0) return 0;
  const horizon = Math.max(TRANSITION_DURATION, entryDuration(entry));
  const inner = Math.min(tau, horizon);
  let total = 0;
  if (inner > 0) {
    // Composite Simpson over [0, inner]. Thirty-two steps on a smooth
    // integrand that never runs longer than a few seconds: the error is far
    // below anything a display can show.
    const steps = 32;
    const h = inner / steps;
    let sum = tempo(0, fromSpeed, toSpeed, entry) + tempo(inner, fromSpeed, toSpeed, entry);
    for (let i = 1; i < steps; i++) {
      sum += tempo(i * h, fromSpeed, toSpeed, entry) * (i % 2 === 0 ? 2 : 4);
    }
    total = (sum * h) / 3;
  }
  if (tau > horizon) total += (tau - horizon) * toSpeed;
  return total;
}
