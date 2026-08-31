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

export const OPAL = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float flashK   = clamp(c0, 0.0, 1.0);   // how strong the fire is
    float driftK   = clamp(c1, 0.0, 1.0);   // how fast they wander
    float softK    = clamp(c2, 0.0, 1.0);   // how diffuse each one is
    float spreadK  = clamp(c3, 0.0, 1.0);   // the play of colour itself

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.022 + 0.008 * mh_breath(t, 7.4), 0.0, 1.22);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 13.0, 10.6);

    float drift = (0.055 + 0.075 * driftK) * (1.0 + 0.75 * live.pace + 0.95 * st.drive);
    float rad = (0.135 + 0.095 * softK) * S * mix(1.0, 1.70, small)
              * (1.0 + 0.30 * live.voice);
    float bright = (0.82 + 0.55 * flashK) * (1.0 + 0.85 * live.voice);

    // Two flashes crossfade away at the small mounts.
    float pairB = 1.0 - smoothstep(0.30, 0.72, small);

    // THE WIDEST SPREAD IN THE COLLECTION. See the header for why this species
    // gets a multiplier the others do not.
    float spreadAmt = spreadK * MH_SPREAD * 1.30;

    float flashE = 0.0, flashH = 0.0;

    for (int k = 0; k < 4; k++) {
        float w = (k < 2) ? 1.0 : pairB;
        if (w < 0.002) continue;
        float fk = float(k);

        // THE LIFE. Periods 14.3, 17.1, 19.6 and 22.4 seconds, mutually
        // incommensurate and phase-offset, so the four are never in step and no
        // gap between arrivals repeats. sin^2 for flat ends -- nothing switches
        // on -- and a floor of 0.16 so the dimmest is still in the stone.
        float per = 14.3 + 2.7 * fk;
        float ph = fk * 1.97;
        float sn = sin(6.2831853 * t / per + ph);
        float life = 0.16 + 0.84 * sn * sn;
        // Responding brightens them in sequence along the procession axis.
        life = mix(life, 0.30 + 0.70 * max(sin(6.2831853 * t / 5.2 - fk * 1.4), 0.0), st.drive);
        life = mix(life, 1.0, st.complete * 0.85);

        // THE WANDER. Three incommensurate rates per flash, so each traces its
        // own slow closed-ish path and none of them repeats against another.
        vec3 c = vec3(0.44 * sin(drift * t * (0.83 + 0.11 * fk) + fk * 2.1),
                      0.40 * sin(drift * t * (0.67 + 0.13 * fk) + fk * 3.7 + 1.1),
                      0.42 * sin(drift * t * (0.95 + 0.09 * fk) + fk * 1.3 + 2.6));
        // Under drive they all lean the same way: a procession, not a swarm.
        c = mix(c, c * 0.55 + vec3(0.42, -0.10, 0.18) * sin(6.2831853 * t / 5.2 - fk * 1.4),
                st.drive);

        float rk = rad * (0.80 + 0.30 * fract(fk * 0.37 + 0.21)) * (1.0 + 0.35 * fl.x * step(fk, 0.5));

        vec3 to = c - b.P;
        float s = dot(to, rd);
        if (s <= 0.0 || s >= L) continue;
        float arg = max(dot(to, to) - s * s, 0.0) / max(rk * rk, 1e-6);
        float vis = mh_inside(b.P + rd * s) * exp(-MH_EXT * s);
        // The scatter carries most of the light: a flash in an opal is the glow
        // it throws into the stone more than it is its own centre.
        float e = (exp(-arg) * 0.55 + mh_scatter(arg, 0.46)) * vis * life * bright * w;

        flashE += e;
        // The four hues, two either side of the anchor.
        float hueK = (fk - 1.5) / 1.5;
        flashH += e * hueK;
    }

    float medAmt = mix(0.060, 0.032, small);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 2.1 / S) * medAmt;
        if (st.complete > 0.001) {
            float sr = (length(p) - mix(0.02, 1.0, st.sweep)) / 0.24;
            e += st.complete * 0.30 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        trans *= exp(-(2.00 * e + MH_EXT) * ds);
    }

    float interior = (acc.x * 3.40 + flashE) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.22 * st.settled);
    float hue = (flashE > 1e-4 ? flashH / flashE : 0.0) * spreadAmt;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.80 + 0.35 * live.voice, 0.52, 0.14);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * flashE / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
