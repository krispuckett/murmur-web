// Thirteen-tap box-of-boxes downsample (Jimenez, Call of Duty). Wider support
// than a naive bilinear halving, so the pyramid stays free of the stair-stepping
// that makes cheap bloom look like a stack of squares.
struct Params { srcTexel: vec2f }

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

fn fetch(uv: vec2f, offset: vec2f) -> vec3f {
  return textureSampleLevel(src, samp, uv + offset * params.srcTexel, 0.0).rgb;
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

  var sum = e * 0.125;
  sum += (a + c + g + i) * 0.03125;
  sum += (b + d + f + h) * 0.0625;
  sum += (j + k + l + m) * 0.125;
  return vec4f(sum, 1.0);
}
