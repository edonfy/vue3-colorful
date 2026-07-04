# Plan 013: Support @floating-ui/vue v2 in the popover entry

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/color-picker/ColorPickerPopover.tsx package.json test/popover.test.ts`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: MED (optional-peer API surface; behavior verified by existing popover + visual tests)
- **Depends on**: none
- **Category**: migration
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

`@floating-ui/vue` released 2.0.0; this package's optional peer range (`>=1.0.0` with devDep `^1.1.11`) means consumers upgrading to v2 get a popover entry that has never been exercised against it — and depending on how their package manager treats the open-ended range, either untested behavior or peer-resolution friction. The popover uses a small, stable API slice (`useFloating`, `offset`, `flip`, `shift`, `autoUpdate`), so v2 compatibility is likely cheap to verify and adopt.

## Current state

- `src/color-picker/ColorPickerPopover.tsx:12` — the entire floating-ui import surface:

```ts
import { useFloating, offset, flip, shift, autoUpdate } from '@floating-ui/vue'
```

used at lines 38-47:

```ts
const floatingStyles = canUseDom
  ? useFloating(reference, floating, {
      placement: 'bottom-start',
      strategy: 'fixed',
      middleware: [offset(8), flip(), shift()],
      whileElementsMounted: autoUpdate,
      transform: false,
    }).floatingStyles
  : ref({})
```

No other file imports `@floating-ui` (`grep -rn "floating-ui" src/` → only this file).

- `package.json`: peer `"@floating-ui/vue": ">=1.0.0"` (optional via `peerDependenciesMeta`), devDep `"^1.1.11"`.
- Tests exercising the popover: `test/popover.test.ts` (open/close, outside click, escape, SSR) and Playwright visual snapshot `popover-opened-chromium-darwin.png`.

## Commands you will need

| Purpose    | Command                                                                    | Expected on success |
| ---------- | -------------------------------------------------------------------------- | ------------------- |
| Upgrade    | `pnpm add -D @floating-ui/vue@^2.0.0`                                      | exit 0              |
| Typecheck  | `pnpm type-check`                                                          | exit 0              |
| Tests      | `pnpm vitest run test/popover.test.ts`                                     | all pass            |
| Full suite | `pnpm test:run`                                                            | all pass            |
| Build      | `pnpm build`                                                               | exit 0              |
| Visual     | `pnpm test:visual` (requires `pnpm exec playwright install chromium` once) | all pass            |

## Scope

**In scope**:

- `package.json` (devDep bump; peer range change)
- `pnpm-lock.yaml` (via pnpm)
- `src/color-picker/ColorPickerPopover.tsx` — ONLY if v2 renamed/changed one of the five imported symbols or the `useFloating` option shape.
- `test/popover.test.ts` — only if assertions depend on v1-specific style output.

**Out of scope**:

- Dropping v1 support without evidence it's broken — decide the peer range by what the code actually requires (step 3).
- Any visual/layout redesign of the popover.
- `PopoverTrigger.tsx` — no floating-ui usage.

## Git workflow

- Branch: `chore/floating-ui-v2`
- Conventional commit, e.g. `chore: support @floating-ui/vue v2`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Read the v2 migration notes

Check `node_modules/@floating-ui/vue/README.md` after upgrading, or the changelog on GitHub (floating-ui repo, `@floating-ui/vue` package releases), for breaking changes affecting: `useFloating` signature/options (`placement`, `strategy`, `middleware`, `whileElementsMounted`, `transform`), and the five imported symbols. Record what you find in the completion report.

### Step 2: Upgrade the devDep and run gates

`pnpm add -D @floating-ui/vue@^2.0.0`, then typecheck, popover tests, full suite, build.

**Verify**: all four commands exit 0. If typecheck fails, apply the minimal migration edits inside `ColorPickerPopover.tsx` per the v2 notes — nothing beyond the import line and the `useFloating` call may change.

### Step 3: Set the peer range honestly

- If NO source changes were needed in step 2: peer stays wide — set `">=1.0.0"` → `">=1.0.0 <3"` (explicit upper bound; both majors verified-compatible at the API slice used).
- If source changes WERE needed (v2-only API): set peer to `">=2.0.0 <3"` and treat this as a **breaking change** for consumers on v1 — note it prominently in the completion report and add a changeset (`pnpm changeset`, minor-or-major per the project's changesets flow) describing the new requirement.

**Verify**: `pnpm install` → exit 0, no peer warnings

### Step 4: Visual regression

`pnpm exec playwright install chromium` (if browsers absent), then `pnpm test:visual`.

**Verify**: all visual tests pass, including `popover-opened`. If positioning shifted by a pixel-level amount due to v2 internals, STOP and report with the diff image path — snapshot updates are a maintainer decision.

## Test plan

Existing suites are the net: `test/popover.test.ts` (behavioral), the SSR test in the same file (module-eval safety with the new version), and the Playwright popover snapshot (positioning). No new tests required unless step 2 changed source — in that case add one test asserting the popover opens and receives non-empty positioning styles, modeled on existing tests in `test/popover.test.ts`.

## Done criteria

- [ ] `grep '"@floating-ui/vue"' package.json` → devDep `^2.x`, peer with an explicit range decided by step 3's rule
- [ ] `pnpm type-check`, `pnpm test:run`, `pnpm build` all exit 0
- [ ] `pnpm test:visual` passes with UNCHANGED snapshots
- [ ] Changeset added if (and only if) the peer floor was raised
- [ ] Only in-scope files modified; `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- v2 changes `useFloating`'s reactive contract (e.g. `floatingStyles` shape) in a way that requires touching component structure beyond the call site.
- Visual snapshots differ after the upgrade.
- pnpm cannot resolve a v2 that satisfies the rest of the tree.
- The v2 migration notes cannot be located — do not upgrade blind.

## Maintenance notes

- The five-symbol import surface is deliberately small; keep it that way — every new floating-ui feature used narrows the compatible peer range.
- When floating-ui v3 appears someday, this plan is the template: upgrade devDep, run the same gates, adjust the explicit upper bound.
