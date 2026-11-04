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

    let lengthK = clamp(orb.c0, 0.0, 1.0);   // how far round the arc goes
    let swayK = clamp(orb.c1, 0.0, 1.0);   // how much its plane wanders
    let pinK = clamp(orb.c2, 0.0, 1.0);   // how near the core it passes
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // hue along its length

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 6.1), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 11.0, 8.1);

    // THE ARC'S FRAME. Rolled and tilted so the curve is seen from a changing
    // angle, swaying at a rate the sway knob sets. Responding stills the wander
    // and takes the bow out.
    let sway = (0.30 + 0.60 * swayK) * (1.0 - 0.55 * st.drive);
    let ro = 0.55 + sway * 0.9 * sin(mh_drift(t, 0.052, 0.5, 1.0));
    let ay = mh_drift(t, 0.041, 0.55, 2.0);
    let ax = 0.30 + sway * 0.5 * sin(t * 0.037 + 2.2);

    // THE GEOMETRY. The arc's midpoint sits pin from the centre on the bow axis,
    // the circle has radius Rc, so its centre is at (pin - Rc) along that axis. A
    // tighter circle carries more arc before its ends run out to the edge, which
    // is the same trade a draughtsman makes to get a longer line out of a fixed
    // sheet: the shape it draws is a shallow catenary U rather than a comma.
    let pin = mix(0.30, 0.05, pinK) * (1.0 + 0.30 * live.voice + 0.35 * fl.x)
              * (1.0 - 0.40 * st.drive);
    let Rc = (0.58 + 0.14 * lengthK) * S;
    let span = (1.15 + 0.35 * lengthK) * mix(1.0, 0.78, small);

    // In the arc's own frame the bow axis is +y and the arc opens along x.
    let cz = pin * S - Rc;

    // A THREAD: 0.052 body units is five per cent of the sphere's radius, about
    // five pixels at 120 pt and two at 18 pt. Set purely by what reads as
    // calligraphic, which is what it should have been set by all along.
    let w = (0.042 + 0.022 * lengthK) * S * mix(1.0, 1.90, small);
    let bright = (0.90 + 0.85 * live.voice) * (1.0 + 0.45 * fl.x);

    let shimGate = mh_aa(6.2831853 * 4.2 / (MH_R * S), orb.size, orb.pixelScale) * (1.0 - small);
    let shimAmt = shimGate * (0.55 * live.pace + 0.75 * st.drive);

    let medAmt = mix(0.055, 0.030, small);

    // THE FILAMENT, INTEGRATED RATHER THAN SAMPLED. In the arc's frame the curve
    // is a plain circle in the xy plane and everything below is two dimensions
    // plus a z offset. For any point C on the curve the ray's closest approach is
    // two dot products; sampling that ALONG THE CURVE and taking the smallest
    // finds where the ray passes nearest the filament, and a parabola through the
    // winner and its neighbours refines it to well inside a sample interval,
    // which is what removes the beading discrete points would leave.
    let Pa = mh_spin(mh_roll(b.P, ro), ay, ax);
    let Ra = mh_spin(mh_roll(rd, ro), ay, ax);

    const NS: i32 = 20;
    var gv: array<f32, NS>;
    var tv: array<f32, NS>;
    var sv: array<f32, NS>;
    for (var i = 0; i < NS; i++) {
        var th = -span + (2.0 * span) * (f32(i) / f32(NS - 1));
        var C = vec3f(Rc * sin(th), cz + Rc * cos(th), 0.0);
        var D = C - Pa;
        var sc = dot(D, Ra);
        gv[i] = dot(D, D) - sc * sc;
        tv[i] = th;
        sv[i] = sc;
    }

    let dth = (2.0 * span) / f32(NS - 1);
    var filE = 0.0;
    var filH = 0.0;
    var thPick: array<f32, 2>;
    thPick[0] = 0.0; thPick[1] = 0.0;
    var partE: array<f32, 2>; partE[0] = 0.0; partE[1] = 0.0;

    for (var hf = 0; hf < 2; hf++) {
        let lo = hf * 10;
        let hi = lo + 9;
        var bi = lo;
        for (var i = lo + 1; i <= hi; i++) { if (gv[i] < gv[bi]) { bi = i; } }

        // Parabolic refinement, with the sample index pulled inside the array so
        // the three-point fit always has its neighbours.
        let ci = clamp(bi, 1, NS - 2);
        let y0 = gv[ci - 1];
        let y1 = gv[ci];
        let y2 = gv[ci + 1];
        let den = y0 - 2.0 * y1 + y2;
        let off = select(0.0, clamp(0.5 * (y0 - y2) / den, -1.0, 1.0), (abs(den) > 1e-7));
        var th = clamp(tv[ci] + off * dth, -span, span);

        var C = vec3f(Rc * sin(th), cz + Rc * cos(th), 0.0);
        var D = C - Pa;
        var sc = dot(D, Ra);
        let perp2 = max(dot(D, D) - sc * sc, 0.0);
        thPick[hf] = th;
        if (sc <= 0.0 || sc >= L) { continue; }

        // THE SPINDLE. Width and brightness both fall away from the middle on one
        // profile, so the thread is thickest and brightest at its centre and
        // vanishes to a point at each tip.
        let u = clamp(abs(th) / max(span, 1e-3), 0.0, 1.0);
        let prof = pow(max(1.0 - u * u, 0.0), 0.85);
        let wl = w * (0.28 + 0.72 * prof);

        // The angle between the ray and the curve's tangent. The floor is 0.58
        // rather than the 0.30 the geometry would allow: the 1 / sin(alpha)
        // amplification is real, but at three and a third it put a bright BULGE
        // wherever the filament leaned toward the viewer, and a thread with a
        // swelling two thirds along it is not brightest at its centre, which is
        // the whole of the brief. Capped at 1.7 the cue survives as a gentle
        // thickening and the spindle keeps its shape.
        let T = vec3f(cos(th), -sin(th), 0.0);
        let sinA = max(length(cross(Ra, T)), 0.58);

        // Current along the length, and the pulses that ride it.
        var run = 1.0;
        if (shimAmt > 0.002) { run += shimAmt * sin(th * 4.2 - t * 2.4); }
        var pulse = 0.0;
        if (fl.x > 0.002) {
            var pr = (th - mix(-span, span, fl.y)) / 0.34;
            pulse += fl.x * 0.95 * exp(-pr * pr);
        }
        if (st.complete > 0.001) {
            var pr = (th - mix(-span, span, st.sweep)) / 0.30;
            pulse += st.complete * 1.80 * exp(-pr * pr);
        }

        let ws = wl / sqrt(MH_SCATTER_K);          // the scatter's own width
        const SQRTPI: f32 = 1.7724539;
        let core = (wl * SQRTPI / sinA) * exp(-perp2 / (wl * wl));
        // The halo's coefficient is 0.09, not the 0.24 the other heroes give
        // their scatter, because this one is INTEGRATED rather than sampled. The
        // integral scales with width, so a halo 3.2 times wider carries 3.2 times
        // the light at the same coefficient -- it stopped being a glow around a
        // thread and became a wide band with a thread inside it.
        let halo = 0.09 * (ws * SQRTPI / sinA) * exp(-perp2 / (ws * ws));

        let vis = mh_inside(Pa + Ra * sc) * exp(-MH_EXT * sc);
        // Brightness falls off the centre faster than width does -- pow 1.35
        // against the width's linear ride on the same profile -- so the thread
        // reads as a stroke laid down with pressure in the middle and lifted at
        // both ends, rather than as a rod of even ink that happens to narrow.
        var e = (core + halo) * pow(prof, 1.35) * bright * run * (1.0 + pulse) * vis;

        partE[hf] = e;
    }

    // When the two halves land in the same place the second is a duplicate of the
    // first, not a second crossing.
    let sep = smoothstep(0.16, 0.44, abs(thPick[0] - thPick[1]));
    filE = partE[0] + partE[1] * sep;
    filH = (partE[0] * clamp(thPick[0] / max(span, 1e-3), -1.0, 1.0)
          + partE[1] * sep * clamp(thPick[1] / max(span, 1e-3), -1.0, 1.0));

    // The medium, still marched, and at the family's five taps: it is broad, so
    // five is honest for it, and it carries the only noise this hero reads.
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.0 / S) * medAmt;
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    // The closed-form integral scales with the thread's WIDTH, and the small
    // mounts widen it by 2.6 to hold the same pixel count -- so without this the
    // 18 pt tile came out three times brighter than the 300 pt one and blew
    // straight through the top of the rail. The compensation is the reciprocal of
    // the widening, which is what keeps one hero looking like one hero at every
    // mount.
    let interior = (acc.x * 3.40 + filE * 35.0 * mix(1.0, 0.52, small))
                   * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.9 * st.complete) * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, filH / filE, filE > 1e-5)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice, 0.30, 0.14);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (filE * 35.0 * mix(1.0, 0.52, small)) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
