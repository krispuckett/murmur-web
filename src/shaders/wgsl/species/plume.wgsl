// PLUME. A thread of light rising from a glowing point and unravelling into
// slow curls that fade before the top. Incense in still air.
//
// TWO PHASES, AND THEY ARE SOLVED DIFFERENTLY. Low down the plume is laminar: a
// single thread, thinner than any march could find, so it is solved in closed
// form where the ray crosses the plume's own depth plane. Higher up it breaks
// into curls, which are a volume, so they are marched. The thread fades out over
// the band where the curls fade in, and that band is the transition every
// incense stick shows: the moment smooth flow turns over into eddies.
//
// THE SWAY TRAVELS UP. The centreline is a sum of two waves in height whose
// phase runs with the rise, and their amplitude grows with height, so a wobble
// born near the source is carried up and widens as it goes, which is what smoke
// does. The curls read their noise in a frame carried up with the same flow, so
// the eddies climb rather than boiling in place.
//
// THE CURLS ARE EXPOSED, NOT SUMMED, for the reason the flame taught: a broad
// soft volume crossing the rail's last segment draws a flat pale plate. They top
// out in the amber tier and the only cream in the picture is the source.
//
// LEVEL MAKES THE THREAD SWAY, hard, and drops the transition lower, the way a
// breath across incense breaks the column early. It barely brightens anything;
// the motion is the response. ACTIVITY quickens the rise. RESPONDING
// straightens the thread and lifts the transition, so the column stands tall
// and laminar: a clear line of thought. The gesture is a draft: the thread
// kinks for a breath and the column breaks early. SUCCESS runs a band of light
// up the plume.
//
// SIZE: at 18 pt the thread doubles in width and the curls broaden by
// two thirds. A bright point with a mark rising from it into a soft head is the
// whole figure at that size.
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

    let riseK = clamp(orb.c0, 0.0, 1.0);   // how fast the smoke climbs
    let curlK = clamp(orb.c1, 0.0, 1.0);   // how much the curls roll
    let threadK = clamp(orb.c2, 0.0, 1.0);   // how bright and wide the laminar thread is
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 22.3), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);
    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);
    let fl = mh_flourish(t, 53.0, 10.0);

    let y0 = 0.50 * S;   // the source, low (screen y runs down)
    let Hp = 1.18 * S;   // how far the plume climbs before it is gone
    let up = mh_drift(t, (0.42 + 0.30 * riseK) * (1.0 + 0.6 * live.pace + 1.0 * st.drive), 0.40, 3.0);
    let waver = (1.0 + 2.0 * live.voice + 1.4 * fl.x) * (1.0 - 0.75 * st.drive);
    let transH = mix(0.26, 0.50, st.drive) - 0.10 * live.voice - 0.08 * fl.x;

    // THE THREAD, solved on the plume's depth plane.
    var threadE = 0.0;
    let sThr = -b.P.z / min(rd.z, -1e-3);
    if (sThr > 0.0 && sThr < L) {
        let X = b.P + rd * sThr;
        var h = (y0 - X.y) / Hp;
        if (h > -0.04 && h < 0.9) {
            var hc = clamp(h, 0.0, 1.0);
            var A = (0.012 + 0.10 * hc * hc) * S * waver;
            var cx = A * sin(7.0 * hc - up * 2.0) + 0.6 * A * sin(11.0 * hc - up * 3.1 + 1.0);
            let w = (0.016 + 0.040 * hc) * S * mix(1.0, 2.2, small) * (0.8 + 0.4 * threadK);
            var dx = (X.x - cx) / w;
            let fadeUp = 1.0 - smoothstep(transH * 0.6, transH + 0.18, hc);
            threadE = exp(-dx * dx) * smoothstep(-0.04, 0.05, h) * fadeUp * (0.95 + 0.25 * threadK)
                    * exp(-MH_EXT * sThr) * mh_inside(X);
        }
    }

    // THE CURLS, marched: the thread's height becomes a widening, warped sheet.
    const TAPS: i32 = 12;
    let ds = L / f32(TAPS);
    var acc = vec2f(0.0);
    var trans = 1.0;
    for (var i = 0; i < TAPS; i++) {
        var p = b.P + rd * ((f32(i) + 0.5) * ds);
        var fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var h = (y0 - p.y) / Hp;
        if (h < transH * 0.5 || h > 1.05) { continue; }
        var hc = clamp(h, 0.0, 1.0);
        var A = (0.012 + 0.10 * hc * hc) * S * waver;
        var cx = A * sin(7.0 * hc - up * 2.0) + 0.6 * A * sin(11.0 * hc - up * 3.1 + 1.0);
        let q = vec3f(p.x - cx, p.y + up * 0.20 * S, p.z) / S;
        let kc = clamp((h - transH) / max(1.0 - transH, 0.1), 0.0, 1.0);
        let k = (h - transH) / max(1.0 - transH, 0.1);
        let n1 = mh_noise3(q * 2.6 + vec3f(0.0, 0.0, t * 0.05));
        let n2 = mh_noise3(q * 5.2 + vec3f(n1 * 1.2, 0.0, -t * 0.04));
        let off = vec2f(n1, n2) * (0.05 + 0.28 * kc) * S * (0.6 + 0.8 * curlK);
        let wdt = (0.06 + 0.40 * kc) * S * mix(1.0, 1.6, small);
        var dx = (p.x - cx + off.x) / wdt;
        let dz = (p.z + off.y) / (wdt * 0.8);
        let sheet = exp(-(dx * dx + dz * dz));
        // Bright folds where the warp turns the sheet over.
        let fold = 0.55 + 0.45 * sin((n1 * 6.0 + n2 * 3.0) + hc * 4.0 - up);
        var e = sheet * mix(1.0, fold, 0.6) * smoothstep(0.0, 0.25, k + 0.15)
                * (1.0 - smoothstep(0.30, 0.92, kc)) * (1.0 - smoothstep(0.80, 1.02, h))
                * (1.0 + 0.10 * live.voice) * fade;
        if (st.complete > 0.001) {
            let sr = (hc - st.sweep) / 0.15;
            e *= 1.0 + st.complete * (0.4 + 2.0 * exp(-sr * sr));
        }
        acc.x += e * trans * ds;
        acc.y += e * kc * trans * ds;
        trans *= exp(-(2.0 * e + MH_EXT) * ds);
    }

    // THE SOURCE: a small soft glow where the thread begins, and the one place
    // that reaches cream.
    let src = vec3f(0.0, y0, 0.0);
    let bq = dot(b.P - src, rd);
    let pp = max(dot(b.P - src, b.P - src) - bq * bq, 0.0);
    let srcE = exp(-pp / (0.0070 * S * S * mix(1.0, 2.0, small))) * (0.42 + 0.15 * live.voice + 0.8 * st.complete)
               + exp(-pp / (0.06 * S * S)) * 0.16;

    let medAmt = mix(0.042, 0.026, small);
    var medE = 0.0;
    var mtrans = 1.0;
    let mds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        var p = b.P + rd * ((f32(i) + 0.5) * mds);
        var fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.0 / S) * medAmt;
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }

    let curls = 0.62 * (1.0 - exp(-acc.x * 14.0));
    let content = curls + threadE * 0.70 + srcE;
    let interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    // Hue climbs with the smoke: the source on one neighbour, the curls the other.
    let hue = (select(0.0, ((select(0.0, acc.y / acc.x, acc.x > 1e-4)) * curls * 1.6 - srcE * 0.6) / content, content > 1e-4))
              * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.60 + 0.25 * live.voice, 0.48, 0.13);
    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * interior / max(e, 1e-4);
    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
