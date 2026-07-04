# Plan 008: Make the recent-colors and presets section labels localizable

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/types.ts src/color-picker/labels.ts src/color-picker/PickerRecentSection.tsx src/color-picker/PickerPresetsSection.tsx src/color-picker/BasePicker.tsx README.md`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug (a11y/i18n)
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

The README documents the `labels` prop as the localization surface for every accessible label, but the recent-colors section's `aria-label` is hardcoded English (`"Recent colors"`) and is not a key in `ColorPickerLabels`. A team localizing via the documented prop cannot translate it; non-English screen-reader users hear an untranslated region name. Whatever default the presets section uses should be checked and routed through the same mechanism for consistency.

## Current state

- `src/color-picker/PickerRecentSection.tsx:44-46` — the hardcoded label:

```tsx
sectionClass = 'vue3-colorful__recent'
sectionLabel = 'Recent colors'
```

Note this component does NOT currently receive a `labels` prop — you must add it (its parent `BasePicker` has `labels` and already passes it to other children, see `BasePicker.tsx:117`).

- `src/types.ts:55-62` — the labels interface:

```ts
export interface ColorPickerLabels {
  colorInput: string
  clearColor: string
  invalidColorFormat: string
  chooseColor: string
  pickColorFromScreen: string
  eyedropperUnsupported: string
}
```

- `src/color-picker/labels.ts` — defaults + accessor:

```ts
export const defaultColorPickerLabels: ColorPickerLabels = Object.freeze({
  colorInput: 'Color value',
  clearColor: 'Clear color',
  invalidColorFormat: 'Invalid color format',
  chooseColor: 'Choose color',
  pickColorFromScreen: 'Pick color from screen',
  eyedropperUnsupported: 'EyeDropper not supported in this browser',
})

export const getColorPickerLabel = (
  labels: Partial<ColorPickerLabels> | undefined,
  key: keyof ColorPickerLabels
): string => labels?.[key] ?? defaultColorPickerLabels[key]
```

- `src/color-picker/Presets.tsx:35` has a `sectionLabel` prop (rendered as `aria-label` at line 88). Check what default `PickerPresetsSection.tsx` passes for the presets section and route it through labels too if it's a hardcoded string.
- README documents labels at line ~227 (props table: "Overrides built-in accessible labels and status text") and shows a custom-labels example around lines 287-300. There is a labels reference table in the README — find it with `grep -n "colorInput" README.md` and add the new keys there.
- Existing label test coverage: `grep -rn "pickColorFromScreen\|defaultColorPickerLabels" test/` shows the pattern used to test label overrides (likely `test/accessibility.test.ts` — follow whatever file asserts label overrides today).

Repo conventions: TSX only, no `any`; additive interface changes must keep every key required in `ColorPickerLabels` (consumers pass `Partial<...>`).

## Commands you will need

| Purpose   | Command                                         | Expected on success |
| --------- | ----------------------------------------------- | ------------------- |
| Typecheck | `pnpm type-check`                               | exit 0              |
| Lint      | `pnpm exec eslint . --max-warnings 0`           | exit 0              |
| Tests     | `pnpm test:run`                                 | all pass            |
| Contracts | `pnpm vitest run test/public-contracts.test.ts` | all pass            |

## Scope

**In scope**:

- `src/types.ts` (add keys to `ColorPickerLabels`)
- `src/color-picker/labels.ts` (add defaults)
- `src/color-picker/PickerRecentSection.tsx` (accept `labels`, use accessor)
- `src/color-picker/PickerPresetsSection.tsx` (same, if its label is hardcoded)
- `src/color-picker/BasePicker.tsx` (pass `labels` down to the two sections)
- `README.md` (labels table rows for the new keys)
- `test/recent-colors.test.ts` or `test/accessibility.test.ts` (override tests)

**Out of scope**:

- `Presets.tsx` — its `sectionLabel` prop mechanism is fine; only the _source_ of the string changes.
- Any other label key or renaming existing keys — additive change only.

## Git workflow

- Branch: `fix/recent-colors-label-i18n`
- Conventional commit, e.g. `fix: route section labels through ColorPickerLabels`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add the keys

Add `recentColors: string` (default `'Recent colors'`) to `ColorPickerLabels` and `defaultColorPickerLabels`. Inspect `PickerPresetsSection.tsx` — if it hardcodes a presets section label, add `presets: string` with its current English string as the default (preserving today's rendered output exactly).

**Verify**: `pnpm type-check` → exit 0

### Step 2: Thread labels through the sections

- `BasePicker.tsx`: pass `labels={props.labels}` to `PickerRecentSection` (line ~170) and `PickerPresetsSection` (line ~162).
- `PickerRecentSection.tsx`: add the `labels` prop (same declaration shape as `Eyedropper.tsx:29-33`: `Object as PropType<Partial<ColorPickerLabels>>`, default `() => ({})`), then `sectionLabel={getColorPickerLabel(props.labels, 'recentColors')}`.
- Same treatment in `PickerPresetsSection.tsx` if applicable.

**Verify**: `pnpm test:run` → all pass (existing tests assert the same default strings, so nothing breaks)

### Step 3: Tests + README

See Test plan; add the new key rows to the README labels table (find it via `grep -n "colorInput" README.md`).

**Verify**: `pnpm vitest run test/public-contracts.test.ts` → all pass (this suite contract-tests README content; if it fails after the README edit, align the edit with what the test expects)

## Test plan

In `test/recent-colors.test.ts` (mounting style already in that file):

- Default: with `showRecent` and a committed color, `.vue3-colorful__recent` has `aria-label="Recent colors"`.
- Override: mount with `labels: { recentColors: 'Zuletzt verwendet' }` → `aria-label="Zuletzt verwendet"`.
- If the presets label was routed: equivalent pair for the presets section in `test/presets.test.ts` or `test/panel-presets.test.ts` (whichever already asserts section rendering).

Verification: `pnpm test:run` → all pass.

## Done criteria

- [ ] `grep -rn '"Recent colors"' src/` → only `labels.ts` (the default), no hardcoded usage in components
- [ ] `pnpm type-check` exits 0; lint clean
- [ ] `pnpm test:run` exits 0 with the new override tests
- [ ] `pnpm test:coverage` exits 0
- [ ] README labels table includes the new key(s)
- [ ] Only in-scope files modified; `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- `ColorPickerLabels` or the section components have drifted from the excerpts.
- `test/public-contracts.test.ts` asserts the _exact_ set of label keys such that adding one breaks it in a way that requires restructuring that test (small additive fixture edits are fine; restructuring is not).
- Visual snapshots fail (`aria-label` changes shouldn't affect pixels — if they do, something else changed; report).

## Maintenance notes

- Any future section (e.g. a redesign "details layer" per the 2026-03-30 spec) must take its label from `ColorPickerLabels` from day one — reviewers should reject hardcoded aria-label strings in components.
- The `Partial<ColorPickerLabels>` consumer surface means added keys are non-breaking; removing/renaming keys IS breaking.
