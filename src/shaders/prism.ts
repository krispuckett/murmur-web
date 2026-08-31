// PRISM. Light entering the glass and softly splitting inside it.
//
// THE ENTRY POINT IS NOT ARBITRARY, and this is the species' one non-negotiable.
// The shafts begin where the specular highlight is, because that is where the
// picture already says the light is coming from, and a prism whose beams enter
// somewhere else is a prism nobody believes for a second. mh_key is a shared
// function for exactly this reason: the highlight and the entry point read the
// same direction, including its slow drift.
//
// SHAFTS, NEVER RAYS. Each beam is a soft cone rather than a line: a gaussian in
// the perpendicular distance to its axis, whose width GROWS with distance from
// the entry, plus the kit's scatter on the same argument. A beam of constant
// width is a laser; a beam that opens as it travels is a shaft of light in a
// medium.
//
// THE SPLIT IS A FAN in one plane, which is what a prism does. The middle beam
// sits on the anchor hue and the outer two are rotated to either side, so SPREAD
// DOES REAL WORK HERE -- three neighbouring hues separated in space rather than
// mixed, which is the most literal use of the knob in the collection.
//
// LEVEL OPENS THE APERTURE. ACTIVITY RUNS DOWN THEM: cadence puts a travelling
// brightness along the shafts' length, gated by mh_aa.
//
// RESPONDING CONVERGES THEM. The fan closes toward a single strong shaft driving
// through the body -- the exact inverse of the gesture below, which is the point.
//
// THE GESTURE: every nine seconds or so the fan opens wider than it ever
// otherwise does and a bright pulse runs down the shafts to the far side.
//
// SIZE: at 18 pt the third beam crossfades away and the remaining two are nearly
// twice as wide, the travelling shimmer is gone, and the fan opens wider so the
// two are unmistakably two.

export const PRISM = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float beamsK  = clamp(c0, 0.0, 1.0);   // how wide the shafts are
    float splitK  = clamp(c1, 0.0, 1.0);   // the fan's half-angle
    float driftK  = clamp(c2, 0.0, 1.0);   // how much the bundle swings
    float spreadK = clamp(c3, 0.0, 1.0);   // the hues the split separates

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 2.4), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 8.0, 9.1);

    // WHERE THE LIGHT ENTERS: the shared key, on the shell, swinging slowly.
    float sw = mh_drift(t, 0.048 + 0.040 * driftK, 0.52, 4.0);
    vec3 key = mh_key(t);
    vec3 O = normalize(key + (0.06 + 0.10 * driftK) * vec3(sin(sw), cos(sw * 0.83), sin(sw * 0.61))) * 1.03;

    // WHERE THE BUNDLE IS AIMED, and this is the difference between shafts and
    // tadpoles. Pointing it at the centre sends the beams substantially AWAY from
    // the viewer, because the entry is on the front of the sphere; their length
    // then foreshortens to barely more than their width and three shafts render
    // as three blobs. Aiming instead at a point low and slightly toward the
    // viewer sends them across the body from upper left to lower right, almost in
    // the screen plane, so nearly their whole length is visible.
    vec3 axis = normalize(vec3(0.10, 0.62, 0.28) - O);
    // THE FAN MUST OPEN ACROSS THE SCREEN, NOT INTO IT. Taking u1 as the cross of
    // the axis with the view direction puts it in the screen plane by
    // construction, so the fan is always seen side-on and the split is always
    // visible. u2 is then the depth direction, used only for the small wobbles
    // that keep the beams from being coplanar.
    vec3 u1 = normalize(cross(axis, vec3(0.0, 0.0, 1.0)) + vec3(1e-4, 0.0, 0.0));
    vec3 u2 = normalize(cross(axis, u1));

    // THE FAN. Responding closes it; the gesture opens it wider than it ever
    // otherwise goes.
    float div = (0.17 + 0.42 * splitK) * mix(1.0, 1.35, small)
              * (1.0 - 0.62 * st.drive) * (1.0 + 0.55 * fl.x);
    vec3 d0 = normalize(axis - u1 * div + u2 * (0.05 * sin(t * 0.071)));
    vec3 d1 = normalize(axis + u2 * (0.06 * sin(t * 0.043 + 1.1)));
    vec3 d2 = normalize(axis + u1 * div - u2 * (0.05 * sin(t * 0.059 + 2.2)));

    // THE OPENING RATE IS THE WHOLE SPECIES' BUDGET. At 0.155 body units per unit
    // travelled a beam is nearly four tenths wide at the far wall -- three of
    // those plus their scatter is one lit balloon, not a split. At 0.055 a shaft
    // roughly triples in width crossing the body: unmistakably opening, and still
    // three separable things when it arrives.
    float w0 = (0.038 + 0.035 * beamsK) * S * mix(1.0, 1.85, small) * (1.0 + 0.30 * live.voice);
    float wGrow = 0.040 + 0.035 * beamsK;

    float third = 1.0 - smoothstep(0.30, 0.72, small);
    float bright = (0.76 + 0.65 * live.voice) * (1.0 + 0.55 * st.drive);

    // The travelling brightness cadence puts down the shafts, and the gate that
    // retires it when a cycle would be under two pixels.
    float shimGate = mh_aa(6.2831853 * 5.4 / (MH_R * S), size, pixelScale) * (1.0 - small);
    float shimAmt = shimGate * 0.55 * live.pace;

    float medAmt = mix(0.058, 0.030, small);

    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);

    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;

        vec3 v = p - O;
        float vv = dot(v, v);

        // Beam 0.
        float s0 = dot(v, d0);
        float ww0 = w0 + wGrow * max(s0, 0.0);
        float a0 = max(vv - s0 * s0, 0.0) / (ww0 * ww0);
        float al0 = smoothstep(0.12, 0.46, s0) * (1.0 - smoothstep(1.60, 2.35, s0));
        float e0 = (exp(-a0) + mh_scatter(a0, 0.16)) * al0;

        // Beam 1, the middle of the fan and the one on the anchor hue.
        float s1 = dot(v, d1);
        float ww1 = w0 * 1.10 + wGrow * max(s1, 0.0);
        float a1 = max(vv - s1 * s1, 0.0) / (ww1 * ww1);
        float al1 = smoothstep(0.12, 0.46, s1) * (1.0 - smoothstep(1.60, 2.35, s1));
        float e1 = (exp(-a1) + mh_scatter(a1, 0.16)) * al1;

        // Beam 2, the one small mounts give up.
        float e2 = 0.0;
        float s2 = 0.0;
        if (third > 0.002) {
            s2 = dot(v, d2);
            float ww2 = w0 + wGrow * max(s2, 0.0);
            float a2 = max(vv - s2 * s2, 0.0) / (ww2 * ww2);
            float al2 = smoothstep(0.12, 0.46, s2) * (1.0 - smoothstep(1.60, 2.35, s2));
            e2 = (exp(-a2) + mh_scatter(a2, 0.16)) * al2 * third;
        }

        // Cadence runs light down the shafts; the gesture and success send one
        // decisive pulse down all of them together.
        float run = 1.0;
        if (shimAmt > 0.002) {
            run += shimAmt * sin(s1 * 5.4 - t * 2.6);
        }
        float pulse = 0.0;
        if (fl.x > 0.002) {
            float pr = (s1 - fl.y * 2.0) / 0.28;
            pulse += fl.x * 1.05 * exp(-pr * pr);
        }
        if (st.complete > 0.001) {
            float pr = (s1 - st.sweep * 2.1) / 0.26;
            pulse += st.complete * 1.60 * exp(-pr * pr);
        }

        float beams = (e0 + e1 + e2) * bright * run * (1.0 + pulse)
                    * (1.0 + 1.10 * st.complete);

        // The split IS the hue: the outer beams sit either side of the anchor and
        // the middle one on it, weighted by which beam this pixel is in.
        float hueW = (e0 * -1.0 + e2 * 1.0) * bright * run;

        float med = mh_medium(p, t, 2.2 / S) * medAmt;
        float e = (beams * 0.95 + med) * fade;

        acc.x += e * trans * ds;
        acc.y += hueW * 0.95 * fade * trans * ds;
        trans *= exp(-(2.60 * e + MH_EXT) * ds);
    }

    float interior = acc.x * 2.45 * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    float hue = (acc.x > 1e-4 ? acc.y / acc.x : 0.0) * spreadK * MH_SPREAD;

    // The catchlight marks where the light is entering, which is this species'
    // premise -- but it had to come down from 0.95. All three shafts converge at
    // the entry, so the brightest knot in the frame is there anyway; a hot
    // specular on top of it made one blob with legs, and the legs are the species.
    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.80 + 0.35 * live.voice,
                              0.62 + 0.25 * live.voice, 0.15);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (interior + sf.rim * 0.6) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
