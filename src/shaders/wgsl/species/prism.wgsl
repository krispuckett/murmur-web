// PRISM. Light entering the glass and softly splitting inside it.
//
// THE ENTRY POINT IS NOT ARBITRARY, and this is the species' one non-negotiable.
// The shafts begin where the specular highlight is, because that is where the
// picture already says the light is coming from, and a prism whose beams enter
// somewhere else is a prism nobody believes for a second. mh_key is a shared
// function for exactly this reason: the highlight and the entry point read the
// same direction, including its slow drift.
//
// SHAFTS, NEVER RAYS. Each beam is a soft cone rather than a line: a gaussian in
// the perpendicular distance to its axis, whose width GROWS with distance from
// the entry, plus the kit's scatter on the same argument. A beam of constant
// width is a laser; a beam that opens as it travels is a shaft of light in a
// medium.
//
// THE SPLIT IS A FAN in one plane, which is what a prism does. The middle beam
// sits on the anchor hue and the outer two are rotated to either side, so SPREAD
// DOES REAL WORK HERE -- three neighbouring hues separated in space rather than
// mixed, which is the most literal use of the knob in the collection.
//
// LEVEL OPENS THE APERTURE. ACTIVITY RUNS DOWN THEM: cadence puts a travelling
// brightness along the shafts' length, gated by mh_aa.
//
// RESPONDING CONVERGES THEM. The fan closes toward a single strong shaft driving
// through the body -- the exact inverse of the gesture below, which is the point.
//
// THE GESTURE: every nine seconds or so the fan opens wider than it ever
// otherwise does and a bright pulse runs down the shafts to the far side.
//
// SIZE: at 18 pt the third beam crossfades away and the remaining two are nearly
// twice as wide, the travelling shimmer is gone, and the fan opens wider so the
// two are unmistakably two.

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

    let beamsK = clamp(orb.c0, 0.0, 1.0);   // how wide the shafts are
    let splitK = clamp(orb.c1, 0.0, 1.0);   // the fan's half-angle
    let driftK = clamp(orb.c2, 0.0, 1.0);   // how much the bundle swings
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // the hues the split separates

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 2.4), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 8.0, 9.1);

    // WHERE THE LIGHT ENTERS: the shared key, on the shell, swinging slowly.
    let sw = mh_drift(t, 0.048 + 0.040 * driftK, 0.52, 4.0);
    let key = mh_key(t);
    let O = normalize(key + (0.06 + 0.10 * driftK) * vec3f(sin(sw), cos(sw * 0.83), sin(sw * 0.61))) * 1.03;

    // WHERE THE BUNDLE IS AIMED, and this is the difference between shafts and
    // tadpoles. Pointing it at the centre sends the beams substantially AWAY from
    // the viewer, because the entry is on the front of the sphere; their length
    // then foreshortens to barely more than their width and three shafts render
    // as three blobs. Aiming instead at a point low and slightly toward the
    // viewer sends them across the body from upper left to lower right, almost in
    // the screen plane, so nearly their whole length is visible.
    let axis = normalize(vec3f(0.10, 0.62, 0.28) - O);
    // THE FAN MUST OPEN ACROSS THE SCREEN, NOT INTO IT. Taking u1 as the cross of
    // the axis with the view direction puts it in the screen plane by
    // construction, so the fan is always seen side-on and the split is always
    // visible. u2 is then the depth direction, used only for the small wobbles
    // that keep the beams from being coplanar.
    let u1 = normalize(cross(axis, vec3f(0.0, 0.0, 1.0)) + vec3f(1e-4, 0.0, 0.0));
    let u2 = normalize(cross(axis, u1));

    // THE FAN. Responding closes it; the gesture opens it wider than it ever
    // otherwise goes.
    let div = (0.17 + 0.42 * splitK) * mix(1.0, 1.35, small)
              * (1.0 - 0.62 * st.drive) * (1.0 + 0.55 * fl.x);
    let d0 = normalize(axis - u1 * div + u2 * (0.05 * sin(t * 0.071)));
    let d1 = normalize(axis + u2 * (0.06 * sin(t * 0.043 + 1.1)));
    let d2 = normalize(axis + u1 * div - u2 * (0.05 * sin(t * 0.059 + 2.2)));

    // THE OPENING RATE IS THE WHOLE SPECIES' BUDGET. At 0.155 body units per unit
    // travelled a beam is nearly four tenths wide at the far wall -- three of
    // those plus their scatter is one lit balloon, not a split. At 0.055 a shaft
    // roughly triples in width crossing the body: unmistakably opening, and still
    // three separable things when it arrives.
    let w0 = (0.038 + 0.035 * beamsK) * S * mix(1.0, 1.85, small) * (1.0 + 0.30 * live.voice);
    let wGrow = 0.040 + 0.035 * beamsK;

    let third = 1.0 - smoothstep(0.30, 0.72, small);
    let bright = (0.76 + 0.65 * live.voice) * (1.0 + 0.55 * st.drive);

    // The travelling brightness cadence puts down the shafts, and the gate that
    // retires it when a cycle would be under two pixels.
    let shimGate = mh_aa(6.2831853 * 5.4 / (MH_R * S), orb.size, orb.pixelScale) * (1.0 - small);
    let shimAmt = shimGate * 0.55 * live.pace;

    let medAmt = mix(0.058, 0.030, small);

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        let v = p - O;
        let vv = dot(v, v);

        // Beam 0.
        let s0 = dot(v, d0);
        let ww0 = w0 + wGrow * max(s0, 0.0);
        let a0 = max(vv - s0 * s0, 0.0) / (ww0 * ww0);
        let al0 = smoothstep(0.12, 0.46, s0) * (1.0 - smoothstep(1.60, 2.35, s0));
        let e0 = (exp(-a0) + mh_scatter(a0, 0.16)) * al0;

        // Beam 1, the middle of the fan and the one on the anchor hue.
        let s1 = dot(v, d1);
        let ww1 = w0 * 1.10 + wGrow * max(s1, 0.0);
        let a1 = max(vv - s1 * s1, 0.0) / (ww1 * ww1);
        let al1 = smoothstep(0.12, 0.46, s1) * (1.0 - smoothstep(1.60, 2.35, s1));
        let e1 = (exp(-a1) + mh_scatter(a1, 0.16)) * al1;

        // Beam 2, the one small mounts give up.
        var e2 = 0.0;
        var s2 = 0.0;
        if (third > 0.002) {
            s2 = dot(v, d2);
            let ww2 = w0 + wGrow * max(s2, 0.0);
            let a2 = max(vv - s2 * s2, 0.0) / (ww2 * ww2);
            let al2 = smoothstep(0.12, 0.46, s2) * (1.0 - smoothstep(1.60, 2.35, s2));
            e2 = (exp(-a2) + mh_scatter(a2, 0.16)) * al2 * third;
        }

        // Cadence runs light down the shafts; the gesture and success send one
        // decisive pulse down all of them together.
        var run = 1.0;
        if (shimAmt > 0.002) {
            run += shimAmt * sin(s1 * 5.4 - t * 2.6);
        }
        var pulse = 0.0;
        if (fl.x > 0.002) {
            var pr = (s1 - fl.y * 2.0) / 0.28;
            pulse += fl.x * 1.05 * exp(-pr * pr);
        }
        if (st.complete > 0.001) {
            var pr = (s1 - st.sweep * 2.1) / 0.26;
            pulse += st.complete * 1.60 * exp(-pr * pr);
        }

        let beams = (e0 + e1 + e2) * bright * run * (1.0 + pulse)
                    * (1.0 + 1.10 * st.complete);

        // The split IS the hue: the outer beams sit either side of the anchor and
        // the middle one on it, weighted by which beam this pixel is in.
        let hueW = (e0 * -1.0 + e2 * 1.0) * bright * run;

        let med = mh_medium(p, t, 2.2 / S) * medAmt;
        var e = (beams * 0.95 + med) * fade;

        acc.x += e * trans * ds;
        acc.y += hueW * 0.95 * fade * trans * ds;
        trans *= exp(-(2.60 * e + MH_EXT) * ds);
    }

    let interior = acc.x * 2.45 * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    // The catchlight marks where the light is entering, which is this species'
    // premise -- but it had to come down from 0.95. All three shafts converge at
    // the entry, so the brightest knot in the frame is there anyway; a hot
    // specular on top of it made one blob with legs, and the legs are the species.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice,
                              0.62 + 0.25 * live.voice, 0.15);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.6) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
