// ABYSS. Deep-sea dark glass: rare glows passing through, mostly night.
//
// THE PATIENCE PIECE, and it is the only hero whose default state is genuinely
// almost nothing happening. Still is quiet; this one is dark. The distinction
// matters: still's rim and catchlight are the figure and they are there every
// frame, where here the rim is a thin cold line holding a silhouette and the
// events are the species -- and the events are RARE. At the default rarity a
// creature passes roughly every twenty seconds, and between them there is a dark
// bead with an edge. Nothing else in this collection asks the viewer to wait,
// and a set of eighteen presences needs one that does.
//
// RARITY IS THE SLOT LENGTH and it runs the intuitive way: high is rarer. Three
// lanes on long, independently jittered clocks, so the gaps between passes are
// never equal and two creatures overlap only occasionally.
//
// A CREATURE IS A PASSAGE, NOT AN APPEARANCE. It enters on one side of the
// volume and leaves by the other over the whole life of its gesture, on a line
// hashed per pass, so what the eye sees is something crossing rather than
// something switching on in place. Most of its light is in the scatter, because
// a glow in deep water is mostly the water it lights.
//
// LEVEL BRINGS THEM UP. Voice brightens whatever is passing and, more usefully,
// shortens the clocks: speak to it and the abyss becomes populated. That is the
// one reading of level that suits a species whose subject is scarcity.
//
// RESPONDING TURNS THEM INTO A PROCESSION: the paths align on one heading and
// the clocks shorten hard. It is the largest behavioural change any state makes
// to any hero here, and it should be: this is the species with the most room to
// change.
//
// SIZE: at 18 pt one lane crossfades away and the survivors grow by 80 per cent
// and brighten. The clocks also shorten by a third: at a glance you should see
// the species do its one thing, not wait through its silence.

export const ABYSS = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float creatureK = clamp(c0, 0.0, 1.0);   // how many, how bright
    float rarityK   = clamp(c1, 0.0, 1.0);   // high is rarer
    float driftK    = clamp(c2, 0.0, 1.0);   // how fast they cross
    float spreadK   = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.019 + 0.006 * mh_breath(t, 14.1), 0.0, 1.14);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    // THE CLOCKS. Rarity sets the slot; voice and drive shorten it hard, and the
    // small mounts shorten it again so the species shows itself at a glance.
    float base = mix(9.0, 26.0, rarityK)
               / (1.0 + 0.55 * live.voice + 0.35 * live.pace + 1.60 * st.drive);
    base *= mix(1.0, 0.66, small);
    vec4 c0f = mh_flourish(t, 31.0, base);
    vec4 c1f = mh_flourish(t, 37.0, base * 1.37);
    vec4 c2f = mh_flourish(t, 41.0, base * 1.81);
    float thirdC = 1.0 - smoothstep(0.30, 0.72, small);

    float rad = (0.155 + 0.075 * creatureK) * S * mix(1.0, 1.80, small);
    float bright = (0.85 + 0.75 * creatureK) * (1.0 + 0.95 * live.voice)
                 * mix(1.0, 1.45, small);
    float reach = 0.62 + 0.30 * driftK;

    float glowE = 0.0, glowH = 0.0;
    for (int k = 0; k < 3; k++) {
        vec4 f = (k == 0) ? c0f : (k == 1) ? c1f : c2f;
        float wk = (k < 2) ? 1.0 : thirdC;
        if (f.x <= 0.002 || wk < 0.002) continue;
        float fk = float(k);

        // THE PASSAGE. A line hashed per pass; under drive they all take one
        // heading and the abyss becomes a current.
        float ga = f.z * 6.2831853 + fk * 1.7;
        vec3 dir = normalize(mix(vec3(cos(ga), 0.40 * sin(ga * 1.6 + fk), sin(ga * 0.8 + 1.3)),
                                 vec3(0.90, -0.22, 0.37), st.drive * 0.80));
        vec3 side = normalize(cross(dir, vec3(0.08, 1.0, 0.14)));
        vec3 gp = side * (0.42 * (f.z * 2.0 - 1.0) * (1.0 - 0.7 * st.drive))
                + dir * mix(-reach, reach, smoothstep(0.0, 1.0, f.y));

        vec3 to = gp - b.P;
        float s = dot(to, rd);
        if (s <= 0.0 || s >= L) continue;
        float arg = max(dot(to, to) - s * s, 0.0) / max(rad * rad, 1e-6);
        float vis = mh_inside(b.P + rd * s) * exp(-MH_EXT * s);
        // Mostly scatter: a glow in deep water is the water it lights.
        float e = (exp(-arg) * 0.45 + mh_scatter(arg, 0.52)) * vis * f.x * bright * wk;

        glowE += e;
        glowH += e * ((fk - 1.0));
    }

    // NIGHT. The floor is a third of what the quietest luminous hero carries:
    // enough that the far wall exists, not enough to be a colour.
    float medAmt = mix(0.022, 0.014, small) * (1.0 + 0.60 * live.voice);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 1.9 / S) * medAmt;
        if (st.complete > 0.001) {
            float sr = (length(p) - mix(0.02, 1.0, st.sweep)) / 0.26;
            e += st.complete * 0.42 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    float interior = (acc.x * 3.20 + glowE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.26 * st.settled);
    float hue = (glowE > 1e-5 ? glowH / glowE : 0.0) * spreadK * MH_SPREAD;

    // A COLD THIN EDGE, and THE RIM GOES UP, not down. It is the only thing in
    // the frame during the long dark stretches, and a rim term peaks around a
    // third of its coefficient once the fresnel and the membership have taken
    // their share -- so at 0.92 the silhouette was genuinely almost invisible and
    // the species read as an empty cell rather than as a dark one. 1.70 is the
    // highest in the collection, which is right: this is the hero with the least
    // else.
    //
    // THE CATCHLIGHT COMES DOWN to a third of what the luminous heroes wear. At
    // 0.62 there was a bright point sitting on the shell in every single frame,
    // including the long dark stretches this species exists for -- and a
    // permanent highlight on a body whose subject is rarity does not read as
    // glass, it reads as something stuck.
    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 1.70 + 0.55 * live.voice, 0.38, 0.11);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * glowE / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
