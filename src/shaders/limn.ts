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

export const LIMN = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float widthK  = clamp(c0, 0.0, 1.0);   // how thick the rim band is
    float travelK = clamp(c1, 0.0, 1.0);   // how fast the arc goes round
    float hintK   = clamp(c2, 0.0, 1.0);   // how much reaches the interior
    float spreadK = clamp(c3, 0.0, 1.0);   // the tail's hue drift

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    // The body is barely out of round and its shading gain is low: this hero's
    // rim is a designed shape and a lively normal would fight it for the same
    // pixels.
    MHShape sh = mh_shape(0.020, 0.0, 1.05);
    MHBody b = mh_body(uv, t, px, sh);

    // THE ARC'S POSITION. Responding flattens the easing toward constant and
    // roughly doubles the rate: a decisive sweep.
    float wobble = mix(0.62, 0.14, st.drive);
    float rate = (0.34 + 0.40 * travelK)
               * (1.0 + 0.95 * live.pace + 0.30 * live.voice) * (1.0 + 1.05 * st.drive);
    float phi0 = mh_drift(t, rate, wobble, 1.0);

    // SUCCESS drives one full extra lap on the sweep, so the ignition travels
    // rather than flashing in place. sweep is zero outside the state and the
    // whole term is read modulo a turn, so entering and leaving are invisible.
    phi0 += st.sweep * 6.2831853;

    float phi = atan(uv.y, uv.x);
    float aw = phi - phi0;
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
    float kHead = mix(9.0, 2.2, small) / (1.0 + 0.60 * live.voice);
    float kTail = mix(1.6, 0.95, small) / (1.0 + 0.35 * live.voice + 0.30 * st.drive);
    float offT  = mix(-1.05, -1.25, small) - 0.30 * st.drive;
    float headLobe = exp(kHead * (cos(aw) - 1.0));
    float tailLobe = exp(kTail * (cos(aw - offT) - 1.0));
    float arc = headLobe + 0.52 * tailLobe;

    // THE BAND. Where the light sits radially: just inside the silhouette, and
    // thickening with voice. 0.09 body units is about four pixels at 120 pt.
    // THE BAND HAS A CEILING, and it needs one: three multipliers stack here --
    // the width knob, voice, and the small mount -- and at 18 pt with somebody
    // talking they multiplied out to a band wider than the body's radius. What
    // that draws is a solid wedge of light reaching the middle of the sphere
    // with the arc's angular profile as its boundary, and an angular profile
    // read at that radius is a nearly straight line. A hard edge on an organic
    // form is the one thing this house never ships.
    float bw = min((0.070 + 0.055 * widthK) * (1.0 + 0.55 * live.voice)
                   * mix(1.0, 2.10, small) * S, 0.30);
    float dband = (b.rho - b.Rd * 0.965) / max(bw, 1e-3);
    float band = exp(-dband * dband) * b.m;

    // Fresnel keeps the light physically ON the edge rather than merely near
    // it, so the arc bends around the body's curvature instead of lying flat.
    float rimlight = band * (0.30 + 0.70 * pow(b.fres, 1.6));

    // SUCCESS CLOSES THE CIRCLE, once, for a breath. This is the only frame in
    // the species where a full even ring is correct: it is the pattern being
    // completed, and it opens again immediately.
    float ringClose = st.complete * band * 1.20;

    // The small mount lifts the arc by a third: the band is nearly three times
    // wider down there, so the same energy spread over three times the area
    // stopped reaching the rail's specular stop at all, and an 18 pt limn had
    // no cream in it anywhere. Wider AND brighter is what keeps the hierarchy.
    float rimE = rimlight * arc * (1.70 + 1.15 * live.voice) * mix(1.0, 1.15, small)
               * (1.0 + 1.6 * st.complete) * (1.0 + 0.30 * st.settled)
               + ringClose;

    // THE INTERIOR HINT. The arc as a direction in three dimensions; the volume
    // glows faintly where that light entered.
    vec3 arcDir = vec3(cos(phi0), sin(phi0), 0.0);
    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    float hintAmt = (0.22 + 0.38 * hintK) * (1.0 + 0.9 * live.voice)
                  * mix(1.0, 0.28, small);

    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);

    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;

        // The hint is strongest just under the arc and dies toward the middle,
        // because light entering a dark medium does not reach the far side. The
        // exponent came down from 3 to 2.2 on the note that the rim may bleed a
        // whisper more inward: a lower power is a wider wash.
        float lit = pow(clamp(dot(normalize(p + 1e-5), arcDir), 0.0, 1.0), 2.2);
        float reach = smoothstep(0.10, 0.85, length(p));
        float haze = mh_haze(p, t, 2.4 / S) * 0.55 + 0.45;

        // Even the dark hero gets a floor. Limn is meant to read as near-black
        // GLASS and not as a hole in the frame, and at 0.030 -- a third of what
        // the luminous heroes carry -- there is just enough fog for the far
        // wall to exist.
        float e = (lit * reach * haze * hintAmt + mh_medium(p, t, 2.4 / S) * 0.030) * fade;
        acc.x += e * trans * ds;
        acc.y += e * fade * trans * ds;
        trans *= exp(-(1.80 * e + MH_EXT) * ds);
    }

    float interior = acc.x * 3.00 * b.m * mh_transmit(b.fres) * (1.0 + 0.9 * st.complete);

    // SPREAD rides the tail: the head sits on the anchor hue and the light
    // behind it drifts toward a neighbour as it cools. The weight is the TAIL
    // LOBE'S OWN SHARE of the light at this pixel, which is both the honest
    // measure of how much of what I am seeing here is old light and, unlike the
    // wrapped angle the first cut used, periodic -- so the hue has no seam
    // either.
    float tailShare = 0.52 * tailLobe / max(headLobe + 0.52 * tailLobe, 1e-4);
    float hue = -tailShare * spreadK * MH_SPREAD;

    // THE SPHERE HAS TO BE THERE WHEN THE ARC IS NOT. The first cut set the
    // base rim near zero on the argument that a second rim would fill in the
    // dark half and turn the comma back into a ring, and it did avoid that --
    // and produced a crescent moon rather than a dark glass body with a lit
    // edge. 0.30 is the fitted middle: enough that the silhouette closes all
    // the way round and the eye reads a sphere, far too little to compete with
    // the arc, which runs four times brighter than it does.
    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.30, 0.78 + 0.35 * live.voice, 0.09);

    float e = interior + rimE + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (rimE + interior) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
