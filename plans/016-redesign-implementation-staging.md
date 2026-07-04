# Plan 016: Design spike — staging document for the Focus Frame redesign build

> **Executor instructions**: This is a DESIGN SPIKE, not a build plan. The
> deliverable is a written staging document — you produce analysis and a
> roadmap, you do NOT change any product code, CSS, or snapshots. Follow the
> steps, produce the deliverable, and stop. If anything in the "STOP
> conditions" section occurs, stop and report. When done, update the status
> row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/style.css docs/superpowers/specs/2026-03-30-color-picker-visual-redesign-design.md README.md`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P2
- **Effort**: M (spike; the build stages it defines are L overall, executed later as their own plans)
- **Risk**: LOW (no product code merges from this plan)
- **Depends on**: none (plans/011 affects whether the deliverable can live under `docs/superpowers/specs/` — see Scope fallback)
- **Category**: direction
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

The approved 2026-03-30 visual redesign spec ("Precision Console" base, "Focus Frame" layout) is the strongest stated direction in this repo, and it is fully specified: a dominant saturation canvas, compact control rails, a result-capsule row, a secondary "details layer" collecting input/presets/recents/clear, a visual-token set, and five required `colorful.pen` design frames. Since the spec landed, **no redesign code exists** — git shows only height/aspect-ratio fixes and snapshot refreshes; `grep -rn "capsule\|details-layer\|focus-frame" src/` returns nothing. The redesign is too large and too snapshot-destructive to execute as one plan. This spike produces the staging document that turns the spec into an ordered sequence of small, individually-verifiable build plans — including the token gap analysis and the visual-snapshot strategy that every stage will share.

## Current state

- `docs/superpowers/specs/2026-03-30-color-picker-visual-redesign-design.md` — the spec. Read it in full before anything else. Key structural facts:
  - Layout hierarchy: light header treatment → dominant saturation canvas → compact hue/alpha rails → result-capsule row that opens the details layer.
  - Details layer contents: main text input, clear action, presets, recent colors — "an extension of the picker, not a separate settings panel". This implies a NEW expanded/collapsed interaction state that does not exist in the component today.
  - "Visual Tokens" section requires: surface colors, subtle borders, elevation/shadow, canvas ring + pointer treatment, rail styling, radius scale, spacing rhythm, type hierarchy for labels/values/metadata.
  - "Accessibility and State Coverage" lists eight states the design must keep distinct: default, hover/focus-visible, active drag, disabled, readonly, invalid input, popover open, details expanded.
  - Non-Goals (firewall for every stage): no changes to color models, the prop surface (`showInput`, `showRecent`, `presets`, `clearable`, `showAlpha`), the component architecture, or the TSX-only constraint.
- `docs/colorful.pen` — the design file with the five frames (`Default / Inline`, `Default / Popover`, `Expanded Details`, `Interaction Callouts`, `Style Tokens`). You likely cannot open this format; that's fine — the staging document flags the token _values_ as "to be read from colorful.pen by the maintainer" wherever needed.
- `src/style.css` — current implementation baseline. 17 CSS custom properties declared on `.vue3-colorful-theme` (lines 9-25):

```
--vc-width, --vc-height, --vc-border-radius, --vc-pointer-size,
--vc-slider-height, --vc-accent-color, --vc-preset-gap, --vc-shadow,
--vc-bg-color, --vc-text-color, --vc-border-color, --vc-input-bg-color,
--vc-pointer-border-color, --vc-focus-ring-color, --vc-error-color,
--vc-error-ring-color, --vc-preset-active-ring-color
```

Dark overrides on `.vue3-colorful-theme--dark` (lines 69-74) redefine 5 of them. 79 `var(--vc-...)` usages total in the file.

- `README.md` documents exactly those 17 variables in a table (~lines 458-476). Any token additions/renames must update this table; note that `test/public-contracts.test.ts` contract-tests parts of the README (check whether the CSS table is covered before assuming).
- Visual regression net: `test/visual.playwright.ts` with 9 chromium snapshots (inline pickers, popover, panel variants, showcase pages) — every visual stage will churn some or all of these; the staging document must say which stage regenerates which snapshots (`pnpm test:visual:update`).
- Component files a build would touch (for the stage mapping — do not modify): `PickerBody.tsx`, `Saturation.tsx`, `Hue.tsx`, `Alpha.tsx`, `Pointer.tsx`, `BasePicker.tsx`, `PickerInputSection.tsx`, `PickerPresetsSection.tsx`, `PickerRecentSection.tsx`, `PickerActions.tsx`, `ColorPickerPopover.tsx`, `useTransitionStatus.ts` (existing transition machinery — the details-layer motion should reuse it; read it and say so in the document).
- Related plan: `plans/008-recent-colors-label-i18n.md` requires any new section (e.g. the details layer) to take labels from `ColorPickerLabels` — carry that constraint into the staging document.

## Commands you will need

| Purpose         | Command                                                                        | Expected on success             |
| --------------- | ------------------------------------------------------------------------------ | ------------------------------- |
| Token inventory | `grep -n -- "--vc-" src/style.css`                                             | matches the 17-token list above |
| Spec read       | `cat docs/superpowers/specs/2026-03-30-color-picker-visual-redesign-design.md` | full text                       |
| Snapshot list   | `ls test/visual.playwright.ts-snapshots/`                                      | 9 png files                     |

## Scope

**In scope** (deliverable only):

- `docs/superpowers/specs/<YYYY-MM-DD>-redesign-implementation-staging.md` — use today's date. If `git check-ignore docs/superpowers/specs/x.md` exits 0 (plan 011 not yet landed), write to `plans/016-outcome-redesign-staging.md` instead and say so in your report.

**Out of scope**:

- ANY change to `src/`, `test/`, `README.md`, or snapshots. This plan writes one document.
- Deciding actual token _values_ (colors, radii, shadows) — those live in `colorful.pen` and belong to the maintainer; the document defines token _names, structure, and gaps_.
- Building any stage. Each stage becomes its own future plan.

## Git workflow

- Branch: `docs/redesign-staging`
- Conventional commit, e.g. `docs: add redesign implementation staging document`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Token gap analysis

Map the spec's eight token categories against the 17 existing `--vc-*` variables. For each category: which existing tokens serve it, what's missing (e.g. there is no spacing-rhythm scale, no type-hierarchy tokens, no separate rail styling tokens — verify against the real file), and the proposed new token names following the existing `--vc-` convention. Produce a table: `spec category | existing tokens | gaps | proposed names | value source (colorful.pen frame "Style Tokens")`.

### Step 2: Stage breakdown

Define 4–6 ordered build stages, each small enough to be one executor plan with passing gates at its end. Required shape per stage: goal, files touched, new/changed tokens, which of the 9 visual snapshots regenerate, which of the spec's eight states it must cover, and its verification gates (`pnpm type-check`, `pnpm test:run`, `pnpm test:visual:update` + review, `pnpm size:check` for CSS growth). A sensible skeleton to refine against the spec (adjust if your reading disagrees, and justify):

1. **Token foundation** — add the gap tokens with current-look values (zero visual change; snapshots must NOT change — that's the stage's proof).
2. **Canvas + rails + pointer** — the "Precision Console" core: calmer canvas, ring pointer, compact rails.
3. **Result capsule row** — new bottom row; interacts with `showInput`/`clearable` prop semantics WITHOUT changing them (Non-Goals).
4. **Details layer** — expanded/collapsed state, reusing `useTransitionStatus`; new labels via `ColorPickerLabels` (plan 008 constraint); the eight-state a11y checklist.
5. **Popover + dark alignment, motion polish** — shared design language, final snapshot regeneration.

### Step 3: Snapshot and rollout strategy

Write the policy every stage plan will inline: when snapshots may be regenerated (only at stage end, reviewed frame-by-frame by the maintainer), how the dark theme is verified (the `showcase-dark-mode` snapshot), and whether a `--vc-*` compatibility note is needed for consumers who themed via the documented variables (renamed/removed tokens are a breaking change — flag each one the gap analysis proposes).

### Step 4: Open questions for the maintainer

Collect what the executor could not decide: token values pending `colorful.pen` reads, whether the details layer defaults open or closed when `showInput` is set, whether the capsule row exists when `showInput={false}`, changeset/semver treatment of theming-variable changes, and anything the spec leaves ambiguous that stage planning surfaced.

**Verify**: the document exists at the Scope path and contains all four sections; `git status --porcelain` shows ONLY the new document (and `plans/README.md`).

## Test plan

Spike-level: none (a document). The machine check is the Verify line in step 4 plus the drift check. The real test is whether each stage in the document can be turned into a plan without re-reading the spec — a reviewer should confirm that.

## Done criteria

- [ ] Staging document exists with: token gap table, 4–6 stage definitions (each with files, snapshots affected, gates), snapshot/rollout policy, open-questions list
- [ ] Every stage respects the spec's Non-Goals (no prop/API/architecture changes) — stated explicitly per stage
- [ ] No changes outside the document and `plans/README.md` (`git status`)
- [ ] `plans/README.md` status row updated with a pointer to the document

## STOP conditions

Stop and report back if:

- The spec file or `src/style.css` token block has drifted from the excerpts (someone started the redesign — reconcile instead of duplicating).
- The spec's Non-Goals conflict with something a stage seems to require (e.g. the details layer appears impossible without changing `showInput` semantics) — that's a maintainer decision, record it as an open question ONLY if you can still define the stage around it; STOP if you cannot.
- You find an existing staging/implementation document for this redesign (search `docs/` and `git log --all --oneline -- '*redesign*'` first).

## Maintenance notes

- Each stage in the deliverable becomes a future `plans/0NN-*.md` build plan; the staging document is their shared context and should be referenced (and excerpted — plans stay self-contained) by each.
- Plan 009's badge contract test and plan 007's size gate will both react to CSS growth during the build stages; stage plans must budget for baseline updates.
- If the maintainer revises `colorful.pen`, the token-value "source" column is the only part of the document that needs updating — structure it so values and structure stay separable.
