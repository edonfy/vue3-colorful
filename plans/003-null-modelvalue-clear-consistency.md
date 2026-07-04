# Plan 003: Make null/undefined modelValue clear the picker like '' does

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/composables/useColorState.ts test/color-picker.test.ts`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

Setting `modelValue` to `''` from outside clears the picker (blank state, default HSVA), but setting it to `null` or `undefined` is silently ignored — the picker keeps showing the stale color while the app's model says "no color". TypeScript consumers won't hit this (`AnyColor` is `string | ObjectColor`), but plain-JS consumers and template bindings like `:model-value="maybeColor"` will. The blank-detection helper `isBlankColorValue` already treats `null`/`undefined` as blank, so the inconsistency is confined to one early-return guard in the watcher.

## Current state

- `src/composables/useColorState.ts:75-99` — the model watcher:

```ts
watch(modelValue, (newValue) => {
  if (isEqualColorValue(newValue, lastCommittedValue.value)) {
    return
  }

  if (newValue !== undefined && newValue !== null) {   // ← null/undefined fall through to nothing
    if (isBlankColorValue(newValue)) {
      hsva.value = createDefaultHsva()
      isBlank.value = true
      lastCommittedValue.value = ''
      lastActiveValue.value = ''
      return
    }
    ...
  }
})
```

- `src/utils/converter.ts:59-61, 91-97` — blank helpers already handle null:

```ts
export const isBlankColor = (color: string | null | undefined): boolean => {
  return color === undefined || color === null || normalizeColorString(color) === ''
}
export const isBlankColorValue = (color: AnyColor | null | undefined): boolean => {
  if (isObjectColor(color)) return false
  return isBlankColor(color)
}
```

Note `isEqualColorValue(null, '')` returns `true` (both blank), so when the
picker is _already_ blank, a null incoming value correctly early-returns. The
bug only manifests when the picker currently shows a color.

Repo conventions: TSX + composables, TypeScript strict, recoverable issues use
`console.warn('[vue3-colorful] ...')`.

## Commands you will need

| Purpose   | Command                                     | Expected on success |
| --------- | ------------------------------------------- | ------------------- |
| Typecheck | `pnpm type-check`                           | exit 0              |
| Lint      | `pnpm exec eslint . --max-warnings 0`       | exit 0              |
| Tests     | `pnpm test:run`                             | all pass            |
| One file  | `pnpm vitest run test/color-picker.test.ts` | all pass            |

## Scope

**In scope**:

- `src/composables/useColorState.ts` (the watcher only)
- `test/color-picker.test.ts` (add regression tests)

**Out of scope**:

- `commonPickerProps.ts` prop types — widening the declared prop type to admit null is a public-API decision; do not make it here.
- `ColorInput.tsx` — its modelValue is always a string; unrelated.
- The initial-value branch (`useColorState.ts:43-51`) — `isBlankColorValue` already handles null there.

## Git workflow

- Branch: `fix/null-modelvalue-clear`
- Conventional commit, e.g. `fix: clear picker state when modelValue becomes null`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Restructure the watcher guard

In the watcher, treat blank (which includes null/undefined) as the first case
instead of gating on non-null:

```ts
watch(modelValue, (newValue) => {
  if (isEqualColorValue(newValue, lastCommittedValue.value)) {
    return
  }

  if (isBlankColorValue(newValue)) {
    hsva.value = createDefaultHsva()
    isBlank.value = true
    lastCommittedValue.value = ''
    lastActiveValue.value = ''
    return
  }

  try {
    hsva.value = parseColorValue(newValue)
    ...
  } catch { ... }
})
```

The `newValue !== undefined && newValue !== null` wrapper disappears; the
non-blank path is otherwise unchanged. Note `parseColorValue(newValue)` is now
only reachable with a non-blank `AnyColor`, so no type assertion is needed
(`isBlankColorValue` narrows by returning false for objects and non-empty strings —
if TypeScript still complains because `modelValue` is typed `Ref<AnyColor>` and
`newValue` can't actually be null per the types, that's fine: the runtime guard
is defensive and compiles without casts).

**Verify**: `pnpm type-check` → exit 0

### Step 2: Add regression tests

See Test plan.

**Verify**: `pnpm vitest run test/color-picker.test.ts` → all pass

## Test plan

In `test/color-picker.test.ts` (mount `ColorPicker`/`ColorPickerPanel` following the file's existing mounting style):

- Mount with `modelValue: '#ff0000'`, then `await wrapper.setProps({ modelValue: null as never })` — the panel's active color display becomes blank (assert whatever the existing blank-state tests assert, e.g. the input value is `''` when `showInput` is true).
- Same with `undefined as never`.
- Control case: `setProps({ modelValue: '' })` behaves identically (guards against regression in the existing path).

Verification: `pnpm test:run` → all pass.

## Done criteria

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm exec eslint . --max-warnings 0` exits 0
- [ ] `pnpm test:run` exits 0; null/undefined clear tests exist and pass
- [ ] `pnpm test:coverage` exits 0
- [ ] Only in-scope files modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- The watcher no longer matches the excerpt (drift).
- An existing test explicitly asserts that null is _ignored_ (would mean the current behavior is a documented contract — report before changing).
- The change requires touching `parseColorValue` signatures or adding type casts beyond the test-side `as never`.

## Maintenance notes

- If the public prop type is ever widened to `AnyColor | null`, the README's v-model docs and `commonPickerProps.modelValue` must change together — that's a separate, deliberate API decision.
- Reviewer check: emitting behavior on clear must stay unchanged (this plan resets state without emitting; only user-initiated clears emit).
