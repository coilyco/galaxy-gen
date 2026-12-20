---
ward:
  workflow: pull-request-and-merge
---
# Agent instructions

Workspace conventions load globally via `~/.claude/CLAUDE.md` -> `agentic-os-kai/AGENTS.md`. This file covers only what is specific to this repo.

---

Galaxy-gen is a Rust → WASM → JS galaxy generation simulation. Gravitational physics are computed in Rust, compiled to WebAssembly via `wasm-pack`, and visualized with React + D3 in the browser.

Before second-guessing a non-obvious choice (`getrandom` `wasm_js` backend, binaryen flags, the `Galaxy` immutable-style API), check `git log` and recent commit messages for the rationale - there is usually prior context.

## Project Layout

Load-bearing files you will touch most often:

- `src/js/lib/application.tsx` - React UI (controls + buttons). Test IDs on inputs/buttons (`data-testid="btn-init"` etc.) are load-bearing for the tests in `tests/js/`.
- `src/js/lib/dataviz.tsx` - D3 scatter plot into `#dataviz`.
- `tests/js/` - browser-free vitest suite over the real WASM engine. jsdom stands in for the DOM, and its canvas records calls instead of drawing.

## Conventions

- Rust public API crosses the WASM boundary via `#[wasm_bindgen]`; keep private helpers in plain `impl` blocks.
- `Galaxy` is immutable-style: `seed()` and `tick()` return new instances.
- Physics is stored as magnitude + degrees, not x/y vectors - convert at computation boundaries.
- React state is plain `useState` - no state library.
- Commits that change the WASM surface should mention it in the subject line (e.g. `wasm: expose mass() typed array`) so `git log --grep=wasm` is useful.

## Scope-shape signals

README lists nine inspirational sibling projects. Consult it when evaluating
scope adds.

## CI

GitHub Actions on `ubuntu-latest` (public repo, never the kserv runner, COI-3096):
`.github/workflows/action.yml` runs `rust`, `js` and `image` (the `builder` stage) on PRs to `main`, and
`ci.yml` runs the `just` verbs (`ci-setup`, `lint-rust`, `test-rust`, `check-js`, `test-js`) on
PRs and as the `test` job of `build-publish.yml` on `main`. Each job installs its own
toolchain, with a pinned binaryen from `scripts/ci/install-binaryen.sh`.

## Workflow

The lane is `pull-request-and-merge`, stated in the Git workflow block below.
The gate is the test suite rather than a review. Merge only with
`just test-rust`, `just check-js`, and `just test-js` green, and never with
`--no-verify`.

**A merge to `main` rolls the public site with no further step.** Once
`build-publish` publishes the image, the deploy repo's `reconcile-pins.sh` bumps
`IMAGE_SHA` in `services/galaxy-gen/values.env` through a bot pull request, and
its merge rolls the site, about 15 minutes after publish as measured on
2026-12-20 (COI-614).

## Deploy

`build-publish.yml` tests, then pushes `ghcr.io/coilyco/galaxy-gen:<full-source-sha>` on
every push to `main`, with a `workflow_dispatch` retry route (COI-3102). It holds no
cluster credentials. The Dockerfile builder stage is the official Rust image with Node
copied in and the pinned wasm-pack release, replacing the retired dev-base image.

The deploy surface remains in
[coilyco/deploy](https://github.com/coilyco/deploy) under
`services/galaxy-gen/`. That repo owns the chart, namespace, rollout, and public
ingress. It does not build this source. Never add deploy manifests back here.

---

## Commands

Route every dev command through the [`justfile`](justfile). Run verbs with `just <verb>`. The lockdown denies bare invocations of the underlying tools (`cargo`, `wasm-pack`, `npx`, etc.). Add new verbs to that file before invoking them.

Run `just image-publish-check` and `just build-docker` when changing
the OCI publisher.

## Checkout residency

This repo is not in Agent Compose's `repository-plan.yaml`, so it has no
resident checkout under `~/projects/<owner>/`. That is intentional. Work it
from a task-scoped temporary clone, and remove that clone once the work lands.

A temporary root can be purged at any time, so commit and push before pausing,
switching tasks, or ending a session. The remote is the only durable artifact.

## See also

- [README.md](README.md) - human-facing intro.
- [docs/FEATURES.md](docs/FEATURES.md) - inventory of what ships today.
- [justfile](justfile) - dev verbs (`just <verb>`).

Cross-reference convention from agentic-os#59.

<!-- BEGIN managed by agentic-os/scripts/apply-git-workflow.py -->
### Git workflow

**This repo runs the `pull-request-and-merge` lane**, declared as `ward.workflow` in this file's frontmatter. The agent commits to a task branch, pushes it, opens a GitHub pull request, and **merges that pull request itself** once it is green. The author of the code is the one who merges it. Opening the pull request is a step, never the stopping point.

The fleet runs one lane, and it authorizes the agent end to end. Pushing straight to `main` is over: `merge-remote-main` is retired, so no repo can declare its way back to one.

* `pull-request-and-merge` - the agent commits to a task branch, pushes it, opens a pull request, and merges that pull request itself once it is green.

**Every lane slug names what the AGENT does, never what someone else does.** `pull-request-and-merge` carries the merge because the agent that authored the code merges its own pull request. `pull-request` drops `-and-merge` because the author stops at the pull request and the director merge lane takes over. Reading `pull-request-and-merge` as "someone else merges it later" inverts the two and leaves finished work sitting unmerged.

**These actions are pre-authorized on every lane, and the agent MUST take them without asking first.** Committing, creating a branch, pushing a branch, pushing the lane's own destination, and opening a pull request are ordinary reversible work, not the destructive wall that earns a question. Stopping to ask is how a turn ends with the work stranded in a dirty worktree.

* **ALWAYS commit** in-scope work and **ALWAYS push** it to the canonical remote before pausing, reporting a checkpoint, handing off, or ending a turn. A local-only commit is not a checkpoint.
* **ALWAYS open the pull request** in the same turn as the branch's first push, on every lane except `remote-branch-only`. A pushed branch with no pull request is litter nobody reviews.
* **NEVER `--no-verify`** and **NEVER force-push**. Those two are the real walls, and they stay closed.
* **ALWAYS merge your own pull request on `pull-request-and-merge`**, in the same turn, as soon as it is green. Reporting it as open and awaiting someone is the failure this lane exists to prevent.
* **A merge refused because the head branch is behind the base branch is yours to fix, never a reason to ask.** Update the branch yourself, with `gh pr update-branch <number> --repo <owner>/<repo>` or by merging `origin/main` into it and pushing, never by force. Wait for green, then merge with `gh pr merge <number> --repo <owner>/<repo> --squash`.
* **NEVER merge on `pull-request` or `remote-branch-only`.** Those two stop where they stop, and the director merge lane carries a `pull-request` from there.
<!-- END managed by agentic-os/scripts/apply-git-workflow.py -->
