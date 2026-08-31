// DUET. Two lights orbiting a common centre inside the glass: the conversation.
//
// TWO THINGS IN ONE VOLUME IS A DEPTH PROBLEM, and solving it properly is the
// whole species. Two bright blobs going round each other on a flat disc is a
// loading spinner; two bodies passing in front of and behind one another with
// the far one visibly dimmer and partly eaten by the near one is a conversation
// happening in a space. Three mechanisms produce that and each is one line:
//
//   THE ORBIT IS TILTED and precesses, so the pair's plane is never edge-on for
//   long and never face-on at all. Face-on is the spinner; edge-on is a line.
//   THE FAR ONE IS DIMMER. Both bodies are solved at the view ray's closest
//   approach, so each knows how deep into the glass it is, and exp(-MH_EXT * s)
//   does the rest.
//   THE NEAR ONE OCCLUDES THE FAR ONE. That is the cue that turns "dimmer" into
//   "behind", and without it the pair reads as two lamps at different
//   brightnesses rather than as two objects at two depths.
//
// SPREAD IS THE TWO VOICES. One body sits a little warm of the anchor and the
// other a little cool of it: the difference between the two lights IS the
// content, and at spread 0 it degrades to a duet written in unison.
//
// LEVEL SHIFTS THE BALANCE, and this is the reading of level the species exists
// for. At rest the glow sways slowly between the two. As voice comes up it
// pushes decisively toward one of them: somebody has the floor. Not both
// brighter, which would say nothing; brighter THERE and dimmer here.
//
// ACTIVITY TIGHTENS AND QUICKENS the orbit, the way a busy exchange closes the
// distance between two people.
//
// RESPONDING BRAIDS THEM: the separation collapses by a third, the rate nearly
// doubles, and a weave switches on, so they wind around each other rather than
// merely circling faster. A braid is two things becoming one line without
// merging.
//
// THE GESTURE: every eight seconds or so the pair draws close and hurries once
// around each other before easing back out.
//
// SIZE: at 18 pt the orbit opens, both bodies grow by half, and the size ratio is
// pushed toward one so the smaller companion cannot vanish.

export const DUET = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float sepK    = clamp(c0, 0.0, 1.0);   // how far apart they hold
    float orbitK  = clamp(c1, 0.0, 1.0);   // how fast they go round
    float ratioK  = clamp(c2, 0.0, 1.0);   // how alike in size they are
    float spreadK = clamp(c3, 0.0, 1.0);   // the two voices

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.023 + 0.007 * mh_breath(t, 3.1), 0.0, 1.25);
    MHBody b = mh_body(uv, t, px, sh);

    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);

    vec4 fl = mh_flourish(t, 6.0, 8.3);

    // THE PLANE. Tilt bounded away from face-on and edge-on, wobbling slowly, and
    // precessing so the pair's geometry never repeats.
    float lean = 0.62 + 0.20 * sin(t * 0.037);
    float prec = mh_drift(t, 0.064, 0.45, 2.0);
    vec3 e1 = mh_spin(vec3(1.0, 0.0, 0.0), prec, 0.0);
    vec3 e2 = mh_spin(vec3(0.0, sin(lean), cos(lean)), prec, 0.0);
    vec3 nrm = cross(e1, e2);

    // Separation. Cadence closes it a little, responding a lot, the gesture
    // briefly, and success all the way in.
    float r = mix(0.30, 0.50, sepK) * mix(1.0, 1.36, small) * S
            * (1.0 - 0.14 * live.pace) * (1.0 - 0.34 * st.drive)
            * (1.0 - 0.30 * fl.x) * (1.0 - 0.62 * st.complete);

    float rate = (0.40 + 0.55 * orbitK)
               * (1.0 + 0.55 * live.pace + 0.90 * st.drive + 0.85 * fl.x);
    float psi = mh_drift(t, rate, 0.40, 3.0);

    // THE BRAID: a weave along the orbit's normal, opposite in sign for the two,
    // running at three times the orbital rate. Off at rest, on under drive.
    float braid = (0.16 * st.drive + 0.06 * fl.x) * S * sin(psi * 3.0);

    vec3 spoke = cos(psi) * e1 + sin(psi) * e2;
    vec3 A =  r * spoke + nrm * braid;
    vec3 B = -r * spoke - nrm * braid;

    // Sizes. The ratio closes toward one at small mounts so the companion cannot
    // disappear into a pixel.
    float wA = (0.145 + 0.030 * sepK) * S * mix(1.0, 1.50, small);
    float wB = wA * mix(0.52, 1.0, mix(ratioK, 1.0, small * 0.65));

    // THE BALANCE. A slow sway at rest, pushed decisively by voice.
    float sway = 0.5 + 0.15 * sin(mh_drift(t, 0.21, 0.50, 7.0));
    float bal = clamp(sway + 0.40 * live.voice, 0.06, 0.94);
    float brA = 2.0 * bal;
    float brB = 2.0 * (1.0 - bal);

    // Both bodies, at the ray's closest approach.
    vec3 toA = A - b.P;
    float sA = dot(toA, rd);
    float argA = max(dot(toA, toA) - sA * sA, 0.0) / max(wA * wA, 1e-6);
    float visA = (sA > 0.0 && sA < L) ? mh_inside(b.P + rd * sA) * exp(-MH_EXT * sA) : 0.0;
    float coreA = exp(-argA) * visA;

    vec3 toB = B - b.P;
    float sB = dot(toB, rd);
    float argB = max(dot(toB, toB) - sB * sB, 0.0) / max(wB * wB, 1e-6);
    float visB = (sB > 0.0 && sB < L) ? mh_inside(b.P + rd * sB) * exp(-MH_EXT * sB) : 0.0;
    float coreB = exp(-argB) * visB;

    // THE OCCLUSION, and it is the line that turns "dimmer" into "behind".
    // Whichever the ray reaches first eats the other by its own density here.
    float occA = 1.0, occB = 1.0;
    if (sA < sB) { occB = exp(-2.40 * coreA); } else { occA = exp(-2.40 * coreB); }

    float flare = 1.0 + 1.15 * st.complete;
    float eA = (coreA * 1.05 + mh_scatter(argA, 0.30) * visA) * brA * occA * flare;
    float eB = (coreB * 1.05 + mh_scatter(argB, 0.30) * visB) * brB * occB * flare;

    // The medium, and the ignition that travels out through it on success.
    float medAmt = mix(0.085, 0.044, small);
    vec2 acc = vec2(0.0);
    float trans = 1.0;
    float ds = L / float(MH_TAPS);

    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * ds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;

        float med = mh_medium(p, t, 2.2 / S) * medAmt;
        float e = med;
        if (st.complete > 0.001) {
            float sr = (length(p) - mix(0.02, 1.0, st.sweep)) / 0.22;
            e += st.complete * 0.26 * exp(-sr * sr);
        }
        acc.x += e * trans * ds;
        trans *= exp(-(2.20 * e + MH_EXT) * ds);
    }

    float interior = (acc.x * 3.60 + eA + eB) * b.m * mh_transmit(b.fres)
                   * (1.0 + 0.20 * st.settled);

    // THE TWO VOICES: A warm of the anchor, B cool of it, weighted by which body
    // this pixel is actually seeing.
    float hueW = (eA * 0.85 - eB * 1.0);
    float hue = (interior > 1e-4 ? hueW / max(eA + eB, 1e-4) : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.80 + 0.35 * live.voice, 0.42, 0.15);

    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * (eA + eB) / max(e, 1e-4);

    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(e - sf.spec - sf.glow, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
