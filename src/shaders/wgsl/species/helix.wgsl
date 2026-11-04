// HELIX. Two strands winding a vertical axis: the double helix.
//
// THE GESTALT TEST IS THE SPEC -- somebody says "DNA" inside three seconds or
// the species has failed -- and the first build failed it by being a cousin of
// flux: broad soft strands on a leaning axis read as crossing horizontal
// streaks. Three things were wrong and all three are structural.
//
// THE AXIS IS VERTICAL AND STAYS VERTICAL. A lean of twenty degrees is enough to
// destroy the read: a helix is legible only against a clear upright, and once
// the upright tips the crossings stop looking like crossings and start looking
// like a weave. The yaw is kept -- rotating about the vertical turns the pair
// toward and away from the viewer without disturbing the upright -- and the tilt
// is down to about six degrees, enough that it is not a diagram.
//
// THE CROSSING RHYTHM IS COUNTED, not left to fall out. A double helix seen
// side-on crosses twice per turn, so turns is set to put about one and three
// quarter turns inside the visible height: three or four crossings, which is the
// count the eye reads as a helix rather than as a spring.
//
// THE STRANDS ARE THREADS, and getting there meant giving up the atan2. The
// distance to the strand is measured IN THE HORIZONTAL PLANE AT THE SAMPLE'S OWN
// HEIGHT: at height y the strand is one point in that plane, so the distance is
// a subtract. That costs one sincos where the angular form cost an inverse
// tangent, which is what makes twenty steps affordable -- and twenty steps is
// what lets the strand be 0.062 wide instead of 0.11.
//
// AND THEY TAPER LIKE ARC'S: width and brightness fall together on one profile
// in height, so the pair emerges from the glass and returns to it rather than
// being cut off by the shell.
//
// EVERYTHING ELSE GETS OUT OF THE WAY. The medium runs at a third of what the
// other luminous heroes carry and the rim at three quarters, because this is a
// species whose whole content is two thin lines.
//
// SIZE: at 18 pt the turns halve to about one and the strands thicken by 90 per
// cent. What survives is two threads crossing once, which is still unmistakably
// the figure.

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

    let turnsK = clamp(orb.c0, 0.0, 1.0);
    let riseK = clamp(orb.c1, 0.0, 1.0);
    let glowK = clamp(orb.c2, 0.0, 1.0);
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 10.4), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 17.0, 9.3);

    // THE UPRIGHT. Yaw turns the pair to face you; the tilt is a whisper.
    let ay = mh_drift(t, 0.055, 0.50, 2.0);
    let ax = 0.06 + 0.05 * sin(t * 0.031);

    // About one and three quarter turns across the visible height at the
    // default: three or four crossings.
    let turns = (1.75 + 1.10 * turnsK) * mix(1.0, 0.50, small)
                * (1.0 + 0.35 * st.drive + 0.20 * fl.x);
    let climb = mh_drift(t, (0.20 + 0.30 * riseK) * mix(1.0, 0.70, small), 0.44, 5.0)
                * (1.0 + 0.75 * live.pace + 0.85 * st.drive);
    let r0 = (0.42 + 0.10 * turnsK) * S * (1.0 - 0.14 * st.drive - 0.10 * fl.x);
    let w = (0.062 + 0.022 * glowK) * S * mix(1.0, 1.90, small)
            * (1.0 + 0.25 * live.voice);
    let bright = (0.80 + 0.65 * glowK) * (1.0 + 0.80 * live.voice);

    // TWENTY STEPS, and they are cheap: one sincos each, no noise, no atan.
    // PORT: scaled by rendered size like MH_TAPS, and floored well above zero
    // rather than switched off, because this is the one hero whose figure lives
    // in the march. Dropping it to nothing leaves an empty bead.
    let TAPS = tapsHi;
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(TAPS);

    for (var i = 0; i < TAPS; i++) {
        var p = b.P + rd * ((f32(i) + 0.5) * ds);
        var fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        let q = mh_spin(p, ay, ax) / S;

        // THE SPINDLE, in height: width and brightness fall together, so each
        // strand is a stroke laid down with pressure in the middle.
        let u = clamp(abs(q.y) / 0.88, 0.0, 1.0);
        let prof = pow(max(1.0 - u * u, 0.0), 0.80);
        if (prof <= 0.002) { continue; }
        let wl = w * (0.30 + 0.70 * prof);

        // Where the two strands are at this height, as two points in the
        // horizontal plane. One sincos serves both: the second is the negation.
        let phi = turns * q.y * 3.14159265 + climb;
        let cp = cos(phi);
        let sp = sin(phi);
        let c0p = vec2f(r0 * cp, r0 * sp);

        let d0v = q.xz - c0p;
        let d1v = q.xz + c0p;
        let a0 = dot(d0v, d0v) / (wl * wl);
        let a1 = dot(d1v, d1v) / (wl * wl);

        var lift = 1.0;
        if (st.complete > 0.001) {
            let sr = (q.y - mix(-1.0, 1.0, st.sweep)) / 0.26;
            lift += st.complete * (0.35 + 2.10 * exp(-sr * sr));
        }

        let e0 = (exp(-a0) + mh_scatter(a0, 0.16)) * prof;
        let e1 = (exp(-a1) + mh_scatter(a1, 0.16)) * prof;
        let strands = (e0 + e1) * bright * lift;
        let hueW = (e1 - e0) * bright * lift;

        var e = strands * 0.80 * fade;
        acc.x += e * trans * ds;
        acc.y += hueW * 0.80 * fade * trans * ds;
        trans *= exp(-(3.00 * e + MH_EXT) * ds);
    }

    // The medium, at a third of the family's usual: nothing may compete with two
    // thin lines.
    let medAmt = mix(0.020, 0.012, small);
    var medE = 0.0;
    var mtrans = 1.0;
    let mds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        var p = b.P + rd * ((f32(i) + 0.5) * mds);
        var fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.1 / S) * medAmt;
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }
    acc.x += medE;

    let interior = acc.x * 5.60 * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.60 + 0.28 * live.voice, 0.38, 0.12);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
