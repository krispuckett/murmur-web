// CHORUS. Many faint lights breathing loosely, falling into alignment.
//
// THE ONE HERO LICENSED A RHYTHM, and the licence is narrow. The family's verbs
// are FLOW and SETTLE, and breathing luminance is banned as a default motif
// precisely because it is the first thing everyone reaches for. The carve-out is
// for a species whose concept literally IS a rhythm, and an ensemble breathing
// is that: the thing the species is actually about is not the breathing at all
// but the PHASE RELATIONSHIP between the breaths.
//
// SO THE DESIGN IS SYNC, NOT PULSE. At rest the voices are scattered across the
// cycle -- sync at zero spreads them over a full period -- and what the eye reads
// is a loose, uncountable shimmer with no beat in it, because nothing ever
// coincides. As sync rises they gather, and at one they breathe as a single
// body. RESPONDING drives sync most of the way to one. That transition from many
// rhythms to one is the whole species, and it is why the rhythm had to be
// allowed: you cannot show alignment without something to align.
//
// KEPT GENTLE, which is the other half of the licence. The depth of the breath
// is capped so no voice ever goes out entirely -- the floor is a third -- and the
// period is long, eight seconds and up. What that produces even at full
// alignment is a slow swell across a field of small lights, not a blink.
//
// SEVEN VOICES ON A FIBONACCI SHELL, so they are evenly spread over the sphere
// without any two ever lining up into a row or a ring. Each drifts a little on
// its own slow path, and each is solved at the ray's closest approach.
//
// LEVEL PICKS OUT THE NEAREST. Voice does not simply brighten the ensemble: it
// weights each voice by how near the front of the glass it is, so speaking makes
// the closest lights bloom and leaves the far ones where they were. An ensemble
// where the front row answers is a much better picture of being listened to than
// one where everybody gets louder.
//
// ACTIVITY QUICKENS THE BREATHING a little, and only a little: this is the hero
// where a fast rhythm would be worst.
//
// SIZE: at 18 pt the ensemble drops from seven voices to three and they grow by
// 70 per cent. Their breath also deepens, since with fewer voices there is less
// overlap to carry the motion.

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

    let voicesK = clamp(orb.c0, 0.0, 1.0);   // how many sing
    let syncK = clamp(orb.c1, 0.0, 1.0);   // how together they are at rest
    let depthK = clamp(orb.c2, 0.0, 1.0);   // how deep the breath
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.008 * mh_breath(t, 15.6), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 29.0, 11.1);

    // ALIGNMENT. At rest the knob sets it; responding pulls it most of the way to
    // one, which is the species' whole gesture.
    let sync = clamp(syncK * 0.75 + 0.85 * st.drive + 0.55 * st.complete, 0.0, 1.0);
    let per = 8.4 - 2.2 * (live.pace * 0.6);
    let breathe = (0.30 + 0.45 * depthK) * mix(1.0, 1.35, small);

    // Voices count down at the small mounts.
    let mid = 1.0 - smoothstep(0.26, 0.62, small);
    let far = 1.0 - smoothstep(0.10, 0.42, small);

    // Small enough to stay separate on a shell this size: at 0.14 against a
    // spacing of about 0.35 the seven ran together into one lobed mass and the
    // ensemble stopped being countable, which is the one thing an ensemble has to
    // be.
    let rad = (0.082 + 0.038 * voicesK) * S * mix(1.0, 1.75, small);
    let bright = (0.70 + 0.55 * voicesK);
    let turn = mh_drift(t, 0.048, 0.45, 2.0);

    var voiceE = 0.0;
    var voiceH = 0.0;

    for (var k = 0; k < 7; k++) {
        let fk = f32(k);
        let wk = select((select(far, mid, (k < 5))), 1.0, (k < 3));
        if (wk < 0.002) { continue; }

        // A FIBONACCI SHELL: evenly spread, never in a row or a ring.
        let zc = 1.0 - 2.0 * (fk + 0.5) / 7.0;
        let rc = sqrt(max(1.0 - zc * zc, 0.0));
        let ang = fk * 2.39996323 + turn;
        let dirk = vec3f(rc * cos(ang), zc, rc * sin(ang));
        // Each drifts a little on its own slow path, so the shell is never rigid.
        var c = dirk * (0.54 + 0.09 * sin(t * (0.061 + 0.009 * fk) + fk * 2.2))
               + vec3f(0.05 * sin(t * 0.043 + fk), 0.05 * sin(t * 0.037 + fk * 1.7), 0.0);
        c *= S;

        // THE BREATH. The phase spread is what sync closes: at zero the seven are
        // scattered over the whole cycle, at one they are on the same beat.
        // Floored at a third, so no voice ever goes out and the ensemble never
        // blinks.
        let phase = mix(fk * 0.897, 0.0, sync) * 6.2831853;
        let sn = sin(6.2831853 * t / per + phase);
        var life = 1.0 - breathe + breathe * sn * sn;
        if (fl.x > 0.002 && k == i32(fl.z * 6.999)) { life += fl.x * 0.85; }
        life = mix(life, 1.0 + 0.45 * st.complete, st.complete * 0.9);

        let to = c - b.P;
        let s = dot(to, rd);
        if (s <= 0.0 || s >= L) { continue; }
        let arg = max(dot(to, to) - s * s, 0.0) / max(rad * rad, 1e-6);
        let vis = mh_inside(b.P + rd * s) * exp(-MH_EXT * s);

        // LEVEL PICKS OUT THE NEAREST. Voice is weighted by how far forward the
        // voice sits, so the front of the ensemble answers and the back does not.
        let front = 0.5 + 0.5 * clamp(c.z, -1.0, 1.0);
        let lift = 1.0 + live.voice * (0.25 + 1.15 * front);

        var e = (exp(-arg) * 0.60 + mh_scatter(arg, 0.42)) * vis * life * lift * bright * wk;
        voiceE += e;
        voiceH += e * ((fk - 3.0) / 3.0);
    }

    let medAmt = mix(0.048, 0.028, small);
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.1 / S) * medAmt;
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    let interior = (acc.x * 3.30 + voiceE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, voiceH / voiceE, voiceE > 1e-5)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice, 0.50, 0.14);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * voiceE / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
