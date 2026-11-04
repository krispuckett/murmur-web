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

export const HORIZON = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float diskK   = clamp(c0, 0.0, 1.0);   // how wide and bright the disk is
    float bendK   = clamp(c1, 0.0, 1.0);   // how hard the well pulls
    float swirlK  = clamp(c2, 0.0, 1.0);   // how fast the disk turns
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.006 * mh_breath(t, 17.3), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);
    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);
    vec4 fl = mh_flourish(t, 31.0, 10.5);

    float sz = S * 1.12 * mix(1.0, 1.20, small);
    float rh = 0.150 * sz;                                  // the well
    float rin = rh * 1.95, rout = (0.64 + 0.10 * diskK) * sz;
    float kG = (0.095 + 0.045 * bendK) * sz;                // the pull

    float incl = 1.36 + 0.05 * sin(t * 0.029);
    float rollA = 0.16 + 0.10 * sin(t * 0.019 + 2.0);
    vec3 n = normalize(mh_roll(vec3(0.0, -sin(incl), cos(incl)), rollA));
    vec3 e1 = normalize(cross(n, vec3(0.0, 0.0, 1.0)));
    vec3 e2 = cross(n, e1);

    float spin = 1.0 + 0.6 * live.pace + 1.2 * st.drive + 0.3 * live.voice;
    float omega0 = (0.55 + 0.35 * swirlK) * spin;

    // THE MARCH. Uniform steps, a quarter of a unit longer than the straight
    // chord because a bent ray travels further; the pull bends it every step.
    const int STEPS = 34;
    float ds = (L + 0.25) / float(STEPS);
    vec3 p = b.P, v = rd;
    float trans = 1.0, diskE = 0.0, diskH = 0.0;
    bool captured = false;
    float prevSide = dot(p, n);
    float closest = 1e9;
    for (int i = 0; i < STEPS; i++) {
        float r = length(p);
        closest = min(closest, r);
        v = normalize(v - kG * p / max(r * r * r, 1e-4) * ds);
        vec3 q = p + v * ds;
        if (length(q) < rh) { captured = true; break; }
        float side = dot(q, n);
        if (side * prevSide < 0.0) {
            // A crossing of the disk's plane, interpolated to where it happened.
            vec3 X = mix(p, q, prevSide / (prevSide - side));
            float x = dot(X, e1), y = dot(X, e2);
            float rr = length(vec2(x, y));
            if (rr > rin * 0.85 && rr < rout * 1.1) {
                float ph = atan(y, x);
                float inner = smoothstep(rin * 0.85, rin * 1.25, rr);
                float outer = 1.0 - smoothstep(rout * 0.55, rout * 1.05, rr);
                float prof = pow(rin / rr, 1.15) * inner * outer;

                float tex = 0.0;
                const float T = 8.0;
                float om = omega0 * pow(rin / rr, 1.5);
                for (int k = 0; k < 2; k++) {
                    float tl = t + float(k) * T * 0.5;
                    float u = fract(tl / T);
                    float w = 1.0 - abs(2.0 * u - 1.0);
                    float pr = ph - om * (u - 0.5) * T - omega0 * 0.4 * t;
                    vec3 qn = vec3(cos(pr) * rr / sz * 3.0, sin(pr) * rr / sz * 3.0,
                                       rr / sz * 14.0 + floor(tl / T) * 5.3 + float(k) * 9.0);
                    tex += w * mh_noise3(qn);
                }
                float streaks = 0.62 + 0.55 * tex * (1.0 - small);

                // The beaming: the approaching side is the bright side.
                vec3 vdir = normalize(cross(n, X) + 1e-5);
                float g = 1.0 + 0.30 * sqrt(rin / rr) * dot(vdir, -v);
                float dop = g * g * g;

                float lift = 1.0;
                if (st.complete > 0.001) {
                    float sr = (rr - mix(rin, rout, st.sweep)) / (0.10 * sz);
                    lift += st.complete * (0.4 + 2.0 * exp(-sr * sr));
                }
                float hot = 0.0;
                if (fl.x > 0.002) {
                    float ha = fl.z * 6.2831853 + omega0 * 2.2 * t;
                    vec2 dd = vec2(x, y) - rin * 1.45 * vec2(cos(ha), sin(ha));
                    hot = fl.x * 2.2 * exp(-dot(dd, dd) / (0.0035 * sz * sz));
                }
                float em = (prof * streaks * dop + hot) * (0.85 + 0.45 * diskK) * lift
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
        if (length(p) > 1.25) break;
    }

    // THE PHOTON RING, from how close the ray came.
    float ringW = rh * mix(0.18, 0.45, small);
    // A square rather than pow(x, 2): the base is signed, and pow on a negative
    // base is undefined in GLSL and WGSL, which the web port compiles this to.
    float ru = (closest - rh * 1.18) / ringW;
    float ring = captured ? 0.0
               : exp(-ru * ru) * (0.55 + 0.6 * live.voice + 1.2 * st.complete);

    float medAmt = mix(0.040, 0.026, small);
    float medE = 0.0, mtrans = 1.0;
    float mds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 pp = b.P + rd * ((float(i) + 0.5) * mds);
        float fade = mh_inside(pp);
        if (fade <= 0.001) continue;
        float e = mh_medium(pp, t, 2.0 / S) * medAmt;
        // The glow the disk throws into the glass: thick, soft, and unbent,
        // because it is haze around the figure rather than part of it.
        float hgt = dot(pp, n), rad = length(pp - n * hgt);
        e += exp(-hgt * hgt / (0.010 * sz * sz)) * smoothstep(rh, rin * 1.4, rad)
           * exp(-rad / (0.30 * sz)) * (0.55 + 0.30 * live.voice);
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }
    // The well swallows the haze too.
    if (captured) medE = 0.0;

    float content = diskE * 0.85 + ring * 0.9;
    float interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    float hue = (content > 1e-4 ? diskH * 0.85 / content : 0.0) * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.62 + 0.25 * live.voice, 0.50, 0.12);
    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * interior / max(e, 1e-4);
    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
