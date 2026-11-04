// FATHOM. Layered translucent depths: nested shells, seen through each other.
//
// NOT MIST, AND THAT IS THE WHOLE DISTINCTION FROM NEBULA. Nebula's answer to
// depth is a cloud whose near folds silhouette against its own glow -- volume
// without any surface in it. This species goes the other way: three legible
// SURFACES at three radii, each one a thin translucent skin you can see the next
// one through. What the eye gets from a cloud is atmosphere; what it gets from
// nested shells is measurement, a sense of how far in the far one is.
//
// THE SHELLS ARE SOLVED, NOT MARCHED, and that is what makes them legible. Each
// shell's crossings are found by intersecting the interior ray with a sphere,
// which is one quadratic: a ray that enters the body crosses every shell it
// reaches exactly twice.
//
// AND THEY SORT THEMSELVES. The order is known in advance and cannot vary: a ray
// entering from outside meets the biggest shell first, then the middle, then the
// smallest, then the smallest again on the way out, then the middle, then the
// biggest. Outer-in, inner-out. So the accumulation is simply written in that
// sequence and the transmittance is correct with no sorting at all.
//
// GRAZING CROSSINGS GLOW, and this is the effect that sells translucency. The
// material a ray meets crossing a thin shell is its thickness over the cosine of
// the angle to the surface, so a crossing near a shell's own limb passes through
// several times as much skin. Each shell therefore wears a bright rim of its
// own, nested inside the last -- free, because the cosine is a dot product the
// crossing already computed. The floor at 0.26 caps the amplification.
//
// THE FOLDS CATCH LIGHT, and THE PARALLAX IS REAL because each shell turns at a
// different rate: watch any point of the front shell's fold and the pattern
// behind it slides the other way.
//
// LEVEL PUSHES THEM APART -- not brighter, deeper. ACTIVITY QUICKENS THE
// INDEPENDENT ROTATIONS. RESPONDING ALIGNS THEM so three layers sliding
// independently become three travelling together.
//
// SUCCESS IGNITES THEM FROM THE INSIDE OUT, one layer at a time along the sweep.
// An arrival that arrives THROUGH something is what this species has.
//
// SIZE: at 18 pt the third shell crossfades away and the two that remain are
// nearly twice as thick and half as folded.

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

    let layersK = clamp(orb.c0, 0.0, 1.0);   // how far apart the shells sit
    let parallaxK = clamp(orb.c1, 0.0, 1.0);   // how fast they slide past each other
    let murkK = clamp(orb.c2, 0.0, 1.0);   // how absorbing the space between is
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // hue across depth

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 5.3), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 9.0, 9.4);
    let key = mh_key(t);

    // THE RADII. Voice and the gesture push them apart; the knob sets the span.
    let spanK = (1.0 + 0.22 * live.voice + 0.16 * fl.x);
    var R0 = (0.70 + 0.06 * layersK) * spanK * S;
    let R1 = (0.50 - 0.02 * layersK) * spanK * S;
    let R2 = (0.30 - 0.06 * layersK) * spanK * S;
    R0 = min(R0, 0.74);                          // never into mh_inside's fade

    let third = 1.0 - smoothstep(0.28, 0.68, small);
    let thick = (0.062 + 0.035 * layersK) * S * mix(1.0, 1.90, small);
    let foldAmp = (0.055 + 0.055 * parallaxK) * (1.0 + 0.55 * live.voice)
                  * mix(1.0, 0.50, small) * S;

    // Independent rotations, aligned by drive. Each shell's own rate is what the
    // parallax is made of; identical rates would be one shell drawn three times.
    let sp = (1.0 + 0.85 * live.pace + 1.10 * st.drive);
    let a0 = mh_drift(t, 0.085 * sp, 0.45, 1.0);
    let a1 = mix(mh_drift(t, -0.062 * sp, 0.50, 2.0), a0, st.drive * 0.7);
    let a2 = mix(mh_drift(t,  0.108 * sp, 0.40, 3.0), a0, st.drive * 0.7);

    let bq = dot(b.P, rd);
    let PP = dot(b.P, b.P);

    // Per-shell crossing data, filled below and then composited in the fixed
    // outer-in, inner-out order.
    var sN: array<f32, 3>;
    var sF: array<f32, 3>;
    var eN: array<f32, 3>;
    var eF: array<f32, 3>;
    var dN: array<vec3f, 3>;
    var dF: array<vec3f, 3>;
    for (var k = 0; k < 3; k++) {
        sN[k] = -1.0; sF[k] = -1.0; eN[k] = 0.0; eF[k] = 0.0;
        dN[k] = vec3f(0.0, 0.0, 1.0); dF[k] = vec3f(0.0, 0.0, 1.0);
    }

    // THE FOLD HAS TO MOVE THE OUTLINE. Displacing each crossing along the ray is
    // geometrically honest and visually almost nothing: a shell's apparent radius
    // on screen is set by where its limb falls, and the limb is decided by the
    // radius used in the quadratic. Three shells came out as three perfect
    // concentric circles -- a target, not a set of folded surfaces.
    //
    // So the radius is folded per pixel, evaluated in the pixel's own IN-PLANE
    // direction, which is exactly the direction of the shell's limb there. It is
    // an approximation away from the limb and exact at it, which is the right
    // place for the error to be.
    let limbDir = normalize(vec3f(b.P.xy, 0.02) + 1e-5);
    var RK: array<f32, 3>;
    {
        let axA = normalize(vec3f(cos(a0), 0.42, sin(a0)));
        let axB = normalize(vec3f(cos(a1), 0.42, sin(a1)));
        let axC = normalize(vec3f(cos(a2), 0.42, sin(a2)));
        // THE FOLD IS A FRACTION OF ITS OWN SHELL, not an absolute displacement.
        // At a fixed amplitude the same 0.08 that gently creases the outer shell
        // is a quarter of the inner one's radius, and the innermost came out as a
        // lopsided egg. Scaled by R over R0 they all fold by the same proportion.
        RK[0] = R0 + foldAmp * (R0 / max(R0, 1e-3))
                   * (0.62 * sin(2.30 * dot(limbDir, axA) + a0 * 1.7)
                    + 0.38 * sin(3.70 * dot(limbDir, axA.zxy) - a0 * 1.1 + 2.1));
        RK[1] = R1 + foldAmp * (R1 / max(R0, 1e-3))
                   * (0.62 * sin(2.30 * dot(limbDir, axB) + a1 * 1.7)
                    + 0.38 * sin(3.70 * dot(limbDir, axB.zxy) - a1 * 1.1 + 2.1));
        RK[2] = R2 + foldAmp * (R2 / max(R0, 1e-3))
                   * (0.62 * sin(2.30 * dot(limbDir, axC) + a2 * 1.7)
                    + 0.38 * sin(3.70 * dot(limbDir, axC.zxy) - a2 * 1.1 + 2.1));
    }
    var AK: array<f32, 3>; AK[0] = a0; AK[1] = a1; AK[2] = a2;
    // The outer shell is the one the light reaches first, so the three are not
    // equally bright intrinsically -- they fall away inward, and the
    // transmittance dims them again on top of that. Equal weights made the
    // innermost read as a solid ball inside two rings.
    var WK: array<f32, 3>; WK[0] = 1.0; WK[1] = 0.74; WK[2] = 0.52 * third;

    for (var k = 0; k < 3; k++) {
        if (WK[k] < 0.002) { continue; }
        let R = RK[k];
        let disc = bq * bq - PP + R * R;
        if (disc <= 0.0) { continue; }
        let sq = sqrt(disc);
        var ss: array<f32, 2>; ss[0] = -bq - sq; ss[1] = -bq + sq;

        for (var h = 0; h < 2; h++) {
            var s = ss[h];
            if (s <= 0.0 || s >= L) { continue; }
            let pt = b.P + rd * s;
            var dir = normalize(pt + 1e-5);

            // The fold: two low-order modes on the shell's own turning axis.
            var ax = vec3f(cos(AK[k]), 0.42, sin(AK[k]));
            ax = normalize(ax);
            let f = 0.62 * sin(2.30 * dot(dir, ax) + AK[k] * 1.7)
                    + 0.38 * sin(3.70 * dot(dir, ax.zxy) - AK[k] * 1.1 + 2.1);

            let g = dot(dir, rd);

            // GRAZING GLOW. Thickness over the cosine: a crossing near this
            // shell's own limb passes through several times as much skin.
            let graze = thick / max(abs(g), 0.26);
            let lit = 0.40 + 0.60 * clamp(dot(dir, key), 0.0, 1.0);
            var e = graze * (0.42 + 0.58 * (0.5 + 0.5 * f)) * lit * WK[k];

            // SUCCESS travels outward one layer at a time: shell 2 lights first,
            // then 1, then 0, as the sweep passes each one's turn.
            if (st.complete > 0.001) {
                let turn = f32(2 - k) * 0.33;
                let w = 1.0 - smoothstep(0.0, 0.42, abs(st.sweep - turn - 0.16));
                e *= 1.0 + st.complete * (0.5 + 2.4 * w);
            }

            if (h == 0) { sN[k] = s; eN[k] = e; dN[k] = dir; }
            else {  { sF[k] = s; } eF[k] = e; dF[k] = dir; }
        }
    }

    // The murk between the shells, marched: it is a medium, not a surface.
    let medAmt = (0.030 + 0.075 * murkK) * mix(1.0, 0.70, small);
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.0 / S) * medAmt * fade;
        acc.x += e * trans * ds;
        trans *= exp(-(1.80 * e + MH_EXT) * ds);
    }
    let murkE = acc.x * 3.20;

    // THE SHELLS, front to back, in the order geometry guarantees.
    var shellE = 0.0;
    var shellH = 0.0;
    var tr = 1.0;
    let absorb = 1.05 + 1.55 * murkK;
    var order: array<i32, 6>; order[0] = 0; order[1] = 1; order[2] = 2; order[3] = 2; order[4] = 1; order[5] = 0;
    for (var i = 0; i < 6; i++) {
        var k = order[i];
        let nearHit = (i < 3);
        var s = select(sF[k], sN[k], nearHit);
        if (s < 0.0) { continue; }
        var e = (select(eF[k], eN[k], nearHit)) * exp(-MH_EXT * s);
        var dir = select(dF[k], dN[k], nearHit);
        shellE += e * tr;
        // Depth carries the hue: the near faces one way, the far the other, so
        // the layers are told apart by colour as well as by brightness.
        shellH += e * tr * clamp(dir.z, -1.0, 1.0);
        tr *= exp(-absorb * e);
    }

    let interior = (shellE * 4.30 + murkE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.20 * st.settled);
    let hue = (select(0.0, shellH / shellE, shellE > 1e-4)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.78 + 0.35 * live.voice, 0.46, 0.14);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
