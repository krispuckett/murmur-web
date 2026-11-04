// NEBULA. The volumetric showcase: there is no object in this glass at all.
//
// EVERY OTHER HERO PUTS SOMETHING INSIDE THE BODY and lets the medium carry it.
// This one deletes the something. The mist IS the species, and the whole design
// question is whether five samples down a refracted ray can make a cloud read as
// a cloud rather than as a soft gradient with noise on it.
//
// THE STRUCTURAL DECISION: THE MIST IS LIT FROM WITHIN, NOT UNIFORMLY. Emission
// rises toward the middle of the body and absorption does not, so what the eye
// gets is a deep glow with folds of denser material hanging in front of it. That
// is what makes a nebula a nebula -- the dark parts are dark because something
// is IN FRONT, not because nothing is there.
//
// THE LINE OF ARITHMETIC is the transmittance: absorption is proportional to the
// same density that emits, at a coefficient high enough that a dense fold
// genuinely swallows what is behind it. NEARER FOLDS OCCLUDE FARTHER GLOW, and
// that sentence is a coefficient of 3.1.
//
// THE FOLDING is a domain warp: one noise displaces the coordinates the second
// noise is read at. Two samples per tap, which is the entire budget this species
// gets and the reason it can afford to be the only hero with real turbulence.
//
// ACTIVITY STIRS IT: cadence raises the WARP AMPLITUDE and the drift rate
// together, so a thinking assistant visibly churns its own weather rather than
// merely running the same clouds faster. LEVEL LIGHTS IT.
//
// RESPONDING GIVES THE WEATHER A DIRECTION: a current switches on and the whole
// domain advects along one axis. Turbulence with a heading is the only way this
// species can say "answering now" without abandoning its own physics.
//
// THE GESTURE, buried on purpose: every seven seconds or so a glint lights
// somewhere inside the cloud and drifts a little way before fading. It is
// evaluated INSIDE the march, which is the opposite of what comet and droplet
// do and is deliberate -- a glint occluded by the mist in front of it is a glint
// that is inside the weather.
//
// SIZE: at 18 pt the noise scale drops by nearly half so the features are large
// enough to be features rather than grain, and the glint grows by two thirds.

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

    let densityK = clamp(orb.c0, 0.0, 1.0);   // how thick the weather is
    let foldK = clamp(orb.c1, 0.0, 1.0);   // how hard it folds
    let glintK = clamp(orb.c2, 0.0, 1.0);   // the buried gesture
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // hue across depth

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.022 + 0.008 * mh_breath(t, 1.6), 0.0, 1.25);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    // The mist's scale. Larger features at small mounts, because a fold has to be
    // several pixels across before it is a fold.
    let scale = (2.20 / S) * mix(1.0, 0.58, small);
    let warpScale = (1.30 / S) * mix(1.0, 0.60, small);
    let fold = (0.30 + 0.70 * foldK) * (1.0 + 0.75 * live.pace) * mix(1.0, 0.55, small);

    // The weather's own clock, eased, quickened by cadence and by voice.
    let dr = mh_drift(t, 0.052 + 0.055 * foldK, 0.45, 2.0)
             * (1.0 + 0.65 * live.pace + 0.35 * live.voice + 0.90 * st.drive);
    // RESPONDING: the whole domain streams one way.
    let adv = vec3f(0.86, 0.24, -0.45) * (st.drive * 0.42 * t);

    let absorb = 3.10 * (0.55 + 0.85 * densityK);
    let emit = 0.62 + 0.85 * densityK;

    // THE BURIED GLINT. Position hashed per gesture from the flourish's own
    // random, so it lights somewhere new each time and stays put for the whole
    // gesture; it drifts a little way across its life.
    let fl = mh_flourish(t, 3.0, 7.2);
    let ga = fl.z * 6.2831853;
    let gp = 0.46 * vec3f(cos(ga), 0.72 * sin(ga * 1.7 + 1.1), sin(ga * 0.9 + 2.7))
            + vec3f(0.0, -0.16, 0.06) * fl.y;
    let gw = (0.130 + 0.045 * glintK) * S * mix(1.0, 1.65, small);
    let gAmp = fl.x * (0.55 + 1.35 * glintK) * mix(1.0, 1.55, small);

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        // THE FOLD. One noise displaces the coordinates the next is read at.
        let w = mh_noise3(p * warpScale + vec3f(0.0, dr * 0.70, dr) - adv * 0.5);
        let q = p * scale + w * fold * vec3f(0.92, -0.58, 0.71)
               + vec3f(0.0, 0.0, dr) - adv;
        let n = mh_noise3(q);

        // Clear gaps and dense cores, rather than an even haze: the smoothstep's
        // lower edge is what puts real holes in the cloud, and holes are what
        // make the folds in front of them read as objects.
        let dens = smoothstep(-0.20, 0.30, n) * fade;

        // LIT FROM WITHIN. Emission rises toward the middle; absorption does not.
        let glowIn = 0.30 + 0.95 * (1.0 - smoothstep(0.0, 0.88, length(p)));
        var e = dens * glowIn * emit * (1.0 + 0.75 * live.voice);

        // SUCCESS: the cloud ignites from the inside and a front travels out
        // through it, brightening what is already there.
        if (st.complete > 0.001) {
            let sr = (length(p) - mix(0.02, 1.05, st.sweep)) / 0.24;
            e *= 1.0 + 0.65 * st.complete;
            e += st.complete * 0.50 * exp(-sr * sr) * dens;
        }

        // The gesture, inside the weather so the weather can hide it.
        if (gAmp > 0.002) {
            let dg = (p - gp) / max(gw, 1e-3);
            let garg = dot(dg, dg);
            e += gAmp * (exp(-garg) * 0.75 + mh_scatter(garg, 0.22));
        }

        acc.x += e * trans * ds;
        // Depth carries the spread: the near folds one way, the deep glow the
        // other, so the cloud has two hues in conversation through its thickness.
        acc.y += e * clamp(p.z, -1.0, 1.0) * trans * ds;
        // THE LINE. Density absorbs at 3.1, which is what makes a near fold a
        // silhouette against the glow behind it rather than an addition to it.
        trans *= exp(-(absorb * dens + MH_EXT) * ds);
    }

    let interior = acc.x * 3.30 * b.m * mh_transmit(b.fres) * (1.0 + 0.20 * st.settled);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    // The catchlight has to punch through weather. At 0.60 the cloud's own body
    // sat close enough to it that the frame had no cream in it anywhere and the
    // value hierarchy failed: a nebula is still an object with a lit surface.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.78 + 0.35 * live.voice, 0.98, 0.15);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
