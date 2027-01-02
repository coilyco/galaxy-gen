# Per-repo task manifest. Run `just` (or `just --list`) to see every verb.
#
# Recipes take trailing arguments directly: `just <verb> a b`.
#
# One line of comment per recipe on purpose: just reads only the LAST comment
# line above a recipe, so a wrapped description silently truncates to its tail.

set positional-arguments

# Default target: list every available recipe.
default:
    @just --list --unsorted

# Install Rust, WASM, and JS deps (cargo build + wasm-pack + npm install).
install *ARGS:
    @bash scripts/just-command.sh install "$@"

# Refresh package-lock.json after an intentional package.json change.
deps-sync *ARGS:
    @bash scripts/just-command.sh deps-sync "$@"

# CI dependency setup: lockfile-exact npm ci plus the wasm package. Takes Rust, Node, wasm-pack, and binaryen from the dev-base image instead of from install.
ci-setup *ARGS:
    @bash scripts/just-command.sh ci-setup "$@"

# cargo check + cargo test.
test-rust *ARGS:
    @bash scripts/just-command.sh test-rust "$@"

# Format Rust sources with rustfmt.
format-rust *ARGS:
    @bash scripts/just-command.sh format-rust "$@"

# The Rust lint gate: clippy across all targets with warnings denied, plus a rustfmt check. CI runs this same script.
lint-rust *ARGS:
    @bash scripts/just-command.sh lint-rust "$@"

# Build Rust + WASM (debug).
build-rust *ARGS:
    @bash scripts/just-command.sh build-rust "$@"

# Compile Rust to WASM via wasm-pack (pkg/).
build-wasm *ARGS:
    @bash scripts/just-command.sh build-wasm "$@"

# Run the native seeded physics probe with ticks, size, seed-count, and start-seed arguments.
debug-sim *ARGS:
    @bash scripts/just-command.sh debug-sim "$@"

# Radial light profile of the resolved star layer as drawn. Native args - [ticks] [size] [seed] [scenario 0-3] [fade_end].
radial-profile *ARGS:
    @bash scripts/just-command.sh radial-profile "$@"

# Run the stellar-heating ablation matrix and print vsig per configuration.
ablation-sweep *ARGS:
    @bash scripts/ablation-sweep.sh "$@"

# Production webpack build.
build-js-prod *ARGS:
    @bash scripts/just-command.sh build-js-prod "$@"

# Check JS/TS lint rules and types.
check-js *ARGS:
    @bash scripts/just-command.sh check-js "$@"

# Format explicitly named JS, TS, CSS, JSON, or Markdown files.
format-files *ARGS:
    @npx prettier --write "$@"

# Run the Rust/WASM watcher and webpack dev server. GALAXY_DEV_PORT overrides port 8081.
dev *ARGS:
    @bash scripts/just-command.sh dev "$@"

# Run only the JS dev server with HMR.
dev-js *ARGS:
    @bash scripts/just-command.sh dev-js "$@"

# Run only the Rust/WASM watcher.
dev-rust *ARGS:
    @bash scripts/just-command.sh dev-rust "$@"

# Run the browser-free JS tests. Needs pkg/ from ci-setup or build-wasm.
test-js *ARGS:
    @bash scripts/just-command.sh test-js "$@"

# Attribute one native tick to each process in the registry. Takes size and tick count.
perf-profile *ARGS:
    @bash scripts/just-command.sh perf-profile "$@"

# Build the docker image locally with BuildKit cache.
build-docker *ARGS:
    @bash scripts/just-command.sh build-docker "$@"

# Serve the locally built image on :8080 (mirrors the k8s Deployment).
run-docker *ARGS:
    @bash scripts/just-command.sh run-docker "$@"

# Lint Rust, then run the Rust and JS test suites.
test *ARGS:
    @bash scripts/just-command.sh test "$@"

# Run all pre-commit hooks against every file.
precommit *ARGS:
    @pre-commit run --all-files "$@"
