//! Radial light profile of the resolved star layer, as the renderer draws it.
//! `cargo run --release --bin radial_profile [ticks] [size] [seed] [scenario] [fade]`.
//!
//! Each star is weighted like `drawStars` in `src/js/lib/dataviz.tsx`: base
//! alpha `0.3 + 0.64 * b`, with `b` the fourth root of luminosity (fixed values
//! for giants and remnants), times the radial fade. Rings are in units of
//! `disk_r` and the light is divided by ring area, so a flat disk reads flat.
//! The fade end defaults to the renderer's and can be overridden to try a
//! candidate without a browser (COI-621).

use galaxy_gen_backend::galaxy::{Galaxy, Scenario};

const RENDER_FLOATS: usize = 7;
const FADE_START: f32 = 0.88;
const MAX_LUM: f32 = 120.0 * 120.0;
const BIN: f32 = 0.025;
const R_MIN: f32 = 0.60;
const R_MAX: f32 = 1.50;

fn smooth_fade(ratio: f32, start: f32, end: f32) -> f32 {
    if ratio <= start {
        return 1.0;
    }
    let u = ((ratio - start) / (end - start)).min(1.0);
    1.0 - u * u * (3.0 - 2.0 * u)
}

fn brightness(stage: u8, lum: f32) -> f32 {
    match stage {
        5 => 0.78,
        3 => 0.44,
        6 => 0.36,
        2 | 4 => 0.3,
        _ => (lum.min(MAX_LUM) / MAX_LUM).powf(0.25),
    }
}

fn arg<T: std::str::FromStr>(n: usize, default: T) -> T {
    std::env::args()
        .nth(n)
        .and_then(|a| a.parse().ok())
        .unwrap_or(default)
}

fn main() {
    let ticks: usize = arg(1, 900);
    let size: u16 = arg(2, 150);
    let seed: u64 = arg(3, 12345);
    let scenario_index: usize = arg(4, 2);
    let fade_end: f32 = arg(5, 1.32);
    let scenarios = [
        (Scenario::BangRing, "bang=>ring"),
        (Scenario::BangSpiral, "bang=>spiral"),
        (Scenario::IrregularSpiral, "irregular=>spiral"),
        (Scenario::IrregularElliptical, "irregular=>elliptical"),
    ];
    let (mode, name) = scenarios[scenario_index.min(3)];

    let mut g = Galaxy::new(size, 0).seed_with_mode_seeded(25, mode, seed);
    for _ in 0..ticks {
        g = g.tick(0.5);
    }
    let data = g.star_render_data();
    let center = size as f32 * 0.5;
    let disk_r = center - 1.0;

    let n_bins = ((R_MAX - R_MIN) / BIN).round() as usize;
    let mut count = vec![0usize; n_bins];
    let mut light = vec![0f64; n_bins];
    let mut radii: Vec<f32> = Vec::with_capacity(data.len() / RENDER_FLOATS);
    for s in data.chunks_exact(RENDER_FLOATS) {
        let f = ((s[0] - center).powi(2) + (s[1] - center).powi(2)).sqrt() / disk_r;
        radii.push(f);
        if !(R_MIN..R_MAX).contains(&f) {
            continue;
        }
        let bin = ((f - R_MIN) / BIN) as usize;
        let fade = smooth_fade(f, FADE_START, fade_end);
        if fade <= 0.02 {
            continue;
        }
        let b = brightness(s[4].round() as u8, s[2]);
        count[bin] += 1;
        light[bin] += ((0.3 + 0.64 * b) * fade) as f64;
    }
    radii.sort_by(f32::total_cmp);
    let pct = |p: f32| {
        radii
            .get(((radii.len() as f32 - 1.0) * p) as usize)
            .copied()
    };

    println!(
        "{name} size={size} seed={seed} t={ticks} fade_end={fade_end} stars={} r99={:.3} r999={:.3} max={:.3}",
        radii.len(),
        pct(0.99).unwrap_or(0.0),
        pct(0.999).unwrap_or(0.0),
        radii.last().copied().unwrap_or(0.0),
    );
    for i in 0..n_bins {
        let r0 = R_MIN + i as f32 * BIN;
        let area = std::f32::consts::PI * ((r0 + BIN).powi(2) - r0.powi(2));
        println!(
            "f={:.3}  n={:5}  light/area={:8.2}",
            r0 + BIN * 0.5,
            count[i],
            light[i] / area as f64
        );
    }
}
