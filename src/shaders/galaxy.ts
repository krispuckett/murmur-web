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

export const GALAXY = `
    vec2 uv = (position - 0.5 * size) / max(min(size.x, size.y), 1.0);
    float S = max(formScale, 0.10);
    float t = time * max(speed, 0.0);

    float armsK   = clamp(c0, 0.0, 1.0);   // how defined the arms are
    float windK   = clamp(c1, 0.0, 1.0);   // how tightly they wind
    float dustK   = clamp(c2, 0.0, 1.0);   // the dark lane inside each arm
    float spreadK = clamp(c3, 0.0, 1.0);

    MHState st = mh_state(stateIndex, stateTau);
    MHLive live = mh_live(level, activity, stateIndex);
    float small = mh_small(size);
    float px = 1.0 / (max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0) * MH_R);

    MHShape sh = mh_shape(0.021 + 0.007 * mh_breath(t, 13.1), 0.0, 1.20);
    MHBody b = mh_body(uv, t, px, sh);
    vec3 V = vec3(0.0, 0.0, -1.0);
    vec3 rd = mh_look(V, b.N, tilt);
    float L = mh_exit(b.P, rd);
    vec4 fl = mh_flourish(t, 29.0, 11.0);

    // THE DISK: about 62 degrees from face-on, its line of nodes turning slowly
    // so the spiral is never seen from quite the same angle twice.
    float incl = 1.06 + 0.07 * sin(t * 0.037 + 0.4);
    float rollA = -0.38 + 0.12 * sin(t * 0.023 + 1.0);
    vec3 n = mh_roll(vec3(0.0, -sin(incl), cos(incl)), rollA);
    vec3 e1 = normalize(cross(n, vec3(0.0, 0.0, 1.0)));
    vec3 e2 = cross(n, e1);

    // The two clocks: the pattern, and the differential texture inside it.
    float spin = 1.0 + 0.55 * live.pace + 1.30 * st.drive + 0.25 * live.voice;
    float pat = mh_drift(t, 0.30 * spin, 0.40, 3.0);

    float diskE = 0.0, diskH = 0.0, sDisk = 1e9;
    float den = dot(rd, n);
    if (abs(den) > 1e-4) {
        float s0 = -dot(b.P, n) / den;
        if (s0 > 0.0 && s0 < L) {
            vec3 X = b.P + rd * s0;
            float x = dot(X, e1), y = dot(X, e2);
            float rr = length(vec2(x, y)) / (S * 1.16 * mix(1.0, 1.18, small));
            float ph = atan(y, x);

            float expo = exp(-rr / 0.46);
            float outer = 1.0 - smoothstep(0.58, 0.92, rr);
            // The arms begin OUTSIDE the bulge. Started at the centre they wound
            // into a tight bright S that read as a logo rather than a galaxy.
            float inner = smoothstep(0.10, 0.30, rr);

            // Two trailing log-spiral arms.
            float pitch = mix(0.36, 0.20, windK) * (1.0 - 0.25 * st.drive);
            float lr = log(max(rr, 0.03));
            float armPh = 2.0 * (ph - lr / pitch - pat);
            float sharp = mix(mix(1.2, 2.6, armsK), 0.8, small);
            float arm = pow(max(0.5 + 0.5 * cos(armPh), 0.0), sharp);
            float lane = pow(max(0.5 + 0.5 * cos(armPh + 0.85), 0.0), 7.0) * dustK * (1.0 - small);

            // The differential texture: two layers on offset cycles, each
            // sheared only half a cycle before it fades and the other takes over.
            float tex = 0.0;
            float texGate = mh_aa(6.2831853 * 7.0 / (MH_R * S), size, pixelScale) * (1.0 - small);
            if (texGate > 0.002) {
                const float T = 10.0;
                float omega = 0.55 * spin / (rr + 0.22);
                for (int k = 0; k < 2; k++) {
                    float tl = t + float(k) * T * 0.5;
                    float u = fract(tl / T);
                    float w = 1.0 - abs(2.0 * u - 1.0);
                    float pr = ph - omega * (u - 0.5) * T - pat;
                    vec3 q = vec3(rr * cos(pr), rr * sin(pr), floor(tl / T) * 3.7 + float(k) * 11.0);
                    tex += w * mh_noise3(q * vec3(7.0, 7.0, 1.0));
                }
                tex *= texGate;
            }
            float knots = smoothstep(0.05, 0.45, tex);

            float lift = 1.0;
            if (st.complete > 0.001) {
                float sr = (rr - mix(0.02, 0.85, st.sweep)) / 0.12;
                lift += st.complete * (0.35 + 2.0 * exp(-sr * sr));
            }

            float sigma = expo * outer
                        * (0.22 + 0.95 * inner * arm * (0.75 + 0.70 * knots) - 0.22 * lane)
                        * (1.0 + 0.35 * live.voice) * lift;

            // The nova: one knot on an arm flares and fades.
            if (fl.x > 0.002) {
                float nr = 0.22 + 0.30 * fl.z;
                float na = log(nr) / pitch + pat;
                vec2 kp = nr * S * vec2(cos(na), sin(na));
                vec2 dd = vec2(x, y) - kp;
                sigma += fl.x * 1.1 * exp(-dot(dd, dd) / (0.0011 * S * S));
            }

            float col = 1.0 / max(abs(den), 0.26);
            diskE = max(sigma, 0.0) * col * exp(-MH_EXT * s0) * mh_inside(X);
            // Hue walks outward: the inner disk on one neighbour, the outer arms
            // on the other.
            diskH = diskE * clamp(rr * 2.6 - 0.55, -1.0, 1.0);
            sDisk = s0;
        }
    }

    // THE BULGE, solved in the disk's frame with the normal axis squashed.
    const float FLAT = 1.8;
    vec3 Pp = vec3(dot(b.P, e1), dot(b.P, e2), dot(b.P, n) * FLAT);
    vec3 Dp = vec3(dot(rd, e1), dot(rd, e2), dot(rd, n) * FLAT);
    float dl = max(length(Dp), 1e-4);
    vec3 Dn = Dp / dl;
    float bq = dot(Pp, Dn);
    float perp2 = max(dot(Pp, Pp) - bq * bq, 0.0);
    float sB = -bq / dl;
    float sb = (0.23 + 0.03 * armsK) * S * mix(1.0, 1.40, small) * (1.0 + 0.08 * live.voice);
    float core = exp(-perp2 / (sb * sb * 0.28));
    float halo = exp(-perp2 / (sb * sb * 2.4));
    float bAtt = exp(-MH_EXT * max(sB, 0.0));
    // The core hides the far half of the disk.
    if (sDisk >= sB) diskE *= 1.0 - 0.75 * core;

    // The medium, with the thick disk in it: the soft volumetric glow the arms
    // sit in, so the spiral is light in the glass rather than a printed decal.
    float medAmt = mix(0.042, 0.026, small);
    float medE = 0.0, mtrans = 1.0;
    float mds = L / float(MH_TAPS);
    for (int i = 0; i < MH_TAPS; i++) {
        vec3 p = b.P + rd * ((float(i) + 0.5) * mds);
        float fade = mh_inside(p);
        if (fade <= 0.001) continue;
        float e = mh_medium(p, t, 2.0 / S) * medAmt;
        float hgt = dot(p, n), rad = length(p - n * hgt) / S;
        float thick = exp(-abs(hgt) / (0.085 * S)) * exp(-rad / 0.46) * (1.0 - smoothstep(0.55, 0.95, rad));
        e += thick * (0.42 + 0.25 * live.voice);
        medE += e * mtrans * mds;
        mtrans *= exp(-(2.00 * e + MH_EXT) * mds);
    }

    float armsE = 0.58 * (1.0 - exp(-diskE * 0.95));
    // The near half of the disk dims the core behind it.
    float coreE = 1.05 * core * (1.0 + 0.20 * live.voice) * (1.0 + 0.6 * st.complete) * bAtt
                * (sDisk < sB ? 1.0 - clamp(diskE * 0.25, 0.0, 0.35) : 1.0);
    float haloE = 0.55 * (1.0 - exp(-halo * 0.75 * (1.0 + 0.3 * live.voice))) * bAtt;
    float content = armsE + coreE + haloE;
    float interior = (medE * 3.0 + content) * b.m * mh_transmit(b.fres) * (1.0 + 0.22 * st.settled);
    float hue = (content > 1e-4 ? ((diskE > 1e-4 ? diskH / diskE : 0.0) * armsE - (coreE + haloE) * 0.45) / content : 0.0)
              * spreadK * MH_SPREAD;

    MHSurface sf = mh_surface(b, t, small, inkColor, tilt, 0.66 + 0.28 * live.voice, 0.50, 0.13);
    float e = interior + sf.rim + sf.spec + sf.glow;
    float hueMix = hue * interior / max(e, 1e-4);
    MHPalette pal = mh_palette(inkColor, toneColor, tone2, hueShift, depth);
    fragColor = mh_present(interior + sf.rim, sf.spec, sf.glow, hueMix,
                           uv, pal, glow, inkColor, position, pixelScale);
`;
