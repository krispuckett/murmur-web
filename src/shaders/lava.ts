// LAVA. Soft bodies of light rising and sinking, pinching apart and merging.
//
// FIVE BLOBS ON CONVECTION LOOPS. Each rises up one side of its own vertical
// loop, rolls over the top, and sinks down the other side, and the loop's plane
// turns slowly about the vertical, so no two blobs share a path and the whole
// never cycles. The phase runs through mh_drift, which gives the climb a lamp's
// hurry through the middle and hang at the turn.
//
// THE BLOBS ARE A FIELD, so merging and pinching are free. Two blobs passing
// close fuse through a neck, the neck thins as they part, and it lets go. Nothing
// scripts that; it is what an iso-surface of a summed field does, and it is the
// moment the eye waits for. Each blob is stretched along its heading by how fast
// it is moving vertically, so a climbing blob is a teardrop and a turning one is
// round.
//
// THE SURFACE IS MARCHED, THEN BISECTED. Twenty-two steps find the first
// crossing and four bisections pin it to a sixteenth of a step. Without them the
// normal banded into contour lines across every blob.
//
// WAX, lit from within (thicker reads brighter), from below (a lamp's light),
// and at its edges (where you see through the least of it and the most of its
// scattered light), with one tight highlight that is the only part allowed to
// reach cream. The body softens toward its own silhouette so a blob never meets
// the medium as a cut line, and a near miss picks up the light the wax throws
// into the liquid around it.
//
// VOICE SWELLS THE WAX MORE THAN IT LIGHTS IT. The body sits high on the rail
// at rest, which is where its glow comes from; a big brightness lift on top
// pushed whole blobs over the cream cliff into flat lavender plates. So the
// blobs grow with the level, climb a little faster, and brighten only slightly.
// ACTIVITY quickens the convection. RESPONDING narrows every loop so the blobs
// stream up through the middle together. The gesture: one blob swells for a
// breath, and usually catches a neighbour. SUCCESS gathers all five toward the
// centre, where they fuse and ignite, then lets them go.
//
// SPREAD gives each blob its own neighbouring hue, which is the lamp's charm and
// why this knob defaults high.
//
// SIZE: at 18 pt two blobs retire and the rest grow by half. One or two soft
// bodies with a highlight is the species said in one mark.
//
// PORT: generated from MurmurGlass.metal by murmur-work/tools/metal2glsl.py; the
// arithmetic is copied, only the spelling changes.

export const LAVA = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float massK   = clamp(c0, 0.0, 1.0);   // how big the blobs are
    float riseK   = clamp(c1, 0.0, 1.0);   // how fast they climb, how far they stretch
    float waxK    = clamp(c2, 0.0, 1.0);   // how lit-from-within the wax is
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float paper = mh_paper(inkColor);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.022 + 0.007 * mh_breath(t, 14.3), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);
    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);
    vec4 fl = mh_flourish(t, 59.0, 11.0);

    // FIVE BLOBS, the last two retiring at small mounts.
    MHBlob bl[5];
    float hb[5] = float[5](-0.9, 0.8, 0.1, -0.35, 0.55);   // each blob's hue offset
    float drift = (0.10 + 0.10 * riseK) * (1.0 + 0.70 * live.pace + 1.10 * st.drive + 0.35 * live.voice);
    float gather = st.complete * 0.55;
    int swell = int(fl.z * 2.999);
    for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float h1 = mh_hash1(fi, 3.0), h2 = mh_hash1(fi, 7.0);
        float ph = mh_drift(t, drift * (0.80 + 0.45 * h1), 0.50, 4.0 + fi) + fi * 2.39;
        float az = fi * 1.2566 + mh_drift(t, 0.035 + 0.012 * h2, 0.3, 9.0 + fi);
        float lat = (0.30 + 0.16 * h2) * S * (1.0 - 0.45 * st.drive);
        float A = 0.44 * S;
        vec3 dirH = vec3(cos(az), 0.0, sin(az) * 0.75);
        float sp = sin(ph), cp = cos(ph);
        // Up through one side, down the other. Screen y runs down, so rising is
        // negative y.
        vec3 c = dirH * (lat * cp) + vec3(0.0, -A * sp, 0.0);
        vec3 v = normalize(dirH * (-lat * sp) + vec3(0.0, -A * cp, 0.0) + 1e-5);
        float keep = (i < 3) ? 1.0 : 1.0 - smoothstep(0.30, 0.75, small);
        float R = (0.115 + 0.06 * h1 + 0.05 * massK) * S * mix(1.0, 1.55, small)
                * (1.0 + 0.16 * live.voice) * keep;
        if (fl.x > 0.002 && i == swell) R *= 1.0 + 0.35 * fl.x;
        bl[i].c = c * (1.0 - gather);
        bl[i].R = R;
        bl[i].v = v;
        bl[i].e = 0.10 + 0.55 * abs(cp) * (0.6 + 0.4 * riseK);
    }

    // THE MARCH: the first crossing of the iso level, then bisected.
    const int STEPS = 22;
    float ds = L / float(STEPS);
    float sHit = -1.0, fMax = 0.0;
    for (int i = 0; i < STEPS; i++) {
        float s = (float(i) + 0.5) * ds;
        vec3 p = b.P + rd * s;
        vec3 g = vec3(0.0);
        float F = 0.0;
        for (int k = 0; k < 5; k++) { if (bl[k].R > 1e-4) F += mh_ball(p, bl[k], g); }
        fMax = max(fMax, F);
        if (sHit < 0.0 && F > MH_ISO) {
            float lo = s - ds, hi = s;
            for (int r = 0; r < 4; r++) {
                float mid = 0.5 * (lo + hi);
                vec3 gm = vec3(0.0);
                float Fm = 0.0;
                for (int k = 0; k < 5; k++) { if (bl[k].R > 1e-4) Fm += mh_ball(b.P + rd * mid, bl[k], gm); }
                if (Fm > MH_ISO) hi = mid; else lo = mid;
            }
            sHit = 0.5 * (lo + hi);
        }
    }

    float waxE = 0.0, waxH = 0.0, waxSpec = 0.0;
    if (sHit > 0.0) {
        vec3 p = b.P + rd * sHit;
        vec3 g = vec3(0.0);
        float wsum = 0.0, hsum = 0.0;
        for (int k = 0; k < 5; k++) {
            if (bl[k].R <= 1e-4) continue;
            float fk = mh_ball(p, bl[k], g);
            wsum += fk; hsum += fk * hb[k];
        }
        vec3 Nb = normalize(-g + 1e-6);
        float ndv = clamp(dot(Nb, -rd), 0.0, 1.0);
        vec3 key = mh_key(t);
        float diff = clamp(dot(Nb, key), 0.0, 1.0);
        float spec = pow(clamp(dot(Nb, normalize(key - rd)), 0.0, 1.0), mix(56.0, 18.0, small));
        float thick = smoothstep(MH_ISO, 1.15, fMax);
        float edge = pow(1.0 - ndv, 1.6);
        float under = 0.5 + 0.5 * Nb.y;
        float att = exp(-MH_EXT * sHit) * mh_inside(p);
        waxE = ((0.36 + 0.28 * thick + 0.18 * diff + 0.20 * under) * (0.85 + 0.30 * waxK)
             + edge * (0.42 + 0.30 * waxK)) * (smoothstep(0.0, 0.30, ndv) * 0.55 + 0.45)
             * (1.0 + 0.12 * live.voice) * (1.0 + 0.9 * st.complete) * 0.80 * att
             + spec * 0.95 * (1.0 - paper) * att;
        // On paper the wax's catchlight joins the shell's. Walked down the
        // descending rail with the body, it came out as a dark pupil.
        waxSpec = spec * 0.95 * paper * att;
        waxH = waxE * (wsum > 1e-4 ? hsum / wsum : 0.0);
    }
    // The near miss: the light the wax throws into the liquid around it.
    float spill = (sHit > 0.0) ? 0.0 : smoothstep(0.10, MH_ISO, fMax) * 0.30;

    float medAmt = mix(0.040, 0.026, small);
    float medE = 0.0, mtrans = 1.0;
    float mds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * mds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 2.0 / S) * medAmt;
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }

    float content = waxE + spill;
    float tr = b.m * mh_transmit(b.fres);
    float interior = (medE * 3.0 + content) * tr * (1.0 + 0.22 * st.settled);
    float hue = (content > 1e-4 ? waxH / content : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.62 + 0.28 * live.voice, 0.55, 0.13);
    float spec = sf.spec + waxSpec * tr;
    float e = interior + sf.rim + spec + sf.glow;
    float hueMix = hue * interior / max(e, 1e-4);
    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
