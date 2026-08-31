# murmur-web

Responsive AI presences for the web. The same volumetric glass orbs as [Murmur](https://github.com/krispuckett/murmur), ported from Metal to WebGL2. Zero runtime dependencies.

![The collection](assets/collection.png)

- **18 glass species** (aura, droplet, nebula, prism, limn, duet, fathom, arc, opal, comet, still, flux, tempest, helix, geode, sol, abyss, chorus)
- **6 states**: idle, listening, thinking, responding, success, error, with the same eased transitions and entry envelopes as the Swift package
- **Live signals**: `level` (voice) and `activity` (typing / token stream) move the material, smoothed with a fast attack and a slow release
- **Duotone, light mode, pointer or gyro parallax** built in
- One fullscreen triangle per orb per frame, one shared clock and one shared WebGL context for the whole page, paused offscreen and when the tab is hidden
- Renders at 0.7 resolution with the device pixel ratio capped at 1.5, and drops interior samples as the orb gets smaller. Both are dials
- The Metal is the source of truth: same rail, same knee, same dither, same tempo. Divergences are marked `PORT:` in the source

## Install

Not on npm yet. Two ways in:

```bash
# 1. Copy the library into your project and import the source
cp -r murmur-web/src your-app/src/murmur

# 2. Or build the ESM bundle and its types
npm install && npm run build     # -> dist/murmur.js + dist/*.d.ts
```

Either way there is nothing to install at runtime: no shader files to serve, no assets, no dependencies.

## Use

```js
import { Murmur } from './murmur';

const orb = new Murmur(document.querySelector('canvas'), {
  style: 'aura',            // one of the 18 species
  state: 'thinking',        // idle | listening | thinking | responding | success | error
  ink: '#0A0A0B',           // the ground the field dissolves into
  tone: '#6C63E8',          // the hue family anchor
  resolution: 0.7,          // render scale; the browser upscales to the CSS box
  maxPixelRatio: 1.5,       // ceiling on devicePixelRatio
  fps: 30,                  // cadence asked of the shared clock
});

orb.state = 'success';      // eased transition plus the state's entry envelope
orb.signals(level, 0.4);    // 0..1, fed every frame; smoothed internally
orb.tilt(x, y);             // -1..1, the interior parallaxes while the body holds
orb.set('thinking', { speed: 1.4, character: [0.7] });
orb.destroy();
```

- The canvas needs a CSS size. Clip it to a circle yourself: `border-radius: 50%`
- Every dial is per state, exactly as in the Swift package: `orb.set('idle', { glow: 0.5 })`
- Colors take `#RGB`, `#RRGGBB`, `#RRGGBBAA` or the `{ r, g, b, a }` objects the Swift lab exports
- `tone2` turns on duotone; leave it out and the rail behaves as a single anchor
- A light `ink` flips the whole material to the paper rail: the body goes pale, the rim becomes a fine dark edge, the contact glow becomes a contact shadow

Configurations exported from the Swift lab drop straight into the constructor:

```js
const orb = new Murmur(canvas, await fetch('/aura.json').then((r) => r.json()));
```

`orb.toJSON()` writes the same shape back out.

## Cost

- One shared WebGL2 context and one shared clock serve every orb on the page: one compile per species, one timer and one animation frame for the whole page
- `resolution` (0.7) and `maxPixelRatio` (1.5) set how many fragments an orb actually costs. At a device ratio of 2 a 120 px orb renders 126 px across rather than 240, which is a quarter of the work
- Interior samples come off as the orb shrinks: five down to one, so a chip costs a fraction of a stage
- Nothing in the frame loop allocates, uniform locations are cached at link time, and a uniform that has not moved is not uploaded again

## Demo

```bash
npm install && npm run dev     # then open /demo/
```

All 18 species at 120 px on one page, plus a 320 px featured orb, the same species at 120, 46 and 18 px for scale truth, and a [DialKit](https://github.com/joshpuckett/dialkit) panel for style, state, signals, tilt, the per-state design, the character knobs, the palette and the render dials. Drag the large orb to tilt it.

DialKit needs a framework host, so the demo mounts one small Svelte island for the panel. That island, Svelte and DialKit are **dev dependencies of the demo only**: the library has no runtime dependencies and nothing about them reaches `dist/`.

## Requirements

- WebGL2 (Safari 15+, Chrome 56+, Firefox 51+)

MIT license.
