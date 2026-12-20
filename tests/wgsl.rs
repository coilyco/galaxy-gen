//! The WebGPU kernel falls back to the CPU when it fails to compile, so a broken
//! shader shows only as a slow page. This checks it without a GPU.

use naga::valid::{Capabilities, ValidationFlags, Validator};

const SHADER: &str = include_str!("../src/js/lib/nbody.wgsl");

#[test]
fn nbody_shader_parses_and_validates() {
    let module = naga::front::wgsl::parse_str(SHADER)
        .unwrap_or_else(|e| panic!("{}", e.emit_to_string(SHADER)));
    Validator::new(ValidationFlags::all(), Capabilities::empty())
        .validate(&module)
        .expect("nbody.wgsl validates");
    assert!(module.entry_points.iter().any(|e| e.name == "main"));
}
