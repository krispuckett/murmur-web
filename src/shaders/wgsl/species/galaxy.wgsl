// GALAXY. A tilted spiral of light turning around a bright core.
//
// THE ARMS ARE A WAVE, NOT A PICTURE. A printed spiral rotated on a disk is the
// screensaver version, and the eye catches it inside a lap because everything
// moves together. A real spiral's arms are a density wave: they turn rigidly at
// their own pattern speed while the material passing through them turns faster
// near the centre and slower at the rim. So there are two clocks. The arms turn
// on pat; the fine texture inside them turns differentially on omega(r), read
// through two crossfaded layers on a ten second cycle so the shear never winds
// up into hairline rings however long the app runs.
//
// THE DISK IS SOLVED, NOT MARCHED. It is thin, so the view ray crosses its plane
// once and the surface density is read at that one point, scaled by how
// obliquely the ray crosses -- capped, so edge-on never flares to infinity. The
// thick glow the arms sit in is the part that IS marched, through the medium's
// five taps, so the spiral is light living in the glass rather than a decal.
//
// THE BULGE is an oblate glow solved in the disk's own frame, and the two are
// ordered: the near half of the disk dims the core behind it, and the core
// hides the far half of the disk. That occlusion is most of why it reads as a
// disk at an angle rather than a flat swirl.
//
// EXPOSED BELOW THE CREAM CLIFF. The rail's last segment is its steepest climb
// in lightness, and a broad area crossing it draws a flat plate with a hard
// edge. Under voice the whole inner disk did exactly that. So the arms are
// exposed through a soft curve that tops out in the amber tier, and only the
// bulge's small core is allowed over into cream.
//
// LEVEL brightens the arms and swells the core a little. ACTIVITY quickens both
// clocks. RESPONDING spins the pattern up and winds the arms tighter. The
// gesture is a nova: one knot on an arm flares and fades. SUCCESS sweeps a band
// of light outward through the disk.
//
// SIZE: at 18 pt the texture switches off, the arms broaden into soft bands and
// the disk and core grow. What survives is a tilted oval with a bright centre
// and two curved arms.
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

    let armsK = clamp(orb.c0, 0.0, 1.0);   // how defined the arms are
    let windK = clamp(orb.c1, 0.0, 1.0);   // how tightly they wind
    let dustK = clamp(orb.c2, 0.0, 1.0);   // the dark lane inside each arm
    let spreadK = clamp(orb.c3, 0.0, 1.0);

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.021 + 0.007 * mh_breath(t, 13.1), 0.0, 1.20);
    let b = mh_body(uv, t, px, sh);
    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);
    let fl = mh_flourish(t, 29.0, 11.0);

    // THE DISK: about 62 degrees from face-on, its line of nodes turning slowly
    // so the spiral is never seen from quite the same angle twice.
    let incl = 1.06 + 0.07 * sin(t * 0.037 + 0.4);
    let rollA = -0.38 + 0.12 * sin(t * 0.023 + 1.0);
    let n = mh_roll(vec3f(0.0, -sin(incl), cos(incl)), rollA);
    let e1 = normalize(cross(n, vec3f(0.0, 0.0, 1.0)));
    let e2 = cross(n, e1);

    // The two clocks: the pattern, and the differential texture inside it.
    let spin = 1.0 + 0.55 * live.pace + 1.30 * st.drive + 0.25 * live.voice;
    let pat = mh_drift(t, 0.30 * spin, 0.40, 3.0);

    var diskE = 0.0;
    var diskH = 0.0;
    var sDisk = 1e9;
    let den = dot(rd, n);
    if (abs(den) > 1e-4) {
        let s0 = -dot(b.P, n) / den;
        if (s0 > 0.0 && s0 < L) {
            let X = b.P + rd * s0;
            let x = dot(X, e1);
            let y = dot(X, e2);
            let rr = length(vec2f(x, y)) / (S * 1.16 * mix(1.0, 1.18, small));
            let ph = atan2(y, x);

            let expo = exp(-rr / 0.46);
            let outer = 1.0 - smoothstep(0.58, 0.92, rr);
            // The arms begin OUTSIDE the bulge. Started at the centre they wound
            // into a tight bright S that read as a logo rather than a galaxy.
            let inner = smoothstep(0.10, 0.30, rr);

            // Two trailing log-spiral arms.
            let pitch = mix(0.36, 0.20, windK) * (1.0 - 0.25 * st.drive);
            let lr = log(max(rr, 0.03));
            let armPh = 2.0 * (ph - lr / pitch - pat);
            let sharp = mix(mix(1.2, 2.6, armsK), 0.8, small);
            let arm = pow(max(0.5 + 0.5 * cos(armPh), 0.0), sharp);
            let lane = pow(max(0.5 + 0.5 * cos(armPh + 0.85), 0.0), 7.0) * dustK * (1.0 - small);

            // The differential texture: two layers on offset cycles, each
            // sheared only half a cycle before it fades and the other takes over.
            var tex = 0.0;
            let texGate = mh_aa(6.2831853 * 7.0 / (MH_R * S), orb.size, orb.pixelScale) * (1.0 - small);
            if (texGate > 0.002) {
                const T: f32 = 10.0;
                let omega = 0.55 * spin / (rr + 0.22);
                for (var k = 0; k < 2; k++) {
                    let tl = t + f32(k) * T * 0.5;
                    let u = fract(tl / T);
                    let w = 1.0 - abs(2.0 * u - 1.0);
                    let pr = ph - omega * (u - 0.5) * T - pat;
                    let q = vec3f(rr * cos(pr), rr * sin(pr), floor(tl / T) * 3.7 + f32(k) * 11.0);
                    tex += w * mh_noise3(q * vec3f(7.0, 7.0, 1.0));
                }
                tex *= texGate;
            }
            let knots = smoothstep(0.05, 0.45, tex);

            var lift = 1.0;
            if (st.complete > 0.001) {
                let sr = (rr - mix(0.02, 0.85, st.sweep)) / 0.12;
                lift += st.complete * (0.35 + 2.0 * exp(-sr * sr));
            }

            var sigma = expo * outer
                        * (0.22 + 0.95 * inner * arm * (0.75 + 0.70 * knots) - 0.22 * lane)
                        * (1.0 + 0.35 * live.voice) * lift;

            // The nova: one knot on an arm flares and fades.
            if (fl.x > 0.002) {
                let nr = 0.22 + 0.30 * fl.z;
                let na = log(nr) / pitch + pat;
                let kp = nr * S * vec2f(cos(na), sin(na));
                let dd = vec2f(x, y) - kp;
                sigma += fl.x * 1.1 * exp(-dot(dd, dd) / (0.0011 * S * S));
            }

            let col = 1.0 / max(abs(den), 0.26);
            diskE = max(sigma, 0.0) * col * exp(-MH_EXT * s0) * mh_inside(X);
            // Hue walks outward: the inner disk on one neighbour, the outer arms
            // on the other.
            diskH = diskE * clamp(rr * 2.6 - 0.55, -1.0, 1.0);
            sDisk = s0;
        }
    }

    // THE BULGE, solved in the disk's frame with the normal axis squashed.
    const FLAT: f32 = 1.8;
    let Pp = vec3f(dot(b.P, e1), dot(b.P, e2), dot(b.P, n) * FLAT);
    let Dp = vec3f(dot(rd, e1), dot(rd, e2), dot(rd, n) * FLAT);
    let dl = max(length(Dp), 1e-4);
    let Dn = Dp / dl;
    let bq = dot(Pp, Dn);
    let perp2 = max(dot(Pp, Pp) - bq * bq, 0.0);
    let sB = -bq / dl;
    let sb = (0.23 + 0.03 * armsK) * S * mix(1.0, 1.40, small) * (1.0 + 0.08 * live.voice);
    let core = exp(-perp2 / (sb * sb * 0.28));
    let halo = exp(-perp2 / (sb * sb * 2.4));
    let bAtt = exp(-MH_EXT * max(sB, 0.0));
    // The core hides the far half of the disk.
    if (sDisk >= sB) { diskE *= 1.0 - 0.75 * core; }

    // The medium, with the thick disk in it: the soft volumetric glow the arms
    // sit in, so the spiral is light in the glass rather than a printed decal.
    let medAmt = mix(0.042, 0.026, small);
    var medE = 0.0;
    var mtrans = 1.0;
    let mds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * mds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.0 / S) * medAmt;
        let hgt = dot(p, n);
        let rad = length(p - n * hgt) / S;
        let thick = exp(-abs(hgt) / (0.085 * S)) * exp(-rad / 0.46) * (1.0 - smoothstep(0.55, 0.95, rad));
        e += thick * (0.42 + 0.25 * live.voice);
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }

    let armsE = 0.58 * (1.0 - exp(-diskE * 0.95));
    // The near half of the disk dims the core behind it.
    let coreE = 1.05 * core * (1.0 + 0.20 * live.voice) * (1.0 + 0.6 * st.complete) * bAtt
                * (select(1.0, 1.0 - clamp(diskE * 0.25, 0.0, 0.35), sDisk < sB));
    let haloE = 0.55 * (1.0 - exp(-halo * 0.75 * (1.0 + 0.3 * live.voice))) * bAtt;
    let content = armsE + coreE + haloE;
    let interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, ((select(0.0, diskH / diskE, diskE > 1e-4)) * armsE - (coreE + haloE) * 0.45) / content, content > 1e-4))
              * spreadK * MH_SPREAD;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.66 + 0.28 * live.voice, 0.50, 0.13);
    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * interior / max(e, 1e-4);
    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
