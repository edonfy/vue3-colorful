# Plan 014: Sequenced major-version upgrades of the build/test toolchain

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. This plan is FOUR independent stages — commit and verify each
> stage separately; a failing stage stops only that stage (report it, continue
> is NOT allowed without instruction — see STOP conditions). When done, update
> the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- package.json vite.config.ts vite.config.example.ts vitest.config.ts eslint.config.js tsconfig.json`
> Plans 007/010/013 legitimately touch package.json; verify the excerpted
> versions below are still the installed majors (`pnpm list vite vitest eslint typescript vue-tsc --depth 0`)
> before proceeding. If any major already moved, skip that stage.

## Status

- **Priority**: P3
- **Effort**: L
- **Risk**: MED
- **Depends on**: plans/007-ci-size-gate-and-test-dedup.md (size gate must exist to catch bundle regressions), plans/010-devdeps-manifest-cleanup.md (removes packages that would otherwise need parallel upgrading)
- **Category**: migration
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

The toolchain that gates every build and test is one to two majors behind current (as of 2026-07): Vite 6 (latest 8), Vitest 3 (latest 4), ESLint 9 (latest 10), TypeScript 5.8/vue-tsc 2 (latest TS 6 / vue-tsc 3). Each deferred major accumulates breaking-change debt, and plugin ecosystems (`@vitejs/plugin-vue-jsx` is also a major behind) move with the platforms. The library's strong verification net (80% coverage gate, visual snapshots, size baseline) makes this a low-drama migration IF done in sequence rather than one big bump.

## Current state

Installed majors at `a9f15a3` (`pnpm outdated` snapshot, 2026-07-04):

| Package                                                                          | Current | Latest         | Stage |
| -------------------------------------------------------------------------------- | ------- | -------------- | ----- |
| `vite`                                                                           | 6.4.1   | 8.1.3          | 1     |
| `@vitejs/plugin-vue-jsx`                                                         | 4.2.0   | 5.1.6          | 1     |
| `rollup-plugin-visualizer`                                                       | 7.x     | (check)        | 1     |
| `vitest` + `@vitest/coverage-v8`                                                 | 3.2.4   | 4.1.9          | 2     |
| `jsdom`                                                                          | 29.x    | (minor only)   | 2     |
| `eslint` + `@eslint/js`                                                          | 9.21.0  | 10.x           | 3     |
| `eslint-plugin-vue`, `eslint-plugin-vitest`, `eslint-config-prettier`, `globals` | various | (check compat) | 3     |
| `typescript`                                                                     | 5.8.x   | 6.0.3          | 4     |
| `vue-tsc`                                                                        | 2.2.x   | 3.3.6          | 4     |
| `@types/node`                                                                    | 22.x    | 26.x           | 4     |

Key config files the migrations touch: `vite.config.ts` (library build — **its entry configuration is a protected zone per AGENTS.md**: preserve output format/entries exactly), `vite.config.example.ts`, `vitest.config.ts` (thresholds 80 must not be lowered), `eslint.config.js` (flat config, already ESLint-9 style), `tsconfig.json`.

Verification net available: `pnpm type-check`, `pnpm exec eslint . --max-warnings 0`, `pnpm test:run`, `pnpm test:coverage` (≥80%), `pnpm build`, `pnpm size:check` (after plan 007), `pnpm test:visual`, `pnpm build:example`.

## Commands you will need

The full gate, run after EVERY stage:

```bash
pnpm install && pnpm type-check && pnpm exec eslint . --max-warnings 0 \
  && pnpm test:coverage && pnpm build && pnpm size:check && pnpm build:example
```

Expected: every command exits 0. `pnpm test:visual` additionally after stages 1 and 2 (rendering/test-runner changes are what could shift pixels).

## Scope

**In scope**:

- `package.json`, `pnpm-lock.yaml`
- `vite.config.ts`, `vite.config.example.ts`, `vitest.config.ts`, `eslint.config.js`, `tsconfig.json`, `tsconfig.node.json` — minimal edits required by each migration guide
- Source files ONLY where a new TS major or stricter checks force a type-level fix (no behavioral changes)

**Out of scope**:

- Lowering the 80% coverage thresholds — forbidden (AGENTS.md).
- Changing `vite.config.ts` build entries/output formats — protected zone; migration edits must preserve the produced `dist/` file set exactly (the size gate enforces this).
- `docs/size-baseline.md` regeneration — if sizes change more than trivially (>5% on any file), STOP instead.
- Vue itself, `@vue/test-utils`, playwright — minors only, not this plan.

## Git workflow

- Branch: `chore/toolchain-majors`
- One conventional commit per stage, e.g. `chore: upgrade vite to v8`, `chore: upgrade vitest to v4`, …
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Stage 1: Vite 6 → 8 (+ plugin-vue-jsx 5)

1. Read the Vite 7 and Vite 8 migration guides (vitejs.dev → Migration; also `@vitejs/plugin-vue-jsx` v5 release notes). Note: Vite majors mainly move Node baselines (node ≥20 already satisfied) and Rollup internals.
2. `pnpm add -D vite@^8 @vitejs/plugin-vue-jsx@^5` (+ `rollup-plugin-visualizer` if its peer range demands).
3. Apply required config edits to `vite.config.ts` / `vite.config.example.ts` per the guides — expect few or none.
4. Full gate + `pnpm test:visual`.
5. **Extra check**: `ls dist/` produces exactly `index.cjs, index.js, popover.cjs, popover.js, vue3-colorful.css` + `.d.ts` files, and `pnpm size:check` passes (byte-identical baseline may drift slightly with new Rollup — if `size:check` fails, STOP per Scope).

**Verify**: full gate exits 0.

### Stage 2: Vitest 3 → 4 (+ coverage-v8)

1. Read the Vitest 4 migration guide (vitest.dev → Migration Guide). Watch for: coverage config shape changes, `vi.stubGlobal`/fake-timer behavior, jsdom environment options.
2. `pnpm add -D vitest@^4 @vitest/coverage-v8@^4`.
3. Adjust `vitest.config.ts` per guide; thresholds stay at 80.
4. Full gate + `pnpm test:visual`. If individual tests fail on runner-behavior changes (not product bugs), fix the _test_ mechanics minimally, preserving each test's assertion intent.

**Verify**: full gate exits 0; test count unchanged from before the stage (compare `pnpm test:run` summary lines).

### Stage 3: ESLint 9 → 10 (+ @eslint/js 10)

1. Read the ESLint v10 migration notes. The config is already flat-config, so expect: removed rules, plugin compat ranges.
2. `pnpm add -D eslint@^10 @eslint/js@^10`, and bump `eslint-plugin-vue` / `eslint-plugin-vitest` / `typescript-eslint` / `eslint-config-prettier` / `globals` to their eslint-10-compatible releases (check each package's peer range with `pnpm why` / npm registry).
3. `pnpm exec eslint . --max-warnings 0` — fix config-level issues; if a rule rename forces edits, keep rule _semantics_ equivalent.

**Verify**: lint exits 0; `git diff src/` is empty for this stage (lint config changes must not require source edits — if they do, STOP and report the rule).

### Stage 4: TypeScript 5 → 6 (+ vue-tsc 3, @types/node 26)

1. Read the TS 6.0 release notes for breaking type-check changes; vue-tsc 3 release notes for Vue-TSX compat.
2. `pnpm add -D typescript@^6 vue-tsc@^3 @types/node@^26`.
3. `pnpm type-check` — fix any new type errors with minimal, behavior-preserving edits (explicit annotations, narrowing). **No `any`, no `@ts-ignore`** (AGENTS.md).
4. Full gate (declaration emit runs in `pnpm build` via vue-tsc — that's the real test of vue-tsc 3).
5. Check `dist/index.d.ts` still exports the same public names: `grep -o "export [^;]*" dist/index.d.ts | sort` before/after the stage should match.

**Verify**: full gate exits 0; `.d.ts` export surface unchanged.

## Test plan

No new tests. The existing suites + visual snapshots + size gate + declaration-surface diff ARE the test plan; each stage's gate run is its acceptance test.

## Done criteria

- [ ] `pnpm list vite vitest eslint typescript vue-tsc --depth 0` shows majors 8 / 4 / 10 / 6 / 3 (or documented skips for stages that were already done/blocked)
- [ ] Full gate exits 0 on the final state
- [ ] `pnpm test:visual` passes with unchanged snapshots
- [ ] Coverage thresholds in `vitest.config.ts` still read 80
- [ ] `dist/` file set and `.d.ts` export surface unchanged
- [ ] One commit per completed stage; `plans/README.md` status row updated per stage

## STOP conditions

Stop the CURRENT STAGE and report (completed stages stay committed) if:

- A migration guide cannot be located for the major in question — never upgrade blind.
- `pnpm size:check` fails after stage 1 (bundle composition changed — maintainer must approve a baseline regen).
- Any stage demands source-code changes beyond type annotations (behavioral API changes in the toolchain reaching product code).
- A required plugin (e.g. `eslint-plugin-vitest`) has no release compatible with the new major — report the blocker; do not fork or patch.
- Visual snapshots change.

## Maintenance notes

- Stages are ordered by blast-radius independence: Vite (build) → Vitest (tests) → ESLint (style) → TS (types). Re-running the plan later for future majors should keep this order.
- After this lands, `pnpm outdated` should show only minors; consider a quarterly cadence.
- The `engines.node >=20` floor may need raising if Vite 8 demands it — that's a consumer-visible change; if required, note it in a changeset.
