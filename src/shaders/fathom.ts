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

export const FATHOM = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float layersK   = clamp(c0, 0.0, 1.0);   // how far apart the shells sit
    float parallaxK = clamp(c1, 0.0, 1.0);   // how fast they slide past each other
    float murkK     = clamp(c2, 0.0, 1.0);   // how absorbing the space between is
    float spreadK   = clamp(c3, 0.0, 1.0);   // hue across depth

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 5.3), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 9.0, 9.4);
    vec3 key = mh_key(t);

    // THE RADII. Voice and the gesture push them apart; the knob sets the span.
    float spanK = (1.0 + 0.22 * live.voice + 0.16 * fl.x);
    float R0 = (0.70 + 0.06 * layersK) * spanK * S;
    float R1 = (0.50 - 0.02 * layersK) * spanK * S;
    float R2 = (0.30 - 0.06 * layersK) * spanK * S;
    R0 = min(R0, 0.74);                          // never into mh_inside's fade

    float third = 1.0 - smoothstep(0.28, 0.68, small);
    float thick = (0.062 + 0.035 * layersK) * S * mix(1.0, 1.90, small);
    float foldAmp = (0.055 + 0.055 * parallaxK) * (1.0 + 0.55 * live.voice)
                  * mix(1.0, 0.50, small) * S;

    // Independent rotations, aligned by drive. Each shell's own rate is what the
    // parallax is made of; identical rates would be one shell drawn three times.
    float sp = (1.0 + 0.85 * live.pace + 1.10 * st.drive);
    float a0 = mh_drift(t, 0.085 * sp, 0.45, 1.0);
    float a1 = mix(mh_drift(t, -0.062 * sp, 0.50, 2.0), a0, st.drive * 0.7);
    float a2 = mix(mh_drift(t,  0.108 * sp, 0.40, 3.0), a0, st.drive * 0.7);

    float bq = dot(b.P, rd);
    float PP = dot(b.P, b.P);

    // Per-shell crossing data, filled below and then composited in the fixed
    // outer-in, inner-out order.
    float sN[3];
    float sF[3];
    float eN[3];
    float eF[3];
    vec3 dN[3];
    vec3 dF[3];
    for (int k = 0; k < 3; k++) {
        sN[k] = -1.0; sF[k] = -1.0; eN[k] = 0.0; eF[k] = 0.0;
        dN[k] = vec3(0.0, 0.0, 1.0); dF[k] = vec3(0.0, 0.0, 1.0);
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
    vec3 limbDir = normalize(vec3(b.P.xy, 0.02) + 1e-5);
    float RK[3];
    {
        vec3 axA = normalize(vec3(cos(a0), 0.42, sin(a0)));
        vec3 axB = normalize(vec3(cos(a1), 0.42, sin(a1)));
        vec3 axC = normalize(vec3(cos(a2), 0.42, sin(a2)));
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
    float AK[3]; AK[0] = a0; AK[1] = a1; AK[2] = a2;
    // The outer shell is the one the light reaches first, so the three are not
    // equally bright intrinsically -- they fall away inward, and the
    // transmittance dims them again on top of that. Equal weights made the
    // innermost read as a solid ball inside two rings.
    float WK[3]; WK[0] = 1.0; WK[1] = 0.74; WK[2] = 0.52 * third;

    for (int k = 0; k < 3; k++) {
        if (WK[k] < 0.002) continue;
        float R = RK[k];
        float disc = bq * bq - PP + R * R;
        if (disc <= 0.0) continue;
        float sq = sqrt(disc);
        float ss[2]; ss[0] = -bq - sq; ss[1] = -bq + sq;

        for (int h = 0; h < 2; h++) {
            float s = ss[h];
            if (s <= 0.0 || s >= L) continue;
            vec3 pt = b.P + rd * s;
            vec3 dir = normalize(pt + 1e-5);

            // The fold: two low-order modes on the shell's own turning axis.
            vec3 ax = vec3(cos(AK[k]), 0.42, sin(AK[k]));
            ax = normalize(ax);
            float f = 0.62 * sin(2.30 * dot(dir, ax) + AK[k] * 1.7)
                    + 0.38 * sin(3.70 * dot(dir, ax.zxy) - AK[k] * 1.1 + 2.1);

            float g = dot(dir, rd);

            // GRAZING GLOW. Thickness over the cosine: a crossing near this
            // shell's own limb passes through several times as much skin.
            float graze = thick / max(abs(g), 0.26);
            float lit = 0.40 + 0.60 * clamp(dot(dir, key), 0.0, 1.0);
            float e = graze * (0.42 + 0.58 * (0.5 + 0.5 * f)) * lit * WK[k];

            // SUCCESS travels outward one layer at a time: shell 2 lights first,
            // then 1, then 0, as the sweep passes each one's turn.
            if (st.complete > 0.001) {
                float turn = float(2 - k) * 0.33;
                float w = 1.0 - smoothstep(0.0, 0.42, abs(st.sweep - turn - 0.16));
                e *= 1.0 + st.complete * (0.5 + 2.4 * w);
            }

            if (h == 0) { sN[k] = s; eN[k] = e; dN[k] = dir; }
            else        { sF[k] = s; eF[k] = e; dF[k] = dir; }
        }
    }

    // The murk between the shells, marched: it is a medium, not a surface.
    float medAmt = (0.030 + 0.075 * murkK) * mix(1.0, 0.70, small);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 2.0 / S) * medAmt * fade;
        acc.x += e * trans * ds;
        trans *= exp(-(1.80 * e + MH_EXT) * ds);
    }
    float murkE = acc.x * 3.20;

    // THE SHELLS, front to back, in the order geometry guarantees.
    float shellE = 0.0, shellH = 0.0;
    float tr = 1.0;
    float absorb = 1.05 + 1.55 * murkK;
    int order[6]; order[0] = 0; order[1] = 1; order[2] = 2; order[3] = 2; order[4] = 1; order[5] = 0;
    for (int i = 0; i < 6; i++) {
        int k = order[i];
        bool nearHit = (i < 3);
        float s = nearHit ? sN[k] : sF[k];
        if (s < 0.0) continue;
        float e = (nearHit ? eN[k] : eF[k]) * exp(-MH_EXT * s);
        vec3 dir = nearHit ? dN[k] : dF[k];
        shellE += e * tr;
        // Depth carries the hue: the near faces one way, the far the other, so
        // the layers are told apart by colour as well as by brightness.
        shellH += e * tr * clamp(dir.z, -1.0, 1.0);
        tr *= exp(-absorb * e);
    }

    float interior = (shellE * 4.30 + murkE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.20 * st.settled);
    float hue = (shellE > 1e-4 ? shellH / shellE : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.78 + 0.35 * live.voice, 0.46, 0.14);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
