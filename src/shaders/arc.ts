// ARC. One soft bright filament arcing gently through the volume.
//
// THE SPECIES IS A LINE, and a line is the hardest thing this kit has been asked
// to draw. Everything else is either compact enough to solve at the ray's
// closest approach or broad enough that five samples average it honestly. A
// filament is neither: thin enough that a march steps straight over it, and
// extended enough that there is no closed form for a ray's nearest approach.
//
// A MARCHED FILAMENT CANNOT BE THINNER THAN ITS MARCH. At ten steps down a
// two-unit chord the interval is 0.2, so a tube narrower than that is caught by
// whichever tap lands in it and missed otherwise, and the line renders dim,
// uneven and flickering. Widening it to 0.125 was the only way to make ten taps
// honest, and the verdict on that was a fat slug of light.
//
// SO THE FILAMENT IS NOT MARCHED AT ALL. It is integrated in closed form:
//
//   THE PROBLEM MOVES INTO THE ARC'S FRAME FOR FREE, because rotations are
//   linear -- the ray's origin and direction go through the same roll and spin
//   the curve is defined in, and the direction stays unit.
//   THE SEARCH RUNS ALONG THE CURVE, NOT THE RAY. Twenty samples along the curve
//   plus a parabolic refinement find where the ray passes nearest the filament.
//   Searching a smooth one-dimensional function is what makes this stable: the
//   samples slide continuously as the geometry moves, so nothing pops.
//   THE INTEGRAL IS THEN EXACT. Locally the curve is a straight line, and a
//   gaussian tube crossed by a ray at angle alpha integrates to
//   w * sqrt(pi) / sin(alpha) times the gaussian of the perpendicular distance.
//
// Once the sampling constraint is gone the width is a free design decision
// again: 0.052 is five per cent of the sphere's radius, and it is that because
// that is what reads as calligraphic.
//
// THE SPINDLE. Width and brightness fall away from the middle together, so the
// thread is thickest and brightest at its centre and vanishes to a point at each
// tip. A filament of even width with a fade painted on its ends is a rod that
// got dimmer; one that NARROWS as it dims is a stroke.
//
// TWO CROSSINGS, because a shallow U seen from most angles is crossed twice, and
// a global minimum would find only one and break the thread where it passes over
// itself.
//
// CORE PIN (c2) IS THE ARC'S CLOSEST APPROACH TO THE CENTRE. At 1 the filament
// passes right through the core; at 0 it bows well clear.
//
// LEVEL PUTS ENERGY IN THE LINE and BOWS IT FURTHER, the way a plucked string
// carries more amplitude when it carries more energy. ACTIVITY RUNS CURRENT
// ALONG IT. RESPONDING PULLS IT TAUT: the bow flattens toward a straight chord.
//
// SIZE: at 18 pt the thread thickens by 90 per cent and the span shortens by a
// fifth. The closed-form integral scales with WIDTH, so the gain is cut by
// roughly the reciprocal of that widening.

export const ARC = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float lengthK  = clamp(c0, 0.0, 1.0);   // how far round the arc goes
    float swayK    = clamp(c1, 0.0, 1.0);   // how much its plane wanders
    float pinK     = clamp(c2, 0.0, 1.0);   // how near the core it passes
    float spreadK  = clamp(c3, 0.0, 1.0);   // hue along its length

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 6.1), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 11.0, 8.1);

    // THE ARC'S FRAME. Rolled and tilted so the curve is seen from a changing
    // angle, swaying at a rate the sway knob sets. Responding stills the wander
    // and takes the bow out.
    float sway = (0.30 + 0.60 * swayK) * (1.0 - 0.55 * st.drive);
    float ro = 0.55 + sway * 0.9 * sin(mh_drift(t, 0.052, 0.5, 1.0));
    float ay = mh_drift(t, 0.041, 0.55, 2.0);
    float ax = 0.30 + sway * 0.5 * sin(t * 0.037 + 2.2);

    // THE GEOMETRY. The arc's midpoint sits pin from the centre on the bow axis,
    // the circle has radius Rc, so its centre is at (pin - Rc) along that axis. A
    // tighter circle carries more arc before its ends run out to the edge, which
    // is the same trade a draughtsman makes to get a longer line out of a fixed
    // sheet: the shape it draws is a shallow catenary U rather than a comma.
    float pin = mix(0.30, 0.05, pinK) * (1.0 + 0.30 * live.voice + 0.35 * fl.x)
              * (1.0 - 0.40 * st.drive);
    float Rc = (0.58 + 0.14 * lengthK) * S;
    float span = (1.15 + 0.35 * lengthK) * mix(1.0, 0.78, small);

    // In the arc's own frame the bow axis is +y and the arc opens along x.
    float cz = pin * S - Rc;

    // A THREAD: 0.052 body units is five per cent of the sphere's radius, about
    // five pixels at 120 pt and two at 18 pt. Set purely by what reads as
    // calligraphic, which is what it should have been set by all along.
    float w = (0.042 + 0.022 * lengthK) * S * mix(1.0, 1.90, small);
    float bright = (0.90 + 0.85 * live.voice) * (1.0 + 0.45 * fl.x);

    float shimGate = mh_aa(6.2831853 * 4.2 / (MH_R * S), size, pixelScale) * (1.0 - small);
    float shimAmt = shimGate * (0.55 * live.pace + 0.75 * st.drive);

    float medAmt = mix(0.055, 0.030, small);

    // THE FILAMENT, INTEGRATED RATHER THAN SAMPLED. In the arc's frame the curve
    // is a plain circle in the xy plane and everything below is two dimensions
    // plus a z offset. For any point C on the curve the ray's closest approach is
    // two dot products; sampling that ALONG THE CURVE and taking the smallest
    // finds where the ray passes nearest the filament, and a parabola through the
    // winner and its neighbours refines it to well inside a sample interval,
    // which is what removes the beading discrete points would leave.
    vec3 Pa = mh_spin(mh_roll(b.P, ro), ay, ax);
    vec3 Ra = mh_spin(mh_roll(rd, ro), ay, ax);

    const int NS = 20;
    float gv[NS];
    float tv[NS];
    float sv[NS];
    for (int i = 0; i < NS; i++) {
        float th = -span + (2.0 * span) * (float(i) / float(NS - 1));
        vec3 C = vec3(Rc * sin(th), cz + Rc * cos(th), 0.0);
        vec3 D = C - Pa;
        float sc = dot(D, Ra);
        gv[i] = dot(D, D) - sc * sc;
        tv[i] = th;
        sv[i] = sc;
    }

    float dth = (2.0 * span) / float(NS - 1);
    float filE = 0.0;
    float filH = 0.0;
    float thPick[2];
    thPick[0] = 0.0; thPick[1] = 0.0;
    float partE[2]; partE[0] = 0.0; partE[1] = 0.0;

    for (int hf = 0; hf < 2; hf++) {
        int lo = hf * 10, hi = lo + 9;
        int bi = lo;
        for (int i = lo + 1; i <= hi; i++) { if (gv[i] < gv[bi]) bi = i; }

        // Parabolic refinement, with the sample index pulled inside the array so
        // the three-point fit always has its neighbours.
        int ci = clamp(bi, 1, NS - 2);
        float y0 = gv[ci - 1], y1 = gv[ci], y2 = gv[ci + 1];
        float den = y0 - 2.0 * y1 + y2;
        float off = (abs(den) > 1e-7) ? clamp(0.5 * (y0 - y2) / den, -1.0, 1.0) : 0.0;
        float th = clamp(tv[ci] + off * dth, -span, span);

        vec3 C = vec3(Rc * sin(th), cz + Rc * cos(th), 0.0);
        vec3 D = C - Pa;
        float sc = dot(D, Ra);
        float perp2 = max(dot(D, D) - sc * sc, 0.0);
        thPick[hf] = th;
        if (sc <= 0.0 || sc >= L) continue;

        // THE SPINDLE. Width and brightness both fall away from the middle on one
        // profile, so the thread is thickest and brightest at its centre and
        // vanishes to a point at each tip.
        float u = clamp(abs(th) / max(span, 1e-3), 0.0, 1.0);
        float prof = pow(max(1.0 - u * u, 0.0), 0.85);
        float wl = w * (0.28 + 0.72 * prof);

        // The angle between the ray and the curve's tangent. The floor is 0.58
        // rather than the 0.30 the geometry would allow: the 1 / sin(alpha)
        // amplification is real, but at three and a third it put a bright BULGE
        // wherever the filament leaned toward the viewer, and a thread with a
        // swelling two thirds along it is not brightest at its centre, which is
        // the whole of the brief. Capped at 1.7 the cue survives as a gentle
        // thickening and the spindle keeps its shape.
        vec3 T = vec3(cos(th), -sin(th), 0.0);
        float sinA = max(length(cross(Ra, T)), 0.58);

        // Current along the length, and the pulses that ride it.
        float run = 1.0;
        if (shimAmt > 0.002) run += shimAmt * sin(th * 4.2 - t * 2.4);
        float pulse = 0.0;
        if (fl.x > 0.002) {
            float pr = (th - mix(-span, span, fl.y)) / 0.34;
            pulse += fl.x * 0.95 * exp(-pr * pr);
        }
        if (st.complete > 0.001) {
            float pr = (th - mix(-span, span, st.sweep)) / 0.30;
            pulse += st.complete * 1.80 * exp(-pr * pr);
        }

        float ws = wl / sqrt(MH_SCATTER_K);          // the scatter's own width
        const float SQRTPI = 1.7724539;
        float core = (wl * SQRTPI / sinA) * exp(-perp2 / (wl * wl));
        // The halo's coefficient is 0.09, not the 0.24 the other heroes give
        // their scatter, because this one is INTEGRATED rather than sampled. The
        // integral scales with width, so a halo 3.2 times wider carries 3.2 times
        // the light at the same coefficient -- it stopped being a glow around a
        // thread and became a wide band with a thread inside it.
        float halo = 0.09 * (ws * SQRTPI / sinA) * exp(-perp2 / (ws * ws));

        float vis = mh_inside(Pa + Ra * sc) * exp(-MH_EXT * sc);
        // Brightness falls off the centre faster than width does -- pow 1.35
        // against the width's linear ride on the same profile -- so the thread
        // reads as a stroke laid down with pressure in the middle and lifted at
        // both ends, rather than as a rod of even ink that happens to narrow.
        float e = (core + halo) * pow(prof, 1.35) * bright * run * (1.0 + pulse) * vis;

        partE[hf] = e;
    }

    // When the two halves land in the same place the second is a duplicate of the
    // first, not a second crossing.
    float sep = smoothstep(0.16, 0.44, abs(thPick[0] - thPick[1]));
    filE = partE[0] + partE[1] * sep;
    filH = (partE[0] * clamp(thPick[0] / max(span, 1e-3), -1.0, 1.0)
          + partE[1] * sep * clamp(thPick[1] / max(span, 1e-3), -1.0, 1.0));

    // The medium, still marched, and at the family's five taps: it is broad, so
    // five is honest for it, and it carries the only noise this hero reads.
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

    // The closed-form integral scales with the thread's WIDTH, and the small
    // mounts widen it by 2.6 to hold the same pixel count -- so without this the
    // 18 pt tile came out three times brighter than the 300 pt one and blew
    // straight through the top of the rail. The compensation is the reciprocal of
    // the widening, which is what keeps one hero looking like one hero at every
    // mount.
    float interior = (acc.x * 3.40 + filE * 35.0 * mix(1.0, 0.52, small))
                   * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.9 * st.complete) * (1.0 + 0.22 * st.settled);
    float hue = (filE > 1e-5 ? filH / filE : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.80 + 0.35 * live.voice, 0.30, 0.14);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (filE * 35.0 * mix(1.0, 0.52, small)) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
