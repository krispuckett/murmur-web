// COMET. One bright point on a tilted orbit inside the glass, trailing light.
//
// THE TRAIL IS NOT A HISTORY BUFFER. The obvious build -- remember where the
// point was and smear it -- is impossible here, because these shaders are
// stateless by contract: any time value has to render the correct frame. So the
// trail is solved geometrically instead. The orbit is a circle in a plane, so
// for any point in the volume the NEAREST POINT ON THAT CIRCLE is closed form:
// project into the plane's basis, pull the in-plane component out to the orbit
// radius, and the leftover is the distance to the tube. The angle of that
// nearest point, subtracted from the head's angle and wrapped, is exactly how
// long ago the head was there. Trail brightness is then a decay in that age.
//
// THE ORBIT IS TILTED AND PRECESSES, which is the reason this hero is in the
// collection: the point goes BEHIND the core of the glass and comes back around
// the front, and the interior march makes that legible as depth. A flat orbit
// would be a circle drawn on a disc and the species would be worthless.
//
// LEVEL SWELLS THE POINT'S LIGHT: the point gets fatter and hotter, not faster.
// Speed is cadence's job, and keeping the two signals on different axes is what
// lets a person read which one is happening.
//
// ACTIVITY TIGHTENS THE ORBIT: cadence pulls the radius in and quickens the
// travel. The two together read as winding up.
//
// RESPONDING STRETCHES THE TRAIL toward a full ring and drives the rate up: the
// point stops being a spark going round and becomes a streak with a head.
//
// SUCCESS IGNITES THE WHOLE ORBIT along the sweep -- the trail fills in behind
// the head all the way round, the head flares, and it settles back to a
// brighter spark.
//
// SPREAD (c3, default 0.3) rides the trail's AGE: the head is the anchor hue
// and the trail cools toward a neighbour as it fades.
//
// SIZE: at 18 pt the orbit radius grows (a small orbit inside a small body is a
// jitter, not a circling), the head grows by half, the trail SHORTENS to about
// a third of a lap, and the fog drops by half so the spark keeps the contrast
// to be seen at all.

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

    let tiltK = clamp(orb.c0, 0.0, 1.0);   // how far the orbit leans
    let trailK = clamp(orb.c1, 0.0, 1.0);   // how long the tail is
    let pointK = clamp(orb.c2, 0.0, 1.0);   // how big the head is
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // the trail's hue drift

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.024, 0.0, 1.30);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    // THE ORBIT PLANE. A tilt about x, then a slow eased precession about y, so
    // the plane's edge-on moment never lands twice in the same place. The tilt
    // is bounded away from both failures: face-on is a circle drawn on the
    // glass, edge-on is a line.
    let tau = mix(0.30, 1.05, tiltK);
    let prec = mh_drift(t, 0.070, 0.45, 2.0);
    let e1 = mh_spin(vec3f(1.0, 0.0, 0.0), prec, 0.0);
    let e2 = mh_spin(vec3f(0.0, sin(tau), cos(tau)), prec, 0.0);

    // Radius: pulled in by cadence, pushed out at small size so the circling is
    // parseable rather than a jitter in the middle.
    var r0 = mix(0.54, 0.66, small) * (1.0 - 0.24 * live.pace) * S;
    r0 = clamp(r0, 0.20, 0.70);

    // One lap in about six seconds at rest: slow enough to watch, fast enough
    // that the point is unambiguously travelling rather than drifting.
    let rate = 1.05 * (1.0 + 0.85 * live.pace + 0.95 * st.drive);
    let psi = mh_drift(t, rate, 0.38, 3.0);

    let head = r0 * (cos(psi) * e1 + sin(psi) * e2);

    // Head width. 0.040 body units is about three pixels at 120 pt; at 18 pt it
    // grows by half, which is about a pixel and a half -- a spark that is still
    // a spark rather than a stipple. The first cut ran at 0.086 and the head
    // was a soft blob half the size of the core it was supposed to be orbiting
    // inside: a point of light has to be a POINT or the trail behind it has
    // nothing to have come from.
    let hw = (0.028 + 0.030 * pointK) * (1.0 + 0.45 * live.voice)
             * mix(1.0, 1.55, small) * S;
    // The tail is WIDER than the nucleus, which is both true of comets and
    // necessary here: the trail is still sampled by the five taps, and a tube
    // thinner than the step would alias the way the head did.
    let tubeW = hw * 1.45;

    // Trail decay, in radians of age. The small mount SHORTENS it -- a full lap
    // of trail inside an 18 pt bead is a ring, and a ring is the wrong species.
    // At 1.22 radians the trail faded out barely a fifth of the way round and
    // read as a smudge behind the head; at 2.0 it carries most of a half-turn,
    // which is enough arc for the eye to see it CURVE -- and a trail that
    // curves is the only proof on offer that the orbit is a circle in three
    // dimensions rather than a streak.
    var decay = (1.30 + 2.60 * trailK) * (1.0 + 1.25 * st.drive)
                * mix(1.0, 0.40, small);
    if (st.complete > 0.001) {
        // SUCCESS: the orbit fills in behind the head, out to wherever the
        // sweep has reached, so the ignition runs the length of the path.
        decay = mix(decay, 9.0, st.sweep);
    }

    let headBright = (1.0 + 1.30 * live.voice) * (1.0 + 2.2 * st.complete)
                     * (1.0 + 0.25 * st.settled);
    // The dark hero of the luminous three: comet needs contrast around its
    // point more than it needs a filled body, so its fog runs at two thirds of
    // aura's.
    let medAmt = mix(0.055, 0.028, small);
    let nrm = cross(e1, e2);

    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);

    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }

        // THE NEAREST POINT ON THE ORBIT, in closed form.
        let u = dot(p, e1);
        let v = dot(p, e2);
        let w = dot(p, nrm);
        let q = sqrt(u * u + v * v);
        let dq = q - r0;
        let dist2 = dq * dq + w * w;

        // ...and how long ago the head was there. SIGNED, into -pi...pi, where
        // positive is behind the head and negative is the short arc ahead.
        let psiP = atan2(v, u);
        var age = psi - psiP;
        age = age - 6.2831853 * floor(age / 6.2831853 + 0.5);   // -pi ... pi

        // THE TRAIL HAS TO DIE BEFORE IT WRAPS. At a decay of 2.0 the trail is
        // still at a fifth when it comes round to meet its own head, and the
        // scatter halo carried that step out into a wide swath: what drew was a
        // hard-edged wedge cut through the glass along the head's own radius.
        // Two soft gradients meeting is a gradient; a soft gradient meeting a
        // step is the step.
        //
        // So the fall is explicitly taken to zero at BOTH ends of the wrapped
        // interval: an exponential behind the head, faded out over the last
        // stretch before pi, and a short exponential coma ahead of it that is
        // also gone by -pi. They meet again at the head itself at a value of
        // one, with a kink rather than a step -- and that kink sits under the
        // head's own bloom, which is where a comet keeps it too.
        var fall: f32;
        if (age >= 0.0) {
            fall = exp(-age / max(decay, 1e-3)) * (1.0 - smoothstep(2.30, 3.1416, age));
        } else {
            fall = exp(age / 0.30);
        }

        // The trail and the glow it throws into the glass, on one argument.
        let targ = dist2 / (tubeW * tubeW);
        let trail = (exp(-targ) + mh_scatter(targ, 0.22)) * fall;

        let med = mh_medium(p, t, 2.3 / S) * medAmt;
        var e = (trail * 1.55 + med) * fade;

        acc.x += e * trans * ds;
        // The hue rides the trail's age: the head true, the tail drifting to a
        // neighbour.
        acc.y += trail * 1.55 * fade * clamp(age / 3.1416, 0.0, 1.0) * trans * ds;
        trans *= exp(-(4.20 * e + MH_EXT) * ds);
    }

    let interior = acc.x * 4.20 * b.m * mh_transmit(b.fres) * (1.0 + 0.20 * st.settled);
    let hue = -(select(0.0, acc.y / acc.x, acc.x > 1e-4)) * spreadK * MH_SPREAD * 1.4;

    // THE HEAD IS SOLVED, NOT SAMPLED, and this is the one place in the file
    // where five taps were not enough. The head is 0.043 body units across and
    // the march steps about 0.38, so whether a ray caught it at all depended on
    // where the tap planes happened to fall: the point flickered as it moved,
    // and near the limb, where the refracted ray is long and the ghost image
    // lives, it rendered as a SECOND comet. A species whose whole brief is one
    // bright point cannot have two.
    //
    // So the head comes out of the loop and is evaluated at the ray's closest
    // approach to it, which for a straight ray and a point is two dot products.
    // sH is how far into the glass the closest approach is, so exp(-MH_EXT * sH)
    // dims the head when it is on the far side of its orbit -- which is the
    // depth cue that tells you the point went BEHIND the middle.
    let toH = head - b.P;
    let sH = dot(toH, rd);
    let dH2 = max(dot(toH, toH) - sH * sH, 0.0);
    var headE = 0.0;
    if (sH > 0.0 && sH < L) {
        let harg = dH2 / (hw * hw);
        let vis = mh_inside(b.P + rd * sH) * exp(-MH_EXT * sH) * mh_transmit(b.fres);
        // A SOFTER POINT THAT BLOOMS. Round one drove the narrow term to 1.55,
        // and a gaussian whose peak is that far above the rail's knee is flat
        // over most of its width: what draws is a disc of constant cream with a
        // step at its rim. At 0.92 the peak lands just into cream and the
        // shoulders keep their gradient, and the light that used to be in the
        // core is spent instead on the scatter -- ten times the area, blooming
        // into the medium, dimming with depth because MH_EXT is in vis.
        headE = (exp(-harg) * 0.92 + mh_scatter(harg, 0.30)) * headBright * vis * b.m;
    }

    // NOTHING ELSE IN THE GLASS. The specular is on the SHELL rather than in
    // the volume, but at 0.40 it was landing as a second warm light a third of
    // the way in from the rim and reading as a stray artifact next to a species
    // whose entire brief is one point. At 0.22 it is a catchlight.
    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice, 0.22, 0.15);

    var e = interior + headE + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * (interior + sf.rim * 0.7) / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
