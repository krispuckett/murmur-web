# murmur-web — build contract

WebGL2 / TypeScript port of the Murmur glass presences. Zero runtime
dependencies. The Swift/Metal original at /Users/kris/Developer/murmur is the
single source of truth; this port translates, it never redesigns.

## Source files to read (in the murmur repo)

- SPEC.md: the "THE GLASS BODY" section, the 21+2 argument signature, the
  "States and state designs" and "Live signals" sections, the glass roster
  table (18 species, knobs, defaults).
- Sources/Murmur/Shaders/MurmurGlass.metal: the kit and all 18 fragment
  shaders. Port the MATH exactly: same constants, same comments where they
  explain constants.
- Sources/Murmur/MurmurState.swift, MurmurConfiguration.swift,
  MurmurView.swift, MurmurStyle.swift: state seeds, entry envelopes (wake,
  swell, stutter), 0.6 s eased parameter interpolation, epoch resets on
  entering thinking/success, signal smoothing (attack ~50 ms, release
  ~250 ms), the generic level/glow and activity/speed response.

## Deliverables

- `src/` TypeScript library, ESM + d.ts via vite lib mode. No dependencies.
- GLSL ES 3.0 fragment shaders (template-literal strings or ?raw imports),
  one program per style, shared vertex quad, lazy-compiled and cached per
  context.
- `demo/index.html` (served by vite dev): a dark page showing all ported
  species in a grid at 120 px plus one 320 px featured orb with controls:
  style select, state buttons, level/activity sliders, tone/tone2/ink color
  inputs, tilt via pointer drag. Plain HTML/JS, mono font, ink ground
  #0B0A10.
- README.md: concise bullets in the murmur repo's README register.

## API (mirror the Swift semantics, JS ergonomics)

```ts
const orb = new Murmur(canvas, {
  style: 'aura',                    // 18 glass species
  state: 'thinking',                // idle|listening|thinking|responding|success|error
  ink?: '#0A0A0B', tone?: '#6C63E8', tone2?: string,
  states?: Partial<Record<State, Partial<Params>>>,  // per-state overrides on seeds
  fps?: 30,
})
orb.state = 'success'               // eased transition + entry envelope
orb.signals(level, activity)        // 0..1, smoothed internally
orb.tilt(x, y)                      // -1..1, interior parallax
orb.set('thinking', { speed: 1.4 }) // per-state dials incl. character[4]
orb.destroy()
```

Configs must accept the JSON shape the Swift lab exports (style, states,
entries, ink/tone/tone2 hex) so exported designs drop in.

## Performance rules (non-negotiable)

- One fullscreen triangle, one draw call per frame per orb.
- Default 30 fps clock (setTimeout-gated rAF), devicePixelRatio capped at 2.
- Pause when offscreen (IntersectionObserver) and on document hidden.
- highp floats in shaders (mobile parity), no texture fetches, fixed loops.
- The 18-orb demo grid must idle cool on a phone: verify no per-frame
  allocation in the runtime loop.

## Parity rules

- Render output should match the native captures in the murmur README as
  closely as sRGB 8-bit allows: same palette rail, knee, triangular dither
  (dither stays, it hides web banding too), same tempo.
- uniforms mirror the Metal argument list one-to-one; time is seconds from
  construction; stateIndex/stateTau/level/activity/tilt/tone2 all present.
- Any place the port must diverge gets a comment starting `PORT:` saying why.

## Batches

1. Runtime + GLSL kit + aura, droplet, limn, comet, opal, flux. Verify with
   `npx vite build` clean and the demo running.
2. The remaining 12 + demo polish + README.
The reviewing session gates each batch in a browser before the next begins.
