// The one place linear HDR becomes pixels. Every species renders radiance into
// an rgba16float target and ends here, so exposure, bloom, the tone curve, the
// dither and the sRGB encode are written once and behave identically in the
// browser and in the headless Node renderer.
//
// Adapted from the vgpu-shaders gallery's present pass. Two dials it carries
// there are held at zero here and the reason is what an orb is: a vignette
// darkens the edges of a FRAME, and this frame is a circular presence whose
// edge is the thing being drawn, so a vignette would eat the rim the whole kit
// exists to make crisp. Grain on a 46 pt chip is not film, it is noise. Both
// stay in the struct because a host on a large voice stage may want them.
//
// The dither does not move. Half a code value of triangular noise before the
// 8-bit quantisation is what keeps the ink ground and the wide soft falloffs
// off the body from banding, and it is the same dither the Metal ended on.
// THE TONE CURVE IS THE HOUSE KNEE, NOT ACES, and this is the one place the
// gallery's present pass had to be argued with rather than copied.
//
// ACES is the right curve for a scene: it is a film emulation for imagery whose
// values came from a light transport simulation and have no authored grade of
// their own. This family is the opposite case. The OKLAB rail IS the grade --
// every stop on it, the shadow that holds its chroma, the pale specular a few
// degrees warmer, the value hierarchy mh_tier spends unevenly -- and running
// ACES over it grades an already graded picture twice. What that did, measured
// against the Metal captures: the ink ground went from the house 0.039 to
// nearly black, because ACES has a toe and the ink sits inside it; the cream
// peaks turned blue-white, because ACES desaturates and cools its shoulder; and
// the whole set came out more contrasty and less warm than the native.
//
// So the curve is mh_knee, the same soft knee the Metal ended on: identity
// below the knee, asymptotic above it. Everything the rail authored passes
// through untouched, and only the emission that now runs past 1.0 -- the part
// that exists to feed the bloom -- gets compressed. That is a tone map doing
// exactly the job this picture needs and nothing more.
import { linearToSrgb3, luminance, applyExposure } from "@vgpu/wgsl-std/color";

fn knee(x: f32, k: f32) -> f32 {
  return select(k + (1.0 - k) * (1.0 - exp(-(x - k) / max(1.0 - k, 1e-3))), x, x < k);
}

struct Params {
  resolution: vec2f,
  exposure: f32,
  bloom: f32,
  vignette: f32,
  grain: f32,
  saturation: f32,
  frame: f32,
}

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var scene: texture_2d<f32>;
@group(0) @binding(2) var bloom: texture_2d<f32>;
@group(0) @binding(3) var samp: sampler;

// Interleaved gradient noise: one cheap, well-distributed dither value per
// pixel. Feeding the frame index in makes it animate rather than band.
fn ign(pixel: vec2f, frame: f32) -> f32 {
  let p = pixel + 5.588238 * (frame % 64.0);
  return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  var color = textureSampleLevel(scene, samp, uv, 0.0).rgb;
  color += textureSampleLevel(bloom, samp, uv, 0.0).rgb * params.bloom;
  color = applyExposure(color, params.exposure);

  // Saturate in linear light, before the tone curve, so the highlights that get
  // compressed do not drag their hue with them.
  let grey = luminance(color);
  color = max(mix(vec3f(grey), color, params.saturation), vec3f(0.0));

  if (params.vignette > 0.0) {
    let centeredUv = uv - vec2f(0.5);
    color *= 1.0 - params.vignette * smoothstep(0.15, 0.75, dot(centeredUv, centeredUv));
  }

  color = vec3f(knee(color.r, 0.90), knee(color.g, 0.90), knee(color.b, 0.90));

  let noise = ign(uv * params.resolution, params.frame);
  if (params.grain > 0.0) {
    let shaped = luminance(color);
    color += (noise - 0.5) * params.grain * clamp(shaped * (1.0 - shaped) * 4.0, 0.0, 1.0);
  }

  let srgb = linearToSrgb3(clamp(color, vec3f(0.0), vec3f(1.0))) + (noise - 0.5) / 255.0;
  return vec4f(srgb, 1.0);
}
