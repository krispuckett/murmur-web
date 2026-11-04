// The Glass kit, ported from Sources/Murmur/Shaders/MurmurGlass.metal.
//
// THE LESSON OF THE REFERENCE CLASS. The Siri and ChatGPT voice orbs do not
// differentiate by silhouette. Every one of them is the same soft volumetric
// glass body; what changes between them is what is happening INSIDE. So this
// family has exactly ONE body, written once and carefully below, and eighteen
// interiors. The body is the product. The heroes are what it is thinking about.
//
// WHAT THE BODY KIT IS: a deformed SDF sphere solved rather than marched, a
// real interior of five taps along the refracted view ray, a fresnel rim that
// is not a ring, one specular and a contact glow, absorption so the far side is
// genuinely dimmer than the near side, and the fresnel split that puts a real
// boundary between a bright reflective rim and the content behind it.
//
// PORT NOTES, and every divergence from the Metal is one of these four:
//
//   PORT: `position` is derived from gl_FragCoord rather than handed in.
//   colorEffect gives a point-space position with y running DOWN the screen;
//   gl_FragCoord runs UP from the bottom in device pixels. mh_position flips
//   and rescales, so every "screen y runs down" comment below still holds.
//
//   PORT: `fma(a, b, c)` is ESSL 3.10 and later, so it is written out as
//   a * b + c. Same value, one more rounding step that no display can show.
//
//   PORT: Metal's `select(a, b, cond)` becomes `mix(a, b, bvec)`, which has the
//   identical semantics in GLSL ES 3.00.
//
//   PORT: half4 arguments become vec4 and half4 returns become vec4 written to
//   `fragColor`. The uniforms carry the same sRGB 0...1 components SwiftUI
//   hands Metal, so nothing about the rail changes.
//
// Everything else -- every constant, every exponent, every fitted coefficient
// -- is the Metal's, unchanged, and the comments that justify the numbers come
// with them.

export const KIT = `#version 300 es
precision highp float;
precision highp int;

// The argument list, one for one with the Metal signature. position and
// currentColor are the two colorEffect supplies; position is derived below and
// currentColor is ignored by every hero, because the view mounts on an opaque
// rectangle.
uniform vec2  u_resolution;   // PORT: drawing-buffer size in device pixels, for the y flip
uniform vec2  u_size;         // view size in points
uniform float u_time;         // seconds; drives all motion
uniform float u_pixelScale;   // display scale, for the dither
uniform vec4  u_ink;          // the ground the field dissolves into
uniform vec4  u_tone;         // the single hue family anchor
uniform float u_hueShift;     // radians, walks the family
uniform float u_formScale;    // 1 = designed scale
uniform float u_speed;        // 1 = designed tempo
uniform float u_depth;        // palette range dial, 0.3 ... 2
uniform float u_glow;         // emission/presence dial
uniform float u_c0;           // character knob 0 (per-style meaning)
uniform float u_c1;
uniform float u_c2;
uniform float u_c3;
uniform float u_epoch;        // restart hook for settle arcs; no hero reads it
uniform float u_stateIndex;   // 0 idle ... 5 error
uniform float u_stateTau;     // seconds since the state was entered
uniform float u_level;        // live voice energy, 0..1, smoothed
uniform float u_activity;     // live typing/stream cadence, 0..1
uniform vec2  u_tilt;         // device attitude, roughly -1..1 each axis
uniform vec4  u_tone2;        // the duotone anchor; equal to tone means classic

// PORT: the interior tap count is a uniform rather than a constant, so it can
// come down with the rendered size. The Metal renders one mount at a time on a
// device with fragment budget to spare; a web page runs eighteen of these at
// once, and the march is the whole cost. Five is the designed number and what a
// large mount still gets; below that the taps come off in the order the picture
// can afford. Zero is a legal value: the loops simply do not run, and what is
// left is the rim, the specular and whatever the species solves in closed form.
uniform int u_taps;           // the family's five, scaled by rendered size
uniform int u_tapsHi;         // helix's twenty, likewise: its strands ARE the march

out vec4 fragColor;

// PORT: the one line that replaces colorEffect's supplied position.
vec2 mh_position() {
    return vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y) / max(u_pixelScale, 1e-3);
}

// MARK: - The copied kit

/// An integer avalanche. Lattice coordinates in, well-mixed bits out. A sine
/// hash was the other option and it drifts into visible repeats once the domain
/// gets large, which the long previews here would find.
uint mh_hash(uvec3 v) {
    uint h = v.x * 1597334673u ^ v.y * 3812015801u ^ v.z * 2798796415u;
    h ^= h >> 15; h *= 2246822519u;
    h ^= h >> 13; h *= 3266489917u;
    h ^= h >> 16;
    return h;
}

/// A unit vector distributed uniformly on the sphere, from one lattice cell.
/// Uniform matters: gradients bunched near the poles put a grain in the field
/// that reads as a weave once the octaves stack.
vec3 mh_grad3(ivec3 c) {
    uint h = mh_hash(uvec3(c + 4096));
    float z = float(h & 0xFFFFu) * (2.0 / 65535.0) - 1.0;   // PORT: fma written out
    float a = float((h >> 16) & 0xFFFFu) * (6.28318530718 / 65536.0);
    float r = sqrt(max(0.0, 1.0 - z * z));
    return vec3(r * cos(a), r * sin(a), z);
}

/// The value alone, for the places that never ask what the slope is.
float mh_noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = p - i;
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    ivec3 c = ivec3(i);

    float va = dot(mh_grad3(c + ivec3(0, 0, 0)), f - vec3(0.0, 0.0, 0.0));
    float vb = dot(mh_grad3(c + ivec3(1, 0, 0)), f - vec3(1.0, 0.0, 0.0));
    float vc = dot(mh_grad3(c + ivec3(0, 1, 0)), f - vec3(0.0, 1.0, 0.0));
    float vd = dot(mh_grad3(c + ivec3(1, 1, 0)), f - vec3(1.0, 1.0, 0.0));
    float ve = dot(mh_grad3(c + ivec3(0, 0, 1)), f - vec3(0.0, 0.0, 1.0));
    float vf = dot(mh_grad3(c + ivec3(1, 0, 1)), f - vec3(1.0, 0.0, 1.0));
    float vg = dot(mh_grad3(c + ivec3(0, 1, 1)), f - vec3(0.0, 1.0, 1.0));
    float vh = dot(mh_grad3(c + ivec3(1, 1, 1)), f - vec3(1.0, 1.0, 1.0));

    return mix(mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y),
               mix(mix(ve, vf, u.x), mix(vg, vh, u.x), u.y), u.z);
}

vec3 mh_srgb_to_linear(vec3 c) {
    c = max(c, 0.0);
    return mix(c * (1.0 / 12.92), pow((c + 0.055) * (1.0 / 1.055), vec3(2.4)),
               greaterThan(c, vec3(0.04045)));
}

vec3 mh_linear_to_srgb(vec3 c) {
    c = max(c, 0.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055,
               greaterThan(c, vec3(0.0031308)));
}

vec3 mh_linear_to_oklab(vec3 c) {
    float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
    float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
    float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
    float l_ = pow(max(l, 0.0), 1.0 / 3.0);
    float m_ = pow(max(m, 0.0), 1.0 / 3.0);
    float s_ = pow(max(s, 0.0), 1.0 / 3.0);
    return vec3(0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
                1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
                0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_);
}

vec3 mh_oklab_to_linear(vec3 lab) {
    float l_ = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
    float m_ = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
    float s_ = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
    float l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return vec3( 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}

/// Lightness, chroma, hue back into OKLAB's rectangular form.
vec3 mh_lch(float L, float C, float h) {
    return vec3(L, C * cos(h), C * sin(h));
}

/// HOW LIGHT THE GROUND IS, in OKLAB lightness rather than an RGB average,
/// because a saturated mid-blue paper and a light grey with the same channel
/// mean are nowhere near the same brightness to the eye.
///
/// Returns 0 for the house ink (L about 0.16), 1 for paper (L about 0.97). The
/// band is placed so a true mid grey -- sRGB 0.5, whose OKLAB L is 0.60 -- lands
/// about four tenths across. Nothing in this file ever branches on it; every
/// use is a mix, so dragging the ink from ink to paper shows no jump.
float mh_paper(vec4 inkColor) {
    float L = mh_linear_to_oklab(mh_srgb_to_linear(inkColor.rgb)).x;
    return smoothstep(0.50, 0.72, L);
}

/// Four OKLAB stops built from one anchor: the tone the indicator wears.
/// Ordered dark to bright on an ink ground, PALE TO DEEP on a paper one.
struct MHPalette {
    vec3  s0; vec3 s1; vec3 s2; vec3 s3;
    float paper;   // how light the ground is, 0 ink ... 1 paper
    float duo;     // how far tone2 is from tone, 0 when identical
    float dHue;    // tone2's hue minus tone's, the short way round
    float dC;      // tone2's chroma over tone's
    float dL;      // tone2's lightness over tone's
};

/// s0 is the ink the whole app sits on, so a field at zero dissolves into the
/// screen with no seam. s1 is a deep shadow that KEEPS the tone's hue at half
/// its chroma, which is what stops the dark end going grey. s2 is the tone. s3
/// is a pale specular a few degrees warmer, because light that has passed
/// through anything comes out warmer than the thing it lit.
MHPalette mh_palette(vec4 inkColor, vec4 toneColor, vec4 tone2Color,
                     float hueShift, float depth) {
    vec3 ink = mh_linear_to_oklab(mh_srgb_to_linear(inkColor.rgb));
    vec3 tone = mh_linear_to_oklab(mh_srgb_to_linear(toneColor.rgb));

    float L = tone.x;
    float C = length(tone.yz);
    float h = atan(tone.z, tone.y) + hueShift;
    float d = clamp(depth, 0.30, 2.00);

    MHPalette p;
    p.paper = mh_paper(inkColor);

    // THE SECOND ANCHOR. Read as a DIFFERENCE from the first rather than as a
    // palette of its own, which is what keeps duotone inside the family's one
    // law: the rail is still built entirely from \`tone\`, and tone2 only says
    // where the spread's positive side is allowed to walk to.
    //
    // \`duo\` is EXACTLY ZERO when the anchors are equal, which is the property
    // the whole upgrade rests on: at zero every term below collapses to the
    // identity. The hue difference is taken the SHORT way round the wheel;
    // without the wrap, two anchors either side of the origin would walk the
    // long way through green to reach each other.
    vec3 tone2 = mh_linear_to_oklab(mh_srgb_to_linear(tone2Color.rgb));
    float C2 = length(tone2.yz);
    float h2 = atan(tone2.z, tone2.y) + hueShift;
    float dh = h2 - (atan(tone.z, tone.y) + hueShift);
    p.dHue = dh - 6.2831853 * floor(dh / 6.2831853 + 0.5);
    p.dC   = C2 / max(length(tone.yz), 1e-4);
    p.dL   = tone2.x / max(tone.x, 1e-4);
    p.duo  = smoothstep(0.004, 0.035, length(tone2 - tone));

    // THE INK RAIL. Dark to bright: energy becomes light. The shadow shifts
    // WARM as it darkens, roughly twenty degrees of hue toward ember, and keeps
    // most of its chroma rather than draining to grey: a straight desaturating
    // fall from gold to ink passes through olive.
    vec3 d0 = ink;
    vec3 d1 = mh_lch(mix(ink.x, L, 0.30 / d), C * (0.52 + 0.10 * d), h - 0.35);
    vec3 d2 = mh_lch(L, C, h);
    vec3 d3 = mh_lch(min(L * (1.20 + 0.12 * d), 0.93), C * 0.55, h + 0.10);

    // THE PAPER RAIL, and it runs the other way, because on a light ground
    // energy cannot become light. So on paper the rail descends and DEEPENS:
    // energy becomes chroma and shadow, which is what a tinted transparent
    // object actually does to the light behind it.
    //
    //   l0  the paper itself, so a field at zero dissolves into the page.
    //   l1  THE GLASS. Barely off the paper and barely tinted, because that is
    //       what a clear sphere on white looks like: almost nothing, plus an
    //       edge. This stop is most of the body and it is meant to be.
    //   l2  the tone, dropped in lightness and pushed a fifth up in chroma:
    //       where interior CONTENT lands, carried by chroma now that lightness
    //       cannot carry it.
    //   l3  the deepest, for the rim's refracted edge and the hottest spines.
    //
    // The multipliers are kept near 1.2 because the house amber sits around
    // 0.11 OKLAB chroma, so a fifth over is still inside the gamut.
    float Lp = ink.x;
    vec3 l0 = ink;
    vec3 l1 = mh_lch(mix(Lp, L, 0.42 / d), C * (0.34 + 0.10 * d), h + 0.05);
    vec3 l2 = mh_lch(L * (0.82 - 0.06 * d), C * (1.20 + 0.14 * d), h);
    vec3 l3 = mh_lch(max(L * (0.52 - 0.05 * d), 0.18), C * (1.05 + 0.10 * d), h - 0.08);

    // MIXING THE STOPS RATHER THAN THE COLOURS, and it is exact rather than an
    // approximation: mh_shade's walk is linear in the stops for any fixed t.
    p.s0 = mix(d0, l0, p.paper);
    p.s1 = mix(d1, l1, p.paper);
    p.s2 = mix(d2, l2, p.paper);
    p.s3 = mix(d3, l3, p.paper);
    return p;
}

/// The spread cap. 0.50 radians is about 29 degrees of OKLAB hue either side of
/// the anchor: amber to gold one way, amber to ember the other. Two or three
/// hues in conversation, and nowhere near a second hue family.
const float MH_SPREAD = 0.50;

/// Walk the family. Three segments, each eased so its ends are flat, which
/// makes the joins C1: no kink shows up as a contour line in a smooth field.
/// Returns LINEAR light; mh_out does the encoding.
///
/// THE ONE EXTENSION: \`hue\` rotates the walked colour's OKLAB chroma vector
/// before it is converted, which moves the hue while holding lightness and
/// chroma exactly. That is the safe axis. The unsafe one is trading chroma for
/// hue, which is how a warm palette turns to mud, and this cannot do it. At
/// hue = 0 the rotation is the identity.
vec3 mh_shade(MHPalette p, float t, float hue) {
    t = clamp(t, 0.0, 1.0);
    vec3 lab;
    if (t < 0.40) {
        lab = mix(p.s0, p.s1, smoothstep(0.0, 1.0, t * 2.5));
    } else if (t < 0.78) {
        lab = mix(p.s1, p.s2, smoothstep(0.0, 1.0, (t - 0.40) * (1.0 / 0.38)));
    } else {
        lab = mix(p.s2, p.s3, smoothstep(0.0, 1.0, (t - 0.78) * (1.0 / 0.22)));
    }
    // THE SPREAD AXIS, AND DUOTONE RIDES IT. With one anchor both sides are the
    // same rotation mirrored. With two, the POSITIVE side stops being a
    // rotation of the anchor and becomes a walk toward tone2 -- its hue, its
    // chroma and its lightness -- while the negative side is left exactly as it
    // was. Decomposed into pos and neg rather than clamped to the cap, because
    // opal deliberately runs its spread a third past MH_SPREAD.
    float a = hue * (1.0 / MH_SPREAD);
    float pos = max(a, 0.0), neg = max(-a, 0.0);
    float rot = -neg * MH_SPREAD + pos * mix(MH_SPREAD, p.dHue, p.duo);
    float w = min(pos, 1.0) * p.duo;
    float cS = 1.0 + w * (p.dC - 1.0);
    float lS = 1.0 + w * (p.dL - 1.0);

    float ch = cos(rot), sh = sin(rot);
    lab.yz = vec2(lab.y * ch - lab.z * sh, lab.y * sh + lab.z * ch) * cS;
    lab.x *= lS;
    return mh_oklab_to_linear(lab);
}

/// The last thing every field does. One code value of triangular-PDF
/// interleaved-gradient dither, in the encoded space where the quantization
/// actually happens. Triangular rather than uniform because uniform dither
/// leaves a faint texture of its own in flat areas; triangular does not.
vec4 mh_out(vec3 linearRGB, vec2 pixel) {
    vec3 c = mh_linear_to_srgb(linearRGB);
    float n = fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
    float tri = n < 0.5 ? (sqrt(2.0 * n) - 1.0) : (1.0 - sqrt(max(0.0, 2.0 - 2.0 * n)));
    c += tri * (1.0 / 255.0);
    return vec4(clamp(c, 0.0, 1.0), 1.0);
}

/// A soft knee. Below the knee nothing changes; above it the tail compresses
/// asymptotically instead of clipping, which is what stops a bright field
/// turning into flat white paper.
float mh_knee(float x, float knee) {
    return x < knee ? x : knee + (1.0 - knee) * (1.0 - exp(-(x - knee) / max(1.0 - knee, 1e-3)));
}

/// THE VALUE HIERARCHY, as one curve.
///
/// Three tiers or it fails: ink ground, amber body, CREAM PEAKS. One number
/// gets all three by spending the rail unevenly. The bottom seventy-eight per
/// cent of the energy is compressed into the rail's first seventy-two, which is
/// the whole amber body from shadow to tone. The last twenty-two per cent of
/// the energy is spent on the rail's last twenty-eight, where the specular
/// lives, so only the figure's key structure goes cream -- and when it goes it
/// goes decisively rather than creeping.
///
/// The join is smoothed over a fifth of the range, because a slope kink in a
/// map this shallow shows up as a contour line in a smooth field.
float mh_tier(float e) {
    float x = clamp(e, 0.0, 1.0);
    const float K = 0.78;
    float body = (x / K) * 0.72;
    float peak = 0.72 + ((x - K) / (1.0 - K)) * 0.28;
    return mix(body, peak, smoothstep(K - 0.10, K + 0.10, x));
}

/// THE ONE PLACE ENERGY BECOMES LIGHT. Every species computes a density in
/// 0...1 and hands it here, which is most of what keeps the family reading as
/// one family.
///
/// \`glow\` enters twice, both times where it cannot lie: it scales the energy
/// BEFORE the rail walk, so a lower setting walks less far and reads cooler and
/// deeper rather than merely faded, and it scales the emission on top. At
/// glow = 0 a third of the energy survives, because an indicator that can be
/// switched off by a dial is a bug and not a dial.
///
/// The knee before the rail walk, and not a clamp, because a clamp turns bright
/// places into FLAT plateaus of identical colour with a visible contour around
/// them. The knee compresses the same overshoot asymptotically, so a specular
/// or the core of a comet keeps its shape instead of becoming a patch.
vec3 mh_lit(MHPalette pal, float e, float glow,
            float base, float span, float emis, float hue) {
    float G = max(glow, 0.0);
    float en = clamp(mh_knee(max(e, 0.0) * (0.35 + 0.65 * G), 0.92), 0.0, 1.0);
    float tRail = clamp(base + span * mh_tier(en), 0.0, 1.0);
    vec3 col = mh_shade(pal, tRail, hue);
    // Emission is gated to the specular, not to the tone: the rail reaches the
    // top routinely, and emission from the whole amber body would put the
    // ground back up and flatten the hierarchy mh_tier just built. And it is
    // switched off as the ground goes light, because on paper the top of the
    // rail is the DEEPEST colour rather than the brightest.
    return col * (1.0 + emis * G * (1.0 - pal.paper) * smoothstep(0.72, 1.0, tRail));
}

/// THE ANTI-ALIAS GATE. Where a species puts full amplitude on a CHOSEN
/// frequency, that frequency has a floor: below about two pixels a cycle it
/// stops being a form and becomes moire, which at 18 pt with the form scale
/// wound down is a real setting and not a theoretical one.
///
/// \`cycles\` is the structure's wavenumber in radians per uv unit. The gate
/// returns 1 while the structure is comfortably resolved and eases its
/// CONTRIBUTION to nothing as it approaches a third of a cycle per pixel.
float mh_aa(float cycles, vec2 size, float pixelScale) {
    float px = max(min(size.x, size.y), 1.0) * max(pixelScale, 1.0);
    float perPixel = max(cycles, 0.0) / (6.2831853 * px);
    return 1.0 - smoothstep(0.16, 0.36, perPixel);
}

/// THE CONTAINMENT. In this family the body has its own silhouette well inside
/// the circular clip, so this is a safety net for the contact glow rather than
/// the design of the edge -- which is why the span is 0.26 here rather than the
/// 0.31 the other packs use. Called at 0.72, the fall runs from a uv radius of
/// 0.36 to 0.49, and the body's worst case is 0.339.
float mh_containment(vec2 uv, float reach) {
    float r = length(uv) * 2.0;
    return 1.0 - smoothstep(reach, reach + 0.26, r);
}

/// Turn the ball. One rotation about the vertical, which is the presence
/// turning to face you, and a tilt, so the pole never sits still long enough to
/// become a landmark the eye can lock onto.
vec3 mh_spin(vec3 p, float ay, float ax) {
    float ca = cos(ay), sa = sin(ay);
    vec3 q = vec3(ca * p.x + sa * p.z, p.y, -sa * p.x + ca * p.z);
    float cb = cos(ax), sb = sin(ax);
    return vec3(q.x, cb * q.y - sb * q.z, sb * q.y + cb * q.z);
}

/// ROLL. The third rotation. Yaw and tilt alone leave every loop projecting to
/// an ellipse whose long axis is still horizontal on screen, so three ribbons
/// at three yaws and three tilts came out as three horizontal swooshes stacked
/// on each other, which is one swoosh. Rolling each ribbon about the view axis
/// first turns the projected ellipse, so three ribbons cross each other at
/// three angles instead of lying down together.
vec3 mh_roll(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}

/// THE LIVE SIGNALS, CONDITIONED ONCE, so "loud" and "busy" mean the same thing
/// across the family.
///
/// THE CURVE. A microphone level mapped linearly spends most of its travel in
/// the top quarter and reads as a gate. Ordinary speech sits low and its
/// interesting structure is down there, so voice is raised to 0.65 -- a little
/// stronger than a square root -- which puts a normal speaking level near two
/// thirds of the response. Cadence gets a gentler 0.85: typing rate arrives
/// already smoothed by the host.
///
/// THE STATE WEIGHTS. Voice is at full strength in LISTENING and at 0.55
/// elsewhere. Cadence is at full strength in THINKING and RESPONDING, where a
/// token stream is the thing actually happening, and at 0.6 elsewhere.
struct MHLive {
    float voice;   // level, shaped and state-weighted
    float pace;    // activity, shaped and state-weighted
};

MHLive mh_live(float level, float activity, float stateIndex) {
    MHLive o;
    float L = clamp(level, 0.0, 1.0);
    float A = clamp(activity, 0.0, 1.0);
    float listening = (stateIndex > 0.5 && stateIndex < 1.5) ? 1.0 : 0.0;
    float working   = (stateIndex > 1.5 && stateIndex < 3.5) ? 1.0 : 0.0;
    o.voice = pow(L, 0.65) * mix(0.55, 1.00, listening);
    o.pace  = pow(A, 0.85) * mix(0.60, 1.00, working);
    return o;
}

/// THE SIZE DIAL. One number, 1 at 18 pt and 0 at 120 pt and above, and every
/// species spends it the same way: structure counts down, strokes thicken. The
/// midpoint sits at about 46 pt, the chip mount.
float mh_small(vec2 size) {
    return 1.0 - smoothstep(16.0, 88.0, max(min(size.x, size.y), 1.0));
}

/// THE STATE READ, shared by every species.
///
/// SUCCESS (index 4) is this family's flash and it is always the same physics:
/// THE INTERIOR IGNITES AND SETTLES. \`complete\` is the breath of arrival: in
/// over about a third of a second, out over the rest of 1.2. \`sweep\` is the
/// same window read as a position, 0 to 1 over 0.95 s, and it is what each
/// species runs the ignition ALONG. \`settled\` is what is left afterwards.
/// The light in a success is NOT an overlay: every species multiplies its own
/// interior energy by (1 + complete), which brightens exactly what is already
/// there and leaves the dark dark.
///
/// RESPONDING (index 3) is decisive drive: \`drive\` ramps in over half a second
/// so entering the state is a lean and not a jolt.
struct MHState {
    float complete;   // success: the ignition, one breath
    float sweep;      // success: where the ignition has travelled to, 0...1
    float settled;    // success: what is left after it
    float drive;      // responding: directional urgency, held
};

MHState mh_state(float stateIndex, float stateTau) {
    MHState o;
    o.complete = 0.0; o.sweep = 0.0; o.settled = 0.0; o.drive = 0.0;
    float tau = max(stateTau, 0.0);
    if (stateIndex > 3.5 && stateIndex < 4.5) {
        float a = clamp(tau / 1.20, 0.0, 1.0);
        o.complete = smoothstep(0.0, 0.30, a) * (1.0 - smoothstep(0.36, 1.0, a));
        o.settled  = smoothstep(0.30, 1.05, a);
        // The sweep is eased at both ends: a flash that starts at full speed
        // and stops dead is a wipe, and a wipe is a UI transition rather than
        // an arrival travelling through a material.
        o.sweep    = smoothstep(0.0, 1.0, clamp(tau / 0.95, 0.0, 1.0));
    } else if (stateIndex > 2.5 && stateIndex < 3.5) {
        o.drive = smoothstep(0.0, 0.55, tau);
    }
    return o;
}

// MARK: - The motion law

/// A PHASE THAT NEVER TICKS. Anything that travels goes through here instead of
/// through \`rate * t\`. A constant angular rate is the single most recognisable
/// tell of a shader: the eye locks onto the period within two laps and the
/// presence becomes a loading spinner.
///
/// The closed form is theta = w*t + (k*w/w2) * sin(w2*t + phi), which is the
/// exact integral of a rate w * (1 + k*cos(w2*t + phi)). The rate is strictly
/// positive for k < 1, so the motion eases without ever stalling or reversing.
/// k is capped at 0.72: past about 0.8 the slow part looks like a stall, and a
/// stall reads as a dropped frame.
float mh_drift(float t, float rate, float wobble, float lane) {
    float k = clamp(wobble, 0.0, 0.72);
    float w2 = 0.137 + 0.0413 * lane;
    return rate * t + (k * rate / w2) * sin(w2 * t + lane * 1.71);
}

/// One lane of the hash, for the gesture clock.
float mh_hash1(float cell, float lane) {
    return float(mh_hash(uvec3(uint(int(cell) + 32768), uint(int(lane) + 32768), 0x9E3779B9u)) >> 8)
         * (1.0 / 16777216.0);
}

/// THE FLOURISH CLOCK, and it is the pack's play mechanism: every hero performs
/// ONE gesture, a thing the presence does now and then and then lets go of.
///
/// APERIODIC, NEVER A METRONOME. Time is cut into slots and each slot holds
/// exactly one gesture, but WHERE in its slot the gesture falls is hashed per
/// slot, so no two gaps are the same. DETERMINISTIC: the slot index is
/// floor(t / slot) and everything else is a hash of it, so any t at all renders
/// the correct frame. NOTHING SNAPS: the envelope is sin^2(pi u), zero with
/// zero slope at both ends.
///
/// Returns (envelope, progress, a per-gesture random, the gesture's duration).
vec4 mh_flourish(float t, float lane, float slotLen) {
    float SLOT = max(slotLen, 1.0);
    float slot = floor(t / SLOT);
    float local = t - slot * SLOT;
    float start = 0.9 + (SLOT * 0.28) * mh_hash1(slot, lane);
    float dur   = SLOT * (0.24 + 0.16 * mh_hash1(slot + 811.0, lane));
    float u = (local - start) / dur;
    float sn = sin(3.14159265 * clamp(u, 0.0, 1.0));
    float env = (u <= 0.0 || u >= 1.0) ? 0.0 : sn * sn;
    return vec4(env, clamp(u, 0.0, 1.0), mh_hash1(slot + 1607.0, lane), dur);
}

/// THE BREATH, and the rule is that the body is never at the top or the bottom
/// of it. Two periods, 9.4 s and 14.7 s, whose ratio is irrational enough that
/// their sum does not repeat inside any session anybody will sit through. The
/// weights are 0.62 and 0.38 rather than equal because an even sum has a
/// symmetric envelope and reads as a sine again. Returns 0...1.
float mh_breath(float t, float lane) {
    float a = sin(t * 0.668 + lane);
    float b = sin(t * 0.427 + lane * 2.3 + 1.1);
    return 0.5 + 0.5 * (0.62 * a + 0.38 * b);
}

// MARK: - THE GLASS BODY

/// The body's radius in uv. Not a dial: the silhouette is this family's
/// identity. Everything in this family is expressed in BODY UNITS, where 1.0 is
/// this radius.
const float MH_R = 0.300;

/// The refractive index of the glass. 1.18 rather than a physical 1.45: at 1.45
/// the limb swallows so much of the interior that the content disappears into a
/// two-pixel band and the body reads as a marble. It came down from 1.22 for a
/// second reason: a real glass sphere shows an inverted GHOST of its own
/// interior near the limb, and with comet's one small bright object inside that
/// ghost read as a second comet.
const float MH_ETA = 1.0 / 1.20;

/// THE GLASS IS NOT PERFECTLY CLEAR, and this one number bought more depth than
/// anything else in the file. Over a two-unit chord a third of the light
/// survives. That is what makes a ribbon passing behind the middle read as
/// passing BEHIND rather than merely crossing.
const float MH_EXT = 0.55;

/// How the surface is displaced. Heroes fill this and hand it to mh_body.
struct MHShape {
    float amp;        // silhouette displacement, as a fraction of MH_R
    float hi;         // the fine tremor mode, on top of the three slow ones
    float gain;       // how much more the SHADING wobbles than the silhouette
    vec3  flowDir;    // a travelling wave's axis: responding's directional lean
    float flowAmp;
    float flowPhase;
};

/// The still shape: three slow modes, no travelling wave.
MHShape mh_shape(float amp, float hi, float gain) {
    MHShape s;
    s.amp = amp; s.hi = hi; s.gain = gain;
    s.flowDir = vec3(0.0, 0.0, 1.0); s.flowAmp = 0.0; s.flowPhase = 0.0;
    return s;
}

/// THE DEFORMATION, and its exact gradient.
///
/// Three modes, each a sine of the dot product with a slowly rotating axis. The
/// wavenumbers 1.7, 2.6 and 3.4 give roughly one and a half, two and three
/// lobes across the body: low enough that the result reads as "slightly out of
/// round" rather than as texture, which is the entire difference between a
/// water droplet and a golf ball.
///
/// The three axes rotate at 0.083, 0.061 and 0.047 rad/s -- periods of 76, 103
/// and 134 seconds, mutually incommensurate, so the shape never repeats and
/// never sits still.
///
/// THE GRADIENT IS FREE AND EXACT. d/dn of sin(k * dot(n, a)) is k*cos(...)*a,
/// so the surface NORMAL is exact rather than finite-differenced, which is what
/// lets the specular and the fresnel rim ride the wobble cleanly.
///
/// \`hi\` is a fourth mode at wavenumber 6.9, texture rather than shape, only
/// ever given amplitude by droplet's activity response. \`flow\` is a travelling
/// planar wave and is how RESPONDING gets into the silhouette.
struct MHDeform { float d; vec3 g; };

MHDeform mh_deform(vec3 n, float t, MHShape sh) {
    float a1 = t * 0.083, a2 = t * 0.061 + 2.10, a3 = t * 0.047 + 4.37;
    vec3 ax1 = normalize(vec3(cos(a1), 0.62, sin(a1)));
    vec3 ax2 = normalize(vec3(0.55, cos(a2), sin(a2)));
    vec3 ax3 = normalize(vec3(sin(a3), -0.44, cos(a3)));

    const float k1 = 1.70, k2 = 2.60, k3 = 3.40;
    const float w1 = 0.55, w2 = 0.30, w3 = 0.18;
    const float NORM = 1.0 / (w1 + w2 + w3);

    float u1 = dot(n, ax1), u2 = dot(n, ax2), u3 = dot(n, ax3);
    float d = (w1 * sin(k1 * u1) + w2 * sin(k2 * u2 + 1.9) + w3 * sin(k3 * u3 + 4.1)) * NORM;
    vec3 g = (w1 * k1 * cos(k1 * u1) * ax1
            + w2 * k2 * cos(k2 * u2 + 1.9) * ax2
            + w3 * k3 * cos(k3 * u3 + 4.1) * ax3) * NORM;

    // The tremor. Its axis turns eight times faster than the body's modes do.
    if (sh.hi > 1e-4) {
        float a4 = t * 0.63;
        vec3 ax4 = normalize(vec3(cos(a4) * 0.8, sin(a4 * 0.77), sin(a4)));
        const float k4 = 6.90;
        float u4 = dot(n, ax4);
        d += sh.hi * sin(k4 * u4);
        g += sh.hi * k4 * cos(k4 * u4) * ax4;
    }

    // The travelling wave: responding, with a heading.
    if (sh.flowAmp > 1e-4) {
        const float kf = 3.20;
        float uf = dot(n, sh.flowDir);
        d += sh.flowAmp * sin(kf * uf + sh.flowPhase);
        g += sh.flowAmp * kf * cos(kf * uf + sh.flowPhase) * sh.flowDir;
    }

    MHDeform o; o.d = d; o.g = g;
    return o;
}

/// THE BODY, solved.
struct MHBody {
    float m;      // membership: 1 inside, 0 outside, soft over the silhouette
    vec3  P;      // the entry point on the deformed surface, in body units
    vec3  N;      // the exact outward normal there
    float Rd;     // the deformed radius along this pixel's direction
    float rho;    // the pixel's in-plane radius, body units
    float fres;   // 0 face-on, 1 at grazing
};

/// SOLVING A STAR-SHAPED SDF WITHOUT MARCHING IT.
///
/// The surface is r = Rd(n), star-shaped about the origin, so for an
/// orthographic view ray at in-plane radius rho the entry height z satisfies
/// z = sqrt(Rd(n)^2 - rho^2) with n itself depending on z. Two fixed-point
/// iterations solve it to well under a pixel for displacements this small, and
/// two evaluations of mh_deform is a tenth of what a sphere-trace would cost.
///
/// THE SILHOUETTE IS SOFT, by two numbers added rather than multiplied: a fixed
/// 1.8 per cent of organic feather, because nothing in this house has a hard
/// edge, plus 1.3 pixels of anti-aliasing, because at 18 pt the fixed feather
/// is a fifth of a pixel and would alias to a staircase.
///
/// THE NORMAL. For F(p) = |p| - Rd(p/|p|) the gradient is n minus the
/// tangential part of Rd's gradient over Rd -- exact, because mh_deform hands
/// back the gradient. \`gain\` then scales the perturbation past physical: the
/// silhouette is capped by the clip but the SHADING is not, so a droplet can
/// look far more liquid than its outline is allowed to be.
MHBody mh_body(vec2 uv, float t, float px, MHShape sh) {
    MHBody o;
    // The clip is the law. Everything downstream trusts this cap.
    sh.amp = clamp(sh.amp, 0.0, 0.085);

    vec2 s = uv / MH_R;
    o.rho = length(s);

    float z0 = sqrt(max(1.0 - min(o.rho * o.rho, 1.0), 0.0));
    vec3 n0 = normalize(vec3(s, z0) + vec3(0.0, 0.0, 1e-6));
    float R0 = 1.0 + mh_deform(n0, t, sh).d * sh.amp;

    float z1 = sqrt(max(R0 * R0 - o.rho * o.rho, 0.0));
    vec3 n1 = normalize(vec3(s, z1) + vec3(0.0, 0.0, 1e-6));
    MHDeform d1 = mh_deform(n1, t, sh);
    o.Rd = 1.0 + d1.d * sh.amp;

    float z2 = sqrt(max(o.Rd * o.Rd - o.rho * o.rho, 0.0));
    o.P = vec3(s, z2);

    vec3 gt = d1.g * sh.amp;
    gt = gt - dot(gt, n1) * n1;                       // the tangential part
    o.N = normalize(n1 - (gt * sh.gain) / max(o.Rd, 1e-3));

    float feather = max(0.018, 1.3 * px);
    o.m = 1.0 - smoothstep(o.Rd - feather, o.Rd + feather, o.rho);
    o.fres = 1.0 - clamp(o.N.z, 0.0, 1.0);
    return o;
}

/// THE BEND AT ENTRY. Snell, written out rather than borrowed from \`refract\`
/// so the total-internal guard is visible: a silent NaN at the limb is a black
/// ring around a glass ball.
vec3 mh_refract(vec3 V, vec3 N, float eta) {
    float ci = clamp(-dot(V, N), 0.0, 1.0);
    float k = 1.0 - eta * eta * (1.0 - ci * ci);
    if (k <= 0.0) return V;
    return normalize(eta * V + (eta * ci - sqrt(k)) * N);
}

/// HOW FAR THE INTERIOR SWIMS WHEN THE DEVICE TURNS. 0.13 of a lean per unit of
/// tilt, which over a two-unit chord moves the far side of the interior about a
/// quarter of the body's radius while the near side barely stirs. That
/// difference IS the parallax. Deliberately small: the reference is a spirit
/// level under glass, not a marble in a bowl.
const float MH_TILT = 0.13;

/// THE INTERIOR'S LOOK DIRECTION, and the single place tilt enters the family.
/// Bending the RAY rather than moving the content is what makes one line serve
/// every hero, and because the offset accumulates along the ray, deep content
/// moves further than shallow content for free. The body, the rim and the
/// silhouette are built from the surface normal and the entry point, neither of
/// which this touches, so the glass itself holds perfectly still while its
/// contents swim.
///
/// The zero test is exact rather than an epsilon: at tilt (0,0) this returns
/// mh_refract's own vector untouched.
vec3 mh_look(vec3 V, vec3 N, vec2 tilt) {
    vec3 rd = mh_refract(V, N, MH_ETA);
    if (tilt.x == 0.0 && tilt.y == 0.0) return rd;
    return normalize(rd + vec3(tilt.x, tilt.y, 0.0) * MH_TILT);
}

/// How far the interior ray travels before it leaves. Solved against the
/// UNDEFORMED unit sphere: a second deformation solve per pixel would double
/// the body's cost to move the last tap by a pixel. Capped at 2.2 so a grazing
/// pixel cannot send the loop off into space.
float mh_exit(vec3 P, vec3 rd) {
    float b = dot(P, rd);
    float c = dot(P, P) - 1.0;
    float disc = b * b - c;
    if (disc <= 0.0) return 0.0;
    return clamp(-b + sqrt(disc), 0.0, 2.2);
}

/// THE INTERIOR HAZE. A faint volumetric air every hero adds to its own
/// content, advecting slowly in all three axes so it is never a still texture.
/// One octave, not four: this is the medium the content hangs in, and an fBm
/// here would give the glass a cloudiness that competes with the species.
float mh_haze(vec3 p, float t, float scale) {
    vec3 q = p * scale + vec3(t * 0.051, -t * 0.033, t * 0.089);
    return clamp(0.5 + 0.85 * mh_noise3(q), 0.0, 1.0);
}

/// WHAT GETS IN. The Fresnel split. Light arriving at glass near head-on mostly
/// goes through; light arriving near grazing mostly bounces off. Three things
/// fall out of one line: the rim goes bright exactly where the interior goes
/// dark, so there is a real boundary between the two; depth gets an edge
/// falloff for free; and the lensed ghost of the interior, which lives at high
/// fresnel by construction, goes down to a tenth.
///
/// The exponent is 2.2 and the floor is 0.12: a real dielectric's curve is
/// steeper, and a steeper one here empties the outer third of the body and
/// makes the presence read as a small object inside a large lens.
float mh_transmit(float fres) {
    return 1.0 - 0.88 * pow(clamp(fres, 0.0, 1.0), 2.2);
}

/// THE SCATTER, and it is the difference between light in glass and stickers on
/// black. Real glass is never optically empty: every bright thing inside it
/// throws a wide soft glow into the material AROUND it. Content here is built
/// from gaussians, so scaling the same argument by 1/k^2 gives the identical
/// shape k times wider for the cost of one more exp. k is 3.2 -- ten times the
/// area -- wide enough to fill the space between two ribbons and tight enough
/// that the object inside it is still an object. Amplitude stays low, a sixth
/// or so, because scatter is a haze around a light and not a second light.
const float MH_SCATTER_K = 0.098;   // 1 / 3.2^2

float mh_scatter(float arg, float amp) {
    return amp * exp(-arg * MH_SCATTER_K);
}

/// THE MEDIUM. What the glass is made of when nothing is happening in it. A
/// body whose ambient interior is zero reads HOLLOW, so there is a floor: a
/// soft radial fog, thickest through the middle, gone by the shell so it never
/// fights the rim, modulated by the same slowly advecting noise at 0.55 plus
/// 0.45 of it so the noise gives the fog structure without punching a hole in
/// it. The test is that the sphere reads as FULL at a glance and you still
/// cannot say what colour the empty part is.
float mh_medium(vec3 p, float t, float scale) {
    float fog = 1.0 - smoothstep(0.05, 0.98, length(p));
    return fog * (0.55 + 0.45 * mh_haze(p, t, scale));
}

/// CONTENT FLOATS, IT DOES NOT TOUCH THE WALL. Interior structure that reaches
/// the shell reads as painted ON the shell, which is the exact failure this
/// family exists to avoid. So every hero fades its content out from 0.76 of the
/// radius and it is gone by 0.99. What is left in that outer shell is haze, rim
/// and specular: the glass itself.
float mh_inside(vec3 p) {
    return 1.0 - smoothstep(0.76, 0.99, length(p));
}

/// THE SURFACE, shared by every hero.
struct MHSurface {
    float rim;    // fresnel edge light
    float spec;   // the highlight, both lobes
    float glow;   // the contact bloom outside the silhouette
};

/// THE KEY. The light sits up and to the left and drifts about four degrees
/// over half a minute, which is enough that the highlight is never in the same
/// place twice and not enough that anybody watches it move. Screen y runs DOWN
/// in a colorEffect, so up-left is negative in both.
///
/// It is further out than a beauty light would be: at (-0.52, -0.60) the
/// highlight lands at about 0.45 of the radius, clear of whatever the hero has
/// put in the middle.
vec3 mh_key(float t) {
    float dr = t * 0.21;
    return normalize(vec3(-0.52 + 0.055 * sin(dr),
                          -0.60 + 0.045 * cos(dr * 0.83),
                           0.61));
}

/// TWO SPECULAR LOBES. A tight one is the glint that reaches the rail's cream
/// stop and gives the body its brightest pixel; a broad one at exponent 4 and
/// 0.09 of the amplitude is the sheen that tells you the whole upper half of
/// the body is turned toward a light. One lobe alone gives either a plastic dot
/// or a foggy wash; the pair is what reads as glass.
///
/// THE RIM IS NOT A RING. It is weighted by which way the edge faces: 55 per
/// cent everywhere plus 45 per cent on the side AWAY from the key, which is the
/// wrap light every product photograph of a glass object has.
///
/// THE CONTACT GLOW pools beneath, capped low, because its job is to stop the
/// silhouette meeting the ink as a cut line, not to be a halo anybody notices.
MHSurface mh_surface(MHBody b, float t, float small, vec4 inkColor,
                     vec2 tilt, float rimK, float specK, float glowK) {
    MHSurface o;
    float paper = mh_paper(inkColor);
    // The edge does more work on paper than it ever does on ink: it is the
    // whole silhouette of an object that is otherwise nearly the colour of the
    // page. A third more of it, and no other term changes.
    rimK *= mix(1.0, 1.32, paper);

    // THE BARELY COUNTER-MOVE. Tilting the phone turns the ORB relative to the
    // room, so the catchlight shifts -- against the tilt, because the world
    // stays put while the object turns. It is a fifth of what the interior does
    // and it is meant to be subliminal.
    vec3 H = normalize(mh_key(t) - vec3(tilt.x, tilt.y, 0.0) * (MH_TILT * 0.20)
                       + vec3(0.0, 0.0, 1.0));
    float nh = clamp(dot(b.N, H), 0.0, 1.0);
    // THE TIGHT LOBE IS SIZE-ADAPTIVE: a 96-exponent highlight covers about
    // four pixels at 120 pt and a third of one at 18 pt, where it would flicker
    // in and out as the body wobbled underneath it. At 18 pt the exponent drops
    // to 16, which spreads the same light over two or three pixels.
    //
    // 96 rather than the 58 the first cut used, for the value hierarchy rather
    // than realism: at 58 the glint's saturated core was a tenth of the frame
    // across, a second bright object competing with the interior.
    float tight = mix(96.0, 16.0, small);
    o.spec = (pow(nh, tight) + 0.09 * pow(nh, 4.0)) * b.m * specK
           * mix(0.92, 1.08, 0.5 - 0.5 * clamp(b.N.y, -1.0, 1.0));

    // The wrap is a LIGHTING cue, and on paper the rim is not lighting at all:
    // it is the refracted edge of a clear sphere, which goes all the way round.
    // So the asymmetry flattens as the ground goes light.
    float wrap = 0.55 + 0.45 * clamp(dot(normalize(b.N.xy + vec2(1e-4)),
                                         normalize(vec2(0.42, 0.50))), 0.0, 1.0);
    wrap = mix(wrap, 0.88, paper);
    // Exponent 3.9, fitted against a capture rather than chosen: at 3 the rim
    // is a broad wash that reads as the body being lit from behind. At 3.9 the
    // light lives in the outer eighth and the eye gets a CRISP EDGE with soft
    // content behind it. It tightens to 5.4 on paper, where a dark edge has to
    // be FINE to read as an edge rather than as a dirty ring.
    //
    // THE ENVIRONMENT, and the rule for it is that if you can see it, it is
    // wrong: fourteen per cent on the rim, eight on the specular, read straight
    // off the surface normal. IT IS A VALUE GRADIENT AND NOT A COLOUR ONE, on
    // purpose: a second hue arriving through a term nobody dialled would break
    // the one-hue-family law from underneath. AND IT INVERTS ON PAPER, so the
    // top of the sphere is the lighter half of its edge on both grounds.
    //
    // Screen y runs down, so a normal pointing up has negative y.
    float sky = 0.5 - 0.5 * clamp(b.N.y, -1.0, 1.0);
    float envRim = mix(mix(0.86, 1.14, sky), mix(1.14, 0.86, sky), paper);

    o.rim = pow(b.fres, mix(3.9, 5.4, paper)) * b.m * wrap * rimK * envRim;

    // Outside only: (1 - m) is zero under the silhouette and rises through it.
    // 0.13 body units of width, down from 0.20: at 0.20 the bloom was wide
    // enough to read as a second disc around the body.
    float outr = (b.rho - b.Rd) / 0.13;
    float pool = 0.55 + 0.55 * smoothstep(-0.25, 0.85, b.P.y);
    o.glow = exp(-outr * outr) * (1.0 - b.m) * pool * glowK;
    return o;
}

/// THE FINISH, and the one place the two grounds are told apart.
///
/// Ink underneath, the body composited into it by the containment, a knee, and
/// the dither last. On ink the interior, rim, specular and contact bloom are
/// all light and all belong in one energy. On paper two of the four stop being
/// light: THE SPECULAR IS THE ONLY THING BRIGHTER THAN THE PAGE, so it leaves
/// the energy sum and comes back as a small mix toward a warm white; THE
/// CONTACT BLOOM BECOMES A CONTACT SHADOW, a soft neutral darkening weighted
/// downward the way a shadow pools under a thing rather than around it.
///
/// THE KNEE MOVES with the ground too: at 0.90 it stops a bright field becoming
/// flat white paper, but when the ground already IS paper that same knee spends
/// all its headroom on the page. At 0.96 the page passes through almost
/// untouched and the highlight still compresses rather than clipping hard.
vec4 mh_present(float body, float spec, float contact, float hue,
                vec2 uv, MHPalette pal, float glow,
                vec4 inkColor, vec2 position, float pixelScale) {
    float paper = pal.paper;
    float dark = 1.0 - paper;

    float railE = body + (spec + contact) * dark;
    vec3 field = mh_lit(pal, railE, glow, 0.0, 1.0, 0.34, hue);

    vec3 inkLin = mh_srgb_to_linear(inkColor.rgb);
    vec3 rgb = mix(inkLin, field, mh_containment(uv, 0.72));

    if (paper > 0.002) {
        // THE CATCHLIGHT. A warm white a whisper past the page, so the knee
        // below turns it into a crisp small highlight rather than a soft one.
        vec3 lit = mh_oklab_to_linear(mh_lch(min(pal.s0.x * 1.06 + 0.05, 1.02), 0.012, 0.9));
        // A SMOOTHSTEP RATHER THAN A CLAMP, so only the tight lobe's core takes
        // the white: a soft white on a white page has no edge to be soft
        // against, and the broad sheen mixed toward white spread the catchlight
        // into a grey smudge half the width of the body.
        rgb = mix(rgb, lit, smoothstep(0.34, 0.92, spec) * paper);

        // THE CONTACT SHADOW, pooled beneath and neutral: an occlusion belongs
        // to the page. A shadow POOLS, it does not ring -- at 0.06 above the
        // centre line and full below it, the page is clean over the top of the
        // object and darkens under it.
        float below = smoothstep(-0.10, 0.66, uv.y / MH_R);
        vec3 shade = inkLin * 0.55;
        rgb = mix(rgb, shade, clamp(contact * 2.60, 0.0, 1.0) * (0.06 + 1.05 * below) * paper);
    }

    float knee = mix(0.90, 0.96, paper);
    rgb = vec3(mh_knee(rgb.r, knee), mh_knee(rgb.g, knee), mh_knee(rgb.b, knee));
    return mh_out(rgb, position * pixelScale);
}

// MARK: - The metaball (lava's)

/// ONE BLOB OF A FIELD. Wyvill's bounded kernel, (1 - q^2 / 4R^2)^3: finite
/// support, so two blobs only feel each other when they are close, and the iso
/// level below puts a lone blob's surface exactly at R. The distance is measured
/// with the component along the blob's heading shrunk by 1 / (1 + e), which
/// stretches it along its own motion: that is what turns a rising sphere into a
/// teardrop. The gradient comes back through g, exact and nearly free.
///
/// PORT: Metal's thread reference is GLSL's inout.
struct MHBlob { vec3 c; float R; vec3 v; float e; };

float mh_ball(vec3 p, MHBlob bl, inout vec3 g) {
    vec3 d = p - bl.c;
    float k = 1.0 - 1.0 / ((1.0 + bl.e) * (1.0 + bl.e));
    float dv = dot(d, bl.v);
    float q2 = dot(d, d) - k * dv * dv;
    float R4 = 4.0 * bl.R * bl.R;
    float x = 1.0 - q2 / R4;
    if (x <= 0.0) return 0.0;
    float dfdq = -3.0 * x * x / R4;
    g += dfdq * (2.0 * d - 2.0 * k * dv * bl.v);
    return x * x * x;
}

/// (1 - 1/4)^3: the kernel's value at q = R.
const float MH_ISO = 0.42;

/// The number of taps down the interior ray. Five: four leaves a visible
/// banding when a bright core passes between two sample planes, and six costs
/// twenty per cent more for a difference nobody found in a side-by-side. The
/// taps are placed at the segment midpoints, which is a midpoint Riemann rule
/// and is second-order accurate.
///
/// PORT: five is now the CEILING rather than the count. The banding argument is
/// about a bright core crossing two sample planes on a body a couple of hundred
/// pixels across; on a forty-pixel one there is no plane spacing the eye can
/// resolve, so the taps come off with the size. See the uniform's note above.
#define MH_TAPS u_taps
`;

/// The argument list every species opens with. In the Metal these are the
/// function's parameters; here they are locals read once off the uniforms, so
/// each species body below is the Metal body unchanged.
export const ARGS = `
    vec2  position   = mh_position();
    vec2  size       = u_size;
    float time       = u_time;
    float pixelScale = u_pixelScale;
    vec4  inkColor   = u_ink;
    vec4  toneColor  = u_tone;
    float hueShift   = u_hueShift;
    float formScale  = u_formScale;
    float speed      = u_speed;
    float depth      = u_depth;
    float glow       = u_glow;
    float c0 = u_c0, c1 = u_c1, c2 = u_c2, c3 = u_c3;
    float stateIndex = u_stateIndex;
    float stateTau   = u_stateTau;
    float level      = u_level;
    float activity   = u_activity;
    vec2  tilt       = u_tilt;
    vec4  tone2      = u_tone2;
`;

/// One fullscreen triangle from gl_VertexID: no buffers, no attributes, one
/// draw call. The third vertex runs off the viewport, which is cheaper than the
/// two triangles of a quad and has no diagonal seam.
export const VERTEX = `#version 300 es
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;
