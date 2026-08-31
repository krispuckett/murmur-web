// murmur-web. The Murmur glass presences, ported to WebGL2.

export { Murmur } from './murmur';
export type {
  ColorLike,
  Entry,
  Knob,
  MurmurOptions,
  Params,
  RGBA,
  State,
  Style,
} from './types';
export { STATES } from './types';
export { KNOBS, SPECIES, STYLES, characterDefaults, isStyle } from './styles';
export { AMBER, INK, PAPER, TONE, hexString, parseColor } from './color';
export { STATE_INDEX, defaultEntry, seedParameters } from './state';
export { availableStyles, hasShader } from './shaders';
