# galaxy-gen feature inventory

What ships. Pairs with `README.md` (pitch) and
[development.md](development.md) (architecture).

## Simulation core (`src/rust/galaxy.rs`)

- Cell-grid N-body sim on a flat `size×size` Struct-of-Arrays grid. Newtonian
  O(N²/2) pair sweep, `inv_r3` lookup table, no `sqrt` in the hot path.
- Sub-grid fractional offsets, per-tick step cap, softening length, and a
  scratch-buffer mass merge on collision.
- Immutable-style API: `seed()` and `tick()` return a new `Galaxy`.
  `from_state(...)` rebuilds across the worker boundary, and
  `tick_with_accel(...)` takes an external force field.
- Reproducible ChaCha `StdRng` seeding, so the same `(additional, seed)` gives
  byte-identical galaxies. Zero-copy typed-array exports.
- Four scenarios pairing a start with an end shape: `bang => ring`,
  `bang => spiral`, `irregular => spiral`, `irregular => elliptical`.

## Living-galaxy loop (`process.rs`, `events.rs`, `stars.rs`)

Static process registry with declared reads and writes, per-process cadence, a
deterministic event queue, and per-(process, tick) RNG streams from the
`?seed=` master.

- Closed galactic fountain and a conserved metal ledger across gas, stars,
  remnants, and radiation.
- Bounded stellar lifecycles through red giants, white dwarfs, Type Ia and
  core-collapse supernovae, neutron-star mergers, and a phase-mixed halo.
- Bounded resolved star population: faint unbound field stars retire into
  diffuse light below a per-scenario luminosity floor, so the point count
  settles rather than growing all session. The elliptical opts out.
- Star formation into temporary bound associations that tidally release into
  streams.
- Central black hole with nuclear viscosity, slow accretion, and bipolar
  quasar episodes.

## Frontend

- `Frontend` wraps the WASM `Galaxy` behind a stable JS surface with a
  runtime-selected `"cpu" | "webgpu"` backend (`src/js/lib/galaxy.ts`).
- Physics off the main thread, zero-copy state transfer, 20/s tick cap.
- WGSL direct-sum force kernel with feature detection and CPU fallback
  (`src/js/lib/webgpu.ts`).
- Controls, URL round-trip, and the chrome toggle.
- Resolved stars are colored by stellar age, so star-forming structure reads
  directly off the frame. Replaces the stellar-class ramp, which is gone.
- Layered canvas renderer with a gravitational-lens post-process.
- Client-side GIF and MP4 capture of a reproducible run.

## Build, test, deploy

- `wasm-pack build` outputs `pkg/`. Webpack 5, Babel, and Tailwind v4 build the
  client. HMR and dual auto-reload via `cargo watch` and `webpack-dev-server`.
- ESLint, Prettier, TS noEmit, `clippy -D warnings`, `cargo fmt`, and the `just
  debug-sim` structure probe.
- `ablation-sweep`: switch one candidate force off at a time and compare
  the stellar-disk metrics. The browser build always runs the shipped physics.
- Browser-free Vitest suite in `tests/js/`, plus the native `perf-profile` probe.
- Served on k3s at `galaxy-gen.coilysiren.me` by unprivileged nginx. GitHub Actions
  tests the Rust core and pushes a sha-tagged image to `ghcr.io/coilyco/galaxy-gen`
  that the deploy repo pulls (COI-3102).

## See also

- [README.md](../../../../README.md) - human-facing intro.
- [AGENTS.md](../../../../AGENTS.md) - agent-facing operating rules.
- [justfile](../../../../justfile).

Cross-reference convention from agentic-os#59.
