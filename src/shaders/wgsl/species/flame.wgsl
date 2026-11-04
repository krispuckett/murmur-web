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

import { Orb, MHPalette, MHLive, MHState, MHShape, MHBody, MHSurface, MHDeform, MH_SPREAD, MH_R, MH_ETA, MH_EXT, MH_TILT, MH_SCATTER_K, mh_noise3, mh_palette, mh_shade, mh_tier, mh_lit, mh_aa, mh_containment, mh_spin, mh_roll, mh_live, mh_small, mh_state, mh_drift, mh_hash1, mh_flourish, mh_breath, mh_shape, mh_deform, mh_body, mh_refract, mh_look, mh_exit, mh_haze, mh_transmit, mh_scatter, mh_medium, mh_inside, mh_key, mh_surface, mh_present, mh_paper, MHBlob, MH_ISO, mh_ball } from "../lib/glass.wgsl";

@group(0) @binding(0) var<uniform> orb: Orb;

@fragment
fn fs_main(@location(0) fragUv: vec2f) -> @location(0) vec4f {
    // PORT: uv arrives y-down, which is the convention colorEffect hands Metal,
    // so the point-space position the body normalises against is one scale away
    // and needs no flip. The WebGL port had to invert gl_FragCoord to get here.
    let position = fragUv * orb.resolution / max(orb.pixelScale, 1e-3);
    let taps = i32(orb.taps);
    let tapsHi = i32(orb.tapsHi);

    let uv = (position - 0.5 * orb.size) / max(min(orb.size.x, orb.size.y), 1.0);
    let S = max(orb.formScale, 0.10);
    let t = orb.time * max(orb.speed, 0.0);

    let heightK = clamp(orb.c0, 0.0, 1.0);   // how tall the flame stands
    let swayK = clamp(orb.c1, 0.0, 1.0);   // how much air moves it at rest
    let haloK = clamp(orb.c2, 0.0, 1.0);   // how much light it throws into the glass
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 21.1), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);
    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);
    let fl = mh_flourish(t, 43.0, 9.6);

    let sz = S * mix(1.0, 1.18, small);
    var Hf = (1.12 + 0.14 * heightK) * sz * (1.0 + 0.14 * live.voice + 0.10 * st.drive + 0.18 * st.complete);
    let Wf = (0.25 + 0.03 * heightK) * sz * (1.0 - 0.10 * st.drive + 0.12 * st.complete - 0.16 * live.voice);
    let yb = 0.50 * sz;   // the base, below centre (screen y runs down)
    let sway = (0.05 + 0.07 * swayK) * sz * (1.0 + 2.2 * live.voice + 0.6 * live.pace) * (1.0 - 0.7 * st.drive);
    let sp = 1.0 + 1.3 * live.voice + 0.6 * live.pace;
    let ph1 = mh_drift(t, 0.85 * sp, 0.55, 3.0);
    let ph2 = mh_drift(t, 1.37 * sp, 0.50, 5.0);
    let flick = mh_drift(t, 2.4 * sp, 0.4, 7.0);
    let gust = fl.x * (select(-1.0, 1.0, fl.z > 0.5));
    // The tip licks: the height flutters on two fast incommensurate rates.
    Hf *= 1.0 + (0.045 * sin(flick * 1.7) + 0.030 * sin(flick * 2.9 + 1.3)) * (1.0 + 1.5 * live.voice);
    // Breath pushes it over, fluttering as it goes.
    let lean = 0.20 * sz * live.voice * (0.75 + 0.25 * sin(ph1 * 1.9));
    let boost = (1.0 - 0.26 * live.voice) * (1.0 + 0.8 * st.complete);

    const TAPS: i32 = 14;
    let ds = L / f32(TAPS);
    var acc = vec2f(0.0);
    var trans = 1.0;
    var glowAcc = 0.0;
    var hotAcc = 0.0;
    for (var i = 0; i < TAPS; i++) {
        var p = b.P + rd * ((f32(i) + 0.5) * ds);
        var fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        let h = (yb - p.y) / Hf;   // 0 at the base, 1 at the tip
        // The light it throws into the glass, centred a third of the way up,
        // where a real flame's light comes from.
        let dl = p - vec3f(0.0, yb - Hf * 0.32, 0.0);
        glowAcc += exp(-dot(dl, dl) / (0.16 * sz * sz)) * fade * ds;
        if (h < -0.08 || h > 1.05) { continue; }
        let hc = clamp(h, 0.0, 1.0);

        let bend = hc * hc;
        let cx = sway * bend * (sin(ph1 + 2.2 * hc) * 0.7 + sin(ph2 + 3.1 * hc) * 0.3)
                 + (gust * 0.10 * sz + lean) * bend;
        let cz = sway * 0.6 * bend * sin(ph2 * 0.8 + 1.7 * hc + 1.0);
        let tq = vec3f(p.x - cx, 0.0, p.z - cz) / sz;
        let turb = mh_noise3(vec3f(tq.x * 3.0, (p.y / sz) * 2.4 + flick * 0.9, tq.z * 3.0))
                   * (0.02 + 0.10 * hc * hc) * sz * (1.0 + 1.2 * live.voice);
        let r = length(vec2f(p.x - cx - turb, p.z - cz));

        let prof = pow(hc, 0.50) * pow(1.0 - hc, 1.45) * 2.70;
        let d = r / (Wf * max(prof, 0.02));
        let sd = (d - 0.62) / 0.30;   // squared, not pow: the base is signed
        let shellL = exp(-sd * sd);
        let fill = exp(-d * d * 1.6) * 0.42;
        let vert = smoothstep(-0.10, 0.16, h) * (1.0 - smoothstep(0.70, 1.04, h));
        let heat = mix(0.50, 1.0, smoothstep(0.0, 0.20, hc)) * (1.0 - 0.40 * hc);
        let veil = exp(-d * d * 0.40) * vert * 0.14;
        let hu = (hc - 0.26) / 0.15;
        let hot = exp(-hu * hu) * exp(-d * d * 3.0) * 1.2;

        var e = ((shellL * 0.95 + fill) * heat * vert + veil) * fade * boost;
        hotAcc += hot * vert * fade * boost * (1.0 - 0.15 * live.voice) * trans * ds;
        acc.x += e * trans * ds;
        acc.y += e * (0.6 - hc * 1.6) * trans * ds;
        trans *= exp(-(1.6 * e + MH_EXT) * ds);
    }
    let halo = glowAcc * (0.32 + 0.30 * haloK) * (1.0 + 0.25 * live.voice + 0.6 * st.complete);

    let medAmt = mix(0.042, 0.026, small);
    var medE = 0.0;
    var mtrans = 1.0;
    let mds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        var p = b.P + rd * ((f32(i) + 0.5) * mds);
        var fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.0 / S) * medAmt;
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }

    let flameE = 0.58 * (1.0 - exp(-acc.x * 2.8)) + 0.50 * (1.0 - exp(-hotAcc * 3.0));
    let content = flameE + halo;
    let interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    // Hue climbs: the base on one neighbour, the tip and the halo on the other.
    let hue = (select(0.0, ((select(0.0, acc.y / acc.x, acc.x > 1e-4)) * flameE - halo * 0.3) / content, content > 1e-4))
              * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.60 + 0.25 * live.voice, 0.45, 0.14);
    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * interior / max(e, 1e-4);
    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
