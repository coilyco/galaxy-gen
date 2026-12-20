// Per-body input: packed as (x, y, mass, _pad) for 16-byte alignment.
struct Body {
  pos: vec2<f32>,
  mass: f32,
  _pad: f32,
};

struct Params {
  n: u32,
  g: f32,
  soft_sq: f32,
  repulse_r2: f32,
};

@group(0) @binding(0) var<storage, read> bodies : array<Body>;
@group(0) @binding(1) var<storage, read_write> acc : array<vec2<f32>>;
@group(0) @binding(2) var<uniform> params : Params;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid : vec3<u32>) {
  let i = gid.x;
  if (i >= params.n) { return; }

  let me = bodies[i];
  var ax: f32 = 0.0;
  var ay: f32 = 0.0;

  // Zero-mass cells leave acc at zero (matches CPU path).
  if (me.mass == 0.0) {
    acc[i] = vec2<f32>(0.0, 0.0);
    return;
  }

  for (var j: u32 = 0u; j < params.n; j = j + 1u) {
    if (j == i) { continue; }
    let other = bodies[j];
    if (other.mass == 0.0) { continue; }
    let dx = other.pos.x - me.pos.x;
    let dy = other.pos.y - me.pos.y;
    let d2 = dx * dx + dy * dy;
    let r2 = d2 + params.soft_sq;
    let inv_r = inverseSqrt(r2);
    let inv_r3 = inv_r * inv_r * inv_r;
    var k = params.g * inv_r3 * other.mass;
    // Contact repulsion, matching the CPU integrator (see galaxy.rs).
    if (d2 <= params.repulse_r2) { k = -k; }
    ax = ax + k * dx;
    ay = ay + k * dy;
  }

  acc[i] = vec2<f32>(ax, ay);
}
