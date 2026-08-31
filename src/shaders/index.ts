// The registry. One program per species, assembled from the shared kit plus the
// species body, exactly as the Metal file is one kit plus eighteen functions.

import type { Style } from '../types';
import { ARGS, KIT, VERTEX } from './kit';
import { AURA } from './aura';
import { DROPLET } from './droplet';
import { LIMN } from './limn';
import { COMET } from './comet';
import { OPAL } from './opal';
import { FLUX } from './flux';

export { VERTEX };

/// The species bodies that exist so far. The roster carries all eighteen; this
/// map carries the ones with a body, and everything downstream asks it rather
/// than the roster before it tries to draw.
const BODIES: Partial<Record<Style, string>> = {
  aura: AURA,
  droplet: DROPLET,
  limn: LIMN,
  comet: COMET,
  opal: OPAL,
  flux: FLUX,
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
