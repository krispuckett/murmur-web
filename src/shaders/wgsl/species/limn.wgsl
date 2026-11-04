// LIMN. Near-dark glass whose EDGE is alive.
//
// THE SPECIES IS A NEGATIVE. Every other hero fills the volume and lets the rim
// finish it; this one empties the volume almost completely and puts everything
// into a single travelling arc of light on the silhouette. It exists because a
// collection of luminous bodies needs one that is mostly dark -- on a gallery
// wall it is the one your eye goes to second and stays on, and in a chat UI it
// is the one that does not compete with the text.
//
// NEVER A FULL EVEN RING. That is the whole brief, and it is enforced by the
// arc's profile: a bright head with a soft tail streaming off one side, built
// so the far side of the ring never rises past a dim glow.
//
// THE TRAVEL IS EASED, hard. A wobble of 0.62 means the arc hurries through
// part of its lap and dawdles through the rest -- a light going somewhere, not
// a light going round. At a constant rate this species was a spinner.
//
// LEVEL THICKENS AND BRIGHTENS IT: voice widens the radial band the arc lives
// in, widens the head, and lifts the whole thing. A quiet room gets a thin
// bright scratch of light; a person talking gets a broad warm blade of it. That
// is the deepest reading of level in the collection and it is why this hero is
// here.
//
// ACTIVITY QUICKENS THE TRAVEL, and only that.
//
// THE INTERIOR HOLDS ONLY A HINT of what the rim illuminates: a dot product
// against the sample's own direction, cubed. It costs one line and it is the
// difference between a rim drawn ON a dark disc and a rim lighting a dark
// VOLUME.
//
// RESPONDING: the arc stops wandering. The eased travel flattens toward
// constant, the rate roughly doubles, and the tail stretches.
//
// SUCCESS: the arc completes a full lap on the sweep and, at the moment of
// arrival, the rim briefly closes into the even ring it is otherwise never
// allowed to be. The presence's pattern is an incomplete circle; completing it
// is closing the circle.
//
// SIZE: at 18 pt the head widens and the band thickens nearly threefold, so
// what survives is one broad comma of light sweeping a dark bead.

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

    let widthK = clamp(orb.c0, 0.0, 1.0);   // how thick the rim band is
    let travelK = clamp(orb.c1, 0.0, 1.0);   // how fast the arc goes round
    let hintK = clamp(orb.c2, 0.0, 1.0);   // how much reaches the interior
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // the tail's hue drift

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    // The body is barely out of round and its shading gain is low: this hero's
    // rim is a designed shape and a lively normal would fight it for the same
    // pixels.
    let sh = mh_shape(0.020, 0.0, 1.05);
    let b = mh_body(uv, t, px, sh);

    // THE ARC'S POSITION. Responding flattens the easing toward constant and
    // roughly doubles the rate: a decisive sweep.
    let wobble = mix(0.62, 0.14, st.drive);
    let rate = (0.34 + 0.40 * travelK)
               * (1.0 + 0.95 * live.pace + 0.30 * live.voice) * (1.0 + 1.05 * st.drive);
    var phi0 = mh_drift(t, rate, wobble, 1.0);

    // SUCCESS drives one full extra lap on the sweep, so the ignition travels
    // rather than flashing in place. sweep is zero outside the state and the
    // whole term is read modulo a turn, so entering and leaving are invisible.
    phi0 += st.sweep * 6.2831853;

    let phi = atan2(uv.y, uv.x);
    var aw = phi - phi0;
    aw = aw - 6.2831853 * floor(aw / 6.2831853 + 0.5);      // wrapped to -pi...pi

    // THE COMMA, AND IT MUST CLOSE. The first cut built the asymmetry the
    // obvious way -- one gaussian in the angle, narrow ahead of the head and
    // wide behind it -- and it left a razor-thin dark seam down one radius of
    // the body. The two halves do not agree where the wrap happens: at plus and
    // minus pi the narrow side had fallen to 0.03 and the wide side was still
    // at 0.21, so the field simply steps. A gaussian in a wrapped angle is not
    // a periodic function and no amount of tuning makes it one.
    //
    // So the comma is built from two von Mises bumps instead, which ARE
    // periodic by construction because they are functions of cos(angle) alone.
    // A tight one at the head, and a broad one offset about a radian BEHIND it
    // at half the amplitude.
    //
    // The concentrations are set by what happens on the OPPOSITE side of the
    // ring: at 120 pt the far side sits at four per cent of the peak and at
    // 18 pt, where the gesture has to be much broader to be legible at all, it
    // reaches eleven. Eleven per cent is a dim glow opposite a bright arc. It
    // is not a ring, and the number was chosen by looking at where it started
    // to become one.
    let kHead = mix(9.0, 2.2, small) / (1.0 + 0.60 * live.voice);
    let kTail = mix(1.6, 0.95, small) / (1.0 + 0.35 * live.voice + 0.30 * st.drive);
    let offT = mix(-1.05, -1.25, small) - 0.30 * st.drive;
    let headLobe = exp(kHead * (cos(aw) - 1.0));
    let tailLobe = exp(kTail * (cos(aw - offT) - 1.0));
    let arc = headLobe + 0.52 * tailLobe;

    // THE BAND. Where the light sits radially: just inside the silhouette, and
    // thickening with voice. 0.09 body units is about four pixels at 120 pt.
    // THE BAND HAS A CEILING, and it needs one: three multipliers stack here --
    // the width knob, voice, and the small mount -- and at 18 pt with somebody
    // talking they multiplied out to a band wider than the body's radius. What
    // that draws is a solid wedge of light reaching the middle of the sphere
    // with the arc's angular profile as its boundary, and an angular profile
    // read at that radius is a nearly straight line. A hard edge on an organic
    // form is the one thing this house never ships.
    let bw = min((0.070 + 0.055 * widthK) * (1.0 + 0.55 * live.voice)
                   * mix(1.0, 2.10, small) * S, 0.30);
    let dband = (b.rho - b.Rd * 0.965) / max(bw, 1e-3);
    let band = exp(-dband * dband) * b.m;

    // Fresnel keeps the light physically ON the edge rather than merely near
    // it, so the arc bends around the body's curvature instead of lying flat.
    let rimlight = band * (0.30 + 0.70 * pow(b.fres, 1.6));

    // SUCCESS CLOSES THE CIRCLE, once, for a breath. This is the only frame in
    // the species where a full even ring is correct: it is the pattern being
    // completed, and it opens again immediately.
    let ringClose = st.complete * band * 1.20;

    // The small mount lifts the arc by a third: the band is nearly three times
    // wider down there, so the same energy spread over three times the area
    // stopped reaching the rail's specular stop at all, and an 18 pt limn had
    // no cream in it anywhere. Wider AND brighter is what keeps the hierarchy.
    let rimE = rimlight * arc * (1.70 + 1.15 * live.voice) * mix(1.0, 1.15, small)
               * (1.0 + 1.6 * st.complete) * (1.0 + 0.30 * st.settled)
               + ringClose;

    // THE INTERIOR HINT. The arc as a direction in three dimensions; the volume
    // glows faintly where that light entered.
    let arcDir = vec3f(cos(phi0), sin(phi0), 0.0);
    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let hintAmt = (0.22 + 0.38 * hintK) * (1.0 + 0.9 * live.voice)
                  * mix(1.0, 0.28, small);

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        // The hint is strongest just under the arc and dies toward the middle,
        // because light entering a dark medium does not reach the far side. The
        // exponent came down from 3 to 2.2 on the note that the rim may bleed a
        // whisper more inward: a lower power is a wider wash.
        let lit = pow(clamp(dot(normalize(p + 1e-5), arcDir), 0.0, 1.0), 2.2);
        let reach = smoothstep(0.10, 0.85, length(p));
        let haze = mh_haze(p, t, 2.4 / S) * 0.55 + 0.45;

        // Even the dark hero gets a floor. Limn is meant to read as near-black
        // GLASS and not as a hole in the frame, and at 0.030 -- a third of what
        // the luminous heroes carry -- there is just enough fog for the far
        // wall to exist.
        var e = (lit * reach * haze * hintAmt + mh_medium(p, t, 2.4 / S) * 0.030) * fade;
        acc.x += e * trans * ds;
        acc.y += e * fade * trans * ds;
        trans *= exp(-(1.80 * e + MH_EXT) * ds);
    }

    let interior = acc.x * 3.00 * b.m * mh_transmit(b.fres) * (1.0 + 0.9 * st.complete);

    // SPREAD rides the tail: the head sits on the anchor hue and the light
    // behind it drifts toward a neighbour as it cools. The weight is the TAIL
    // LOBE'S OWN SHARE of the light at this pixel, which is both the honest
    // measure of how much of what I am seeing here is old light and, unlike the
    // wrapped angle the first cut used, periodic -- so the hue has no seam
    // either.
    let tailShare = 0.52 * tailLobe / max(headLobe + 0.52 * tailLobe, 1e-4);
    let hue = -tailShare * spreadK * MH_SPREAD;

    // THE SPHERE HAS TO BE THERE WHEN THE ARC IS NOT. The first cut set the
    // base rim near zero on the argument that a second rim would fill in the
    // dark half and turn the comma back into a ring, and it did avoid that --
    // and produced a crescent moon rather than a dark glass body with a lit
    // edge. 0.30 is the fitted middle: enough that the silhouette closes all
    // the way round and the eye reads a sphere, far too little to compete with
    // the arc, which runs four times brighter than it does.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.30, 0.78 + 0.35 * live.voice, 0.09);

    var e = interior + rimE + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (rimE + interior) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
