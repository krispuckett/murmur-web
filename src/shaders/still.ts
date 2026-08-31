// STILL. The discipline piece: a quiet glass sphere and one slow glint.
//
// THE WHOLE BRIEF IS ONE SENTENCE -- intentional minimalism, never unfinished --
// and the distance between those two things is not a matter of adding or
// removing content. It is entirely the QUALITY OF THE RIM and the COMPOSURE OF
// THE GLINT. A nearly empty sphere with a mediocre edge reads as a hero that did
// not get finished; the same emptiness behind a beautifully turned rim reads as
// restraint.
//
// THE RIM AND SPECULAR RUN THE HIGHEST IN THE COLLECTION, and they are the
// figure rather than the finish. Every other hero has to keep those two in check
// so its interior can be seen. This one has no interior to protect, which is
// exactly the licence it needs.
//
// THE GLINT IS ONE THING, AND IT ARRIVES ON ITS OWN SCHEDULE: every ten seconds
// or so a small soft light crosses the volume, entering on one side and leaving
// by the other, on a curve with flat ends so it never begins and never stops. It
// is solved at the ray's closest approach, which matters more here than
// anywhere: it is the only event in the frame, so any flicker or smear in it is
// the whole picture failing.
//
// PRESENCE (c2) LIFTS A FAINT INTERIOR FLOOR and CLARITY (c1) works against it,
// so the two knobs together are the whole range from a dark bead with a bright
// edge to a warm one with a light asleep in it.
//
// LEVEL IS ATTENTION, NOT MOTION: voice lifts the rim and the floor and
// brightens the glint, and that is deliberately all. A minimal presence that
// starts moving when somebody speaks is not minimal any more.
//
// RESPONDING is where the species drops its aperiodicity: the glints come nearly
// three times as fast and their paths converge on a single axis. Regular is
// exactly what idle must never be and exactly what answering should be.
//
// SIZE: at 18 pt the glint grows by four fifths and the floor lifts by half. The
// specular's exponent falls from 96 to 16 in the kit, and on this species, where
// the highlight IS the figure, that is the most important size adaptation in the
// file.

export const STILL = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float glintK    = clamp(c0, 0.0, 1.0);   // how often the one light comes
    float clarityK  = clamp(c1, 0.0, 1.0);   // how empty the glass is
    float presenceK = clamp(c2, 0.0, 1.0);   // the interior floor
    float spreadK   = clamp(c3, 0.0, 1.0);   // a whisper of hue through depth

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    // The quietest body in the collection: a whisper of deformation and the
    // lowest shading gain, because composure is the species and a lively normal
    // would be the first thing to break it.
    MHShape sh = mh_shape(0.018 + 0.006 * mh_breath(t, 4.2), 0.0, 1.12);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    // THE CLOCK. About eleven and a half seconds at glintRate 0, seven at 1, so
    // the default 0.3 lands near ten with the flourish's own jitter on top.
    float slot = mix(11.5, 7.0, glintK) / (1.0 + 0.30 * live.pace + 1.70 * st.drive);
    vec4 fl = mh_flourish(t, 5.0, slot);

    // THE PATH. It enters one side and leaves by the other, on a line hashed per
    // gesture. Under drive the lines converge on one axis, so an occasional
    // wander becomes a traverse.
    float ga = fl.z * 6.2831853;
    vec3 dir = normalize(mix(vec3(cos(ga), 0.42 * sin(ga * 1.3), sin(ga)),
                             vec3(0.92, -0.18, 0.35), st.drive));
    vec3 side = normalize(cross(dir, vec3(0.06, 1.0, 0.12)));
    vec3 gp = side * (0.34 * (fl.z * 2.0 - 1.0) * (1.0 - 0.7 * st.drive))
            + dir * mix(-0.62, 0.62, smoothstep(0.0, 1.0, fl.y));

    float gw = (0.085 + 0.055 * glintK) * S * mix(1.0, 1.80, small);
    float gBright = fl.x * (0.90 + 0.95 * live.voice) * (1.0 + 0.85 * st.complete);

    // THE GLINT, solved. On the only event in the frame, sampling artefacts are
    // the entire picture, so this one is never marched.
    vec3 toG = gp - b.P;
    float sG = dot(toG, rd);
    float glint = 0.0;
    if (sG > 0.0 && sG < L) {
        float argG = max(dot(toG, toG) - sG * sG, 0.0) / max(gw * gw, 1e-6);
        float visG = mh_inside(b.P + rd * sG) * exp(-MH_EXT * sG);
        glint = (exp(-argG) * 1.05 + mh_scatter(argG, 0.38)) * visG * gBright;
    }

    // THE FLOOR. Presence lifts it, clarity takes it away, and voice adds a
    // little attention to it.
    float floorAmt = (0.016 + 0.085 * presenceK) * (1.0 - 0.50 * clarityK)
                   * (1.0 + 0.55 * live.voice) * mix(1.0, 1.50, small);

    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);

    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;

        float e = mh_medium(p, t, 1.9 / S) * floorAmt;
        // SUCCESS: a soft bloom out of the middle. The quietest arrival here.
        if (st.complete > 0.001) {
            float sr = (length(p) - mix(0.02, 0.95, st.sweep)) / 0.26;
            e += st.complete * 0.30 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        acc.y += e * clamp(p.z, -1.0, 1.0) * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    float interior = (acc.x * 3.40 + glint) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    float hue = (acc.x > 1e-4 ? acc.y / acc.x : 0.0) * spreadK * MH_SPREAD;

    // THE HIGHEST RIM AND SPECULAR IN THE COLLECTION: with no interior to
    // protect, the edge and the highlight are free to be the figure. This is the
    // one hero whose brightest pixel is always its catchlight, at every state and
    // every size.
    MHSurface sf = mh_surface(b, t, small, inkColor, tilt,
                              1.15 + 0.45 * live.voice,
                              1.30 + 0.35 * live.voice,
                              0.13);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
