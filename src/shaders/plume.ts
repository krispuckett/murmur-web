// PLUME. A thread of light rising from a glowing point and unravelling into
// slow curls that fade before the top. Incense in still air.
//
// TWO PHASES, AND THEY ARE SOLVED DIFFERENTLY. Low down the plume is laminar: a
// single thread, thinner than any march could find, so it is solved in closed
// form where the ray crosses the plume's own depth plane. Higher up it breaks
// into curls, which are a volume, so they are marched. The thread fades out over
// the band where the curls fade in, and that band is the transition every
// incense stick shows: the moment smooth flow turns over into eddies.
//
// THE SWAY TRAVELS UP. The centreline is a sum of two waves in height whose
// phase runs with the rise, and their amplitude grows with height, so a wobble
// born near the source is carried up and widens as it goes, which is what smoke
// does. The curls read their noise in a frame carried up with the same flow, so
// the eddies climb rather than boiling in place.
//
// THE CURLS ARE EXPOSED, NOT SUMMED, for the reason the flame taught: a broad
// soft volume crossing the rail's last segment draws a flat pale plate. They top
// out in the amber tier and the only cream in the picture is the source.
//
// LEVEL MAKES THE THREAD SWAY, hard, and drops the transition lower, the way a
// breath across incense breaks the column early. It barely brightens anything;
// the motion is the response. ACTIVITY quickens the rise. RESPONDING
// straightens the thread and lifts the transition, so the column stands tall
// and laminar: a clear line of thought. The gesture is a draft: the thread
// kinks for a breath and the column breaks early. SUCCESS runs a band of light
// up the plume.
//
// SIZE: at 18 pt the thread doubles in width and the curls broaden by
// two thirds. A bright point with a mark rising from it into a soft head is the
// whole figure at that size.
//
// PORT: generated from MurmurGlass.metal by murmur-work/tools/metal2glsl.py; the
// arithmetic is copied, only the spelling changes.

export const PLUME = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float riseK   = clamp(c0, 0.0, 1.0);   // how fast the smoke climbs
    float curlK   = clamp(c1, 0.0, 1.0);   // how much the curls roll
    float threadK = clamp(c2, 0.0, 1.0);   // how bright and wide the laminar thread is
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 22.3), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);
    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);
    vec4 fl = mh_flourish(t, 53.0, 10.0);

    float y0 = 0.50 * S;   // the source, low (screen y runs down)
    float Hp = 1.18 * S;   // how far the plume climbs before it is gone
    float up = mh_drift(t, (0.42 + 0.30 * riseK) * (1.0 + 0.6 * live.pace + 1.0 * st.drive), 0.40, 3.0);
    float waver = (1.0 + 2.0 * live.voice + 1.4 * fl.x) * (1.0 - 0.75 * st.drive);
    float transH = mix(0.26, 0.50, st.drive) - 0.10 * live.voice - 0.08 * fl.x;

    // THE THREAD, solved on the plume's depth plane.
    float threadE = 0.0;
    float sThr = -b.P.z / min(rd.z, -1e-3);
    if (sThr > 0.0 && sThr < L) {
        vec3 X = b.P + rd * sThr;
        float h = (y0 - X.y) / Hp;
        if (h > -0.04 && h < 0.9) {
            float hc = clamp(h, 0.0, 1.0);
            float A = (0.012 + 0.10 * hc * hc) * S * waver;
            float cx = A * sin(7.0 * hc - up * 2.0) + 0.6 * A * sin(11.0 * hc - up * 3.1 + 1.0);
            float w = (0.016 + 0.040 * hc) * S * mix(1.0, 2.2, small) * (0.8 + 0.4 * threadK);
            float dx = (X.x - cx) / w;
            float fadeUp = 1.0 - smoothstep(transH * 0.6, transH + 0.18, hc);
            threadE = exp(-dx * dx) * smoothstep(-0.04, 0.05, h) * fadeUp * (0.95 + 0.25 * threadK)
                    * exp(-MH_EXT * sThr) * mh_inside(X);
        }
    }

    // THE CURLS, marched: the thread's height becomes a widening, warped sheet.
    const int TAPS = 12;
    float ds = L / float(TAPS);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    for (int i = 0; i < TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float h = (y0 - p.y) / Hp;
        if (h < transH * 0.5 || h > 1.05) continue;
        float hc = clamp(h, 0.0, 1.0);
        float A = (0.012 + 0.10 * hc * hc) * S * waver;
        float cx = A * sin(7.0 * hc - up * 2.0) + 0.6 * A * sin(11.0 * hc - up * 3.1 + 1.0);
        vec3 q = vec3(p.x - cx, p.y + up * 0.20 * S, p.z) / S;
        float kc = clamp((h - transH) / max(1.0 - transH, 0.1), 0.0, 1.0);
        float k = (h - transH) / max(1.0 - transH, 0.1);
        float n1 = mh_noise3(q * 2.6 + vec3(0.0, 0.0, t * 0.05));
        float n2 = mh_noise3(q * 5.2 + vec3(n1 * 1.2, 0.0, -t * 0.04));
        vec2 off = vec2(n1, n2) * (0.05 + 0.28 * kc) * S * (0.6 + 0.8 * curlK);
        float wdt = (0.06 + 0.40 * kc) * S * mix(1.0, 1.6, small);
        float dx = (p.x - cx + off.x) / wdt, dz = (p.z + off.y) / (wdt * 0.8);
        float sheet = exp(-(dx * dx + dz * dz));
        // Bright folds where the warp turns the sheet over.
        float fold = 0.55 + 0.45 * sin((n1 * 6.0 + n2 * 3.0) + hc * 4.0 - up);
        float e = sheet * mix(1.0, fold, 0.6) * smoothstep(0.0, 0.25, k + 0.15)
                * (1.0 - smoothstep(0.30, 0.92, kc)) * (1.0 - smoothstep(0.80, 1.02, h))
                * (1.0 + 0.10 * live.voice) * fade;
        if (st.complete > 0.001) {
            float sr = (hc - st.sweep) / 0.15;
            e *= 1.0 + st.complete * (0.4 + 2.0 * exp(-sr * sr));
        }
        acc.x += e * trans * ds;
        acc.y += e * kc * trans * ds;
        trans *= exp(-(2.0 * e + MH_EXT) * ds);
    }

    // THE SOURCE: a small soft glow where the thread begins, and the one place
    // that reaches cream.
    vec3 src = vec3(0.0, y0, 0.0);
    float bq = dot(b.P - src, rd);
    float pp = max(dot(b.P - src, b.P - src) - bq * bq, 0.0);
    float srcE = exp(-pp / (0.0070 * S * S * mix(1.0, 2.0, small))) * (0.42 + 0.15 * live.voice + 0.8 * st.complete)
               + exp(-pp / (0.06 * S * S)) * 0.16;

    float medAmt = mix(0.042, 0.026, small);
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

    float curls = 0.62 * (1.0 - exp(-acc.x * 14.0));
    float content = curls + threadE * 0.70 + srcE;
    float interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    // Hue climbs with the smoke: the source on one neighbour, the curls the other.
    float hue = (content > 1e-4 ? ((acc.x > 1e-4 ? acc.y / acc.x : 0.0) * curls * 1.6 - srcE * 0.6) / content : 0.0)
              * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.60 + 0.25 * live.voice, 0.48, 0.13);
    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * interior / max(e, 1e-4);
    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
