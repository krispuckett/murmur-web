// OPAL. Internal play-of-colour: soft flashes drifting through the volume.
//
// NO STROBE, EVER, and that is the constraint the whole species is built
// around. Play-of-colour in a real opal is not a flicker; it is a slow shifting
// of where the light is coming from as the stone turns, and the eye reads it as
// depth rather than as an event. So every flash here is BORN AND ABSORBED
// SLOWLY: each one rides its own life envelope on a period between fourteen and
// twenty-two seconds, out of phase with the others, so no two arrive together
// and none of them ever appears or vanishes. The envelope has a floor rather
// than a zero, so a flash at its dimmest is still faintly present and there is
// no moment of switching on.
//
// FOUR FLASHES, SOLVED AT CLOSEST APPROACH. They are compact bodies, so five
// marched samples would draw the shape of the sampling; two dot products each
// draws the shape of the flash. Each carries the kit's scatter at a generous
// amplitude, because a flash inside an opal is mostly the glow it throws into
// the stone around it rather than the bright centre -- the scatter is the
// species here, not a finish on it.
//
// SPREAD DOES ITS WIDEST WORK, which is why this hero carries the collection's
// highest default and the one internal multiplier above the family cap. The
// four flashes sit at four points across the spread -- two either side of the
// anchor -- and the multiplier takes the extremes to about thirty-seven degrees
// of OKLAB hue at spread 1: still one hue family by the rail's own definition,
// and the widest this collection ever goes.
//
// LEVEL BLOOMS THEM: voice grows each flash and brightens it. ACTIVITY QUICKENS
// THE DRIFT, and only the drift -- cadence moves the flashes around, it does
// not light them, because the two signals doing different things is what lets a
// person read which one is happening.
//
// RESPONDING TURNS THEM INTO A PROCESSION: the drift directions align and the
// flashes brighten in sequence along that axis.
//
// SUCCESS: all four ignite together and settle, which is the only moment in the
// species where they are ever in phase -- and it reads as an event precisely
// because nothing else here ever is.
//
// SIZE: at 18 pt two flashes crossfade away and the two that remain are 70 per
// cent larger, because four soft blobs in a thirteen-point bead is a texture
// and two is a composition.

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

    let flashK = clamp(orb.c0, 0.0, 1.0);   // how strong the fire is
    let driftK = clamp(orb.c1, 0.0, 1.0);   // how fast they wander
    let softK = clamp(orb.c2, 0.0, 1.0);   // how diffuse each one is
    let spreadK = clamp(orb.c3, 0.0, 1.0);   // the play of colour itself

    let st = mh_state(orb.stateIndex, orb.stateTau);
    let live = mh_live(orb.level, orb.activity, orb.stateIndex);
    let small = mh_small(orb.size);
    let px = 1.0 / (max(min(orb.size.x, orb.size.y), 1.0) * max(orb.pixelScale, 1.0) * MH_R);

    let sh = mh_shape(0.022 + 0.008 * mh_breath(t, 7.4), 0.0, 1.22);
    let b = mh_body(uv, t, px, sh);

    let V = vec3f(0.0, 0.0, -1.0);
    let rd = mh_look(V, b.N, orb.tilt);
    let L = mh_exit(b.P, rd);

    let fl = mh_flourish(t, 13.0, 10.6);

    let drift = (0.055 + 0.075 * driftK) * (1.0 + 0.75 * live.pace + 0.95 * st.drive);
    let rad = (0.135 + 0.095 * softK) * S * mix(1.0, 1.70, small)
              * (1.0 + 0.30 * live.voice);
    let bright = (0.82 + 0.55 * flashK) * (1.0 + 0.85 * live.voice);

    // Two flashes crossfade away at the small mounts.
    let pairB = 1.0 - smoothstep(0.30, 0.72, small);

    // THE WIDEST SPREAD IN THE COLLECTION. See the header for why this species
    // gets a multiplier the others do not.
    let spreadAmt = spreadK * MH_SPREAD * 1.30;

    var flashE = 0.0;
    var flashH = 0.0;

    for (var k = 0; k < 4; k++) {
        let w = select(pairB, 1.0, (k < 2));
        if (w < 0.002) { continue; }
        let fk = f32(k);

        // THE LIFE. Periods 14.3, 17.1, 19.6 and 22.4 seconds, mutually
        // incommensurate and phase-offset, so the four are never in step and no
        // gap between arrivals repeats. sin^2 for flat ends -- nothing switches
        // on -- and a floor of 0.16 so the dimmest is still in the stone.
        let per = 14.3 + 2.7 * fk;
        let ph = fk * 1.97;
        let sn = sin(6.2831853 * t / per + ph);
        var life = 0.16 + 0.84 * sn * sn;
        // Responding brightens them in sequence along the procession axis.
        life = mix(life, 0.30 + 0.70 * max(sin(6.2831853 * t / 5.2 - fk * 1.4), 0.0), st.drive);
        life = mix(life, 1.0, st.complete * 0.85);

        // THE WANDER. Three incommensurate rates per flash, so each traces its
        // own slow closed-ish path and none of them repeats against another.
        var c = vec3f(0.44 * sin(drift * t * (0.83 + 0.11 * fk) + fk * 2.1),
                      0.40 * sin(drift * t * (0.67 + 0.13 * fk) + fk * 3.7 + 1.1),
                      0.42 * sin(drift * t * (0.95 + 0.09 * fk) + fk * 1.3 + 2.6));
        // Under drive they all lean the same way: a procession, not a swarm.
        c = mix(c, c * 0.55 + vec3f(0.42, -0.10, 0.18) * sin(6.2831853 * t / 5.2 - fk * 1.4),
                st.drive);

        let rk = rad * (0.80 + 0.30 * fract(fk * 0.37 + 0.21)) * (1.0 + 0.35 * fl.x * step(fk, 0.5));

        let to = c - b.P;
        let s = dot(to, rd);
        if (s <= 0.0 || s >= L) { continue; }
        let arg = max(dot(to, to) - s * s, 0.0) / max(rk * rk, 1e-6);
        let vis = mh_inside(b.P + rd * s) * exp(-MH_EXT * s);
        // The scatter carries most of the light: a flash in an opal is the glow
        // it throws into the stone more than it is its own centre.
        var e = (exp(-arg) * 0.55 + mh_scatter(arg, 0.46)) * vis * life * bright * w;

        flashE += e;
        // The four hues, two either side of the anchor.
        let hueK = (fk - 1.5) / 1.5;
        flashH += e * hueK;
    }

    let medAmt = mix(0.060, 0.032, small);
    var acc = vec2f(0.0);
    var trans = 1.0;
    let ds = L / f32(taps);
    for (var i = 0; i < taps; i++) {
        let p = b.P + rd * ((f32(i) + 0.5) * ds);
        let fade = mh_inside(p);
        if (fade <= 0.001) { continue; }
        var e = mh_medium(p, t, 2.1 / S) * medAmt;
        if (st.complete > 0.001) {
            let sr = (length(p) - mix(0.02, 1.0, st.sweep)) / 0.24;
            e += st.complete * 0.30 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    let interior = (acc.x * 3.40 + flashE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    let hue = (select(0.0, flashH / flashE, flashE > 1e-4)) * spreadAmt;

    let sf = mh_surface(b, t, small, orb.ink, orb.tilt, 0.80 + 0.35 * live.voice, 0.52, 0.14);

    var e = interior + sf.rim + sf.spec + sf.glow;
    let hueMix = hue * flashE / max(e, 1e-4);

    let pal = mh_palette(orb.ink, orb.tone, orb.tone2, orb.hueShift, orb.depth);
    return mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix, uv, pal, orb.glow, orb.ink);

}
