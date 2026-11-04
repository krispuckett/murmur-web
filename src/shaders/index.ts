// The registry. One program per species, assembled from the shared kit plus the
// species body, exactly as the Metal file is one kit plus eighteen functions.

import type { Style } from '../types.ts';
import { ARGS, KIT, VERTEX } from './kit.ts';
import { AURA } from './aura.ts';
import { DROPLET } from './droplet.ts';
import { NEBULA } from './nebula.ts';
import { PRISM } from './prism.ts';
import { LIMN } from './limn.ts';
import { DUET } from './duet.ts';
import { FATHOM } from './fathom.ts';
import { ARC } from './arc.ts';
import { OPAL } from './opal.ts';
import { COMET } from './comet.ts';
import { STILL } from './still.ts';
import { FLUX } from './flux.ts';
import { TEMPEST } from './tempest.ts';
import { HELIX } from './helix.ts';
import { GEODE } from './geode.ts';
import { SOL } from './sol.ts';
import { ABYSS } from './abyss.ts';
import { CHORUS } from './chorus.ts';
import { GALAXY } from './galaxy.ts';
import { LAVA } from './lava.ts';
import { HORIZON } from './horizon.ts';
import { FLAME } from './flame.ts';
import { PLUME } from './plume.ts';

export { VERTEX };

/// Every hero, in roster order.
const BODIES: Record<Style, string> = {
  aura: AURA,
  droplet: DROPLET,
  nebula: NEBULA,
  prism: PRISM,
  limn: LIMN,
  duet: DUET,
  fathom: FATHOM,
  arc: ARC,
  opal: OPAL,
  comet: COMET,
  still: STILL,
  flux: FLUX,
  tempest: TEMPEST,
  helix: HELIX,
  geode: GEODE,
  sol: SOL,
  abyss: ABYSS,
  chorus: CHORUS,
  galaxy: GALAXY,
  lava: LAVA,
  horizon: HORIZON,
  flame: FLAME,
  plume: PLUME,
};

export function hasShader(style: Style): boolean {
  return BODIES[style] !== undefined;
}

/// Every style whose shader is written, in roster order.
export function availableStyles(): Style[] {
  return (Object.keys(BODIES) as Style[]).filter((style) => BODIES[style] !== undefined);
}

export function fragmentSource(style: Style): string {
  const body = BODIES[style];
  if (body === undefined) {
    throw new Error(`murmur: no shader for style "${style}" yet`);
  }
  return `${KIT}
void main() {
${ARGS}
${body}
}
`;
}
