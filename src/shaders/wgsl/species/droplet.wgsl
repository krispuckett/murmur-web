// DROPLET. The body itself is the species: a sphere of water in free fall.
//
// THIS IS THE ONE HERO WHERE THE SHELL DOES THE TALKING, so everything the
// others keep at a whisper is turned up and everything they put inside is
// turned down. The deformation runs at 0.075 against their 0.022, the shading
// gain at 3.30 against their 1.35, and the interior is very nearly clear: one
// soft luminous core, a little haze, nothing else. A clear interior is not an
// empty one -- it is what lets the refraction be visible, because the only way
// to see a lens is to see something through it.
//
// THE HEART IS CENTRED, and only just off it: a whisper of lag on three
// incommensurate periods, so the light is never nailed to the exact middle and
// the drop still reads as liquid carrying its contents a beat behind. It is
// solved at the view ray's closest approach rather than sampled by the march,
// which is what makes it ROUND.
//
// LEVEL IS AN INHALE: voice swells the whole body, raises the deformation with
// it, and brightens the core. The swell is shaped by a breath so it arrives and
// leaves on a curve rather than tracking the microphone sample by sample; a
// body that follows the raw envelope reads as a VU meter.
//
// ACTIVITY IS TREMOR: cadence gives the fourth deformation mode amplitude, the
// way a drop of water shivers when something touches its container.
//
// RESPONDING GIVES THE WOBBLE A HEADING. A wobble that goes everywhere is
// thinking; a wave that goes one way is answering.
//
// SUCCESS IGNITES THE CORE AND PUSHES A SHELL OUT THROUGH THE BODY on the
// sweep -- the light arrives at the surface, lifts the rim, and settles.
//
// SPREAD (c3, default 0.3) rides DEPTH here: content nearer the viewer takes
// one hue and content further takes the other.
//
// SIZE: at 18 pt the deformation is turned UP by a fifth, the tremor is off,
// and the core grows to nearly half the body, so what survives is one clear
// gesture: a wobbling drop with a light in it.

import { Orb, MHPalette, MHLive, MHState, MHShape, MHBody, MHSurface, MHDeform, MH_SPREAD, MH_R, MH_ETA, MH_EXT, MH_TILT, MH_SCATTER_K, mh_noise3, mh_palette, mh_shade, mh_tier, mh_lit, mh_aa, mh_containment, mh_spin, mh_roll, mh_live, mh_small, mh_state, mh_drift, mh_hash1, mh_flourish, mh_breath, mh_shape, mh_deform, mh_body, mh_refract, mh_look, mh_exit, mh_haze, mh_transmit, mh_scatter, mh_medium, mh_inside, mh_key, mh_surface, mh_present, mh_paper, MHBlob, MH_ISO, mh_ball } from "../lib/glass.wgsl";

@group(0) @binding(0) var<uniform> orb: Orb;

@fragment
fn fs_main(@location(0) fragUv: vec2f) -> @location(0) vec4f {
    // PORT: uv arrives y-down, which is the convention colorEffect hands Metal,
    // so the point-space position the body normalises against is one scale away
    // and needs no flip. The WebGL port had to invert gl_FragCoord to get here.
    let position = fragUv * orb.resolution / max(orb.pixelScale, 1e-3);
    let taps = i32(orb.taps);
    let tapsHi = i32(orb.tapsHi);

    let uv = (position - 0.5 * orb.size) / max(min(orb.size.x, orb.size.y), 1.0);
    let S = max(orb.formScale, 0.10);
    let t = orb.time * max(orb.speed, 0.0);

    let wobbleK = clamp(orb.c0, 0.0, 1.0);   // how far out of round
    let tensionK = clamp(orb.c1, 0.0, 1.0);   // how tightly it holds its shape
    let sheenK = clamp(orb.c2, 0.0, 1.0);   // the surface's light
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // dispersion through the depth

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    // THE INHALE. The breath is the carrier and voice is what fills it, so the
    // swell arrives on a curve. Capped at 0.05: with the 0.085 deformation cap
    // on top, the worst-case silhouette is 0.300 * 1.05 * 1.085 = 0.339 uv, and
    // the containment does not begin until 0.36.
    let br = mh_breath(t, 0.9);
    let swell = (0.22 + 0.78 * br) * live.voice;
    let bodyScale = 1.0 + 0.050 * swell;

    // Higher tension means a body that holds its shape: the knob runs backwards
    // through the amplitude on purpose, because that is what tension IS.
    let wob = (0.052 + 0.040 * wobbleK) * (1.0 - 0.22 * tensionK)
              * (1.0 + 0.30 * swell) * mix(1.0, 1.20, small);

    let tremGate = mh_aa(6.2831853 * 6.9 / MH_R, orb.size, orb.pixelScale) * (1.0 - small);
    var sh = mh_shape(wob, 0.012 * live.pace * tremGate, 3.30);

    // RESPONDING: the wobble acquires a heading.
    if (st.drive > 0.002) {
        sh.flowDir = normalize(vec3f(0.92, 0.20, 0.34));
        sh.flowAmp = 0.30 * st.drive;
        sh.flowPhase = -mh_drift(t, 2.05, 0.30, 7.0);
    }

    let b = mh_body(uv / bodyScale, t, px / bodyScale, sh);
    // The membership and radii above were solved in the swollen body's own
    // units, which is what we want everywhere except the contact glow's
    // in-plane radius -- and that is handled by mh_surface reading b.rho, which
    // is in the same units.

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    // THE HEART IS COMPOSED, NOT ACCIDENTAL.
    //
    // IT IS CENTRED. A lag of a tenth of the radius on three axes meant the
    // core was never in the middle and its position was a function of three
    // sines nobody could predict: a light wandering around inside a ball rather
    // than the ball's own heart. At 0.028 it is a whisper, enough that the core
    // is never nailed to the exact centre and far too little to read as
    // off-centre.
    //
    // IT IS ROUND, and that took solving it rather than sampling it: a core
    // 0.22 body units across, marched at steps of about 0.38, was caught by one
    // tap or two depending on where the planes fell along a refracted ray whose
    // direction changes every pixel. The refraction is still fully in it,
    // because the closest approach is measured along the REFRACTED ray.
    //
    // IT BREATHES: voice grows the heart and brightens it on the same eased
    // swell that inflates the body, so the inhale is one gesture.
    let coreC = vec3f(0.028 * sin(t * 0.213 + 0.6),
                      0.026 * sin(t * 0.167 + 2.4),
                      0.024 * sin(t * 0.139 + 4.1));
    // THE CORE IS SMALL. It has to be: the interior is briefed as nearly clear,
    // and a core that fills the body is not a light inside glass, it is a lamp
    // with a shade. At a quarter of the radius the core occupies a sixtieth of
    // the body's volume, which leaves the rest for the refraction to be visible
    // in -- and the refraction is the species.
    let coreR = (0.17 + 0.10 * (1.0 - tensionK)) * S
                * mix(1.0, 1.55, small) * (1.0 + 0.22 * swell);
    let coreBright = 1.0 + 0.85 * live.voice + 0.35 * st.settled;

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        // SUCCESS: a shell of light leaves the heart and reaches the surface.
        // It is a TRAVELLING term only -- the first cut added a flat lift
        // alongside it and success rendered as a solid white disc, which is
        // precisely the white overlay the family law forbids.
        var shell = 0.0;
        if (st.complete > 0.001) {
            let sr = (length(p) - mix(0.05, 1.0, st.sweep)) / 0.20;
            shell = st.complete * 0.34 * exp(-sr * sr);
        }

        let med = mh_medium(p, t, 2.1 / S) * 0.090;
        var e = (shell + med) * fade;

        acc.x += e * trans * ds;
        // Depth carries the dispersion: the near half of the ray one way, the
        // far half the other. p.z is the body's own depth, +1 toward the viewer.
        acc.y += e * fade * clamp(p.z, -1.0, 1.0) * trans * ds;
        trans *= exp(-(2.40 * e + MH_EXT) * ds);
    }

    // THE HEART, at the ray's closest approach, plus the light it throws into
    // the glass around it. The scatter is what stops a clear interior reading
    // as an empty one: the heart lights the fog it sits in, the fog dims with
    // depth because MH_EXT is in the visibility term, and the drop comes out as
    // a lamp inside a lens instead of a disc pasted on ink.
    let toC = coreC - b.P;
    let sC = dot(toC, rd);
    var heart = 0.0;
    if (sC > 0.0 && sC < L) {
        let dC2 = max(dot(toC, toC) - sC * sC, 0.0) / max(coreR * coreR, 1e-6);
        let vis = mh_inside(b.P + rd * sC) * exp(-MH_EXT * sC) * coreBright;
        heart = (exp(-dC2) * 1.65 + mh_scatter(dC2, 0.34)) * vis
              * (1.0 + 0.26 * st.complete);
    }

    let interior = (acc.x * 4.20 + heart) * b.m * mh_transmit(b.fres);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    // The sheen knob is this hero's: a wobbling surface is only visibly
    // wobbling if there is a highlight riding it, so droplet spends more of its
    // energy on the specular than any other hero does.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt,
                              1.05 + 0.55 * sheenK + 0.35 * live.voice,
                              0.42 + 0.30 * sheenK,
                              0.16);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.6) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
