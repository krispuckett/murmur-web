// SOL. A miniature sun: one composed core, and prominences as calligraphy.
//
// THE CORE IS THE MASS AND THE PROMINENCES ARE THE LINE. Both are solved rather
// than sampled, and they are solved differently because they are different kinds
// of thing.
//
// THE CORE IS A PERFECT DISC, and it costs one square root. The photosphere is a
// sphere centred at the origin, so the only thing a view ray needs to know is
// its own perpendicular distance to that origin -- and a disc thresholded on
// that distance is exactly, analytically round from every angle, at every frame,
// with no sampling in it anywhere.
//
// THE PROMINENCES ARE THIN ARCS THAT LIFT AND FALL. Each is rooted at two points
// on the core's limb and arches out between them. They are integrated the way
// arc's filament is: sample the CURVE for the point nearest the ray, refine it
// with a parabola, and use the closed form for a gaussian tube crossed at an
// angle. That is what makes them thin. A marched prominence has to be wide
// enough for the march to find it, which is how the first build's became lobes.
//
// ONE OR TWO AT A TIME. Three prominences on periods of 13, 17 and 21 seconds,
// each spending most of its cycle flat against the surface, so the sun is never
// symmetric and never crowded. The lift is sin-squared, flat at both ends.
//
// AND THE CORE OCCLUDES THEM. A prominence whose nearest point lies behind the
// core's front surface, within the disc, is hidden -- which is the cue that makes
// the core read as a solid body rather than as a bright patch.
//
// THE KNEE STILL DOES THE HEAVY WORK. The photosphere runs well above the rail's
// top and the tongues an eighth of it; under a clamp the core would be a flat
// white plate and the prominences would be the only picture.
//
// LEVEL LIFTS THE TONGUES and brightens the core. ACTIVITY quickens the
// granulation crawling across the photosphere -- read in the volume, never on
// the direction, because direction is undefined at the centre and sampling it
// there grew a starburst out of the core. RESPONDING biases every tongue toward
// one heading.
//
// SIZE: at 18 pt one prominence retires, the survivors thicken by two thirds,
// the granulation switches off and the core grows.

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

    let coronaK = clamp(orb.c0, 0.0, 1.0);
    let promK = clamp(orb.c1, 0.0, 1.0);
    let simmerK = clamp(orb.c2, 0.0, 1.0);
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.022 + 0.008 * mh_breath(t, 12.9), 0.0, 1.24);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 23.0, 12.4);

    // The core breathes a couple of per cent and nothing else moves it.
    let Rs = (0.30 + 0.09 * coronaK) * S * mix(1.0, 1.42, small)
             * (1.0 + 0.030 * (mh_breath(t, 2.7) - 0.5) * 2.0 + 0.035 * live.voice);

    // THE RAY'S PERPENDICULAR DISTANCE TO THE CENTRE: the whole core, in three
    // lines and one square root.
    let bq = dot(b.P, rd);
    let perp2 = max(dot(b.P, b.P) - bq * bq, 0.0);
    let perp = sqrt(perp2);
    let disc = smoothstep(Rs * 1.04, Rs * 0.86, perp);
    let sFront = -bq - sqrt(max(Rs * Rs - perp2, 0.0));

    let simGate = mh_aa(6.2831853 * 8.5 / (MH_R * S), orb.size, orb.pixelScale) * (1.0 - small);
    let simAmt = simGate * (0.30 + 0.55 * simmerK) * (0.55 + 0.65 * live.pace);
    var gran = 1.0;
    if (simAmt > 0.002 && disc > 0.002) {
        let sp3 = b.P + rd * max(sFront, 0.0);
        // Weighted to the INTERIOR of the disc. Granulation applied across the
        // limb modulates the very threshold that makes the core round, and the
        // photosphere grew notches in its outline -- which on the one hero whose
        // brief is a composed circular core is the worst place to lose it.
        gran += simAmt * 0.32 * smoothstep(0.55, 1.0, disc)
              * mh_noise3(sp3 * (8.5 / S)
                        + vec3f(0.0, 0.0, t * (0.35 + 0.75 * live.pace)));
    }
    let coreBright = (1.20 + 0.45 * coronaK) * (1.0 + 0.55 * live.voice)
                     * (1.0 + 0.55 * st.complete);
    let coreE = disc * gran * coreBright;

    // The corona: a clean radially symmetric falloff off the limb.
    let coronaW = (0.16 + 0.15 * coronaK) * S * (1.0 + 0.25 * live.voice);
    let coronaE = exp(-max(perp - Rs, 0.0) / max(coronaW, 1e-3))
                  * (1.0 - disc * 0.60) * (0.42 + 0.30 * coronaK);

    // THE PROMINENCES, solved the way arc's filament is.
    let pairB = 1.0 - smoothstep(0.28, 0.70, small);
    let promW = (0.034 + 0.017 * promK) * S * mix(1.0, 1.75, small);
    var promE = 0.0;
    const SQRTPI: f32 = 1.7724539;

    for (var k = 0; k < 3; k++) {
        let wk = select(pairB, 1.0, (k < 2));
        if (wk < 0.002) { continue; }
        let fk = f32(k);

        let per = 13.0 + 4.0 * fk;
        let sn = sin(6.2831853 * t / per + fk * 2.13);
        var lift = sn * sn;
        if (fl.x > 0.002 && k == i32(fl.z * 2.999)) { lift = max(lift, fl.x); }
        lift = mix(lift, 1.0, st.complete * 0.85);
        if (lift < 0.02) { continue; }

        // Where it is rooted, and which way it sweeps.
        let a1 = t * (0.048 + 0.011 * fk) + fk * 1.9;
        let a2 = t * (0.037 + 0.009 * fk) + fk * 3.1;
        var dir = normalize(vec3f(cos(a1) * cos(a2), sin(a2), sin(a1) * cos(a2)));
        dir = normalize(mix(dir, normalize(vec3f(0.86, -0.32, 0.39)), st.drive * 0.70));
        let tang = normalize(cross(dir, vec3f(0.13, 0.97, 0.21)) + 1e-4);
        let hk = (0.24 + 0.28 * promK) * S * lift * (1.0 + 0.45 * live.voice);
        // A wider sweep along the limb, so a tongue travels a visible ARC of the
        // surface before it falls back. At 0.55 they left radially and read as
        // antennae; a prominence is a loop rooted at two feet, not a spike.
        let swp = 0.85 + 0.30 * promK;

        // The curve: swept along the limb by +/- swp and lifted radially by a
        // parabola that is exactly zero at both feet.
        var bestG = 1e9;
        var bestU = 0.0;
        var bestS = 0.0;
        for (var i = 0; i < 9; i++) {
            var u = -1.0 + 2.0 * (f32(i) / 8.0);
            var an = swp * u;
            var C = (Rs + hk * (1.0 - u * u)) * (cos(an) * dir + sin(an) * tang);
            var D = C - b.P;
            var sc = dot(D, rd);
            var g = dot(D, D) - sc * sc;
            if (g < bestG) { bestG = g; bestU = u; bestS = sc; }
        }
        if (bestS <= 0.0 || bestS >= L) { continue; }

        // One parabolic refinement, on the same sampled function.
        let du = 2.0 / 8.0;
        var gm = 0.0;
        var gp = 0.0;
        for (var i = 0; i < 2; i++) {
            var u = clamp(bestU + (select(du, -du, i == 0)), -1.0, 1.0);
            var an = swp * u;
            var C = (Rs + hk * (1.0 - u * u)) * (cos(an) * dir + sin(an) * tang);
            var D = C - b.P;
            var sc = dot(D, rd);
            var g = dot(D, D) - sc * sc;
            if (i == 0) { gm = g; } else { gp = g; }
        }
        let den = gm - 2.0 * bestG + gp;
        let off = select(0.0, clamp(0.5 * (gm - gp) / den, -1.0, 1.0), (abs(den) > 1e-7));
        let uu = clamp(bestU + off * du, -1.0, 1.0);
        var an = swp * uu;
        var C = (Rs + hk * (1.0 - uu * uu)) * (cos(an) * dir + sin(an) * tang);
        var D = C - b.P;
        var sc = dot(D, rd);
        let pp = max(dot(D, D) - sc * sc, 0.0);
        if (sc <= 0.0 || sc >= L) { continue; }

        // The spindle: thinner and dimmer toward each foot, so a tongue tapers
        // into the surface instead of ending on it.
        let prof = pow(max(1.0 - uu * uu * 0.85, 0.0), 0.70);
        let wl = promW * (0.42 + 0.58 * prof);

        // The tangent of the curve, for the grazing term.
        let T = normalize(cross(dir, tang) * 0.0
                         + (-sin(an) * dir + cos(an) * tang) * (Rs + hk * (1.0 - uu * uu))
                         - 2.0 * hk * uu * (cos(an) * dir + sin(an) * tang) + 1e-5);
        let sinA = max(length(cross(rd, T)), 0.55);

        // THE CORE OCCLUDES. A tongue behind the front surface, inside the disc,
        // is behind the star.
        let hidden = select(0.0, disc, (sc > sFront));

        let vis = mh_inside(b.P + rd * sc) * exp(-MH_EXT * sc) * (1.0 - 0.94 * hidden);
        let core = (wl * SQRTPI / sinA) * exp(-pp / (wl * wl));
        let halo = 0.10 * ((wl * 3.19) * SQRTPI / sinA) * exp(-pp / (wl * wl * 10.2));
        promE += (core + halo) * prof * lift * vis * wk;
    }

    let medAmt = mix(0.030, 0.018, small);
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.0 / S) * medAmt;
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    // THE PROMINENCE GAIN IS SMALL, NOT THE 26 A MARCHED HERO WOULD WANT. A
    // closed-form line integral returns a length -- w times root pi over the
    // crossing angle -- where a march returns a sum of samples times a step, and
    // the two are nowhere near the same scale. Carrying a marched hero's gain
    // across put every tongue five times over the rail's top, which is why they
    // drew as white slabs instead of as line work.
    let interior = (acc.x * 3.00 + coreE + coronaE + promE * 6.60)
                   * b.m * mh_transmit(b.fres) * (1.0 + 0.20 * st.settled);
    // Hue runs outward: the core on the anchor, the corona and the tongues
    // walking to the neighbour.
    let outer = coronaE + promE * 6.60;
    let hue = (select(0.0, outer / max(coreE + outer, 1e-4), interior > 1e-4))
              * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.70 + 0.32 * live.voice, 0.52, 0.16);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * interior / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
