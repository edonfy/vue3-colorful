# Plan 004: Characterization tests for the useInteraction drag composable

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/composables/useInteraction.ts test/useInteraction.test.ts`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW (test-only — no source changes)
- **Depends on**: none. **Blocks**: plans/005-interaction-raf-layout-read.md
- **Category**: tests
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

`useInteraction` is the hottest interaction path in the library — every saturation/hue/alpha drag flows through it — and plan 005 will refactor its rAF throttling. Its current test file has only 4 shallow tests; the behaviors most likely to break under that refactor (`onMoveEnd` emission, `pointercancel` handling, the touch-event position path, and the rAF coalescing guarantee) have **zero** assertions. This plan pins those behaviors down first so the perf refactor has a safety net. Do not modify any source file.

## Current state

- `src/composables/useInteraction.ts` (152 lines) — the composable under test. Key behaviors, as implemented at `a9f15a3`:
  - `start(e)` (lines 51-78): ignores non-left `button`, calls `preventDefault`, sets `isStart`, attempts `setPointerCapture` for pointer events (wrapped in try/catch that warns only when `process.env.NODE_ENV !== 'production'`), computes position, and **synchronously** calls `onMove` once.
  - `move(e)` (lines 80-94): only while `isStart`; stores the latest position; schedules ONE `requestAnimationFrame` — multiple `pointermove`s before the frame fires must coalesce into a single `onMove` with the **latest** position.
  - `end(e?)` (lines 96-125): fires `onMoveEnd` exactly once per active drag (`shouldEmitMoveEnd` = previous `isStart`), releases pointer capture, cancels any pending frame. Registered for both `pointerup` AND `pointercancel` on `window` (lines 131-135).
  - `getRelativePosition` (lines 9-17): uses `event.touches[0]` when `'touches' in event`, else clientX/clientY; clamps both axes to 0–1 via `clamp` (`src/utils/clamp.ts`, defaults 0–1).
  - Listeners are added in `onMounted` and removed in `onUnmounted` (lines 131-144).

- `test/useInteraction.test.ts` (133 lines) — existing pattern to extend. It:
  - stubs `requestAnimationFrame` with `setTimeout(fn, 16)` + `vi.useFakeTimers()` (lines 7-18) — keep this mechanism;
  - mounts a `TestComponent` wrapping the composable, with a mocked `getBoundingClientRect` returning a 100×100 rect at origin (see lines 63-73);
  - currently passes only `onMove`/`onKey` to the composable — `onMoveEnd` is NOT wired (lines 31-36), which is why it's untested.

Existing test file conventions: vitest globals imported explicitly, `@vue/test-utils` `mount`, assertions on the mocked callbacks. Coverage threshold: 80% (vitest.config.ts), must not drop.

## Commands you will need

| Purpose   | Command                                       | Expected on success |
| --------- | --------------------------------------------- | ------------------- |
| One file  | `pnpm vitest run test/useInteraction.test.ts` | all pass            |
| All tests | `pnpm test:run`                               | all pass            |
| Typecheck | `pnpm type-check`                             | exit 0              |
| Lint      | `pnpm exec eslint . --max-warnings 0`         | exit 0              |

## Scope

**In scope**:

- `test/useInteraction.test.ts` — the ONLY file you may modify.

**Out of scope**:

- `src/composables/useInteraction.ts` — READ ONLY. If a test reveals a genuine bug in it, STOP and report; do not fix source here.
- `test/interactive.test.ts` — component-level tests; leave alone.

## Git workflow

- Branch: `test/useinteraction-characterization`
- Conventional commit, e.g. `test: characterize useInteraction drag behaviors`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Wire onMoveEnd into the TestComponent

Extend the existing `TestComponent` props with an optional `onMoveEnd: Function as PropType<() => void>` and pass it through to `useInteraction` (same pattern as the existing `onMove`/`onKey` props at lines 20-43).

**Verify**: `pnpm vitest run test/useInteraction.test.ts` → existing 4 tests still pass

### Step 2: Add the new test cases

Add these tests, reusing the mocked-rect helper pattern:

1. **rAF coalescing**: after `start`, dispatch 5 `pointermove` events with different coordinates _before_ advancing timers; then `vi.runAllTimers()`. Assert `onMove` was called exactly ONCE for the moves (clear the mock after `start`) and with the position of the LAST event.
2. **moveEnd on pointerup**: start a drag, dispatch `pointerup` on window → `onMoveEnd` called exactly once. Dispatch a second `pointerup` → still exactly once (no double-fire).
3. **moveEnd on pointercancel**: start a drag, dispatch `pointercancel` on window → `onMoveEnd` called exactly once.
4. **no moveEnd without a drag**: dispatch `pointerup` without any `start` → `onMoveEnd` never called.
5. **touch path**: call `vm.start` with a synthetic object shaped like a TouchEvent — e.g. `{ touches: [{ clientX: 25, clientY: 75 }], preventDefault: () => {} } as unknown as TouchEvent` — assert `onMove` called with `{ left: 0.25, top: 0.75 }`. (jsdom's `TouchEvent` constructor support is unreliable; a shaped object cast is acceptable in tests — the composable only reads `touches[0].clientX/clientY` and calls `preventDefault`.)
6. **non-left button ignored**: `vm.start(new MouseEvent('mousedown', { button: 2, clientX: 50, clientY: 50 }))` → `onMove` NOT called.
7. **pending frame cancelled on unmount**: start a drag, dispatch one `pointermove` (frame now pending), `wrapper.unmount()`, then `vi.runAllTimers()` → `onMove` not called after unmount (only the initial `start` call happened).
8. **clamping at edges**: `start` at `clientX: -50, clientY: 250` on the 100×100 rect → `onMove` called with `{ left: 0, top: 1 }`.

**Verify**: `pnpm vitest run test/useInteraction.test.ts` → all pass (12 total: 4 existing + 8 new)

### Step 3: Full-suite gates

**Verify**: `pnpm test:run` → all pass; `pnpm type-check` → exit 0; `pnpm exec eslint . --max-warnings 0` → exit 0

## Test plan

The steps above ARE the test plan. Structural pattern: the existing tests in the same file. Expected final state: ≥12 passing tests in `test/useInteraction.test.ts`.

## Done criteria

- [ ] `pnpm vitest run test/useInteraction.test.ts` exits 0 with ≥12 tests
- [ ] `pnpm test:run` exits 0
- [ ] `pnpm type-check` exits 0 and `pnpm exec eslint . --max-warnings 0` exits 0
- [ ] `git status` shows ONLY `test/useInteraction.test.ts` (and `plans/README.md`) modified
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- Any new test FAILS against the current source — that is a real bug discovery, not a test mistake. Double-check the test against the "Current state" behavior description first; if the test is faithful and still fails, report the failing behavior with the test output. Do NOT change `useInteraction.ts`.
- The rAF stub mechanism (lines 7-18) has changed shape since `a9f15a3`.
- You cannot express the touch-path test without modifying source.

## Maintenance notes

- Plan 005 depends on these tests as its safety net — particularly test 1 (coalescing) and tests 2-3 (moveEnd), which pin exactly the behavior 005's refactor moves around.
- If the composable later switches to element-attached listeners with pointer capture (instead of window listeners), tests 2-4 will need their dispatch targets updated — the assertions stay valid.
