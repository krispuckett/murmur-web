// FLUX. An aurora streaming inside the glass.
//
// THE ONE HERO ALLOWED A BROAD FLOWING FIELD, and it needs the permission
// because an aurora is not an object. Everything else in this collection is
// something IN the glass; this is the only one whose interior is a field with a
// direction: curtains hanging vertically, bending as they stream sideways.
//
// A CURTAIN IS A VERTICAL SHEET WHOSE POSITION WANDERS WITH HEIGHT AND DEPTH,
// which is one line: the sheet sits at x equal to a sum of two slow waves read
// in y and z, and the density is a gaussian in the distance from it. Two
// incommensurate waves rather than one, because a single wave is a corrugation
// and reads as machined. Three curtains at three offsets with three phases give
// the stacked, overlapping look that makes an aurora read as a curtain rather
// than as a stripe.
//
// AURORAE ARE BRIGHT AT THE BOTTOM AND FADE UPWARD, and getting that one
// profile right is most of what makes this read as an aurora rather than as a
// vertical smear. The lower edge is where the atmosphere is dense enough to
// glow hard; above it the light thins out over several times that height. So
// the vertical term is a sharp rise at the foot and a long exponential decay
// above it, asymmetric on purpose -- a symmetric profile reads as a band of
// light and not as a curtain hanging.
//
// THE STRIATION is the fine vertical structure real curtains have, gated by
// mh_aa so it retires itself the moment a cycle would be under two pixels. It
// is the thing that makes the large mount worth watching and the first thing
// the small mount gives up.
//
// LEVEL RAISES THE CURTAINS: a louder room gets a taller display. ACTIVITY
// QUICKENS THE STREAMING, so cadence moves the curtains sideways faster and
// bends them harder as they go.
//
// RESPONDING MAKES THEM LEAN AND RUN ONE WAY: the bend phases align, the drift
// doubles, and the whole display streams in a single direction -- an aurora
// with a wind in it.
//
// THE GESTURE, every eleven seconds or so: a brightening surge travels across
// the curtains from one side to the other. Auroral substorm, in miniature.
//
// SUCCESS: the surge runs the full width on the state's sweep and every curtain
// lifts under it, then settles brighter.
//
// SIZE: at 18 pt two curtains crossfade away, the one that remains is twice as
// wide and its bend is halved, and the striation is gone. What survives is a
// single broad band of light leaning through a warm bead -- which is the least
// an aurora can be and still be streaming.

export const FLUX = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float streamK = clamp(c0, 0.0, 1.0);   // how fast the curtains travel
    float bendK   = clamp(c1, 0.0, 1.0);   // how hard they fold
    float heightK = clamp(c2, 0.0, 1.0);   // how far up they reach
    float spreadK = clamp(c3, 0.0, 1.0);   // the curtains' hues

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.022 + 0.008 * mh_breath(t, 8.6), 0.0, 1.22);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 15.0, 11.3);

    // The display turns slowly so the curtains are never seen from the same
    // angle twice; responding stills the turn and leans it.
    float ay = mix(mh_drift(t, 0.047, 0.50, 2.0), 0.42, st.drive * 0.6);
    float ax = 0.16 + 0.10 * sin(t * 0.033);

    float flow = mh_drift(t, 0.26 + 0.34 * streamK, 0.45, 4.0)
               * (1.0 + 0.70 * live.pace + 0.95 * st.drive);
    float bend = (0.30 + 0.42 * bendK) * (1.0 + 0.45 * live.pace) * mix(1.0, 0.50, small);

    // Sheet thickness, and the widths that keep the read the same at both ends.
    float w = (0.105 + 0.030 * bendK) * S * mix(1.0, 2.00, small);
    float hi = (0.42 + 0.46 * heightK) * (1.0 + 0.45 * live.voice);

    float second = 1.0 - smoothstep(0.34, 0.76, small);
    float third  = 1.0 - smoothstep(0.16, 0.54, small);
    float bright = (0.80 + 0.80 * live.voice) * (1.0 + 0.35 * st.drive);

    float striGate = mh_aa(6.2831853 * 6.5 / (MH_R * S), size, pixelScale) * (1.0 - small);

    float medAmt = mix(0.055, 0.030, small);

    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);

    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;

        vec3 q = mh_spin(p, ay, ax) / S;

        // UP IS NEGATIVE Y. A colorEffect's y runs DOWN the screen, so the body
        // frame's +y is the bottom of the picture -- and the first cut hung its
        // curtains from that, which put the bright foot along the TOP and the
        // fade going down. An upside-down aurora is not a subtle mistake; it
        // reads as light pouring in from above rather than as curtains standing
        // on something. One negation fixes it, and every use of height below
        // reads this rather than q.y.
        float yy = -q.y;

        // THE VERTICAL PROFILE, shared by all three curtains: a sharp foot and
        // a long fade upward. hi is how far the light reaches above the foot.
        float foot = smoothstep(-0.92, -0.52, yy);
        float rise = exp(-max(yy + 0.52, 0.0) / max(hi, 1e-3));
        float vert = foot * rise;

        // Three sheets. Each wanders at its own pair of frequencies, and their
        // phases are offset so they overlap rather than nest. The wander is
        // deliberately weighted toward DEPTH rather than height: a sheet whose
        // position swings hard with height leans, and three leaning sheets read
        // as diagonal streaks rather than as curtains hanging; the same swing
        // read in z folds the curtain toward and away from the viewer, which is
        // what an aurora does. So the height terms run at 1.1 and the depth
        // terms carry the larger share.
        float d0 = q.x - (-0.34 + bend * (0.55 * sin(1.10 * yy + flow) + 0.95 * sin(1.15 * q.z - flow * 0.7 + 2.1)));
        float d1 = q.x - ( 0.04 + bend * (0.55 * sin(0.85 * yy + flow * 1.18 + 2.4) + 1.00 * sin(1.55 * q.z - flow * 0.6 + 4.3)));
        float d2 = q.x - ( 0.40 + bend * (0.55 * sin(1.35 * yy + flow * 0.86 + 4.7) + 0.90 * sin(0.95 * q.z - flow * 0.9 + 1.4)));

        float a0 = (d0 * d0) / (w * w);
        float a1 = (d1 * d1) / (w * w * 1.25);
        float a2 = (d2 * d2) / (w * w * 0.85);

        float e0 = (exp(-a0) + mh_scatter(a0, 0.20));
        float e1 = (exp(-a1) + mh_scatter(a1, 0.20)) * second;
        float e2 = (exp(-a2) + mh_scatter(a2, 0.20)) * third;

        // The striation: fine vertical structure across the sheets.
        float stri = 1.0;
        if (striGate > 0.002) {
            stri += striGate * 0.32 * sin(q.z * 6.5 + yy * 1.7 - flow * 1.4);
        }

        // The surge, and success running it the whole width.
        float surge = 0.0;
        if (fl.x > 0.002) {
            float sr = (q.x - mix(-0.9, 0.9, fl.y)) / 0.42;
            surge += fl.x * 0.85 * exp(-sr * sr);
        }
        if (st.complete > 0.001) {
            float sr = (q.x - mix(-1.0, 1.0, st.sweep)) / 0.38;
            surge += st.complete * 1.70 * exp(-sr * sr);
        }

        float curtains = (e0 + e1 + e2) * vert * bright * stri * (1.0 + surge);
        // The three curtains at three hues, weighted by which one is here.
        float hueW = (e0 * -1.0 + e1 * 0.15 + e2 * 1.0) * vert * bright * stri;

        float med = mh_medium(p, t, 2.1 / S) * medAmt;
        float e = (curtains * 0.85 + med) * fade;

        acc.x += e * trans * ds;
        acc.y += hueW * 0.85 * fade * trans * ds;
        trans *= exp(-(2.90 * e + MH_EXT) * ds);
    }

    float interior = acc.x * 2.40 * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.75 * st.complete) * (1.0 + 0.22 * st.settled);
    float hue = (acc.x > 1e-4 ? acc.y / acc.x : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.80 + 0.35 * live.voice, 0.55, 0.14);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
