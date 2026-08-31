// CHORUS. Many faint lights breathing loosely, falling into alignment.
//
// THE ONE HERO LICENSED A RHYTHM, and the licence is narrow. The family's verbs
// are FLOW and SETTLE, and breathing luminance is banned as a default motif
// precisely because it is the first thing everyone reaches for. The carve-out is
// for a species whose concept literally IS a rhythm, and an ensemble breathing
// is that: the thing the species is actually about is not the breathing at all
// but the PHASE RELATIONSHIP between the breaths.
//
// SO THE DESIGN IS SYNC, NOT PULSE. At rest the voices are scattered across the
// cycle -- sync at zero spreads them over a full period -- and what the eye reads
// is a loose, uncountable shimmer with no beat in it, because nothing ever
// coincides. As sync rises they gather, and at one they breathe as a single
// body. RESPONDING drives sync most of the way to one. That transition from many
// rhythms to one is the whole species, and it is why the rhythm had to be
// allowed: you cannot show alignment without something to align.
//
// KEPT GENTLE, which is the other half of the licence. The depth of the breath
// is capped so no voice ever goes out entirely -- the floor is a third -- and the
// period is long, eight seconds and up. What that produces even at full
// alignment is a slow swell across a field of small lights, not a blink.
//
// SEVEN VOICES ON A FIBONACCI SHELL, so they are evenly spread over the sphere
// without any two ever lining up into a row or a ring. Each drifts a little on
// its own slow path, and each is solved at the ray's closest approach.
//
// LEVEL PICKS OUT THE NEAREST. Voice does not simply brighten the ensemble: it
// weights each voice by how near the front of the glass it is, so speaking makes
// the closest lights bloom and leaves the far ones where they were. An ensemble
// where the front row answers is a much better picture of being listened to than
// one where everybody gets louder.
//
// ACTIVITY QUICKENS THE BREATHING a little, and only a little: this is the hero
// where a fast rhythm would be worst.
//
// SIZE: at 18 pt the ensemble drops from seven voices to three and they grow by
// 70 per cent. Their breath also deepens, since with fewer voices there is less
// overlap to carry the motion.

export const CHORUS = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float voicesK = clamp(c0, 0.0, 1.0);   // how many sing
    float syncK   = clamp(c1, 0.0, 1.0);   // how together they are at rest
    float depthK  = clamp(c2, 0.0, 1.0);   // how deep the breath
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.008 * mh_breath(t, 15.6), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 29.0, 11.1);

    // ALIGNMENT. At rest the knob sets it; responding pulls it most of the way to
    // one, which is the species' whole gesture.
    float sync = clamp(syncK * 0.75 + 0.85 * st.drive + 0.55 * st.complete, 0.0, 1.0);
    float per = 8.4 - 2.2 * (live.pace * 0.6);
    float breathe = (0.30 + 0.45 * depthK) * mix(1.0, 1.35, small);

    // Voices count down at the small mounts.
    float mid = 1.0 - smoothstep(0.26, 0.62, small);
    float far = 1.0 - smoothstep(0.10, 0.42, small);

    // Small enough to stay separate on a shell this size: at 0.14 against a
    // spacing of about 0.35 the seven ran together into one lobed mass and the
    // ensemble stopped being countable, which is the one thing an ensemble has to
    // be.
    float rad = (0.082 + 0.038 * voicesK) * S * mix(1.0, 1.75, small);
    float bright = (0.70 + 0.55 * voicesK);
    float turn = mh_drift(t, 0.048, 0.45, 2.0);

    float voiceE = 0.0, voiceH = 0.0;

    for (int k = 0; k < 7; k++) {
        float fk = float(k);
        float wk = (k < 3) ? 1.0 : ((k < 5) ? mid : far);
        if (wk < 0.002) continue;

        // A FIBONACCI SHELL: evenly spread, never in a row or a ring.
        float zc = 1.0 - 2.0 * (fk + 0.5) / 7.0;
        float rc = sqrt(max(1.0 - zc * zc, 0.0));
        float ang = fk * 2.39996323 + turn;
        vec3 dirk = vec3(rc * cos(ang), zc, rc * sin(ang));
        // Each drifts a little on its own slow path, so the shell is never rigid.
        vec3 c = dirk * (0.54 + 0.09 * sin(t * (0.061 + 0.009 * fk) + fk * 2.2))
               + vec3(0.05 * sin(t * 0.043 + fk), 0.05 * sin(t * 0.037 + fk * 1.7), 0.0);
        c *= S;

        // THE BREATH. The phase spread is what sync closes: at zero the seven are
        // scattered over the whole cycle, at one they are on the same beat.
        // Floored at a third, so no voice ever goes out and the ensemble never
        // blinks.
        float phase = mix(fk * 0.897, 0.0, sync) * 6.2831853;
        float sn = sin(6.2831853 * t / per + phase);
        float life = 1.0 - breathe + breathe * sn * sn;
        if (fl.x > 0.002 && k == int(fl.z * 6.999)) life += fl.x * 0.85;
        life = mix(life, 1.0 + 0.45 * st.complete, st.complete * 0.9);

        vec3 to = c - b.P;
        float s = dot(to, rd);
        if (s <= 0.0 || s >= L) continue;
        float arg = max(dot(to, to) - s * s, 0.0) / max(rad * rad, 1e-6);
        float vis = mh_inside(b.P + rd * s) * exp(-MH_EXT * s);

        // LEVEL PICKS OUT THE NEAREST. Voice is weighted by how far forward the
        // voice sits, so the front of the ensemble answers and the back does not.
        float front = 0.5 + 0.5 * clamp(c.z, -1.0, 1.0);
        float lift = 1.0 + live.voice * (0.25 + 1.15 * front);

        float e = (exp(-arg) * 0.60 + mh_scatter(arg, 0.42)) * vis * life * lift * bright * wk;
        voiceE += e;
        voiceH += e * ((fk - 3.0) / 3.0);
    }

    float medAmt = mix(0.048, 0.028, small);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 2.1 / S) * medAmt;
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    float interior = (acc.x * 3.30 + voiceE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    float hue = (voiceE > 1e-5 ? voiceH / voiceE : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.80 + 0.35 * live.voice, 0.50, 0.14);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * voiceE / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
