// FLAME. One soft flame floating in the glass, and voice is breath on it.
//
// NO WICK AND NO CANDLE: the flame and the light it throws into the glass are
// the whole picture. A floating flame is a presence; a candle is an object.
//
// A FLAME IS A SHELL. It burns at its surface, so what you see is a bright
// envelope around a cooler hollow, brightest at its edges where your line of
// sight runs along the shell. A filled gaussian read as a glowing bulb. The
// envelope is a teardrop, widest a third of the way up and closing to a narrow
// tip; it is hot low, cooling toward the tip, with a dimmer band at the very
// base and one small hot core that is the only part allowed to reach cream.
//
// THE BODY STAYS UNDER THE CREAM CLIFF, and this is the species where that
// lesson was learned. A flame's column runs several times past the rail's top
// through its lower half; a knee alone turned that into a flat plate with a hard
// level line across it where the column finally dipped below. So the envelope
// is exposed through a soft curve that tops out in the amber tier, and the hot
// core is exposed separately on top of it.
//
// IT IS ALWAYS MOVING A LITTLE: the centreline sways more toward the tip on two
// incommensurate drifts, the height flutters on two fast rates, and a rising
// turbulence displaces the upper flame. Calm air, never still air.
//
// BREATH. Voice leans the flame over and makes it flutter faster, the way
// speaking near a candle does, and it THINS and DIMS it while it bends. That is
// the honest response, and it also cancels the package's generic voice glow
// lift, which on a body this broad pushed the whole flame over the cream cliff.
// ACTIVITY quickens the flicker. RESPONDING stands the flame up tall, narrow and
// steady. The gesture is a draft: a lean to one side for a breath. SUCCESS
// swells it and lights the glass around it.
//
// SIZE: at 18 pt the flame grows by a sixth and the turbulence still runs, so
// what survives is a small bright drop that sways.
//
// PORT: generated from MurmurGlass.metal by murmur-work/tools/metal2glsl.py; the
// arithmetic is copied, only the spelling changes.

export const FLAME = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float heightK = clamp(c0, 0.0, 1.0);   // how tall the flame stands
    float swayK   = clamp(c1, 0.0, 1.0);   // how much air moves it at rest
    float haloK   = clamp(c2, 0.0, 1.0);   // how much light it throws into the glass
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 21.1), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);
    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);
    vec4 fl = mh_flourish(t, 43.0, 9.6);

    float sz = S * mix(1.0, 1.18, small);
    float Hf = (1.12 + 0.14 * heightK) * sz * (1.0 + 0.14 * live.voice + 0.10 * st.drive + 0.18 * st.complete);
    float Wf = (0.25 + 0.03 * heightK) * sz * (1.0 - 0.10 * st.drive + 0.12 * st.complete - 0.16 * live.voice);
    float yb = 0.50 * sz;   // the base, below centre (screen y runs down)
    float sway = (0.05 + 0.07 * swayK) * sz * (1.0 + 2.2 * live.voice + 0.6 * live.pace) * (1.0 - 0.7 * st.drive);
    float sp = 1.0 + 1.3 * live.voice + 0.6 * live.pace;
    float ph1 = mh_drift(t, 0.85 * sp, 0.55, 3.0);
    float ph2 = mh_drift(t, 1.37 * sp, 0.50, 5.0);
    float flick = mh_drift(t, 2.4 * sp, 0.4, 7.0);
    float gust = fl.x * (fl.z > 0.5 ? 1.0 : -1.0);
    // The tip licks: the height flutters on two fast incommensurate rates.
    Hf *= 1.0 + (0.045 * sin(flick * 1.7) + 0.030 * sin(flick * 2.9 + 1.3)) * (1.0 + 1.5 * live.voice);
    // Breath pushes it over, fluttering as it goes.
    float lean = 0.20 * sz * live.voice * (0.75 + 0.25 * sin(ph1 * 1.9));
    float boost = (1.0 - 0.26 * live.voice) * (1.0 + 0.8 * st.complete);

    const int TAPS = 14;
    float ds = L / float(TAPS);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float glowAcc = 0.0, hotAcc = 0.0;
    for (int i = 0; i < TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float h = (yb - p.y) / Hf;   // 0 at the base, 1 at the tip
        // The light it throws into the glass, centred a third of the way up,
        // where a real flame's light comes from.
        vec3 dl = p - vec3(0.0, yb - Hf * 0.32, 0.0);
        glowAcc += exp(-dot(dl, dl) / (0.16 * sz * sz)) * fade * ds;
        if (h < -0.08 || h > 1.05) continue;
        float hc = clamp(h, 0.0, 1.0);

        float bend = hc * hc;
        float cx = sway * bend * (sin(ph1 + 2.2 * hc) * 0.7 + sin(ph2 + 3.1 * hc) * 0.3)
                 + (gust * 0.10 * sz + lean) * bend;
        float cz = sway * 0.6 * bend * sin(ph2 * 0.8 + 1.7 * hc + 1.0);
        vec3 tq = vec3(p.x - cx, 0.0, p.z - cz) / sz;
        float turb = mh_noise3(vec3(tq.x * 3.0, (p.y / sz) * 2.4 + flick * 0.9, tq.z * 3.0))
                   * (0.02 + 0.10 * hc * hc) * sz * (1.0 + 1.2 * live.voice);
        float r = length(vec2(p.x - cx - turb, p.z - cz));

        float prof = pow(hc, 0.50) * pow(1.0 - hc, 1.45) * 2.70;
        float d = r / (Wf * max(prof, 0.02));
        float sd = (d - 0.62) / 0.30;   // squared, not pow: the base is signed
        float shellL = exp(-sd * sd);
        float fill = exp(-d * d * 1.6) * 0.42;
        float vert = smoothstep(-0.10, 0.16, h) * (1.0 - smoothstep(0.70, 1.04, h));
        float heat = mix(0.50, 1.0, smoothstep(0.0, 0.20, hc)) * (1.0 - 0.40 * hc);
        float veil = exp(-d * d * 0.40) * vert * 0.14;
        float hu = (hc - 0.26) / 0.15;
        float hot = exp(-hu * hu) * exp(-d * d * 3.0) * 1.2;

        float e = ((shellL * 0.95 + fill) * heat * vert + veil) * fade * boost;
        hotAcc += hot * vert * fade * boost * (1.0 - 0.15 * live.voice) * trans * ds;
        acc.x += e * trans * ds;
        acc.y += e * (0.6 - hc * 1.6) * trans * ds;
        trans *= exp(-(1.6 * e + MH_EXT) * ds);
    }
    float halo = glowAcc * (0.32 + 0.30 * haloK) * (1.0 + 0.25 * live.voice + 0.6 * st.complete);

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

    float flameE = 0.58 * (1.0 - exp(-acc.x * 2.8)) + 0.50 * (1.0 - exp(-hotAcc * 3.0));
    float content = flameE + halo;
    float interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    // Hue climbs: the base on one neighbour, the tip and the halo on the other.
    float hue = (content > 1e-4 ? ((acc.x > 1e-4 ? acc.y / acc.x : 0.0) * flameE - halo * 0.3) / content : 0.0)
              * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.60 + 0.25 * live.voice, 0.45, 0.14);
    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * interior / max(e, 1e-4);
    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
