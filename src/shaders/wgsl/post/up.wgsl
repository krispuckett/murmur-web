// Nine-tap tent upsample, blended additively into the level above. Running the
// pyramid back up this way costs four texture fetches per level less than a
// separable Gaussian of the same radius and leaves no ringing.
struct Params {
  srcTexel: vec2f,
  radius: f32,
  weight: f32,
}

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

fn fetch(uv: vec2f, offset: vec2f) -> vec3f {
  return textureSampleLevel(src, samp, uv + offset * params.srcTexel * params.radius, 0.0).rgb;
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  var sum = fetch(uv, vec2f(-1.0, -1.0)) * 1.0;
  sum += fetch(uv, vec2f( 0.0, -1.0)) * 2.0;
  sum += fetch(uv, vec2f( 1.0, -1.0)) * 1.0;
  sum += fetch(uv, vec2f(-1.0,  0.0)) * 2.0;
  sum += fetch(uv, vec2f( 0.0,  0.0)) * 4.0;
  sum += fetch(uv, vec2f( 1.0,  0.0)) * 2.0;
  sum += fetch(uv, vec2f(-1.0,  1.0)) * 1.0;
  sum += fetch(uv, vec2f( 0.0,  1.0)) * 2.0;
  sum += fetch(uv, vec2f( 1.0,  1.0)) * 1.0;
  return vec4f(sum * (1.0 / 16.0) * params.weight, 1.0);
}
