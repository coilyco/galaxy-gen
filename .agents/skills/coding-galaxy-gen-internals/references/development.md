# Development

## Architecture

### Rust Backend (`src/rust/`)

- `lib.rs` — crate root, re-exports the `galaxy` module
- `galaxy.rs` - core simulation logic: struct-of-arrays gas grid, gravitational physics, living-galaxy lifecycle, seeding, and tick advancement. Exposed to JS via `wasm-bindgen`

The Galaxy is immutable-style — methods like `seed()`, `tick()` return new Galaxy instances.

### WASM Bridge

- Built with `wasm-pack`, output goes to `pkg/` (gitignored)
- Imports of `galaxy_gen_backend` resolve to `pkg/` through the webpack and tsconfig aliases

### JavaScript Frontend (`src/js/`)

- `index.html` - browser shell
- `index.js` - React entry point
- `lib/galaxy.ts` - `Frontend` class wrapping the WASM Galaxy and its worker snapshots
- `lib/application.tsx` - React UI and live simulation controls
- `lib/dataviz.tsx` - layered canvas visualization
- `lib/styles.css` - Tailwind theme and custom styles

### Build System

- Rust: `cargo build`, `cargo test`
- WASM: `wasm-pack build` (previously `wasm-pack init`)
- JS: webpack 5 with babel (React + TypeScript presets), dev server via `webpack-dev-server`
- The justfile exposes the supported multi-step workflows.

### CI

- GitHub Actions (`.github/workflows/action.yml`): `rust` and `js` on PRs, each installing its own toolchain.
- GitHub Actions (`.github/workflows/ci.yml` on PRs, and as the `test` job of `build-publish.yml` on `main`) runs the `just` verbs for the Rust and JS gates.

## Commands

```bash
just install
just dev
just test
just build-js-prod
```

## Key Conventions

- Rust code uses `wasm_bindgen` for the public API boundary; private methods are plain `impl` blocks
- Galaxy state uses parallel flat arrays indexed by `row * size + col`
- Physics accumulates cartesian acceleration and preserves fractional gas positions between grid transfers
- Tests are organized in `mod tests_*` blocks at the bottom of `galaxy.rs`
- Frontend state is managed with React `useState` hooks (no state library)
- ESLint, Prettier, TypeScript, Rust formatting, Clippy, and Vitest run through `just` verbs

## Dependencies

- Rust: `wasm-bindgen`, `rand`, `console_error_panic_hook`
- JS: React, TypeScript, webpack, Tailwind, Vitest, jsdom
