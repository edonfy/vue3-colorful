# Plan 005: Move the per-pointermove layout read inside the rAF throttle

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/composables/useInteraction.ts`
> Changes from plan 004 touch only the test file; `useInteraction.ts` itself
> must still match the excerpt below. On mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: MED (hot interaction path — mitigated by plan 004's tests)
- **Depends on**: plans/004-useinteraction-characterization-tests.md (MUST be DONE first)
- **Category**: perf
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

During a drag, `move()` calls `getRelativePosition` — which calls `node.getBoundingClientRect()`, a forced synchronous layout — on **every raw pointermove event**. High-frequency pointers fire 120+ moves/sec while the rAF throttle only limits the cheap part (the state write and `onMove` emit) to once per frame. The expensive layout read is unthrottled. Deferring the position computation into the already-existing rAF callback caps layout reads at one per frame with zero behavior change: the callback already runs with the latest data.

## Current state

`src/composables/useInteraction.ts:80-94` at `a9f15a3`:

```ts
const move = (e: PointerEvent | MouseEvent | TouchEvent) => {
  if (isStart && rootRef.value) {
    e.preventDefault()
    latestPosition = getRelativePosition(rootRef.value, e) // ← layout read per raw event

    if (frameId === null) {
      frameId = requestAnimationFrame(() => {
        if (latestPosition) {
          updatePosition(latestPosition)
        }
        frameId = null
      })
    }
  }
}
```

Supporting facts:

- `getRelativePosition` (lines 9-17) reads `getBoundingClientRect()` and the event's `clientX/clientY` (or `touches[0]` for touch). Reading the event's coordinates is cheap; only the rect read forces layout.
- `latestPosition: Interaction | null` (line 43) holds `{ left, top }`.
- `end()` (lines 96-125) cancels a pending frame and calls `onMoveEnd` — nothing there reads `latestPosition`, so a pending-but-cancelled frame is already handled.
- `start()` (lines 51-78) computes position synchronously and must remain synchronous (the pointer-down feedback must not wait a frame).
- **Caution — TouchEvent staleness**: do NOT store the raw event and read `touches` inside the rAF callback; browsers may recycle/mutate touch lists. Extract the clientX/clientY coordinates synchronously in `move()`, defer only the rect read.

Plan 004's tests (must exist and pass before you start) pin: coalescing of multiple moves into one `onMove` with the latest position, moveEnd semantics, touch path, unmount cancellation.

## Commands you will need

| Purpose   | Command                                       | Expected on success                                      |
| --------- | --------------------------------------------- | -------------------------------------------------------- |
| One file  | `pnpm vitest run test/useInteraction.test.ts` | all pass (≥12)                                           |
| All tests | `pnpm test:run`                               | all pass                                                 |
| Typecheck | `pnpm type-check`                             | exit 0                                                   |
| Lint      | `pnpm exec eslint . --max-warnings 0`         | exit 0                                                   |
| Perf info | `pnpm perf`                                   | completes; numbers comparable to `docs/perf-baseline.md` |

## Scope

**In scope**:

- `src/composables/useInteraction.ts` — the `move` function and the `latestPosition` storage shape only.

**Out of scope**:

- `start()` — stays synchronous.
- `getRelativePosition` signature — keep it; you may add a sibling helper for the coordinate extraction if needed.
- `test/useInteraction.test.ts` — plan 004's tests must pass UNCHANGED. If you need to alter one, that's a STOP condition.
- Rect caching across the whole drag (computing the rect once in `start`) — explicitly rejected: a mid-drag scroll/resize would use a stale rect. Per-frame reads are the chosen tradeoff.

## Git workflow

- Branch: `perf/interaction-raf-layout-read`
- Conventional commit, e.g. `perf: defer drag layout reads into the rAF callback`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Store raw coordinates, compute position per frame

Reshape `move()` so the per-event work is only coordinate extraction:

```ts
let latestPointer: { clientX: number; clientY: number } | null = null

const move = (e: PointerEvent | MouseEvent | TouchEvent) => {
  if (isStart && rootRef.value) {
    e.preventDefault()
    const pointer = 'touches' in e ? e.touches[0] : (e as MouseEvent)
    latestPointer = { clientX: pointer.clientX, clientY: pointer.clientY }

    if (frameId === null) {
      frameId = requestAnimationFrame(() => {
        if (latestPointer && rootRef.value) {
          updatePosition(positionFromPoint(rootRef.value, latestPointer))
        }
        frameId = null
      })
    }
  }
}
```

where `positionFromPoint(node, { clientX, clientY })` is a new small helper doing the rect read + clamp math currently in `getRelativePosition` (lines 13-16). Refactor `getRelativePosition` to delegate to it so `start()` keeps working unchanged. Keep the existing `latestPosition` variable only if still needed; otherwise remove it and its references (`end()` doesn't use it; the old rAF callback did).

Guard inside the callback: `rootRef.value` may be gone if the component unmounted between scheduling and firing (unmount also cancels the frame, but keep the null check for safety).

**Verify**: `pnpm vitest run test/useInteraction.test.ts` → ALL plan-004 tests pass unchanged

### Step 2: Full gates + perf sanity

**Verify**: `pnpm test:run` → all pass; `pnpm type-check` → exit 0; `pnpm exec eslint . --max-warnings 0` → exit 0. Optionally run `pnpm perf` and compare against `docs/perf-baseline.md` (informational — do NOT regenerate the baseline file).

## Test plan

No new tests required — plan 004's suite is the specification. The coalescing test (N moves → one `onMove` with last position) and the touch-path test are the ones that prove this refactor preserved behavior.

## Done criteria

- [ ] `grep -n "getRelativePosition\|getBoundingClientRect" src/composables/useInteraction.ts` shows the rect read is reachable from `move()` only via the rAF callback
- [ ] `pnpm vitest run test/useInteraction.test.ts` exits 0 with zero modifications to that file (`git diff --stat test/` is empty)
- [ ] `pnpm test:run` exits 0; `pnpm type-check` exits 0; lint clean
- [ ] Only `src/composables/useInteraction.ts` (and `plans/README.md`) modified
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- Plan 004 is not marked DONE in `plans/README.md` — do not proceed without the safety net.
- Any plan-004 test fails and the only way to make it pass is to edit the test.
- `useInteraction.ts` has drifted from the excerpt.
- The refactor appears to require changes in `Interactive.tsx` or any component.

## Maintenance notes

- The deliberate tradeoff (rect read once per frame, not once per drag) is documented in Scope; if profiling later shows the per-frame read still matters, the next step is caching at `start` + invalidating on scroll/resize listeners — a bigger change that needs its own plan.
- Reviewers should verify no raw event object is retained across the rAF boundary (touch-list recycling).
