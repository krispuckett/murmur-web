// GEODE. A cut crystal inside the glass, catching light face by face.
//
// A FACET IS A PLANE, AND THE FIRST BUILD'S WASN'T. It partitioned the volume by
// which of six DIRECTIONS a point was most aligned with, which is a defensible
// way to divide a sphere and a hopeless way to draw a crystal: the partition was
// then integrated along the view ray, and integrating a hard-edged structure
// through five samples averages exactly the angularity that was the point.
//
// SO THE CRYSTAL IS A REAL CONVEX SOLID, INTERSECTED. Four axes make eight
// planes -- a slab per axis, with different offsets on the two sides so the
// solid is an irregular gem rather than a symmetric octahedron -- and the ray is
// tested against them by the slab method: the entry is the LAST plane the ray
// crosses going in, the exit is the FIRST it crosses coming out, and the solid
// is hit when the entry precedes the exit. Eight divides, exact, and it gives
// what the direction partition could not: real straight edges meeting at the
// angles the plane offsets actually imply.
//
// AND THE ENTRY PLANE IS THE FACE YOU ARE LOOKING AT, which is the whole
// species. Its normal shades it against the key, so as the solid turns, faces
// come up bright one at a time and roll away into near-darkness. Nothing
// animates this; the rotation does all of it.
//
// SOFT-EDGED WITHOUT BEING BLURRED, and the two are not the same thing. The
// silhouette softens for free: the chord through the solid goes to zero at every
// edge of the silhouette. The interior edges soften from the runner-up: when two
// entry planes are nearly equally last, the ray is arriving at an edge, so the
// shading normal blends between the two faces over a narrow band. Both are soft
// transitions across HARD geometry, which is what a blur cannot imitate.
//
// LEVEL OPENS THE STONE: voice widens each face's response to the key, so more
// faces are lit at once. ACTIVITY TURNS IT. RESPONDING settles the tumble into
// one steady rotation.
//
// SIZE: at 18 pt the fourth axis retires, leaving a six-faced solid whose faces
// are half again as large, and the edge lines switch off.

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

    let facetK = clamp(orb.c0, 0.0, 1.0);   // how hard the faces are cut
    let glimK = clamp(orb.c1, 0.0, 1.0);   // the edge lines
    let depthK = clamp(orb.c2, 0.0, 1.0);   // how big the stone is
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 11.7), 0.0, 1.22);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 19.0, 10.2);

    // The stone tumbles at rest and rotates steadily under drive.
    let sp = (1.0 + 0.80 * live.pace + 1.00 * st.drive);
    let ay = mix(mh_drift(t, 0.088 * sp, 0.48, 2.0), t * 0.30 * sp, st.drive * 0.7);
    let ax = mix(0.34 + 0.22 * sin(t * 0.041), 0.30, st.drive * 0.7);

    // THE RAY, IN THE STONE'S FRAME. Rotating the ray in is one transform;
    // rotating the eight planes out would be eight.
    let Pc = mh_spin(b.P, ay, ax);
    let Rc = mh_spin(rd, ay, ax);

    // FOUR AXES, EIGHT PLANES. Off the cardinals so the cut never looks machined,
    // and with unequal offsets either side so the gem is irregular.
    let A0 = normalize(vec3f( 0.92,  0.30,  0.25));
    let A1 = normalize(vec3f(-0.26,  0.90,  0.35));
    let A2 = normalize(vec3f( 0.20, -0.34,  0.92));
    let A3 = normalize(vec3f( 0.58, -0.55,  0.60));

    // The stone has to sit INSIDE the glass with room around it. At 0.56 it
    // reached the shell and the containment cut its corners off, which turns a
    // gem into a cropped shape -- and a crystal whose silhouette is decided by
    // something other than its own planes has stopped being a crystal.
    let scale = (0.34 + 0.12 * depthK) * S * mix(1.0, 1.20, small);
    let fourth = 1.0 - smoothstep(0.24, 0.66, small);
    // Offsets: the fourth axis opens out at small size until it stops cutting.
    let o4 = mix(6.0, 1.02, fourth);
    var dp: array<f32, 4>;
    var dm: array<f32, 4>;
    dp[0] = 1.00 * scale; dm[0] = 0.86 * scale;
    dp[1] = 0.92 * scale; dm[1] = 1.04 * scale;
    dp[2] = 0.98 * scale; dm[2] = 0.88 * scale;
    dp[3] = o4 * scale;   dm[3] = o4 * 0.94 * scale;

    // THE SLAB TEST. Entry is the last plane in, exit the first plane out.
    var tIn = -1e9;
    var tOut = 1e9;
    var tIn2 = -1e9;
    var fN = vec3f(0.0, 0.0, 1.0);
    var fN2 = vec3f(0.0, 0.0, 1.0);
    for (var k = 0; k < 4; k++) {
        let A = select(select(select(A3, A2, (k == 2)), A1, (k == 1)), A0, (k == 0));
        let na = dot(A, Rc);
        let pa = dot(A, Pc);
        if (abs(na) < 1e-5) {
            if (pa > dp[k] || pa < -dm[k]) { tIn = 1e9; tOut = -1e9; }
            continue;
        }
        let t1 = (dp[k] - pa) / na;
        let t2 = (-dm[k] - pa) / na;
        let tn = min(t1, t2);
        let tf = max(t1, t2);
        // Which side of the slab the ray entered through.
        let nIn = select(-A, A, (t1 < t2));
        if (tn > tIn) { tIn2 = tIn; fN2 = fN; tIn = tn; fN = nIn; }
        else if (tn > tIn2) { tIn2 = tn; fN2 = nIn; }
        tOut = min(tOut, tf);
    }

    var crystalE = 0.0;
    var crystalH = 0.0;
    let sEnter = max(tIn, 0.0);
    let chord = min(tOut, L) - sEnter;
    if (chord > 0.0 && sEnter < L) {
        // THE EDGE. Two planes nearly equally last means the ray is arriving at
        // an edge, so the shading normal blends across a narrow band. Soft
        // transition, hard geometry.
        let soft = (0.10 - 0.055 * facetK) * scale;
        let eMix = exp(-max(tIn - tIn2, 0.0) / max(soft, 1e-4));
        let nrm = normalize(mix(fN, fN2, 0.5 * eMix) + 1e-5);

        let keyF = mh_spin(mh_key(t), ay, ax);
        let sharp = 1.4 + 2.6 * facetK - 1.0 * live.voice;
        let face = pow(clamp(dot(nrm, keyF), 0.0, 1.0), max(sharp, 0.7));
        var lit = 0.10 + 1.25 * face;

        if (fl.x > 0.002) { lit += fl.x * 1.70 * pow(clamp(dot(nrm, normalize(A0 + A2)), 0.0, 1.0), 3.0); }
        if (st.complete > 0.001) { lit += st.complete * 0.70; }

        // The silhouette softens by itself: the chord vanishes at every edge of
        // the outline, so the stone fades where it is thin.
        let body = smoothstep(0.0, 0.34 * scale, chord);
        let vis = mh_inside(b.P + rd * (sEnter + chord * 0.4)) * exp(-MH_EXT * sEnter);

        // A bright line where two faces meet.
        let edge = glimK * (1.0 - small) * 0.85 * eMix * (1.0 - eMix * 0.4);

        crystalE = (lit * body + edge * body) * vis;
        // Faces take hue by which way they point, so neighbouring faces of the
        // stone are neighbouring hues.
        crystalH = crystalE * clamp(nrm.x * 0.7 + nrm.y * 0.5, -1.0, 1.0);
    }

    let medAmt = mix(0.048, 0.028, small);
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

    let interior = (acc.x * 3.20 + crystalE * 0.92) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, crystalH / crystalE, crystalE > 1e-5)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.74 + 0.32 * live.voice, 0.62, 0.14);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (crystalE * 0.92) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
