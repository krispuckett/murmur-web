// ABYSS. Deep-sea dark glass: rare glows passing through, mostly night.
//
// THE PATIENCE PIECE, and it is the only hero whose default state is genuinely
// almost nothing happening. Still is quiet; this one is dark. The distinction
// matters: still's rim and catchlight are the figure and they are there every
// frame, where here the rim is a thin cold line holding a silhouette and the
// events are the species -- and the events are RARE. At the default rarity a
// creature passes roughly every twenty seconds, and between them there is a dark
// bead with an edge. Nothing else in this collection asks the viewer to wait,
// and a set of eighteen presences needs one that does.
//
// RARITY IS THE SLOT LENGTH and it runs the intuitive way: high is rarer. Three
// lanes on long, independently jittered clocks, so the gaps between passes are
// never equal and two creatures overlap only occasionally.
//
// A CREATURE IS A PASSAGE, NOT AN APPEARANCE. It enters on one side of the
// volume and leaves by the other over the whole life of its gesture, on a line
// hashed per pass, so what the eye sees is something crossing rather than
// something switching on in place. Most of its light is in the scatter, because
// a glow in deep water is mostly the water it lights.
//
// LEVEL BRINGS THEM UP. Voice brightens whatever is passing and, more usefully,
// shortens the clocks: speak to it and the abyss becomes populated. That is the
// one reading of level that suits a species whose subject is scarcity.
//
// RESPONDING TURNS THEM INTO A PROCESSION: the paths align on one heading and
// the clocks shorten hard. It is the largest behavioural change any state makes
// to any hero here, and it should be: this is the species with the most room to
// change.
//
// SIZE: at 18 pt one lane crossfades away and the survivors grow by 80 per cent
// and brighten. The clocks also shorten by a third: at a glance you should see
// the species do its one thing, not wait through its silence.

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

    let creatureK = clamp(orb.c0, 0.0, 1.0);   // how many, how bright
    let rarityK = clamp(orb.c1, 0.0, 1.0);   // high is rarer
    let driftK = clamp(orb.c2, 0.0, 1.0);   // how fast they cross
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.019 + 0.006 * mh_breath(t, 14.1), 0.0, 1.14);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    // THE CLOCKS. Rarity sets the slot; voice and drive shorten it hard, and the
    // small mounts shorten it again so the species shows itself at a glance.
    var base = mix(9.0, 26.0, rarityK)
               / (1.0 + 0.55 * live.voice + 0.35 * live.pace + 1.60 * st.drive);
    base *= mix(1.0, 0.66, small);
    let c0f = mh_flourish(t, 31.0, base);
    let c1f = mh_flourish(t, 37.0, base * 1.37);
    let c2f = mh_flourish(t, 41.0, base * 1.81);
    let thirdC = 1.0 - smoothstep(0.30, 0.72, small);

    let rad = (0.155 + 0.075 * creatureK) * S * mix(1.0, 1.80, small);
    let bright = (0.85 + 0.75 * creatureK) * (1.0 + 0.95 * live.voice)
                 * mix(1.0, 1.45, small);
    let reach = 0.62 + 0.30 * driftK;

    var glowE = 0.0;
    var glowH = 0.0;
    for (var k = 0; k < 3; k++) {
        let f = select(select(c2f, c1f, (k == 1)), c0f, (k == 0));
        let wk = select(thirdC, 1.0, (k < 2));
        if (f.x <= 0.002 || wk < 0.002) { continue; }
        let fk = f32(k);

        // THE PASSAGE. A line hashed per pass; under drive they all take one
        // heading and the abyss becomes a current.
        let ga = f.z * 6.2831853 + fk * 1.7;
        let dir = normalize(mix(vec3f(cos(ga), 0.40 * sin(ga * 1.6 + fk), sin(ga * 0.8 + 1.3)),
                                 vec3f(0.90, -0.22, 0.37), st.drive * 0.80));
        let side = normalize(cross(dir, vec3f(0.08, 1.0, 0.14)));
        let gp = side * (0.42 * (f.z * 2.0 - 1.0) * (1.0 - 0.7 * st.drive))
                + dir * mix(-reach, reach, smoothstep(0.0, 1.0, f.y));

        let to = gp - b.P;
        let s = dot(to, rd);
        if (s <= 0.0 || s >= L) { continue; }
        let arg = max(dot(to, to) - s * s, 0.0) / max(rad * rad, 1e-6);
        let vis = mh_inside(b.P + rd * s) * exp(-MH_EXT * s);
        // Mostly scatter: a glow in deep water is the water it lights.
        var e = (exp(-arg) * 0.45 + mh_scatter(arg, 0.52)) * vis * f.x * bright * wk;

        glowE += e;
        glowH += e * ((fk - 1.0));
    }

    // NIGHT. The floor is a third of what the quietest luminous hero carries:
    // enough that the far wall exists, not enough to be a colour.
    let medAmt = mix(0.022, 0.014, small) * (1.0 + 0.60 * live.voice);
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 1.9 / S) * medAmt;
        if (st.complete > 0.001) {
            let sr = (length(p) - mix(0.02, 1.0, st.sweep)) / 0.26;
            e += st.complete * 0.42 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    let interior = (acc.x * 3.20 + glowE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.26 * st.settled);
    let hue = (select(0.0, glowH / glowE, glowE > 1e-5)) * spreadK * MH_SPREAD;

    // A COLD THIN EDGE, and THE RIM GOES UP, not down. It is the only thing in
    // the frame during the long dark stretches, and a rim term peaks around a
    // third of its coefficient once the fresnel and the membership have taken
    // their share -- so at 0.92 the silhouette was genuinely almost invisible and
    // the species read as an empty cell rather than as a dark one. 1.70 is the
    // highest in the collection, which is right: this is the hero with the least
    // else.
    //
    // THE CATCHLIGHT COMES DOWN to a third of what the luminous heroes wear. At
    // 0.62 there was a bright point sitting on the shell in every single frame,
    // including the long dark stretches this species exists for -- and a
    // permanent highlight on a body whose subject is rarity does not read as
    // glass, it reads as something stuck.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 1.70 + 0.55 * live.voice, 0.38, 0.11);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * glowE / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
