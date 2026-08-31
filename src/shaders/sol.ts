// SOL. A miniature sun: one composed core, and prominences as calligraphy.
//
// THE CORE IS THE MASS AND THE PROMINENCES ARE THE LINE. Both are solved rather
// than sampled, and they are solved differently because they are different kinds
// of thing.
//
// THE CORE IS A PERFECT DISC, and it costs one square root. The photosphere is a
// sphere centred at the origin, so the only thing a view ray needs to know is
// its own perpendicular distance to that origin -- and a disc thresholded on
// that distance is exactly, analytically round from every angle, at every frame,
// with no sampling in it anywhere.
//
// THE PROMINENCES ARE THIN ARCS THAT LIFT AND FALL. Each is rooted at two points
// on the core's limb and arches out between them. They are integrated the way
// arc's filament is: sample the CURVE for the point nearest the ray, refine it
// with a parabola, and use the closed form for a gaussian tube crossed at an
// angle. That is what makes them thin. A marched prominence has to be wide
// enough for the march to find it, which is how the first build's became lobes.
//
// ONE OR TWO AT A TIME. Three prominences on periods of 13, 17 and 21 seconds,
// each spending most of its cycle flat against the surface, so the sun is never
// symmetric and never crowded. The lift is sin-squared, flat at both ends.
//
// AND THE CORE OCCLUDES THEM. A prominence whose nearest point lies behind the
// core's front surface, within the disc, is hidden -- which is the cue that makes
// the core read as a solid body rather than as a bright patch.
//
// THE KNEE STILL DOES THE HEAVY WORK. The photosphere runs well above the rail's
// top and the tongues an eighth of it; under a clamp the core would be a flat
// white plate and the prominences would be the only picture.
//
// LEVEL LIFTS THE TONGUES and brightens the core. ACTIVITY quickens the
// granulation crawling across the photosphere -- read in the volume, never on
// the direction, because direction is undefined at the centre and sampling it
// there grew a starburst out of the core. RESPONDING biases every tongue toward
// one heading.
//
// SIZE: at 18 pt one prominence retires, the survivors thicken by two thirds,
// the granulation switches off and the core grows.

export const SOL = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float coronaK = clamp(c0, 0.0, 1.0);
    float promK   = clamp(c1, 0.0, 1.0);
    float simmerK = clamp(c2, 0.0, 1.0);
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.022 + 0.008 * mh_breath(t, 12.9), 0.0, 1.24);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 23.0, 12.4);

    // The core breathes a couple of per cent and nothing else moves it.
    float Rs = (0.30 + 0.09 * coronaK) * S * mix(1.0, 1.42, small)
             * (1.0 + 0.030 * (mh_breath(t, 2.7) - 0.5) * 2.0 + 0.035 * live.voice);

    // THE RAY'S PERPENDICULAR DISTANCE TO THE CENTRE: the whole core, in three
    // lines and one square root.
    float bq = dot(b.P, rd);
    float perp2 = max(dot(b.P, b.P) - bq * bq, 0.0);
    float perp = sqrt(perp2);
    float disc = smoothstep(Rs * 1.04, Rs * 0.86, perp);
    float sFront = -bq - sqrt(max(Rs * Rs - perp2, 0.0));

    float simGate = mh_aa(6.2831853 * 8.5 / (MH_R * S), size, pixelScale) * (1.0 - small);
    float simAmt = simGate * (0.30 + 0.55 * simmerK) * (0.55 + 0.65 * live.pace);
    float gran = 1.0;
    if (simAmt > 0.002 && disc > 0.002) {
        vec3 sp3 = b.P + rd * max(sFront, 0.0);
        // Weighted to the INTERIOR of the disc. Granulation applied across the
        // limb modulates the very threshold that makes the core round, and the
        // photosphere grew notches in its outline -- which on the one hero whose
        // brief is a composed circular core is the worst place to lose it.
        gran += simAmt * 0.32 * smoothstep(0.55, 1.0, disc)
              * mh_noise3(sp3 * (8.5 / S)
                        + vec3(0.0, 0.0, t * (0.35 + 0.75 * live.pace)));
    }
    float coreBright = (1.20 + 0.45 * coronaK) * (1.0 + 0.55 * live.voice)
                     * (1.0 + 0.55 * st.complete);
    float coreE = disc * gran * coreBright;

    // The corona: a clean radially symmetric falloff off the limb.
    float coronaW = (0.16 + 0.15 * coronaK) * S * (1.0 + 0.25 * live.voice);
    float coronaE = exp(-max(perp - Rs, 0.0) / max(coronaW, 1e-3))
                  * (1.0 - disc * 0.60) * (0.42 + 0.30 * coronaK);

    // THE PROMINENCES, solved the way arc's filament is.
    float pairB = 1.0 - smoothstep(0.28, 0.70, small);
    float promW = (0.034 + 0.017 * promK) * S * mix(1.0, 1.75, small);
    float promE = 0.0;
    const float SQRTPI = 1.7724539;

    for (int k = 0; k < 3; k++) {
        float wk = (k < 2) ? 1.0 : pairB;
        if (wk < 0.002) continue;
        float fk = float(k);

        float per = 13.0 + 4.0 * fk;
        float sn = sin(6.2831853 * t / per + fk * 2.13);
        float lift = sn * sn;
        if (fl.x > 0.002 && k == int(fl.z * 2.999)) lift = max(lift, fl.x);
        lift = mix(lift, 1.0, st.complete * 0.85);
        if (lift < 0.02) continue;

        // Where it is rooted, and which way it sweeps.
        float a1 = t * (0.048 + 0.011 * fk) + fk * 1.9;
        float a2 = t * (0.037 + 0.009 * fk) + fk * 3.1;
        vec3 dir = normalize(vec3(cos(a1) * cos(a2), sin(a2), sin(a1) * cos(a2)));
        dir = normalize(mix(dir, normalize(vec3(0.86, -0.32, 0.39)), st.drive * 0.70));
        vec3 tang = normalize(cross(dir, vec3(0.13, 0.97, 0.21)) + 1e-4);
        float hk = (0.24 + 0.28 * promK) * S * lift * (1.0 + 0.45 * live.voice);
        // A wider sweep along the limb, so a tongue travels a visible ARC of the
        // surface before it falls back. At 0.55 they left radially and read as
        // antennae; a prominence is a loop rooted at two feet, not a spike.
        float swp = 0.85 + 0.30 * promK;

        // The curve: swept along the limb by +/- swp and lifted radially by a
        // parabola that is exactly zero at both feet.
        float bestG = 1e9, bestU = 0.0, bestS = 0.0;
        for (int i = 0; i < 9; i++) {
            float u = -1.0 + 2.0 * (float(i) / 8.0);
            float an = swp * u;
            vec3 C = (Rs + hk * (1.0 - u * u)) * (cos(an) * dir + sin(an) * tang);
            vec3 D = C - b.P;
            float sc = dot(D, rd);
            float g = dot(D, D) - sc * sc;
            if (g < bestG) { bestG = g; bestU = u; bestS = sc; }
        }
        if (bestS <= 0.0 || bestS >= L) continue;

        // One parabolic refinement, on the same sampled function.
        float du = 2.0 / 8.0;
        float gm = 0.0, gp = 0.0;
        for (int i = 0; i < 2; i++) {
            float u = clamp(bestU + (i == 0 ? -du : du), -1.0, 1.0);
            float an = swp * u;
            vec3 C = (Rs + hk * (1.0 - u * u)) * (cos(an) * dir + sin(an) * tang);
            vec3 D = C - b.P;
            float sc = dot(D, rd);
            float g = dot(D, D) - sc * sc;
            if (i == 0) gm = g; else gp = g;
        }
        float den = gm - 2.0 * bestG + gp;
        float off = (abs(den) > 1e-7) ? clamp(0.5 * (gm - gp) / den, -1.0, 1.0) : 0.0;
        float uu = clamp(bestU + off * du, -1.0, 1.0);
        float an = swp * uu;
        vec3 C = (Rs + hk * (1.0 - uu * uu)) * (cos(an) * dir + sin(an) * tang);
        vec3 D = C - b.P;
        float sc = dot(D, rd);
        float pp = max(dot(D, D) - sc * sc, 0.0);
        if (sc <= 0.0 || sc >= L) continue;

        // The spindle: thinner and dimmer toward each foot, so a tongue tapers
        // into the surface instead of ending on it.
        float prof = pow(max(1.0 - uu * uu * 0.85, 0.0), 0.70);
        float wl = promW * (0.42 + 0.58 * prof);

        // The tangent of the curve, for the grazing term.
        vec3 T = normalize(cross(dir, tang) * 0.0
                         + (-sin(an) * dir + cos(an) * tang) * (Rs + hk * (1.0 - uu * uu))
                         - 2.0 * hk * uu * (cos(an) * dir + sin(an) * tang) + 1e-5);
        float sinA = max(length(cross(rd, T)), 0.55);

        // THE CORE OCCLUDES. A tongue behind the front surface, inside the disc,
        // is behind the star.
        float hidden = (sc > sFront) ? disc : 0.0;

        float vis = mh_inside(b.P + rd * sc) * exp(-MH_EXT * sc) * (1.0 - 0.94 * hidden);
        float core = (wl * SQRTPI / sinA) * exp(-pp / (wl * wl));
        float halo = 0.10 * ((wl * 3.19) * SQRTPI / sinA) * exp(-pp / (wl * wl * 10.2));
        promE += (core + halo) * prof * lift * vis * wk;
    }

    float medAmt = mix(0.030, 0.018, small);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 2.0 / S) * medAmt;
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    // THE PROMINENCE GAIN IS SMALL, NOT THE 26 A MARCHED HERO WOULD WANT. A
    // closed-form line integral returns a length -- w times root pi over the
    // crossing angle -- where a march returns a sum of samples times a step, and
    // the two are nowhere near the same scale. Carrying a marched hero's gain
    // across put every tongue five times over the rail's top, which is why they
    // drew as white slabs instead of as line work.
    float interior = (acc.x * 3.00 + coreE + coronaE + promE * 6.60)
                   * b.m * mh_transmit(b.fres) * (1.0 + 0.20 * st.settled);
    // Hue runs outward: the core on the anchor, the corona and the tongues
    // walking to the neighbour.
    float outer = coronaE + promE * 6.60;
    float hue = (interior > 1e-4 ? outer / max(coreE + outer, 1e-4) : 0.0)
              * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.70 + 0.32 * live.voice, 0.52, 0.16);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * interior / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
