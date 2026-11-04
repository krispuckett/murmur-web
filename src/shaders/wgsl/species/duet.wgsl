// DUET. Two lights orbiting a common centre inside the glass: the conversation.
//
// TWO THINGS IN ONE VOLUME IS A DEPTH PROBLEM, and solving it properly is the
// whole species. Two bright blobs going round each other on a flat disc is a
// loading spinner; two bodies passing in front of and behind one another with
// the far one visibly dimmer and partly eaten by the near one is a conversation
// happening in a space. Three mechanisms produce that and each is one line:
//
//   THE ORBIT IS TILTED and precesses, so the pair's plane is never edge-on for
//   long and never face-on at all. Face-on is the spinner; edge-on is a line.
//   THE FAR ONE IS DIMMER. Both bodies are solved at the view ray's closest
//   approach, so each knows how deep into the glass it is, and exp(-MH_EXT * s)
//   does the rest.
//   THE NEAR ONE OCCLUDES THE FAR ONE. That is the cue that turns "dimmer" into
//   "behind", and without it the pair reads as two lamps at different
//   brightnesses rather than as two objects at two depths.
//
// SPREAD IS THE TWO VOICES. One body sits a little warm of the anchor and the
// other a little cool of it: the difference between the two lights IS the
// content, and at spread 0 it degrades to a duet written in unison.
//
// LEVEL SHIFTS THE BALANCE, and this is the reading of level the species exists
// for. At rest the glow sways slowly between the two. As voice comes up it
// pushes decisively toward one of them: somebody has the floor. Not both
// brighter, which would say nothing; brighter THERE and dimmer here.
//
// ACTIVITY TIGHTENS AND QUICKENS the orbit, the way a busy exchange closes the
// distance between two people.
//
// RESPONDING BRAIDS THEM: the separation collapses by a third, the rate nearly
// doubles, and a weave switches on, so they wind around each other rather than
// merely circling faster. A braid is two things becoming one line without
// merging.
//
// THE GESTURE: every eight seconds or so the pair draws close and hurries once
// around each other before easing back out.
//
// SIZE: at 18 pt the orbit opens, both bodies grow by half, and the size ratio is
// pushed toward one so the smaller companion cannot vanish.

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

    let sepK = clamp(orb.c0, 0.0, 1.0);   // how far apart they hold
    let orbitK = clamp(orb.c1, 0.0, 1.0);   // how fast they go round
    let ratioK = clamp(orb.c2, 0.0, 1.0);   // how alike in size they are
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // the two voices

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.023 + 0.007 * mh_breath(t, 3.1), 0.0, 1.25);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 6.0, 8.3);

    // THE PLANE. Tilt bounded away from face-on and edge-on, wobbling slowly, and
    // precessing so the pair's geometry never repeats.
    let lean = 0.62 + 0.20 * sin(t * 0.037);
    let prec = mh_drift(t, 0.064, 0.45, 2.0);
    let e1 = mh_spin(vec3f(1.0, 0.0, 0.0), prec, 0.0);
    let e2 = mh_spin(vec3f(0.0, sin(lean), cos(lean)), prec, 0.0);
    let nrm = cross(e1, e2);

    // Separation. Cadence closes it a little, responding a lot, the gesture
    // briefly, and success all the way in.
    let r = mix(0.30, 0.50, sepK) * mix(1.0, 1.36, small) * S
            * (1.0 - 0.14 * live.pace) * (1.0 - 0.34 * st.drive)
            * (1.0 - 0.30 * fl.x) * (1.0 - 0.62 * st.complete);

    let rate = (0.40 + 0.55 * orbitK)
               * (1.0 + 0.55 * live.pace + 0.90 * st.drive + 0.85 * fl.x);
    let psi = mh_drift(t, rate, 0.40, 3.0);

    // THE BRAID: a weave along the orbit's normal, opposite in sign for the two,
    // running at three times the orbital rate. Off at rest, on under drive.
    let braid = (0.16 * st.drive + 0.06 * fl.x) * S * sin(psi * 3.0);

    let spoke = cos(psi) * e1 + sin(psi) * e2;
    let A = r * spoke + nrm * braid;
    let B = -r * spoke - nrm * braid;

    // Sizes. The ratio closes toward one at small mounts so the companion cannot
    // disappear into a pixel.
    let wA = (0.145 + 0.030 * sepK) * S * mix(1.0, 1.50, small);
    let wB = wA * mix(0.52, 1.0, mix(ratioK, 1.0, small * 0.65));

    // THE BALANCE. A slow sway at rest, pushed decisively by voice.
    let sway = 0.5 + 0.15 * sin(mh_drift(t, 0.21, 0.50, 7.0));
    let bal = clamp(sway + 0.40 * live.voice, 0.06, 0.94);
    let brA = 2.0 * bal;
    let brB = 2.0 * (1.0 - bal);

    // Both bodies, at the ray's closest approach.
    let toA = A - b.P;
    let sA = dot(toA, rd);
    let argA = max(dot(toA, toA) - sA * sA, 0.0) / max(wA * wA, 1e-6);
    let visA = select(0.0, mh_inside(b.P + rd * sA) * exp(-MH_EXT * sA), (sA > 0.0 && sA < L));
    let coreA = exp(-argA) * visA;

    let toB = B - b.P;
    let sB = dot(toB, rd);
    let argB = max(dot(toB, toB) - sB * sB, 0.0) / max(wB * wB, 1e-6);
    let visB = select(0.0, mh_inside(b.P + rd * sB) * exp(-MH_EXT * sB), (sB > 0.0 && sB < L));
    let coreB = exp(-argB) * visB;

    // THE OCCLUSION, and it is the line that turns "dimmer" into "behind".
    // Whichever the ray reaches first eats the other by its own density here.
    var occA = 1.0;
    var occB = 1.0;
    if (sA < sB) { occB = exp(-2.40 * coreA); } else { occA = exp(-2.40 * coreB); }

    let flare = 1.0 + 1.15 * st.complete;
    let eA = (coreA * 1.05 + mh_scatter(argA, 0.30) * visA) * brA * occA * flare;
    let eB = (coreB * 1.05 + mh_scatter(argB, 0.30) * visB) * brB * occB * flare;

    // The medium, and the ignition that travels out through it on success.
    let medAmt = mix(0.085, 0.044, small);
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        let med = mh_medium(p, t, 2.2 / S) * medAmt;
        var e = med;
        if (st.complete > 0.001) {
            let sr = (length(p) - mix(0.02, 1.0, st.sweep)) / 0.22;
            e += st.complete * 0.26 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        trans *= exp(-(2.20 * e + MH_EXT) * ds);
    }

    let interior = (acc.x * 3.60 + eA + eB) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.20 * st.settled);

    // THE TWO VOICES: A warm of the anchor, B cool of it, weighted by which body
    // this pixel is actually seeing.
    let hueW = (eA * 0.85 - eB * 1.0);
    let hue = (select(0.0, hueW / max(eA + eB, 1e-4), interior > 1e-4)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice, 0.42, 0.15);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (eA + eB) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
