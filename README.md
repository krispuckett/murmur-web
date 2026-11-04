# murmur-web

Responsive AI presences for the web. The same volumetric glass orbs as [Murmur](https://github.com/krispuckett/murmur), ported from Metal to WebGPU. One dependency: [vgpu](https://vgpu.sh).

![The collection](assets/collection.png)

- **23 glass species** (aura, droplet, nebula, prism, limn, duet, fathom, arc, opal, comet, still, flux, tempest, helix, geode, sol, abyss, chorus, galaxy, lava, horizon, flame, plume)
- **6 states**: idle, listening, thinking, responding, success, error, with the same eased transitions and entry envelopes as the Swift package
- **Live signals**: `level` (voice) and `activity` (typing / token stream) move the material, smoothed with a fast attack and a slow release
- **Duotone, light mode, pointer or gyro parallax** built in
- **WebGPU and WGSL** through vgpu, with the WebGL2 renderer kept as an automatic fallback. Same public API on both
- **Linear light end to end.** Every species renders radiance into an `rgba16float` target; one present pass owns exposure, bloom, the tone curve, the dither and the sRGB encode
- **Full native device pixel ratio**, with adaptive resolution measured from GPU time where `timestamp-query` exists and frame time where it does not
- The Metal is the source of truth: same rail, same knee, same dither, same tempo. Divergences are marked `PORT:` in the source

## Install

Not on npm yet. Two ways in:

```bash
npm install vgpu

# 1. Copy the library into your project and import the source
cp -r murmur-web/src your-app/src/murmur

# 2. Or build the ESM bundle and its types
npm install && npm run build     # -> dist/murmur.js + dist/*.d.ts
```

The WGSL is resolved at build time by `@vgpu/wgsl`'s Vite loader, so there are still no shader files to serve and no assets. `vgpu` is the one runtime dependency and stays external to the bundle.

## Use

```js
import { Murmur } from './murmur';

const orb = new Murmur(document.querySelector('canvas'), {
  style: 'aura',            // one of the 23 species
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

## Verifying by pixels

The port is checked headless, from the same WGSL the browser runs:

```bash
npm run contact                        # out/contact-sheet.png, every species
npm run shot -- aura --size 512        # out/aura.png
npm run shot -- --state success --time 0.5
```

That loop, not a browser, is how the tone curve, the bloom threshold and the
translation itself were settled. The sheet is compared directly against the
native Metal captures in the murmur repo's `Assets/collection.png`.

`npm run wgsl` re-runs the GLSL-to-WGSL translation in `tools/`, which is how
the arithmetic gets copied rather than retyped.

## Cost

- One device, one shared clock and one command buffer per frame serve every orb on the page
- Orbs render at full native device pixel ratio. When the machine cannot hold it, the shared resolution controller steps down in small moves on a slow cadence, from GPU milliseconds where the adapter can report them
- Interior samples come off as the orb shrinks: five down to one, so a chip costs a fraction of a stage
- `resolution` and `maxPixelRatio` are still there for a host that wants to trade sharpness for battery; both default to native
- Nothing in the frame loop allocates

## Demo

```bash
npm install && npm run dev     # then open /demo/
```

All 23 species at 120 px on one page, plus a 320 px featured orb, the same species at 120, 46 and 18 px for scale truth, and a [DialKit](https://github.com/joshpuckett/dialkit) panel for style, state, signals, tilt, the per-state design, the character knobs, the palette and the render dials. Drag the large orb to tilt it.

DialKit needs a framework host, so the demo mounts one small Svelte island for the panel. That island, Svelte and DialKit are **dev dependencies of the demo only**: the library has no runtime dependencies and nothing about them reaches `dist/`.

## Requirements

- WebGPU (Chrome 113+, Safari 26+, Firefox 141+) for the full pipeline
- WebGL2 everywhere else, chosen automatically; the same species, without the linear-light present pass

MIT license.
