// HORIZON. A small dark well with a thin disk of light circling it, and the
// disk's far side bent up over the top by its pull.
//
// ONE LOOP DOES ALL OF IT. The interior ray is integrated with a pull toward
// the centre: each step bends its direction by -k p / |p|^3 and moves on. Rays
// that pass close are captured, and their pixels are the well. Rays that skim it
// swing round and cross the disk's plane behind the well, which is what lifts
// the far half of the disk into an arch over the top and a thinner one under
// the bottom. And the closest any ray came is the photon ring, read straight
// off the march. Three effects that are usually three hacks fall out of one
// small integration.
//
// THE DISK IS NEARLY EDGE-ON, rocking a few degrees, because that is the angle
// at which the bent far side is unmistakable. Seen face-on it was a donut.
//
// IT TURNS DIFFERENTIALLY and it is BEAMED. Inner rings turn faster than outer
// ones, through the same two crossfaded layers galaxy uses so the streaks never
// wind up. And the side coming toward you is brighter than the side going away,
// by the cube of a small Doppler factor. That asymmetry is the cue that it is
// moving at all, and SPREAD spends itself on it: approaching one neighbour,
// receding the other.
//
// LEVEL brightens the disk and the ring. ACTIVITY quickens the turn. RESPONDING
// spins it up hard. The gesture is a hot spot circling the inner edge for a
// breath. SUCCESS sweeps a band of light outward through the disk while the
// ring ignites.
//
// SIZE: at 18 pt the streaks switch off, the ring thickens and the whole figure
// grows by a fifth. A dark dot with a bright edge and a line through it is
// still the figure.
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

    let diskK = clamp(orb.c0, 0.0, 1.0);   // how wide and bright the disk is
    let bendK = clamp(orb.c1, 0.0, 1.0);   // how hard the well pulls
    let swirlK = clamp(orb.c2, 0.0, 1.0);   // how fast the disk turns
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.006 * mh_breath(t, 17.3), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);
    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);
    let fl = mh_flourish(t, 31.0, 10.5);

    let sz = S * 1.12 * mix(1.0, 1.20, small);
    let rh = 0.150 * sz;                                  // the well
    let rin = rh * 1.95;
    let rout = (0.64 + 0.10 * diskK) * sz;
    let kG = (0.095 + 0.045 * bendK) * sz;                // the pull

    let incl = 1.36 + 0.05 * sin(t * 0.029);
    let rollA = 0.16 + 0.10 * sin(t * 0.019 + 2.0);
    let n = normalize(mh_roll(vec3f(0.0, -sin(incl), cos(incl)), rollA));
    let e1 = normalize(cross(n, vec3f(0.0, 0.0, 1.0)));
    let e2 = cross(n, e1);

    let spin = 1.0 + 0.6 * live.pace + 1.2 * st.drive + 0.3 * live.voice;
    let omega0 = (0.55 + 0.35 * swirlK) * spin;

    // THE MARCH. Uniform steps, a quarter of a unit longer than the straight
    // chord because a bent ray travels further; the pull bends it every step.
    const STEPS: i32 = 34;
    let ds = (L + 0.25) / f32(STEPS);
    var p = b.P;
    var v = rd;
    var trans = 1.0;
    var diskE = 0.0;
    var diskH = 0.0;
    var captured = false;
    var prevSide = dot(p, n);
    var closest = 1e9;
    for (var i = 0; i < STEPS; i++) {
        let r = length(p);
        closest = min(closest, r);
        v = normalize(v - kG * p / max(r * r * r, 1e-4) * ds);
        let q = p + v * ds;
        if (length(q) < rh) { captured = true; break; }
        let side = dot(q, n);
        if (side * prevSide < 0.0) {
            // A crossing of the disk's plane, interpolated to where it happened.
            let X = mix(p, q, prevSide / (prevSide - side));
            let x = dot(X, e1);
            let y = dot(X, e2);
            let rr = length(vec2f(x, y));
            if (rr > rin * 0.85 && rr < rout * 1.1) {
                let ph = atan2(y, x);
                let inner = smoothstep(rin * 0.85, rin * 1.25, rr);
                let outer = 1.0 - smoothstep(rout * 0.55, rout * 1.05, rr);
                let prof = pow(rin / rr, 1.15) * inner * outer;

                var tex = 0.0;
                const T: f32 = 8.0;
                let om = omega0 * pow(rin / rr, 1.5);
                for (var k = 0; k < 2; k++) {
                    let tl = t + f32(k) * T * 0.5;
                    let u = fract(tl / T);
                    let w = 1.0 - abs(2.0 * u - 1.0);
                    let pr = ph - om * (u - 0.5) * T - omega0 * 0.4 * t;
                    let qn = vec3f(cos(pr) * rr / sz * 3.0, sin(pr) * rr / sz * 3.0,
                                       rr / sz * 14.0 + floor(tl / T) * 5.3 + f32(k) * 9.0);
                    tex += w * mh_noise3(qn);
                }
                let streaks = 0.62 + 0.55 * tex * (1.0 - small);

                // The beaming: the approaching side is the bright side.
                let vdir = normalize(cross(n, X) + 1e-5);
                let g = 1.0 + 0.30 * sqrt(rin / rr) * dot(vdir, -v);
                let dop = g * g * g;

                var lift = 1.0;
                if (st.complete > 0.001) {
                    let sr = (rr - mix(rin, rout, st.sweep)) / (0.10 * sz);
                    lift += st.complete * (0.4 + 2.0 * exp(-sr * sr));
                }
                var hot = 0.0;
                if (fl.x > 0.002) {
                    let ha = fl.z * 6.2831853 + omega0 * 2.2 * t;
                    let dd = vec2f(x, y) - rin * 1.45 * vec2f(cos(ha), sin(ha));
                    hot = fl.x * 2.2 * exp(-dot(dd, dd) / (0.0035 * sz * sz));
                }
                let em = (prof * streaks * dop + hot) * (0.85 + 0.45 * diskK) * lift
                         * (1.0 + 0.50 * live.voice) * trans * mh_inside(X);
                diskE += em;
                diskH += em * clamp((g - 1.0) * 3.0, -1.0, 1.0);
                // The disk is mostly opaque: a far crossing seen through a near
                // one is dimmed by it.
                trans *= 1.0 - clamp(0.80 * inner * outer, 0.0, 0.85);
            }
        }
        prevSide = side;
        p = q;
        if (length(p) > 1.25) { break; }
    }

    // THE PHOTON RING, from how close the ray came.
    let ringW = rh * mix(0.18, 0.45, small);
    // A square rather than pow(x, 2): the base is signed, and pow on a negative
    // base is undefined in GLSL and WGSL, which the web port compiles this to.
    let ru = (closest - rh * 1.18) / ringW;
    let ring = select(exp(-ru * ru) * (0.55 + 0.6 * live.voice + 1.2 * st.complete), 0.0, captured);

    let medAmt = mix(0.040, 0.026, small);
    var medE = 0.0;
    var mtrans = 1.0;
    let mds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let pp = b.P + rd * ((f32(i) + 0.5) * mds);
        let fade = mh_inside(pp);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(pp, t, 2.0 / S) * medAmt;
        // The glow the disk throws into the glass: thick, soft, and unbent,
        // because it is haze around the figure rather than part of it.
        let hgt = dot(pp, n);
        let rad = length(pp - n * hgt);
        e += exp(-hgt * hgt / (0.010 * sz * sz)) * smoothstep(rh, rin * 1.4, rad)
           * exp(-rad / (0.30 * sz)) * (0.55 + 0.30 * live.voice);
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }
    // The well swallows the haze too.
    if (captured) { medE = 0.0; }

    let content = diskE * 0.85 + ring * 0.9;
    let interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, diskH * 0.85 / content, content > 1e-4)) * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.62 + 0.25 * live.voice, 0.50, 0.12);
    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * interior / max(e, 1e-4);
    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
