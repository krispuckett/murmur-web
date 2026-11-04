// STILL. The discipline piece: a quiet glass sphere and one slow glint.
//
// THE WHOLE BRIEF IS ONE SENTENCE -- intentional minimalism, never unfinished --
// and the distance between those two things is not a matter of adding or
// removing content. It is entirely the QUALITY OF THE RIM and the COMPOSURE OF
// THE GLINT. A nearly empty sphere with a mediocre edge reads as a hero that did
// not get finished; the same emptiness behind a beautifully turned rim reads as
// restraint.
//
// THE RIM AND SPECULAR RUN THE HIGHEST IN THE COLLECTION, and they are the
// figure rather than the finish. Every other hero has to keep those two in check
// so its interior can be seen. This one has no interior to protect, which is
// exactly the licence it needs.
//
// THE GLINT IS ONE THING, AND IT ARRIVES ON ITS OWN SCHEDULE: every ten seconds
// or so a small soft light crosses the volume, entering on one side and leaving
// by the other, on a curve with flat ends so it never begins and never stops. It
// is solved at the ray's closest approach, which matters more here than
// anywhere: it is the only event in the frame, so any flicker or smear in it is
// the whole picture failing.
//
// PRESENCE (c2) LIFTS A FAINT INTERIOR FLOOR and CLARITY (c1) works against it,
// so the two knobs together are the whole range from a dark bead with a bright
// edge to a warm one with a light asleep in it.
//
// LEVEL IS ATTENTION, NOT MOTION: voice lifts the rim and the floor and
// brightens the glint, and that is deliberately all. A minimal presence that
// starts moving when somebody speaks is not minimal any more.
//
// RESPONDING is where the species drops its aperiodicity: the glints come nearly
// three times as fast and their paths converge on a single axis. Regular is
// exactly what idle must never be and exactly what answering should be.
//
// SIZE: at 18 pt the glint grows by four fifths and the floor lifts by half. The
// specular's exponent falls from 96 to 16 in the kit, and on this species, where
// the highlight IS the figure, that is the most important size adaptation in the
// file.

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

    let glintK = clamp(orb.c0, 0.0, 1.0);   // how often the one light comes
    let clarityK = clamp(orb.c1, 0.0, 1.0);   // how empty the glass is
    let presenceK = clamp(orb.c2, 0.0, 1.0);   // the interior floor
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // a whisper of hue through depth

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    // The quietest body in the collection: a whisper of deformation and the
    // lowest shading gain, because composure is the species and a lively normal
    // would be the first thing to break it.
    let sh = mh_shape(0.018 + 0.006 * mh_breath(t, 4.2), 0.0, 1.12);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    // THE CLOCK. About eleven and a half seconds at glintRate 0, seven at 1, so
    // the default 0.3 lands near ten with the flourish's own jitter on top.
    let slot = mix(11.5, 7.0, glintK) / (1.0 + 0.30 * live.pace + 1.70 * st.drive);
    let fl = mh_flourish(t, 5.0, slot);

    // THE PATH. It enters one side and leaves by the other, on a line hashed per
    // gesture. Under drive the lines converge on one axis, so an occasional
    // wander becomes a traverse.
    let ga = fl.z * 6.2831853;
    let dir = normalize(mix(vec3f(cos(ga), 0.42 * sin(ga * 1.3), sin(ga)),
                             vec3f(0.92, -0.18, 0.35), st.drive));
    let side = normalize(cross(dir, vec3f(0.06, 1.0, 0.12)));
    let gp = side * (0.34 * (fl.z * 2.0 - 1.0) * (1.0 - 0.7 * st.drive))
            + dir * mix(-0.62, 0.62, smoothstep(0.0, 1.0, fl.y));

    let gw = (0.085 + 0.055 * glintK) * S * mix(1.0, 1.80, small);
    let gBright = fl.x * (0.90 + 0.95 * live.voice) * (1.0 + 0.85 * st.complete);

    // THE GLINT, solved. On the only event in the frame, sampling artefacts are
    // the entire picture, so this one is never marched.
    let toG = gp - b.P;
    let sG = dot(toG, rd);
    var glint = 0.0;
    if (sG > 0.0 && sG < L) {
        let argG = max(dot(toG, toG) - sG * sG, 0.0) / max(gw * gw, 1e-6);
        let visG = mh_inside(b.P + rd * sG) * exp(-MH_EXT * sG);
        glint = (exp(-argG) * 1.05 + mh_scatter(argG, 0.38)) * visG * gBright;
    }

    // THE FLOOR. Presence lifts it, clarity takes it away, and voice adds a
    // little attention to it.
    let floorAmt = (0.016 + 0.085 * presenceK) * (1.0 - 0.50 * clarityK)
                   * (1.0 + 0.55 * live.voice) * mix(1.0, 1.50, small);

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        var e = mh_medium(p, t, 1.9 / S) * floorAmt;
        // SUCCESS: a soft bloom out of the middle. The quietest arrival here.
        if (st.complete > 0.001) {
            let sr = (length(p) - mix(0.02, 0.95, st.sweep)) / 0.26;
            e += st.complete * 0.30 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        acc.y += e * clamp(p.z, -1.0, 1.0) * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    let interior = (acc.x * 3.40 + glint) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    // THE HIGHEST RIM AND SPECULAR IN THE COLLECTION: with no interior to
    // protect, the edge and the highlight are free to be the figure. This is the
    // one hero whose brightest pixel is always its catchlight, at every state and
    // every size.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt,
                              1.15 + 0.45 * live.voice,
                              1.30 + 0.35 * live.voice,
                              0.13);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
