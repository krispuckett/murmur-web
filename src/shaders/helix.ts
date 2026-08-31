// HELIX. Two strands winding a vertical axis: the double helix.
//
// THE GESTALT TEST IS THE SPEC -- somebody says "DNA" inside three seconds or
// the species has failed -- and the first build failed it by being a cousin of
// flux: broad soft strands on a leaning axis read as crossing horizontal
// streaks. Three things were wrong and all three are structural.
//
// THE AXIS IS VERTICAL AND STAYS VERTICAL. A lean of twenty degrees is enough to
// destroy the read: a helix is legible only against a clear upright, and once
// the upright tips the crossings stop looking like crossings and start looking
// like a weave. The yaw is kept -- rotating about the vertical turns the pair
// toward and away from the viewer without disturbing the upright -- and the tilt
// is down to about six degrees, enough that it is not a diagram.
//
// THE CROSSING RHYTHM IS COUNTED, not left to fall out. A double helix seen
// side-on crosses twice per turn, so turns is set to put about one and three
// quarter turns inside the visible height: three or four crossings, which is the
// count the eye reads as a helix rather than as a spring.
//
// THE STRANDS ARE THREADS, and getting there meant giving up the atan2. The
// distance to the strand is measured IN THE HORIZONTAL PLANE AT THE SAMPLE'S OWN
// HEIGHT: at height y the strand is one point in that plane, so the distance is
// a subtract. That costs one sincos where the angular form cost an inverse
// tangent, which is what makes twenty steps affordable -- and twenty steps is
// what lets the strand be 0.062 wide instead of 0.11.
//
// AND THEY TAPER LIKE ARC'S: width and brightness fall together on one profile
// in height, so the pair emerges from the glass and returns to it rather than
// being cut off by the shell.
//
// EVERYTHING ELSE GETS OUT OF THE WAY. The medium runs at a third of what the
// other luminous heroes carry and the rim at three quarters, because this is a
// species whose whole content is two thin lines.
//
// SIZE: at 18 pt the turns halve to about one and the strands thicken by 90 per
// cent. What survives is two threads crossing once, which is still unmistakably
// the figure.

export const HELIX = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float turnsK  = clamp(c0, 0.0, 1.0);
    float riseK   = clamp(c1, 0.0, 1.0);
    float glowK   = clamp(c2, 0.0, 1.0);
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 10.4), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 17.0, 9.3);

    // THE UPRIGHT. Yaw turns the pair to face you; the tilt is a whisper.
    float ay = mh_drift(t, 0.055, 0.50, 2.0);
    float ax = 0.06 + 0.05 * sin(t * 0.031);

    // About one and three quarter turns across the visible height at the
    // default: three or four crossings.
    float turns = (1.75 + 1.10 * turnsK) * mix(1.0, 0.50, small)
                * (1.0 + 0.35 * st.drive + 0.20 * fl.x);
    float climb = mh_drift(t, (0.20 + 0.30 * riseK) * mix(1.0, 0.70, small), 0.44, 5.0)
                * (1.0 + 0.75 * live.pace + 0.85 * st.drive);
    float r0 = (0.42 + 0.10 * turnsK) * S * (1.0 - 0.14 * st.drive - 0.10 * fl.x);
    float w = (0.062 + 0.022 * glowK) * S * mix(1.0, 1.90, small)
            * (1.0 + 0.25 * live.voice);
    float bright = (0.80 + 0.65 * glowK) * (1.0 + 0.80 * live.voice);

    // TWENTY STEPS, and they are cheap: one sincos each, no noise, no atan.
    // PORT: scaled by rendered size like MH_TAPS, and floored well above zero
    // rather than switched off, because this is the one hero whose figure lives
    // in the march. Dropping it to nothing leaves an empty bead.
    int TAPS = u_tapsHi;
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(TAPS);

    for (int i = 0; i < TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;

        vec3 q = mh_spin(p, ay, ax) / S;

        // THE SPINDLE, in height: width and brightness fall together, so each
        // strand is a stroke laid down with pressure in the middle.
        float u = clamp(abs(q.y) / 0.88, 0.0, 1.0);
        float prof = pow(max(1.0 - u * u, 0.0), 0.80);
        if (prof <= 0.002) continue;
        float wl = w * (0.30 + 0.70 * prof);

        // Where the two strands are at this height, as two points in the
        // horizontal plane. One sincos serves both: the second is the negation.
        float phi = turns * q.y * 3.14159265 + climb;
        float cp = cos(phi), sp = sin(phi);
        vec2 c0p = vec2(r0 * cp, r0 * sp);

        vec2 d0v = q.xz - c0p;
        vec2 d1v = q.xz + c0p;
        float a0 = dot(d0v, d0v) / (wl * wl);
        float a1 = dot(d1v, d1v) / (wl * wl);

        float lift = 1.0;
        if (st.complete > 0.001) {
            float sr = (q.y - mix(-1.0, 1.0, st.sweep)) / 0.26;
            lift += st.complete * (0.35 + 2.10 * exp(-sr * sr));
        }

        float e0 = (exp(-a0) + mh_scatter(a0, 0.16)) * prof;
        float e1 = (exp(-a1) + mh_scatter(a1, 0.16)) * prof;
        float strands = (e0 + e1) * bright * lift;
        float hueW = (e1 - e0) * bright * lift;

        float e = strands * 0.80 * fade;
        acc.x += e * trans * ds;
        acc.y += hueW * 0.80 * fade * trans * ds;
        trans *= exp(-(3.00 * e + MH_EXT) * ds);
    }

    // The medium, at a third of the family's usual: nothing may compete with two
    // thin lines.
    float medAmt = mix(0.020, 0.012, small);
    float medE = 0.0;
    float mtrans = 1.0;
    float mds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * mds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 2.1 / S) * medAmt;
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }
    acc.x += medE;

    float interior = acc.x * 5.60 * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    float hue = (acc.x > 1e-4 ? acc.y / acc.x : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.60 + 0.28 * live.voice, 0.38, 0.12);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
