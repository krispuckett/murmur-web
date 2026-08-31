// The registry. One program per species, assembled from the shared kit plus the
// species body, exactly as the Metal file is one kit plus eighteen functions.

import type { Style } from '../types';
import { ARGS, KIT, VERTEX } from './kit';
import { AURA } from './aura';
import { DROPLET } from './droplet';
import { NEBULA } from './nebula';
import { PRISM } from './prism';
import { LIMN } from './limn';
import { DUET } from './duet';
import { FATHOM } from './fathom';
import { ARC } from './arc';
import { OPAL } from './opal';
import { COMET } from './comet';
import { STILL } from './still';
import { FLUX } from './flux';
import { TEMPEST } from './tempest';
import { HELIX } from './helix';
import { GEODE } from './geode';
import { SOL } from './sol';
import { ABYSS } from './abyss';
import { CHORUS } from './chorus';

export { VERTEX };

/// All eighteen heroes, in roster order.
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
