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

    let streamK = clamp(orb.c0, 0.0, 1.0);   // how fast the curtains travel
    let bendK = clamp(orb.c1, 0.0, 1.0);   // how hard they fold
    let heightK = clamp(orb.c2, 0.0, 1.0);   // how far up they reach
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // the curtains' hues

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.022 + 0.008 * mh_breath(t, 8.6), 0.0, 1.22);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 15.0, 11.3);

    // The display turns slowly so the curtains are never seen from the same
    // angle twice; responding stills the turn and leans it.
    let ay = mix(mh_drift(t, 0.047, 0.50, 2.0), 0.42, st.drive * 0.6);
    let ax = 0.16 + 0.10 * sin(t * 0.033);

    let flow = mh_drift(t, 0.26 + 0.34 * streamK, 0.45, 4.0)
               * (1.0 + 0.70 * live.pace + 0.95 * st.drive);
    let bend = (0.30 + 0.42 * bendK) * (1.0 + 0.45 * live.pace) * mix(1.0, 0.50, small);

    // Sheet thickness, and the widths that keep the read the same at both ends.
    let w = (0.105 + 0.030 * bendK) * S * mix(1.0, 2.00, small);
    let hi = (0.42 + 0.46 * heightK) * (1.0 + 0.45 * live.voice);

    let second = 1.0 - smoothstep(0.34, 0.76, small);
    let third = 1.0 - smoothstep(0.16, 0.54, small);
    let bright = (0.80 + 0.80 * live.voice) * (1.0 + 0.35 * st.drive);

    let striGate = mh_aa(6.2831853 * 6.5 / (MH_R * S), orb.size, orb.pixelScale) * (1.0 - small);

    let medAmt = mix(0.055, 0.030, small);

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        let q = mh_spin(p, ay, ax) / S;

        // UP IS NEGATIVE Y. A colorEffect's y runs DOWN the screen, so the body
        // frame's +y is the bottom of the picture -- and the first cut hung its
        // curtains from that, which put the bright foot along the TOP and the
        // fade going down. An upside-down aurora is not a subtle mistake; it
        // reads as light pouring in from above rather than as curtains standing
        // on something. One negation fixes it, and every use of height below
        // reads this rather than q.y.
        let yy = -q.y;

        // THE VERTICAL PROFILE, shared by all three curtains: a sharp foot and
        // a long fade upward. hi is how far the light reaches above the foot.
        let foot = smoothstep(-0.92, -0.52, yy);
        let rise = exp(-max(yy + 0.52, 0.0) / max(hi, 1e-3));
        let vert = foot * rise;

        // Three sheets. Each wanders at its own pair of frequencies, and their
        // phases are offset so they overlap rather than nest. The wander is
        // deliberately weighted toward DEPTH rather than height: a sheet whose
        // position swings hard with height leans, and three leaning sheets read
        // as diagonal streaks rather than as curtains hanging; the same swing
        // read in z folds the curtain toward and away from the viewer, which is
        // what an aurora does. So the height terms run at 1.1 and the depth
        // terms carry the larger share.
        let d0 = q.x - (-0.34 + bend * (0.55 * sin(1.10 * yy + flow) + 0.95 * sin(1.15 * q.z - flow * 0.7 + 2.1)));
        let d1 = q.x - ( 0.04 + bend * (0.55 * sin(0.85 * yy + flow * 1.18 + 2.4) + 1.00 * sin(1.55 * q.z - flow * 0.6 + 4.3)));
        let d2 = q.x - ( 0.40 + bend * (0.55 * sin(1.35 * yy + flow * 0.86 + 4.7) + 0.90 * sin(0.95 * q.z - flow * 0.9 + 1.4)));

        let a0 = (d0 * d0) / (w * w);
        let a1 = (d1 * d1) / (w * w * 1.25);
        let a2 = (d2 * d2) / (w * w * 0.85);

        let e0 = (exp(-a0) + mh_scatter(a0, 0.20));
        let e1 = (exp(-a1) + mh_scatter(a1, 0.20)) * second;
        let e2 = (exp(-a2) + mh_scatter(a2, 0.20)) * third;

        // The striation: fine vertical structure across the sheets.
        var stri = 1.0;
        if (striGate > 0.002) {
            stri += striGate * 0.32 * sin(q.z * 6.5 + yy * 1.7 - flow * 1.4);
        }

        // The surge, and success running it the whole width.
        var surge = 0.0;
        if (fl.x > 0.002) {
            var sr = (q.x - mix(-0.9, 0.9, fl.y)) / 0.42;
            surge += fl.x * 0.85 * exp(-sr * sr);
        }
        if (st.complete > 0.001) {
            var sr = (q.x - mix(-1.0, 1.0, st.sweep)) / 0.38;
            surge += st.complete * 1.70 * exp(-sr * sr);
        }

        let curtains = (e0 + e1 + e2) * vert * bright * stri * (1.0 + surge);
        // The three curtains at three hues, weighted by which one is here.
        let hueW = (e0 * -1.0 + e1 * 0.15 + e2 * 1.0) * vert * bright * stri;

        let med = mh_medium(p, t, 2.1 / S) * medAmt;
        var e = (curtains * 0.85 + med) * fade;

        acc.x += e * trans * ds;
        acc.y += hueW * 0.85 * fade * trans * ds;
        trans *= exp(-(2.90 * e + MH_EXT) * ds);
    }

    let interior = acc.x * 2.40 * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.75 * st.complete) * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice, 0.55, 0.14);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
