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

export const GEODE = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float facetK  = clamp(c0, 0.0, 1.0);   // how hard the faces are cut
    float glimK   = clamp(c1, 0.0, 1.0);   // the edge lines
    float depthK  = clamp(c2, 0.0, 1.0);   // how big the stone is
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 11.7), 0.0, 1.22);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 19.0, 10.2);

    // The stone tumbles at rest and rotates steadily under drive.
    float sp = (1.0 + 0.80 * live.pace + 1.00 * st.drive);
    float ay = mix(mh_drift(t, 0.088 * sp, 0.48, 2.0), t * 0.30 * sp, st.drive * 0.7);
    float ax = mix(0.34 + 0.22 * sin(t * 0.041), 0.30, st.drive * 0.7);

    // THE RAY, IN THE STONE'S FRAME. Rotating the ray in is one transform;
    // rotating the eight planes out would be eight.
    vec3 Pc = mh_spin(b.P, ay, ax);
    vec3 Rc = mh_spin(rd, ay, ax);

    // FOUR AXES, EIGHT PLANES. Off the cardinals so the cut never looks machined,
    // and with unequal offsets either side so the gem is irregular.
    vec3 A0 = normalize(vec3( 0.92,  0.30,  0.25));
    vec3 A1 = normalize(vec3(-0.26,  0.90,  0.35));
    vec3 A2 = normalize(vec3( 0.20, -0.34,  0.92));
    vec3 A3 = normalize(vec3( 0.58, -0.55,  0.60));

    // The stone has to sit INSIDE the glass with room around it. At 0.56 it
    // reached the shell and the containment cut its corners off, which turns a
    // gem into a cropped shape -- and a crystal whose silhouette is decided by
    // something other than its own planes has stopped being a crystal.
    float scale = (0.34 + 0.12 * depthK) * S * mix(1.0, 1.20, small);
    float fourth = 1.0 - smoothstep(0.24, 0.66, small);
    // Offsets: the fourth axis opens out at small size until it stops cutting.
    float o4 = mix(6.0, 1.02, fourth);
    float dp[4];
    float dm[4];
    dp[0] = 1.00 * scale; dm[0] = 0.86 * scale;
    dp[1] = 0.92 * scale; dm[1] = 1.04 * scale;
    dp[2] = 0.98 * scale; dm[2] = 0.88 * scale;
    dp[3] = o4 * scale;   dm[3] = o4 * 0.94 * scale;

    // THE SLAB TEST. Entry is the last plane in, exit the first plane out.
    float tIn = -1e9, tOut = 1e9, tIn2 = -1e9;
    vec3 fN = vec3(0.0, 0.0, 1.0), fN2 = vec3(0.0, 0.0, 1.0);
    for (int k = 0; k < 4; k++) {
        vec3 A = (k == 0) ? A0 : (k == 1) ? A1 : (k == 2) ? A2 : A3;
        float na = dot(A, Rc);
        float pa = dot(A, Pc);
        if (abs(na) < 1e-5) {
            if (pa > dp[k] || pa < -dm[k]) { tIn = 1e9; tOut = -1e9; }
            continue;
        }
        float t1 = (dp[k] - pa) / na;
        float t2 = (-dm[k] - pa) / na;
        float tn = min(t1, t2), tf = max(t1, t2);
        // Which side of the slab the ray entered through.
        vec3 nIn = (t1 < t2) ? A : -A;
        if (tn > tIn) { tIn2 = tIn; fN2 = fN; tIn = tn; fN = nIn; }
        else if (tn > tIn2) { tIn2 = tn; fN2 = nIn; }
        tOut = min(tOut, tf);
    }

    float crystalE = 0.0, crystalH = 0.0;
    float sEnter = max(tIn, 0.0);
    float chord = min(tOut, L) - sEnter;
    if (chord > 0.0 && sEnter < L) {
        // THE EDGE. Two planes nearly equally last means the ray is arriving at
        // an edge, so the shading normal blends across a narrow band. Soft
        // transition, hard geometry.
        float soft = (0.10 - 0.055 * facetK) * scale;
        float eMix = exp(-max(tIn - tIn2, 0.0) / max(soft, 1e-4));
        vec3 nrm = normalize(mix(fN, fN2, 0.5 * eMix) + 1e-5);

        vec3 keyF = mh_spin(mh_key(t), ay, ax);
        float sharp = 1.4 + 2.6 * facetK - 1.0 * live.voice;
        float face = pow(clamp(dot(nrm, keyF), 0.0, 1.0), max(sharp, 0.7));
        float lit = 0.10 + 1.25 * face;

        if (fl.x > 0.002) lit += fl.x * 1.70 * pow(clamp(dot(nrm, normalize(A0 + A2)), 0.0, 1.0), 3.0);
        if (st.complete > 0.001) lit += st.complete * 0.70;

        // The silhouette softens by itself: the chord vanishes at every edge of
        // the outline, so the stone fades where it is thin.
        float body = smoothstep(0.0, 0.34 * scale, chord);
        float vis = mh_inside(b.P + rd * (sEnter + chord * 0.4)) * exp(-MH_EXT * sEnter);

        // A bright line where two faces meet.
        float edge = glimK * (1.0 - small) * 0.85 * eMix * (1.0 - eMix * 0.4);

        crystalE = (lit * body + edge * body) * vis;
        // Faces take hue by which way they point, so neighbouring faces of the
        // stone are neighbouring hues.
        crystalH = crystalE * clamp(nrm.x * 0.7 + nrm.y * 0.5, -1.0, 1.0);
    }

    float medAmt = mix(0.048, 0.028, small);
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

    float interior = (acc.x * 3.20 + crystalE * 0.92) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    float hue = (crystalE > 1e-5 ? crystalH / crystalE : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.74 + 0.32 * live.voice, 0.62, 0.14);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (crystalE * 0.92) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
