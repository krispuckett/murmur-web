// Bright-pass + half-resolution downsample. Thirteen taps in four Karis-weighted
// groups: averaging in inverse-luma space before the threshold is what keeps a
// single blown-out pixel from turning into a flickering star in the bloom chain.
import { luminance, luminanceThreshold } from "@vgpu/wgsl-std/color";

struct Params {
  srcTexel: vec2f,
  threshold: f32,
  knee: f32,
}

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

fn fetch(uv: vec2f, offset: vec2f) -> vec3f {
  return textureSampleLevel(src, samp, uv + offset * params.srcTexel, 0.0).rgb;
}

fn karis(a: vec3f, b: vec3f, c: vec3f, d: vec3f) -> vec3f {
  let wa = 1.0 / (1.0 + luminance(a));
  let wb = 1.0 / (1.0 + luminance(b));
  let wc = 1.0 / (1.0 + luminance(c));
  let wd = 1.0 / (1.0 + luminance(d));
  return (a * wa + b * wb + c * wc + d * wd) / max(wa + wb + wc + wd, 1e-5);
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let a = fetch(uv, vec2f(-2.0, -2.0));
  let b = fetch(uv, vec2f( 0.0, -2.0));
  let c = fetch(uv, vec2f( 2.0, -2.0));
  let d = fetch(uv, vec2f(-2.0,  0.0));
  let e = fetch(uv, vec2f( 0.0,  0.0));
  let f = fetch(uv, vec2f( 2.0,  0.0));
  let g = fetch(uv, vec2f(-2.0,  2.0));
  let h = fetch(uv, vec2f( 0.0,  2.0));
  let i = fetch(uv, vec2f( 2.0,  2.0));
  let j = fetch(uv, vec2f(-1.0, -1.0));
  let k = fetch(uv, vec2f( 1.0, -1.0));
  let l = fetch(uv, vec2f(-1.0,  1.0));
  let m = fetch(uv, vec2f( 1.0,  1.0));

  var sum = karis(j, k, l, m) * 0.5;
  sum += karis(a, b, d, e) * 0.125;
  sum += karis(b, c, e, f) * 0.125;
  sum += karis(d, e, g, h) * 0.125;
  sum += karis(e, f, h, i) * 0.125;

  return vec4f(luminanceThreshold(sum, params.threshold, params.knee), 1.0);
}
