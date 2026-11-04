// The shapes the whole library speaks in. Mirrors MurmurConfiguration.swift and
// MurmurParameters.swift; the names are the Swift names with JS casing.

/// The six AI states. A state is a full DESIGN, not a tint on a base.
export type State =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'responding'
  | 'success'
  | 'error';

export const STATES: readonly State[] = [
  'idle',
  'listening',
  'thinking',
  'responding',
  'success',
  'error',
];

/// What a state change looks like in the instant it happens.
export type Entry = 'none' | 'wake' | 'swell' | 'stutter';

/// The hero collection. One iconic glass body; all identity lives inside it.
export type Style =
  | 'aura'
  | 'droplet'
  | 'nebula'
  | 'prism'
  | 'limn'
  | 'duet'
  | 'fathom'
  | 'arc'
  | 'opal'
  | 'comet'
  | 'still'
  | 'flux'
  | 'tempest'
  | 'helix'
  | 'geode'
  | 'sol'
  | 'abyss'
  | 'chorus'
  | 'galaxy'
  | 'lava'
  | 'horizon'
  | 'flame'
  | 'plume';

/// sRGB, 0...1. Deliberately small: the shader takes two colors and builds
/// every other value on the rail.
export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

/// Anything the library will read as a color: "#RRGGBB", "#RRGGBBAA", the
/// three-digit short forms, or the {r,g,b,a} object the Swift lab exports.
export type ColorLike = string | RGBA;

/// One complete dial set. Every state owns one of these. The values are
/// absolute, not factors: speed 1 is the style's designed tempo.
export interface Params {
  /// 1 is the style's designed tempo.
  speed: number;
  /// 1 is the designed scale; larger makes broader forms.
  formScale: number;
  /// Palette range dial, 0.3 ... 2.
  depth: number;
  /// Emission and presence dial.
  glow: number;
  /// Radians. Walks the one hue family; it never introduces a second hue.
  hueShift: number;
  /// Four values, 0...1, meaning per style.
  character: number[];
}

/// One character dial: the name the designer sees and the value the style was
/// tuned at.
export interface Knob {
  label: string;
  defaultValue: number;
}

/// The JSON shape the Swift lab exports, and the options bag the constructor
/// takes. Everything but `style` is optional and falls back to the seeds.
export interface MurmurOptions {
  style?: Style;
  state?: State;
  ink?: ColorLike;
  tone?: ColorLike;
  /// The second duotone anchor. Absent folds back onto `tone`, which the
  /// shader reads as "tone2 equals tone": identical behavior.
  tone2?: ColorLike | null;
  /// Per-state overrides on the seeds.
  states?: Partial<Record<State, Partial<Params>>>;
  /// What each state's arrival looks like.
  entries?: Partial<Record<State, Entry>>;
  /// Live signals at construction, if the host already has them.
  level?: number;
  activity?: number;
  /// Interior parallax, -1...1 per axis.
  tilt?: { x: number; y: number };
  /// The house periodic cadence. Every presence on a page shares one clock;
  /// this is the cadence this one asks that clock for.
  fps?: number;
  /// Cap on devicePixelRatio, 1.5 by default. Past that a body this small buys
  /// nothing the eye can see and costs another 78 per cent of the fragments.
  maxPixelRatio?: number;
  /// How much smaller the orb is drawn than it is shown, 0.7 by default. The
  /// glass is soft, so rendering at seven tenths and letting the browser scale
  /// up costs about half the fragments for a difference you have to go looking
  /// for. 1 renders at full device resolution.
  resolution?: number;
  /// false renders one deterministic frame at `stillTime` and stops.
  animated?: boolean;
  stillTime?: number;
}
