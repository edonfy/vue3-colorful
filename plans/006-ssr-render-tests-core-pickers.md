# Plan 006: SSR render tests for the core picker components

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- test/popover.test.ts src/index.ts`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW (test-only; may legitimately surface a latent SSR bug)
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

Only the popover entry has an SSR test; the primary components consumers import (`ColorPicker`, the seven specialized pickers) have none. A regression that adds an unguarded `window`/`document` access to a render path would pass every existing test and explode only inside a consumer's Nuxt/SSR build. `@vue/server-renderer` is already a devDependency and the test pattern already exists — this plan just extends it to the main entry.

## Current state

- `test/popover.test.ts:199-213` — the existing SSR test to copy:

```ts
it('renders safely through the popover entry during SSR', async () => {
  vi.stubGlobal('window', undefined)
  vi.stubGlobal('document', undefined)

  try {
    const { renderToString } = await import('@vue/server-renderer')
    const { ColorPickerPopover: EntryPopover } = await import('../src/popover')

    const html = await renderToString(h(EntryPopover, { modelValue: '#ffffff' }))

    expect(html).toContain('vue3-colorful__popover-wrapper')
  } finally {
    vi.unstubAllGlobals()
  }
})
```

- `src/index.ts` — the main entry; exports (verify with `grep export src/index.ts`): `ColorPicker`, `HexColorPicker`, `RgbColorPicker`, `HslColorPicker`, `HsvColorPicker`, `HwbColorPicker`, `CmykColorPicker`, `HexColorInput`, plus types. (If the actual export list differs, use what's there.)
- Why the components are _probably_ safe today: drag listeners attach in `onMounted` (`useInteraction.ts:131`), which doesn't run server-side; `Eyedropper.tsx:38-44` guards `typeof window === 'undefined'`. This plan verifies that instead of assuming it.
- Test conventions: vitest with globals, dynamic imports inside the try block (so module evaluation happens _after_ the stubs are active — keep that ordering).

## Commands you will need

| Purpose   | Command                               | Expected on success |
| --------- | ------------------------------------- | ------------------- |
| New file  | `pnpm vitest run test/ssr.test.ts`    | all pass            |
| All tests | `pnpm test:run`                       | all pass            |
| Typecheck | `pnpm type-check`                     | exit 0              |
| Lint      | `pnpm exec eslint . --max-warnings 0` | exit 0              |

## Scope

**In scope**:

- `test/ssr.test.ts` (create)

**Out of scope**:

- Any `src/` file. If a component throws under `renderToString`, that's a finding to report, not to fix here (see STOP conditions).
- `test/popover.test.ts` — the existing SSR test stays where it is.

## Git workflow

- Branch: `test/ssr-core-pickers`
- Conventional commit, e.g. `test: add SSR render coverage for core pickers`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Create test/ssr.test.ts

Mirror the popover pattern exactly (stub `window` and `document` to `undefined` BEFORE dynamically importing the entry, restore in `finally`). Cases:

1. `ColorPicker` with `{ modelValue: '#3b82f6' }` → html contains `'vue3-colorful'`.
2. `ColorPicker` with the full feature surface on: `{ modelValue: '#3b82f6', showAlpha: true, showInput: true, showEyedropper: true, clearable: true, showRecent: true, presets: ['#ff0000', '#00ff00'] }` → renders without throwing, html contains `'vue3-colorful'`.
3. One specialized picker, e.g. `RgbColorPicker` with `{ modelValue: 'rgb(255, 0, 0)' }` → renders without throwing.
4. `HexColorInput` with `{ modelValue: '#abc' }` → renders without throwing.

Import all components from `'../src/index'` (dynamic import inside the test). Use `h` from `'vue'` (static import at file top is fine — vue itself is SSR-safe).

**Verify**: `pnpm vitest run test/ssr.test.ts` → 4 tests pass

### Step 2: Full gates

**Verify**: `pnpm test:run` → all pass; `pnpm type-check` → exit 0; lint clean

## Test plan

Steps above are the test plan. Pattern source: `test/popover.test.ts:199-213`.

## Done criteria

- [ ] `test/ssr.test.ts` exists with ≥4 passing tests
- [ ] `pnpm test:run` exits 0
- [ ] `pnpm type-check` exits 0; `pnpm exec eslint . --max-warnings 0` exits 0
- [ ] Only `test/ssr.test.ts` (and `plans/README.md`) added/modified
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- Any component **throws during `renderToString`** — that is a real SSR bug this plan was designed to expose. Report the component, the thrown error, and the offending source location. Do NOT patch `src/`.
- The stub/dynamic-import mechanism fails because module-eval-time DOM access exists somewhere — same as above: report, don't fix.
- `src/index.ts` exports differ so much from the list above that the test targets are ambiguous.

## Maintenance notes

- When new components are added to `src/index.ts`, they should get a line in `test/ssr.test.ts` — cheap insurance; consider noting that in AGENTS.md's test section someday (out of scope here).
- If a future plan adds a `useId`-style or DOM-measuring feature, this suite is what catches the SSR break.
