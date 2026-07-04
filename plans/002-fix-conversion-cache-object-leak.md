# Plan 002: Stop leaking shared cached objects from the conversion memoizer

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/utils/convert.ts src/utils/converter.ts test/converter.test.ts`
> Plan 001 legitimately modifies these files; the excerpts below are from
> `a9f15a3`, so verify the memoize block and `formatColorValue` still have the
> shapes shown before proceeding. On a structural mismatch, STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/001-clamp-color-string-parsing.md (same files; land 001 first to avoid conflicts)
- **Category**: bug
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

`hsvaToRgba` and `hsvaToHsla` are memoized with a module-level LRU cache, and `formatColorValue` returns the cached object **by reference** to consumers when `valueType="object"` and `showAlpha` is true. A consumer that mutates its received model value (e.g. `color.r = 0` on the object emitted via `update:modelValue`) silently poisons the cache for **every picker instance in the application**, because the cache is module-global. Separately, two emissions of the same color are `===`-identical, which can defeat downstream change detection. Returning a defensive copy at the public boundary fixes both while keeping the memoization win for internal hot-path callers.

## Current state

- `src/utils/convert.ts:166-193` — the memoize cache:

```ts
const cache = new Map<string, RgbaColor | HslaColor>()
const MAX_CACHE_SIZE = 100

const memoize = <T extends RgbaColor | HslaColor>(
  keyPrefix: string,
  hsva: HsvaColor,
  fn: (hsva: HsvaColor) => T
): T => {
  const key = `${keyPrefix}_${round(hsva.h, 4)}_...`
  if (cache.has(key)) {
    const cached = cache.get(key) as T
    cache.delete(key)
    cache.set(key, cached)
    return cached          // ← same object reference every call
  }
  ...
}
```

- `src/utils/converter.ts:200-235` — `formatColorValue`, the public escape point:

```ts
if (model === 'rgb') {
  const rgba = hsvaToRgba(hsva)
  return showAlpha ? rgba : rgbaToRgb(rgba) // ← showAlpha=true returns the CACHED object
}

if (model === 'hsl') {
  const hsla = hsvaToHsla(hsva)
  return showAlpha ? hsla : hslaToHsl(hsla) // ← same leak
}
```

(`rgbaToRgb` / `hslaToHsl` construct fresh objects, so the `showAlpha=false`
branches are already safe. The `hsv`, `hex`, `hwb`, and `cmyk` branches build
fresh objects too — `roundHsva`, `hsvaToHwb`, `hsvaToCmyk` all return literals.)

- Internal hot-path callers of `hsvaToRgba` (e.g. `hsvaToRgbString`,
  `hsvaToHwb`, `rgbaToHex` via `hsvaToHex`) only _read_ the result — they are
  safe with a shared reference and should keep the zero-copy fast path.

Repo conventions: TypeScript strict, no `any`; pure named exports in these files.

## Commands you will need

| Purpose   | Command                                  | Expected on success |
| --------- | ---------------------------------------- | ------------------- |
| Typecheck | `pnpm type-check`                        | exit 0              |
| Lint      | `pnpm exec eslint . --max-warnings 0`    | exit 0              |
| Tests     | `pnpm test:run`                          | all pass            |
| One file  | `pnpm vitest run test/converter.test.ts` | all pass            |
| Coverage  | `pnpm test:coverage`                     | ≥80% all metrics    |

## Scope

**In scope**:

- `src/utils/converter.ts` — copy-at-the-boundary in `formatColorValue`
- `test/converter.test.ts` — regression tests

**Out of scope**:

- `src/utils/convert.ts` memoize internals — do NOT clone inside `memoize` or the string-formatting callers; that would tax every internal read. The fix belongs only at the public object-returning boundary.
- `useColorState.ts` and components — no change needed once the boundary copies.

## Git workflow

- Branch: `fix/conversion-cache-leak`
- Conventional commit, e.g. `fix: return defensive copies from formatColorValue object outputs`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Copy at the boundary in formatColorValue

In `src/utils/converter.ts`, change the two leaking branches to spread into a new object:

```ts
if (model === 'rgb') {
  const rgba = hsvaToRgba(hsva)
  return showAlpha ? { ...rgba } : rgbaToRgb(rgba)
}

if (model === 'hsl') {
  const hsla = hsvaToHsla(hsva)
  return showAlpha ? { ...hsla } : hslaToHsl(hsla)
}
```

**Verify**: `pnpm type-check` → exit 0

### Step 2: Add regression tests

See Test plan.

**Verify**: `pnpm vitest run test/converter.test.ts` → all pass, including new ones

## Test plan

In `test/converter.test.ts`, add a `describe('formatColorValue object identity')` group (match the file's existing import/describe style):

- **Fresh identity**: `formatColorValue(hsva, 'rgb', true, 'object')` called twice with the same `hsva` returns objects that are `toEqual` but NOT `toBe` each other.
- **Mutation isolation** (the actual bug): call once, mutate the returned object (`result.r = 0`), call again with the same `hsva` — the second result must still have the original `r` value.
- Same two cases for `model: 'hsl'`.

Verification: `pnpm test:run` → all pass.

## Done criteria

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm exec eslint . --max-warnings 0` exits 0
- [ ] `pnpm test:run` exits 0; identity + mutation-isolation tests exist and pass
- [ ] `pnpm test:coverage` exits 0
- [ ] Only in-scope files modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- `formatColorValue` no longer has the branch structure shown (drift).
- Any existing test asserts reference identity of returned objects (would indicate an intentional contract — report first).
- You find additional cached-object escape points beyond the two branches (report them; don't expand scope silently).

## Maintenance notes

- Anyone adding a new object-returning branch to `formatColorValue` (e.g. a future OKLCH model) must return a fresh object, never a memoized one — reviewers should check for this.
- The memoize cache remains module-global and shared across instances by design (pure value keys); that is safe only while nothing mutates cached values — the boundary copy is what guarantees it.
