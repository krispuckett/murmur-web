// LAVA. Soft bodies of light rising and sinking, pinching apart and merging.
//
// FIVE BLOBS ON CONVECTION LOOPS. Each rises up one side of its own vertical
// loop, rolls over the top, and sinks down the other side, and the loop's plane
// turns slowly about the vertical, so no two blobs share a path and the whole
// never cycles. The phase runs through mh_drift, which gives the climb a lamp's
// hurry through the middle and hang at the turn.
//
// THE BLOBS ARE A FIELD, so merging and pinching are free. Two blobs passing
// close fuse through a neck, the neck thins as they part, and it lets go. Nothing
// scripts that; it is what an iso-surface of a summed field does, and it is the
// moment the eye waits for. Each blob is stretched along its heading by how fast
// it is moving vertically, so a climbing blob is a teardrop and a turning one is
// round.
//
// THE SURFACE IS MARCHED, THEN BISECTED. Twenty-two steps find the first
// crossing and four bisections pin it to a sixteenth of a step. Without them the
// normal banded into contour lines across every blob.
//
// WAX, lit from within (thicker reads brighter), from below (a lamp's light),
// and at its edges (where you see through the least of it and the most of its
// scattered light), with one tight highlight that is the only part allowed to
// reach cream. The body softens toward its own silhouette so a blob never meets
// the medium as a cut line, and a near miss picks up the light the wax throws
// into the liquid around it.
//
// VOICE SWELLS THE WAX MORE THAN IT LIGHTS IT. The body sits high on the rail
// at rest, which is where its glow comes from; a big brightness lift on top
// pushed whole blobs over the cream cliff into flat lavender plates. So the
// blobs grow with the level, climb a little faster, and brighten only slightly.
// ACTIVITY quickens the convection. RESPONDING narrows every loop so the blobs
// stream up through the middle together. The gesture: one blob swells for a
// breath, and usually catches a neighbour. SUCCESS gathers all five toward the
// centre, where they fuse and ignite, then lets them go.
//
// SPREAD gives each blob its own neighbouring hue, which is the lamp's charm and
// why this knob defaults high.
//
// SIZE: at 18 pt two blobs retire and the rest grow by half. One or two soft
// bodies with a highlight is the species said in one mark.
//
// PORT: generated from MurmurGlass.metal by murmur-work/tools/metal2glsl.py; the
// arithmetic is copied, only the spelling changes.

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

    let massK = clamp(orb.c0, 0.0, 1.0);   // how big the blobs are
    let riseK = clamp(orb.c1, 0.0, 1.0);   // how fast they climb, how far they stretch
    let waxK = clamp(orb.c2, 0.0, 1.0);   // how lit-from-within the wax is
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let paper = mh_paper(orb.ink);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.022 + 0.007 * mh_breath(t, 14.3), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);
    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);
    let fl = mh_flourish(t, 59.0, 11.0);

    // FIVE BLOBS, the last two retiring at small mounts.
    var bl: array<MHBlob, 5>;
    var hb = array<f32, 5>(-0.9, 0.8, 0.1, -0.35, 0.55);   // each blob's hue offset
    let drift = (0.10 + 0.10 * riseK) * (1.0 + 0.70 * live.pace + 1.10 * st.drive + 0.35 * live.voice);
    let gather = st.complete * 0.55;
    let swell = i32(fl.z * 2.999);
    for (var i = 0; i < 5; i++) {
        let fi = f32(i);
        let h1 = mh_hash1(fi, 3.0);
        let h2 = mh_hash1(fi, 7.0);
        let ph = mh_drift(t, drift * (0.80 + 0.45 * h1), 0.50, 4.0 + fi) + fi * 2.39;
        let az = fi * 1.2566 + mh_drift(t, 0.035 + 0.012 * h2, 0.3, 9.0 + fi);
        let lat = (0.30 + 0.16 * h2) * S * (1.0 - 0.45 * st.drive);
        let A = 0.44 * S;
        let dirH = vec3f(cos(az), 0.0, sin(az) * 0.75);
        let sp = sin(ph);
        let cp = cos(ph);
        // Up through one side, down the other. Screen y runs down, so rising is
        // negative y.
        var c = dirH * (lat * cp) + vec3f(0.0, -A * sp, 0.0);
        var v = normalize(dirH * (-lat * sp) + vec3f(0.0, -A * cp, 0.0) + 1e-5);
        let keep = select(1.0 - smoothstep(0.30, 0.75, small), 1.0, (i < 3));
        var R = (0.115 + 0.06 * h1 + 0.05 * massK) * S * mix(1.0, 1.55, small)
                * (1.0 + 0.16 * live.voice) * keep;
        if (fl.x > 0.002 && i == swell) { R *= 1.0 + 0.35 * fl.x; }
        bl[i].c = c * (1.0 - gather);
        bl[i].R = R;
        bl[i].v = v;
        bl[i].e = 0.10 + 0.55 * abs(cp) * (0.6 + 0.4 * riseK);
    }

    // THE MARCH: the first crossing of the iso level, then bisected.
    const STEPS: i32 = 22;
    let ds = L / f32(STEPS);
    var sHit = -1.0;
    var fMax = 0.0;
    for (var i = 0; i < STEPS; i++) {
        let s = (f32(i) + 0.5) * ds;
        var p = b.P + rd * s;
        var g = vec3f(0.0);
        var F = 0.0;
        for (var k = 0; k < 5; k++) { if (bl[k].R > 1e-4) { F += mh_ball(p, bl[k], &g); } }
        fMax = max(fMax, F);
        if (sHit < 0.0 && F > MH_ISO) {
            var lo = s - ds;
            var hi = s;
            for (var r = 0; r < 4; r++) {
                let mid = 0.5 * (lo + hi);
                var gm = vec3f(0.0);
                var Fm = 0.0;
                for (var k = 0; k < 5; k++) { if (bl[k].R > 1e-4) { Fm += mh_ball(b.P + rd * mid, bl[k], &gm); } }
                if (Fm > MH_ISO) { hi = mid; } else { lo = mid; }
            }
            sHit = 0.5 * (lo + hi);
        }
    }

    var waxE = 0.0;
    var waxH = 0.0;
    var waxSpec = 0.0;
    if (sHit > 0.0) {
        var p = b.P + rd * sHit;
        var g = vec3f(0.0);
        var wsum = 0.0;
        var hsum = 0.0;
        for (var k = 0; k < 5; k++) {
            if (bl[k].R <= 1e-4) { continue; }
            let fk = mh_ball(p, bl[k], &g);
            wsum += fk; hsum += fk * hb[k];
        }
        let Nb = normalize(-g + 1e-6);
        let ndv = clamp(dot(Nb, -rd), 0.0, 1.0);
        let key = mh_key(t);
        let diff = clamp(dot(Nb, key), 0.0, 1.0);
        var spec = pow(clamp(dot(Nb, normalize(key - rd)), 0.0, 1.0), mix(56.0, 18.0, small));
        let thick = smoothstep(MH_ISO, 1.15, fMax);
        let edge = pow(1.0 - ndv, 1.6);
        let under = 0.5 + 0.5 * Nb.y;
        let att = exp(-MH_EXT * sHit) * mh_inside(p);
        waxE = ((0.36 + 0.28 * thick + 0.18 * diff + 0.20 * under) * (0.85 + 0.30 * waxK)
             + edge * (0.42 + 0.30 * waxK)) * (smoothstep(0.0, 0.30, ndv) * 0.55 + 0.45)
             * (1.0 + 0.12 * live.voice) * (1.0 + 0.9 * st.complete) * 0.80 * att
             + spec * 0.95 * (1.0 - paper) * att;
        // On paper the wax's catchlight joins the shell's. Walked down the
        // descending rail with the body, it came out as a dark pupil.
        waxSpec = spec * 0.95 * paper * att;
        waxH = waxE * (select(0.0, hsum / wsum, wsum > 1e-4));
    }
    // The near miss: the light the wax throws into the liquid around it.
    let spill = select(smoothstep(0.10, MH_ISO, fMax) * 0.30, 0.0, (sHit > 0.0));

    let medAmt = mix(0.040, 0.026, small);
    var medE = 0.0;
    var mtrans = 1.0;
    let mds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        var p = b.P + rd * ((f32(i) + 0.5) * mds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.0 / S) * medAmt;
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }

    let content = waxE + spill;
    let tr = b.m * mh_transmit(b.fres);
    let interior = (medE * 3.0 + content) * tr * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, waxH / content, content > 1e-4)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.62 + 0.28 * live.voice, 0.55, 0.13);
    var spec = sf.spec + waxSpec * tr;
    var e = interior + sf.rim + spec + sf.glow;
    let hueMix = hue * interior / max(e, 1e-4);
    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
