# galaxy-gen

[![Galaxy Generator interface showing an irregular galaxy evolving into a spiral](docs/galaxy.gif)](https://galaxy-gen.coilysiren.me)

`{ rust → wasm → js }` living-galaxy simulation. Gravitational physics,
star birth and death, planetary nebulae, Type Ia and core-collapse supernovae,
neutron-star mergers, stellar-halo phase mixing,
black-hole evolution, conserved chemical enrichment, and a cycling cold/hot gas reservoir are computed in
Rust, compiled to WebAssembly via
[wasm-pack](https://github.com/rustwasm/wasm-pack), and rendered on a browser
canvas with React.

Heavy elements move with gas and stars through the full lifecycle. Supernovae
enrich later generations, while local composition controls the rendered dust
lanes and shock-swept [OIII] glow.

## Quick start

```bash
just install
just dev
just test
```

See the [justfile](justfile) for the full command catalog and
[AGENTS.md](AGENTS.md) for the conventions.

## Architecture

- `src/rust/galaxy.rs` - core gas, stellar, black-hole, event, seeding, and
  tick simulation. Unit tests live in `mod tests_*` blocks at the bottom.
- `src/rust/lib.rs` - crate root that re-exports `galaxy`.
- `pkg/` - `wasm-pack` output: `.wasm` + `.js` + `.d.ts`. Gitignored, and imported
  as `galaxy_gen_backend` through the webpack and tsconfig aliases.
- `src/js/lib/galaxy.ts` - `Frontend` class and the JS/WASM boundary.
- `src/js/lib/application.tsx` - React UI (inputs, buttons, `data-testid`s).
- `src/js/lib/dataviz.tsx` - layered canvas renderer in `#dataviz`.
- `src/js/lib/styles.css` - Tailwind v4 + custom palette.
- `tests/js/` - browser-free tests for the React app, renderer and recorder.
- `dist/` - production webpack build output (gitignored).

## Tooling

- **Rust**: `cargo check` / `cargo test` / `cargo fmt` / `cargo clippy`.
- **WASM**: `wasm-pack build` compiles Rust to WebAssembly. The dev server
  watches `pkg/**/*` and hot-reloads on rebuild (via `cargo watch`).
- **JS**: webpack 5 + babel (React + TypeScript presets). Tailwind v4 via
  PostCSS.
- **Lint/format**: ESLint flat config (`eslint.config.mjs`) + Prettier.
- **Tests**: Rust unit tests via `just test-rust`, and JS tests via
  [Vitest](https://vitest.dev/) with jsdom (`just test-js`, no browser).
- **CI**: GitHub Actions runs `rust` and `js` jobs on PRs to `main`, and the
  `just` gates on PRs and pushes.

## Similar projects

Open-source galaxy / n-body / WASM-sim projects worth studying. Surfaced with admiration.

- [andrewdcampbell/galaxy-sim](https://github.com/andrewdcampbell/galaxy-sim) - real-time browser N-body, Three.js + WebGL, runtime controls and free-orbit camera.
- [magwo/fullofstars](https://github.com/magwo/fullofstars) - the original real-time N-body galaxy toy this project's art direction takes after. Pure JS + WebGL, no build step.
- [simbleau/nbody-wasm-sim](https://github.com/simbleau/nbody-wasm-sim) - 2D N-body, Rust + wgpu, force kernel runs as a WebGPU compute shader.
- [MichaelJCole/n-body-wasm-webvr](https://github.com/MichaelJCole/n-body-wasm-webvr) - browser universe in WebVR, physics in a Web Worker, AssemblyScript -> WASM.
- [someguynamedmatt/gravity](https://github.com/someguynamedmatt/gravity) - compact gravity sim on the same Rust + wasm-bindgen toolchain. Bare-surface reference.
- [zotho/rust_n_body](https://github.com/zotho/rust_n_body) - Rust N-body with native + WASM builds from one crate. Integrator-focused.
- [aestuans/blob](https://github.com/aestuans/blob) - Rust -> WASM showcase, 2D fluid + gravity in one sim, renders WebGL from the WASM side.
- [DrA1ex/JS_ParticleSystem](https://github.com/DrA1ex/JS_ParticleSystem) - 1M particles in real time. Hierarchical spatial-tree O(N log N) + pluggable CPU/GPGPU backends + record-replay.
- [davrempe/webgl-nbody-sim](https://github.com/davrempe/webgl-nbody-sim) - 3D N-body in vanilla WebGL, no build step.
- [holmgr/gemini](https://github.com/holmgr/gemini) - sci-fi trading-and-smuggling over a procedurally generated galaxy. Terminal UI over a Rust core.

## Contributing

External contributors are welcome. Run the pre-commit hooks before your first commit, or the commit will fail.

## Deployment

Deployed to [galaxy-gen.coilysiren.me](https://galaxy-gen.coilysiren.me).
The deploy surface lives in the deploy monorepo
([coilyco/deploy](https://github.com/coilyco/deploy),
`services/galaxy-gen/`), which serves the source-owned image with unprivileged
nginx on k3s. The `build-publish` workflow pushes
`ghcr.io/coilyco/galaxy-gen:<full-source-sha>` on every push to `main` (COI-3102).
The deploy repo owns the chart, rollout, and public ingress.

Validate the local image and publisher:

```bash
just image-publish-check
just build-docker
```

## Commands

Dev commands are declared in the [`justfile`](justfile). Run them as `just <verb>`, and run `just` alone to list every one.

## See also

- [AGENTS.md](AGENTS.md) - agent-facing operating rules.
- [docs/FEATURES.md](docs/FEATURES.md) - inventory of what ships today.
- [justfile](justfile) - dev verbs.

Cross-reference convention from agentic-os#59.
