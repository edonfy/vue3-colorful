# Plan 007: Wire the size-regression gate into CI and stop double-running the test suite

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- .github/workflows/ci.yml docs/size-baseline.md`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

The repo already has a bundle-size regression gate (`scripts/size-report.mjs --check` against the committed `docs/size-baseline.md` — it exits 1 when `dist/` sizes drift from the baseline) but **no workflow ever runs it**, so a PR that bloats the published bundle ships with zero signal. Separately, the Node 20 CI leg runs the entire vitest suite twice: once via `pnpm test:run` and again inside `pnpm test:coverage` — pure wasted minutes on every push and PR.

## Current state

- `.github/workflows/ci.yml` `test` job steps (verbatim, in order):

```yaml
- name: Build
  run: pnpm build

- name: Build example
  if: matrix.node-version == '20.x'
  run: pnpm build:example

- name: Test
  run: pnpm test:run

- name: Check test coverage
  if: matrix.node-version == '20.x'
  run: pnpm test:coverage
```

Matrix is `node-version: [20.x, 22.x]`. So on 20.x: `test:run` AND `test:coverage` both execute the full suite. On 22.x: only `test:run`. There is no size step anywhere (`grep -n size .github/workflows/*.yml` → no matches).

- `scripts/size-report.mjs` `--check` mode (lines 174-183): reads `docs/size-baseline.md`, regenerates the size table from `dist/` (files derived from package.json `main`/`module`/`exports`), and `process.exit(1)` with `"Size baseline is out of date. Run \`pnpm build && pnpm size:baseline\`."`on mismatch. It therefore REQUIRES a fresh`pnpm build` before running.
- `package.json` scripts: `"size:check": "node ./scripts/size-report.mjs --check"`, `"size:baseline": "node ./scripts/size-report.mjs --write"`.
- `docs/size-baseline.md` currently records: index.cjs 1.49 KiB / index.js 1.73 KiB / popover.cjs 4.89 KiB / popover.js 6.55 KiB / vue3-colorful.css 9.82 KiB (raw), total gzip 7.57 KiB.
- The perf script (`pnpm perf`) is machine-variance-sensitive — deliberately NOT added as a CI gate in this plan.

## Commands you will need

| Purpose     | Command                                                                          | Expected on success                                   |
| ----------- | -------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Local build | `pnpm build`                                                                     | exit 0, writes dist/                                  |
| Size gate   | `pnpm size:check`                                                                | exit 0, "Size baseline matches docs/size-baseline.md" |
| YAML sanity | `python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/ci.yml'))"` | exit 0                                                |

(If `python3`/pyyaml is unavailable, any YAML parser works; worst case, rely on careful diffing — the change is 6 lines.)

## Scope

**In scope**:

- `.github/workflows/ci.yml`

**Out of scope**:

- `scripts/size-report.mjs`, `docs/size-baseline.md` — do not regenerate the baseline; if `pnpm size:check` fails locally after a fresh build, STOP (see below).
- `release.yml`, `deploy-example.yml` — plan 012 owns those.
- Adding `pnpm perf` as a gate — deliberately excluded (machine variance).

## Git workflow

- Branch: `ci/size-gate-and-test-dedup`
- Conventional commit, e.g. `ci: add bundle-size gate and deduplicate test runs`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Verify the gate passes locally against current baseline

Run `pnpm install --frozen-lockfile && pnpm build && pnpm size:check`.

**Verify**: output contains `Size baseline matches` and exit 0. If it FAILS, STOP — the committed baseline is stale relative to `a9f15a3`+ code and regenerating it is a maintainer decision.

### Step 2: Add the size step to ci.yml

Insert after the `Build` step (build must precede it since the check reads `dist/`):

```yaml
- name: Check bundle size
  if: matrix.node-version == '20.x'
  run: pnpm size:check
```

### Step 3: Deduplicate the test runs

Make each matrix leg run the suite once: coverage (which runs all tests) on 20.x, plain run on 22.x. Replace the two test steps with:

```yaml
- name: Test
  if: matrix.node-version != '20.x'
  run: pnpm test:run

- name: Test with coverage
  if: matrix.node-version == '20.x'
  run: pnpm test:coverage
```

Keep step order otherwise identical; do not touch the `visual` job.

**Verify**: YAML sanity command → exit 0; `git diff .github/workflows/ci.yml` shows exactly the two edits above.

## Test plan

No unit tests apply (CI config). Verification is the local dry-run of the exact commands the workflow will execute:

- `pnpm build && pnpm size:check` → exit 0
- `pnpm test:coverage` → exit 0 (this is now the only suite execution on the 20.x leg — confirms nothing depended on the earlier `test:run` step)

## Done criteria

- [ ] `grep -n "size:check" .github/workflows/ci.yml` → one match, positioned after the Build step
- [ ] `grep -c "pnpm test:run\|pnpm test:coverage" .github/workflows/ci.yml` → exactly 2 (one each, mutually exclusive by matrix condition)
- [ ] `pnpm build && pnpm size:check` exits 0 locally
- [ ] Only `.github/workflows/ci.yml` (and `plans/README.md`) modified
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- `pnpm size:check` fails locally after a fresh build (stale baseline — maintainer must decide whether to regenerate via `pnpm size:baseline`).
- The ci.yml steps no longer match the excerpt (drift).
- The coverage step turns out to run a _subset_ of tests (it doesn't as of `a9f15a3` — vitest coverage runs the full suite — but if config changed, the dedup assumption breaks).

## Maintenance notes

- Every PR that intentionally changes bundle size must now also run `pnpm build && pnpm size:baseline` and commit the updated `docs/size-baseline.md` — the gate's error message says exactly that.
- Plan 014 (toolchain majors) relies on this gate to catch size regressions from Vite/plugin upgrades; land this first.
- Future option (not in scope): a non-blocking `pnpm perf` informational step.
