// TEMPEST. A contained storm: weather churning, with lightning buried in it.
//
// NEBULA'S SIBLING AND ITS OPPOSITE TEMPERAMENT. Both are domain-warped mist and
// everything else about them differs. Nebula is lit evenly from within and its
// business is depth. This one is lit from INSIDE ITS OWN FLASHES, its density
// runs harder so the cloud has real dark in it, and its business is energy: a
// body that is calm when nothing is happening and visibly working when
// something is.
//
// THE FLICKERS LIVE DEEP AND NEVER REACH THE SURFACE, which is the species' one
// inviolable rule and the difference between a storm in a jar and a novelty
// lamp. Two things enforce it. A depth mask kills any flash outside 0.62 of the
// radius outright. And the flashes are evaluated INSIDE the march, so the cloud
// in front of them attenuates them exactly as it attenuates everything else --
// what reaches the eye is a glow diffused through weather rather than a light
// with an edge.
//
// AND THEY DO NOT STROBE. The envelope is the flourish clock's sin-squared,
// flat at both ends. Two lanes at 2.9 and 4.3 second slots interleave without
// ever landing together, so the storm has an irregular pulse rather than a beat.
//
// ACTIVITY IS THE STORM, and this is the deepest reading of cadence in the
// collection: it raises the churn, quickens the weather, and shortens both
// flicker slots. THINKING adds to the same term on top of the signal, because
// that state is the one this species was built to wear. LEVEL LIGHTS THE CLOUD
// without touching the churn, so speaking makes the weather visible rather than
// making it worse.
//
// RESPONDING GIVES THE STORM A HEADING: the whole domain advects one way and the
// flickers stop wandering, so churning becomes streaming.
//
// SIZE: at 18 pt the noise scale halves so the folds are features rather than
// grain, and the flickers grow by two thirds and come round half as often.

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

    let stormK = clamp(orb.c0, 0.0, 1.0);   // how much weather there is
    let churnK = clamp(orb.c1, 0.0, 1.0);   // how hard it turns over
    let flickerK = clamp(orb.c2, 0.0, 1.0);   // the buried lightning
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    // THINKING IS THIS SPECIES' HOME STATE, so it is read directly rather than
    // through mh_state, which only designs success and responding. A storm that
    // rises while the assistant thinks is the whole concept.
    let think = select(0.0, 1.0, (orb.stateIndex > 1.5 && orb.stateIndex < 2.5));
    let energy = clamp(0.85 * live.pace + 0.65 * think + 0.55 * st.drive, 0.0, 1.6);

    let sh = mh_shape(0.023 + 0.009 * mh_breath(t, 9.2), 0.0, 1.28);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let scale = (2.55 / S) * mix(1.0, 0.55, small);
    let warpScale = (1.45 / S) * mix(1.0, 0.58, small);
    let fold = (0.42 + 0.80 * churnK) * (1.0 + 0.85 * energy) * mix(1.0, 0.50, small);
    let dr = mh_drift(t, 0.070 + 0.075 * churnK, 0.42, 3.0) * (1.0 + 0.95 * energy);
    let adv = vec3f(0.88, 0.20, -0.43) * (st.drive * 0.50 * t);

    let absorb = 3.60 * (0.55 + 0.85 * stormK);
    let emit = 0.58 + 0.72 * stormK;

    // TWO LIGHTNING LANES, on slots that shorten as the storm rises.
    let rate = 1.0 / (1.0 + 1.30 * energy);
    let f0 = mh_flourish(t, 21.0, mix(2.9, 5.2, small) * rate);
    let f1 = mh_flourish(t, 27.0, mix(4.3, 7.4, small) * rate);
    let fw = (0.150 + 0.070 * flickerK) * S * mix(1.0, 1.65, small);
    let fAmp = (0.85 + 2.80 * flickerK) * (1.0 + 0.45 * energy);

    let g0 = 0.40 * vec3f(cos(f0.z * 6.283), 0.75 * sin(f0.z * 9.1 + 1.1), sin(f0.z * 5.3 + 2.7));
    let g1 = 0.40 * vec3f(cos(f1.z * 7.7 + 2.2), 0.75 * sin(f1.z * 6.4 + 3.9), sin(f1.z * 8.8 + 0.4));

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        let w = mh_noise3(p * warpScale + vec3f(0.0, dr * 0.65, dr) - adv * 0.5);
        let q = p * scale + w * fold * vec3f(0.90, -0.62, 0.68)
               + vec3f(0.0, 0.0, dr) - adv;
        let n = mh_noise3(q);

        // Harder than nebula's: the lower edge sits further up, so the cloud has
        // real holes and the flashes have somewhere dark to be seen against.
        let dens = smoothstep(-0.12, 0.46, n) * fade;

        let glowIn = 0.26 + 0.72 * (1.0 - smoothstep(0.0, 0.90, length(p)));
        var e = dens * glowIn * emit * (1.0 + 0.85 * live.voice);

        // THE BURIED LIGHTNING. Depth-masked to the inner two thirds, so it can
        // never light the shell, and inside the march so the weather in front of
        // it does the diffusing.
        let deep = 1.0 - smoothstep(0.35, 0.62, length(p));
        if (deep > 0.002) {
            let d0 = (p - g0) / max(fw, 1e-3);
            let d1 = (p - g1) / max(fw, 1e-3);
            let a0 = dot(d0, d0);
            let a1 = dot(d1, d1);
            // MOSTLY SCATTER, and much more of it than any other hero's: a flash
            // inside a cloud is seen almost entirely as the cloud lighting up,
            // not as the flash. At the first cut's balance the core won and what
            // drew was a bright dot with weather around it -- a bulb in fog
            // rather than lightning in it.
            let bolt = f0.x * (exp(-a0) * 0.42 + mh_scatter(a0, 0.62))
                       + f1.x * (exp(-a1) * 0.42 + mh_scatter(a1, 0.62));
            // Weighted by the local density: lightning lights the CLOUD, so it is
            // brightest where there is something for it to light.
            e += bolt * fAmp * deep * (0.30 + 0.85 * dens);
        }

        if (st.complete > 0.001) {
            let sr = (length(p) - mix(0.02, 1.05, st.sweep)) / 0.24;
            e *= 1.0 + 0.70 * st.complete;
            e += st.complete * 0.55 * exp(-sr * sr) * dens;
        }

        acc.x += e * trans * ds;
        acc.y += e * clamp(p.z, -1.0, 1.0) * trans * ds;
        trans *= exp(-(absorb * dens + MH_EXT) * ds);
    }

    let interior = acc.x * 6.20 * b.m * mh_transmit(b.fres) * (1.0 + 0.20 * st.settled);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice, 0.66, 0.15);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
