// The roster. Every fact a style carries that is not pixels lives here: what
// its four character knobs are called, whether it honors the settle arc, and
// the one line that says what species it is. SPEC.md's glass roster table is
// the source; this file is its transcription.

import type { Knob, Style } from './types.ts';

export const STYLES: readonly Style[] = [
  'aura',
  'droplet',
  'nebula',
  'prism',
  'limn',
  'duet',
  'fathom',
  'arc',
  'opal',
  'comet',
  'still',
  'flux',
  'tempest',
  'helix',
  'geode',
  'sol',
  'abyss',
  'chorus',
  'galaxy',
  'lava',
  'horizon',
  'flame',
  'plume',
];

/// One shared body, so the species are all interior: what lives inside the
/// sphere and how it moves. Every hero carries a spread knob, the chroma-spread
/// dial that lets the rail's neighboring hues interplay inside the volume, and
/// its default is where that species sits on the scale. It is c3 everywhere
/// except aura, which spends its last knob on depth3d instead.
export const KNOBS: Record<Style, [Knob, Knob, Knob, Knob]> = {
  aura: k('ribbons', 0.5, 'swirl', 0.5, 'spread', 0.5, 'depth3d', 0.5),
  droplet: k('wobble', 0.5, 'tension', 0.5, 'sheen', 0.5, 'spread', 0.3),
  nebula: k('density', 0.5, 'fold', 0.5, 'glintRate', 0.4, 'spread', 0.4),
  prism: k('beams', 0.4, 'split', 0.5, 'drift', 0.5, 'spread', 0.6),
  limn: k('rimWidth', 0.4, 'travel', 0.5, 'innerHint', 0.3, 'spread', 0.4),
  duet: k('separation', 0.5, 'orbit', 0.5, 'sizeRatio', 0.5, 'spread', 0.6),
  fathom: k('layers', 0.5, 'parallax', 0.5, 'murk', 0.4, 'spread', 0.4),
  arc: k('arcLength', 0.5, 'sway', 0.5, 'corePin', 0.5, 'spread', 0.3),
  opal: k('flashes', 0.5, 'drift', 0.4, 'softness', 0.6, 'spread', 0.7),
  comet: k('orbitTilt', 0.5, 'trail', 0.5, 'pointSize', 0.4, 'spread', 0.3),
  still: k('glintRate', 0.3, 'clarity', 0.6, 'presence', 0.5, 'spread', 0.2),
  flux: k('stream', 0.5, 'bend', 0.5, 'height', 0.5, 'spread', 0.6),
  tempest: k('storm', 0.5, 'churn', 0.5, 'flicker', 0.3, 'spread', 0.5),
  helix: k('turns', 0.5, 'rise', 0.4, 'strandGlow', 0.5, 'spread', 0.6),
  geode: k('facets', 0.5, 'glimmer', 0.4, 'depthCrystal', 0.5, 'spread', 0.5),
  sol: k('coronaSize', 0.5, 'prominence', 0.5, 'simmer', 0.4, 'spread', 0.4),
  abyss: k('creatures', 0.4, 'rarity', 0.6, 'drift', 0.5, 'spread', 0.4),
  chorus: k('voices', 0.5, 'sync', 0.5, 'breatheDepth', 0.4, 'spread', 0.5),
  galaxy: k('arms', 0.5, 'wind', 0.5, 'dust', 0.4, 'spread', 0.5),
  lava: k('mass', 0.5, 'rise', 0.4, 'wax', 0.5, 'spread', 0.6),
  horizon: k('disk', 0.5, 'bend', 0.5, 'swirl', 0.5, 'spread', 0.5),
  flame: k('height', 0.5, 'sway', 0.5, 'halo', 0.5, 'spread', 0.5),
  plume: k('rise', 0.5, 'curl', 0.5, 'thread', 0.5, 'spread', 0.5),
};

/// The species intent, one line, as written in the roster. It says what the
/// thing IS, not how it is built.
export const SPECIES: Record<Style, string> = {
  aura: 'ribbons of colored light swirling slowly inside the glass',
  droplet:
    'the body itself deforms: a zero-g liquid sphere wobbling organically, breathing with voice',
  nebula: 'volumetric mist folding inside, stirred by thinking',
  prism: 'light entering and softly splitting inside the sphere',
  limn: 'near-dark glass whose edge is alive: a traveling rim of light thickening with voice',
  duet: 'two lights orbiting each other inside: the conversation',
  fathom: 'layered translucent depths, parallax inside the glass',
  arc: 'one soft bright filament arcing gently within',
  opal: 'internal play-of-color: soft opalescent flashes drifting through',
  comet: 'a bright point orbiting inside, leaving a fading trail; parseable at 18 pt',
  still: 'the minimal hero: a quiet glass sphere, one slow internal glint',
  flux: 'an aurora streaming inside the glass',
  tempest:
    'a contained storm: weather churning in the glass, lightning-soft flickers buried deep in the cloud, never at the surface',
  helix: 'a double strand of light slowly climbing and rotating inside',
  geode: 'crystalline facets inside the glass catching light as the body turns',
  sol: 'a miniature sun: soft prominences lifting and falling inside',
  abyss: 'deep-sea dark glass: rare bioluminescent glows passing through, mostly night',
  chorus: 'many faint lights breathing loosely, falling into alignment while responding',
  galaxy:
    'a tilted spiral of light turning around a bright core; the arms hold their shape while the light inside them streams',
  lava: 'soft bodies of light rising and sinking through the glass, pinching apart and merging as they pass',
  horizon:
    'a small dark well with a thin disk of light circling it; its pull bends the far side of the disk up over the top',
  flame: 'one soft flame floating in the glass; voice is breath on it, and it leans and flutters',
  plume: 'a thread of light rising from a glowing point and unravelling into slow curls, like incense in still air',
};

/// None of the heroes is an arc species: a glass presence is always on, it
/// does not arrive and settle. The flag stays because the state machine reads
/// it, and because the archive families would set it.
export function hasArc(_style: Style): boolean {
  return false;
}

/// The four tuned values, in order.
export function characterDefaults(style: Style): number[] {
  return KNOBS[style].map((knob) => knob.defaultValue);
}

export function isStyle(value: unknown): value is Style {
  return typeof value === 'string' && (STYLES as readonly string[]).includes(value);
}

function k(
  l0: string,
  v0: number,
  l1: string,
  v1: number,
  l2: string,
  v2: number,
  l3: string,
  v3: number,
): [Knob, Knob, Knob, Knob] {
  return [
    { label: l0, defaultValue: v0 },
    { label: l1, defaultValue: v1 },
    { label: l2, defaultValue: v2 },
    { label: l3, defaultValue: v3 },
  ];
}
