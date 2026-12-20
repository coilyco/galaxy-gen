# galaxy-gen feature inventory

What ships. Pairs with [README.md](../README.md) (pitch),
[AGENTS.md](../AGENTS.md) (agent rules). The full pre-trim inventory is
[FEATURES](../.agents/skills/coding-galaxy-gen-internals/references/FEATURES.md).

## Simulation core (`src/rust/galaxy.rs`)

- Cell-grid N-body sim on a flat struct-of-arrays grid, O(N squared / 2) pair
  sweep, no `sqrt` in the hot path.
- Reproducible seeding, so the same `(additional, seed)` gives byte-identical
  galaxies.
- Four scenarios: `bang => ring`, `bang => spiral`, `irregular => spiral`,
  `irregular => elliptical`.

## Living-galaxy loop (`process.rs`, `events.rs`, `stars.rs`)

- Process registry, deterministic event queue, and per-(process, tick) RNG
  streams.
- Galactic fountain, conserved baryon and metal ledgers, and stellar lifecycles
  through supernovae and mergers.
- Temporary bound associations and a bounded resolved population.
- Central black hole with bipolar quasar episodes.

## Frontend

- `Frontend` wraps the WASM `Galaxy` with a `"cpu" | "webgpu"` backend, physics
  in a worker, and a WGSL direct-sum kernel with CPU fallback.
- Controls, URL round-trip, and the chrome toggle.
- Layered canvas renderer with age-keyed stars and a lens post-process.
- Client-side GIF and MP4 capture.

## Build, test, deploy

- `wasm-pack`, webpack 5, Babel, Tailwind v4, ESLint, Prettier, clippy, and
  `cargo fmt`.
- `debug-sim` probe and `ablation-sweep`.
- Served on k3s at `galaxy-gen.coilysiren.me` by unprivileged nginx, from a sha-tagged image.
- Browser crash and trace reporting to Sentry (`src/js/lib/crash.ts`). The DSN is baked
  at build from the `SENTRY_DSN` secret, set from SSM `/coilysiren/sentry/dsn/galaxy-gen`.
