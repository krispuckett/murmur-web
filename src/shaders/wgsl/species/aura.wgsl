// AURA. Ribbons of coloured light, drifting slowly INSIDE the glass.
//
// THE SPECIES IS ABOUT DEPTH, and the test it has to pass is that the ribbons
// cross in front of and behind one another rather than sliding past each other
// in a plane. Each ribbon is an open SHEET: a gently rippling surface passing
// right through the body, thin through its thickness, wide across its face,
// displaced along its own frame's normal and rolled and tilted differently from
// the others. The interior march then does the rest for free -- a tap that lands
// in a near sheet attenuates what the far ones contribute behind it, so the
// crossings resolve as occlusion rather than as addition.
//
// WHY SHEETS AND NOT LOOPS. A loop projects to an ellipse, and a band of finite
// thickness laid on an ellipse has two places where it turns edge-on to the
// viewer and pinches to nearly nothing. Those pinches are corners, and a stroke
// with a sharp turn in it IS calligraphy. A sheet has no turns because it has
// no ends inside the volume: it enters one side of the glass and leaves the
// other, the way a length of silk hanging in water does.
//
// LEVEL LIFTS AND QUICKENS THEM: voice deepens the ripple, speeds their travel,
// and brightens them, all three at once, because a ribbon that only got
// brighter would read as a dimmer being turned.
//
// ACTIVITY ADDS A FINE SHIMMER along them, gated by mh_aa so it switches itself
// off at the sizes where it would be moire.
//
// RESPONDING PUTS THEM IN FORMATION: the tilts converge halfway toward a common
// one and the travel roughly doubles. Only halfway, and the ROLLS do not
// converge at all: coincident sheets are one bright clot rather than a stream.
//
// SUCCESS IGNITES THEM ALONG THEIR LENGTH: a bright band runs once around the
// body on the state's sweep, and the whole interior lifts under it.
//
// SPREAD (c2) puts each ribbon on its own hue: one rotated warm, one cool, the
// third at the far end.
//
// SIZE: two ribbons is the default composition and the third is what c0 buys.
// The small mounts drop the third entirely, take the second to a third of its
// weight, and thicken what is left by 85 per cent.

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

    let ribbonK = clamp(orb.c0, 0.0, 1.0);   // how many, and how wide
    let swirlK = clamp(orb.c1, 0.0, 1.0);   // how fast they travel
    let spreadK = clamp(orb.c2, 0.0, 1.0);   // the hue conversation
    let d3K = clamp(orb.c3, 0.0, 1.0);   // how much depth they sweep

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    // The body: a whisper of deformation. This hero's business is inside, and a
    // wobbling shell would compete with the ribbons for the same attention.
    let sh = mh_shape(0.022 + 0.008 * mh_breath(t, 0.4), 0.0, 1.35);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    // TWO AT THE DEFAULT, THREE IF ASKED. Three wide ribbons inside a body this
    // small do not have room to stay three things: they overlap, and
    // overlapping ribbons are one ribbon with a complicated outline. Two
    // well-separated ones read as two, cross cleanly, and leave enough dark
    // glass between them for the crossing to mean something.
    //
    // The count comes down twice rather than once: the third goes by the chip,
    // the second follows it down to a third of its weight at the smallest
    // mount, and what is left at 18 pt is ONE ribbon with a companion behind
    // it. Both are crossfades and not switches, because a count that pops is a
    // count the eye catches.
    let third = smoothstep(0.55, 0.95, ribbonK) * (1.0 - smoothstep(0.22, 0.62, small));
    let second = mix(1.0, 0.34, smoothstep(0.52, 0.94, small));
    let w3 = 0.55 + 0.45 * ribbonK;

    // Three numbers describe one sheet: thickness, how wide across the face it
    // is before it fades out, and how much it undulates as it goes. Thickness
    // to width is about one to four, which is a ribbon; at one to one it would
    // be a slab.
    var wh = (0.105 - 0.020 * ribbonK) * mix(1.0, 1.85, small);
    var bw = (0.400 - 0.070 * ribbonK) * mix(1.0, 1.25, small);
    wh *= S; bw *= S;

    // TRAVEL. Eased, per-ribbon lanes, quickened by voice, by cadence and again
    // by responding. SLOWED BY NEARLY HALF from round one: a ribbon at 0.51
    // rad/s was something you decoded; at 0.29 it is something you watch.
    let rate = (0.17 + 0.24 * swirlK)
               * (1.0 + 0.85 * live.voice + 0.45 * live.pace + 1.05 * st.drive);
    let ph0 = mh_drift(t, rate,        0.40, 1.0);
    let ph1 = mh_drift(t, rate * 0.83, 0.52, 2.0) + 2.1;
    let ph2 = mh_drift(t, rate * 1.17, 0.34, 3.0) + 4.3;

    // THE RIPPLE, and it is the whole of depth3d: a flat sheet is a pane of
    // glass, and a sheet that rises and falls by a fifth of the radius as it
    // goes is cloth. Kept low deliberately: past about 0.3 the sheet folds back
    // on itself along the view ray and draws a bright seam where a fold is
    // edge-on -- the loop's cusp problem returning by another road.
    let amp = (0.098 + 0.130 * d3K) * (1.0 + 0.55 * live.voice) * mix(1.0, 0.78, small);

    // THE OFFSETS, and this is what puts the sheets at different DEPTHS. Each
    // is displaced along its own frame's normal, and since the frames are
    // rolled and tilted differently, three displacements along three different
    // directions put three surfaces genuinely apart in the volume. That
    // separation is what the parallax is made of.
    let of0 = mix(-0.26, -0.20, small);
    let of1 = mix( 0.24,  0.20, small);
    let of2 = 0.02;

    // THE AXES. Each ribbon has its own slow precession; responding pulls the
    // tilts halfway toward a common one. The rolls -- which are what keeps the
    // sheets in visibly different planes -- do not align at all. What drive
    // actually does is make them travel together and faster, in formation.
    let align = st.drive;
    let alignT = 0.5 * align;
    let ro0 = 0.15 + 0.22 * sin(t * 0.031);
    let ro1 = 2.05 + 0.26 * sin(t * 0.024 + 2.2);
    let ro2 = 3.85 + 0.20 * sin(t * 0.019 + 4.6);
    let ay0 = mix(mh_drift(t, 0.061, 0.5, 4.0),          0.30, alignT);
    let ax0 = mix(0.62 + 0.16 * sin(t * 0.043),          0.34, alignT);
    let ay1 = mix(mh_drift(t, 0.047, 0.6, 5.0) + 2.4,    0.30, alignT);
    let ax1 = mix(-0.78 + 0.14 * sin(t * 0.037 + 1.9),   0.34, alignT);
    let ay2 = mix(mh_drift(t, 0.039, 0.4, 6.0) + 4.7,    0.30, alignT);
    let ax2 = mix(0.06 + 0.20 * sin(t * 0.029 + 3.4),    0.34, alignT);

    // The shimmer's wavenumber in radians per uv unit, for the gate. The field
    // is read at 7.2 body units, and one body unit is MH_R uv units.
    let shimGate = mh_aa(6.2831853 * 7.2 / (MH_R * S), orb.size, orb.pixelScale)
                   * (1.0 - small);
    let shimAmt = shimGate * (0.20 + 0.75 * live.pace);

    // x: energy through the volume, y: the same energy weighted by hue offset.
    // Dividing one by the other at the end gives the hue this pixel's interior
    // actually is, rather than the hue of whichever ribbon was sampled last.
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        // ONE SHEET, three times. In the ribbon's own rolled and tilted frame
        // the surface is q.y = a ripple in q.x and q.z, offset along the
        // frame's normal; dh is the signed distance to it and q.z is how far
        // across its face this point is. Both go into one squared argument, so
        // the ribbon is a gaussian slab in one direction and a gaussian band in
        // the other, and every edge it has is diffuse in both.
        //
        // The ripple uses TWO incommensurate waves rather than one. One wave is
        // a corrugation and reads as a machined part; two at 1.7 and 1.1 with
        // different phases give the surface a slow irregular lift that never
        // repeats along its length, which is what cloth does.
        //
        // THE GRADIENT ALONG THE LENGTH is the other half of the silk read: a
        // ribbon of even brightness is a stroke however soft its edges are.
        // Each sheet is multiplied by one slow wave in q.x, drifting at its own
        // rate so the bright stretch travels ALONG the ribbon rather than with
        // it. Floor at 0.58, never zero: a ribbon that goes fully dark has been
        // cut into pieces, and pieces are not silk.

        // Ribbon 0.
        var q = mh_spin(mh_roll(p, ro0), ay0, ax0) / S;
        var dh = q.y - of0 - amp * (sin(1.70 * q.x + ph0) + 0.62 * sin(1.10 * q.z - ph0 * 0.8 + 2.1));
        let a0 = (dh * dh) / (wh * wh) + (q.z * q.z) / (bw * bw);
        let g0 = 0.58 + 0.42 * (0.5 + 0.5 * sin(2.1 * q.x - t * 0.083 + 0.7));
        let e0 = (exp(-a0) + mh_scatter(a0, 0.17)) * g0;

        // Ribbon 1. Different ripple frequencies so the two never breathe
        // together, and a wider face, because two identical ribbons at two
        // angles still read as one thing said twice.
        q = mh_spin(mh_roll(p, ro1), ay1, ax1) / S;
        dh = q.y - of1 - amp * 0.85 * (sin(1.30 * q.x + ph1) + 0.58 * sin(1.55 * q.z - ph1 * 0.7 + 4.3));
        let a1 = (dh * dh) / (wh * wh) + (q.z * q.z) / (bw * bw * 1.30);
        let g1 = 0.58 + 0.42 * (0.5 + 0.5 * sin(1.6 * q.x - t * 0.061 + 3.9));
        let e1 = (exp(-a1) + mh_scatter(a1, 0.17)) * g1 * second;

        // Ribbon 2, the one small sizes give up and the knob buys back.
        var e2 = 0.0;
        if (third > 0.002) {
            q = mh_spin(mh_roll(p, ro2), ay2, ax2) / S;
            dh = q.y - of2 - amp * 1.15 * (sin(2.10 * q.x + ph2) + 0.55 * sin(0.90 * q.z - ph2 * 0.9 + 1.4));
            let a2 = (dh * dh) / (wh * wh) + (q.z * q.z) / (bw * bw * 0.80);
            let g2 = 0.58 + 0.42 * (0.5 + 0.5 * sin(1.3 * q.x - t * 0.047 + 1.9));
            e2 = (exp(-a2) + mh_scatter(a2, 0.17)) * g2 * third;
        }

        // THE IGNITION travels around the ribbons on the success sweep. A von
        // Mises bump in the angle rather than a gaussian, because it wraps with
        // no seam: a seam here would be a dark notch running across all three
        // ribbons at once.
        var lap = 1.0;
        if (st.complete > 0.001) {
            let ang = atan2(p.z, p.x);
            lap += st.complete * (0.18 + 0.80 * exp(2.4 * (cos(ang - st.sweep * 6.2831853) - 1.0)));
        }

        var ribbons = (e0 + e1 + e2) * w3 * lap;

        if (shimAmt > 0.002) {
            ribbons *= 1.0 + shimAmt * mh_noise3(p * (7.2 / S) + vec3f(0.0, 0.0, t * 0.9));
        }

        // THE HUE CONVERSATION. Each ribbon carries its own offset; the sum is
        // weighted by which ribbon is actually at this tap, so a pixel where
        // two ribbons cross gets the average and the crossing reads as a blend
        // rather than as a hard seam between two colours.
        let hueW = (e0 * -0.70 + e1 * 0.55 + e2 * 1.0) * w3 * lap;

        // THE MEDIUM INTEGRATES: an amplitude that looks modest at one tap is
        // multiplied by the path length and the gain, so 0.085 became most of
        // the picture and the body turned into an orange ball. Budget it the
        // honest way -- amplitude times a typical path of about 1.8 times the
        // gain -- and 0.075 is a fog you can see the far wall through.
        let med = mh_medium(p, t, 2.6 / S) * 0.075;
        var e = (ribbons * 1.45 + med) * fade;

        acc.x += e * trans * ds;
        acc.y += hueW * 1.45 * fade * trans * ds;
        // Ribbons occlude: this is the line that turns three curves into three
        // depths. The coefficient is fitted against a capture -- at 9 the far
        // ribbon vanishes entirely and the body loses its sense of fullness, at
        // 1.5 nothing occludes anything and it is smoke again.
        trans *= exp(-(4.50 * e + MH_EXT) * ds);
    }

    // THE GAIN, and it is the number the whole species lives or dies on. A tap
    // through a ribbon's spine contributes about density 1 times 1.45 times a
    // segment of 0.38, so the gain puts that spine near 0.85 -- which mh_tier
    // reads as cream. The ribbon's shoulders land near 0.5, which is the amber
    // body, and the haze lands near 0.15, which is shell. Three tiers from one
    // number. THE SMALL MOUNT NEEDS LESS GAIN, NOT THE SAME: at 18 pt the
    // ribbons are more than twice as thick and the body is the same size, so a
    // far larger share of every ray is inside a ribbon.
    let interior = acc.x * 2.60 * mix(1.0, 0.92, small) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.45 * st.complete) * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD;

    // The rim's amplitude went UP when its exponent tightened: the same light
    // in an eighth of the width has to be brighter to be the same edge.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.88 + 0.40 * live.voice, 0.52, 0.16);
    // The rim borrows the interior's colour, because it IS the interior seen
    // edge-on through more glass. The specular does not: it is the key light.
    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
