# Plan 015: Design spike — public API for seeding and observing recent colors

> **Executor instructions**: This is a DESIGN SPIKE, not a build plan. The
> deliverable is a written design proposal plus a throwaway prototype branch —
> NOT merged product code. Follow the steps, produce the deliverable document,
> and stop. If anything in the "STOP conditions" section occurs, stop and
> report. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/color-picker/ColorPickerPanel.tsx src/color-picker/commonPickerProps.ts README.md`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P3
- **Effort**: M (spike; the eventual feature is a separate plan)
- **Risk**: LOW (no product code merges from this plan)
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

Recent colors are currently a private, per-instance, empty-seeded `ref<string[]>` — the README explicitly documents the limitation ("tracked per component instance … not persisted to `localStorage`"). Any consumer wanting cross-session or app-shared recents (the common case for theming tools) must hand-roll state outside the component with no way to seed or observe the internal list. The rendering path already treats recents exactly like presets, so the architecture is roughly one prop away from supporting a controlled mode. This spike decides the API shape before anyone writes the feature.

## Current state

- `src/color-picker/ColorPickerPanel.tsx:43-70` — the private state and its rules:

```ts
const recentColors = ref<string[]>([])

const trimRecentColors = (colors: string[]): string[] => {
  return colors.slice(0, Math.max(0, props.maxRecentColors))
}

const rememberRecentColor = (value: AnyColor | null) => {
  if (!props.showRecent || value === null || isBlankColorValue(value)) return
  try {
    const recentColor = formatColor(parseColorValue(value), 'hex', props.showAlpha)
    recentColors.value = trimRecentColors([
      recentColor,
      ...recentColors.value.filter((entry) => entry !== recentColor),
    ])
  } catch { ... }
}
```

Behavior worth preserving: entries are normalized to hex (with alpha when `showAlpha`), deduped move-to-front, trimmed to `maxRecentColors`, and only **committed** changes are remembered (`rememberRecentColor(commitCurrentValue())` on `*ChangeComplete`, and on swatch/input selects).

- `src/color-picker/commonPickerProps.ts` — has `showRecent` (boolean) and `maxRecentColors` (number, default 8); NO recents data prop.
- `src/color-picker/PickerRecentSection.tsx` — pure presentational; takes `recentColors: string[]`.
- README lines ~221-222 (props table), ~241-243 and ~400-401 (behavior docs) describe the current contract.
- Convention: v-model props use `modelValue`/`update:modelValue`; additional models would follow Vue's named-model pattern (`v-model:recent-colors` ⇒ prop `recentColors` + emit `update:recentColors`).

## Commands you will need

| Purpose   | Command                                      | Expected on success |
| --------- | -------------------------------------------- | ------------------- |
| Tests     | `pnpm vitest run test/recent-colors.test.ts` | all pass            |
| Typecheck | `pnpm type-check`                            | exit 0              |

## Scope

**In scope**:

- Deliverable document: `docs/superpowers/specs/<today's date>-recent-colors-api-design.md` (if plan 011 hasn't landed and that path is git-ignored, put it at `plans/015-outcome-recent-colors-api-design.md` instead and say so).
- A prototype on a throwaway branch (`spike/recent-colors-api`) — commits allowed there, NEVER merged.

**Out of scope**:

- Merging any change to `src/` or `README.md` on the main branch.
- Owning persistence (localStorage) inside the library — the README's non-persistence stance is a deliberate lightweight-core position; the spike explores _exposing_ state, with persistence staying consumer-side unless the analysis finds a compelling opt-in design.

## Git workflow

- Spike branch: `spike/recent-colors-api` (prototype only, never merged)
- The deliverable document may be committed on a normal branch: `docs/recent-colors-api-spike`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Catalog the constraints from the existing code

From `ColorPickerPanel.tsx` and `test/recent-colors.test.ts`, list every behavior the current implementation guarantees (normalization, dedupe order, commit-only capture, trim timing, `showRecent` gating, interaction with `showAlpha`). These become invariants any API must keep.

### Step 2: Draft two API candidates

**Candidate A — named v-model**: `v-model:recent-colors` (prop `recentColors: string[]` + emit `update:recentColors`). Controlled when bound, uncontrolled (current behavior) when absent. Questions to answer: who normalizes seeded values (accept any parseable color, normalize on ingest?); what happens when the parent passes more than `maxRecentColors`; does the panel mutate its copy or emit-and-wait.

**Candidate B — seed + event**: prop `initialRecentColors: string[]` (seed once) + emit `recent-colors-change`. Simpler contract, no controlled mode, parent persistence via the event. Questions: is one-shot seeding enough for cross-tab sync use cases?

For each: TSX prop declarations, emit signatures, behavior table against step 1's invariants, README-style usage example, and impact on `ColorPickerPopover` (which spreads `{...props}` into the panel — a new prop flows through automatically; verify).

### Step 3: Prototype the leading candidate

On the spike branch, implement the leading candidate roughly (skip polish), and port two existing tests in `test/recent-colors.test.ts` plus one new seeded-state test to prove the shape works. Measure: lines touched, whether `PickerRecentSection`/`BasePicker` needed changes, any surprise (e.g. feedback loops between the emit and the prop watcher — the `useColorState` watcher pattern at `useColorState.ts:75` with `lastCommittedValue` guarding is the in-repo prior art for breaking such loops; reference it).

### Step 4: Write the design document

Sections: Problem, Invariants (step 1), Candidates with trade-offs (step 2), Prototype findings (step 3), Recommendation, Open questions for the maintainer (persistence stance, SSR implications of seeded state, whether `popover` entry needs anything extra), and a build-plan outline for the chosen API.

**Verify**: document exists at the Scope path; spike branch compiles (`pnpm type-check` on the branch) and its tests pass.

## Test plan

Spike-level only: the prototype's ported + seeded tests on the throwaway branch (step 3). The real feature's test plan is part of the step-4 build-plan outline.

## Done criteria

- [ ] Design document exists with all step-4 sections filled
- [ ] Prototype branch `spike/recent-colors-api` exists, type-checks, and its tests pass
- [ ] NO changes to `src/` on the working branch (`git status` on main branch clean apart from the document and `plans/README.md`)
- [ ] `plans/README.md` status row updated with a pointer to the document

## STOP conditions

Stop and report back if:

- The recents implementation has moved out of `ColorPickerPanel.tsx` (drift).
- Prototyping reveals the controlled mode requires restructuring `useColorState` — that changes the effort class; report rather than absorb.
- You find an existing issue/PR/spec already deciding this API (search `docs/` and git log for "recent" first) — reconcile instead of duplicating.

## Maintenance notes

- Whichever candidate wins, the README sections at ~241-243 and ~400-401 and the props table must be updated by the build plan, and `test/public-contracts.test.ts` may pin some of that text.
- The eventual feature should also thread the section label through `ColorPickerLabels` (see plan 008) if it adds any new user-visible strings.
