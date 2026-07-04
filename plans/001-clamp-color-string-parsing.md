# Plan 001: Clamp out-of-range values in color string and object parsing

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- src/utils/convert.ts src/utils/converter.ts test/conversions.test.ts test/converter.test.ts`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

The string parsers accept out-of-range channel values without clamping: `parseColor('rgb(300, -20, 500)')` produces an HSVA state with `v > 100` and other impossible values, and `hsl(0, 150%, 120%)` or an alpha of `5` flow straight through. That corrupt HSVA state positions the saturation/hue/alpha pointers outside their tracks (pointer `top` is computed as `1 - v/100`, which goes negative) and gets re-emitted as invalid output strings. The CSS Color spec says out-of-range channel values are clamped to their valid range; this library should do the same at every parse boundary. Only the hex path (which validates shape and can't exceed range) and the HWB path (which clamps `w`/`b` already) are safe today.

## Current state

Relevant files:

- `src/utils/convert.ts` — low-level pure conversion functions and the regex string parsers; this is where all fixes land.
- `src/utils/converter.ts` — higher-level dispatcher (`parseColor`, `parseColorValue`); the object-color entry point that must also clamp.
- `src/utils/clamp.ts` — existing clamp helper, reuse it:

```ts
// src/utils/clamp.ts (entire file)
export const clamp = (number: number, min = 0, max = 1): number => {
  return number > max ? max : number < min ? min : number
}
```

Unclamped parse paths as of `a9f15a3` (all in `src/utils/convert.ts`):

```ts
// convert.ts:284-295 — rgbaStringToHsva: no clamping on r/g/b (valid: 0–255) or a (valid: 0–1)
export const rgbaStringToHsva = (rgbaString: string): HsvaColor => {
  const match = COLOR_PATTERNS.rgb.exec(rgbaString)
  if (!match) throw new Error(`Invalid RGB color: ${rgbaString}`)
  return rgbaToHsva({
    r: Number(match[1]) / (match[2] ? 100 / 255 : 1),
    g: Number(match[3]) / (match[4] ? 100 / 255 : 1),
    b: Number(match[5]) / (match[6] ? 100 / 255 : 1),
    a: match[7] === undefined ? 1 : Number(match[7]) / (match[8] ? 100 : 1),
  })
}
```

```ts
// convert.ts:78-89 — hslaStringToHsva: no clamping on s/l (0–100) or a (0–1)
// convert.ts:255-266 — hsvaStringToHsva: no clamping on s/v (0–100) or a (0–1)
// convert.ts:268-279 — hwbStringToHsva: hwbaToHsva clamps w/b internally but NOT a
// convert.ts:466-477 — cmykStringToCmyk: no clamping on c/m/y/k (0–100)
```

The regexes themselves permit negative numbers (`-?\d*\.?\d+`), so negatives reach the math.

Object-color entry (`src/utils/converter.ts:148-191`, `parseColorValue`) passes `{ r, g, b }`, `{ h, s, l }`, `{ h, s, v }`, and CMYK objects into the same converters with no clamping either.

Hue handling: hue is an angle; CSS normalizes it modulo 360 rather than clamping. `hsvaToRgba` (convert.ts:216) already normalizes with `((h % 360) + 360) % 360` internally, but the _stored_ hsva keeps the raw value (e.g. `h: 480`), which then leaks into formatted output like `hsl(480, …)`. Normalize hue at the parse boundary too.

Repo conventions: TypeScript strict, no `any`; pure functions in `convert.ts` with JSDoc comments; tests in `test/*.test.ts` using vitest with globals enabled.

## Commands you will need

| Purpose    | Command                                    | Expected on success |
| ---------- | ------------------------------------------ | ------------------- |
| Install    | `pnpm install --frozen-lockfile`           | exit 0              |
| Typecheck  | `pnpm type-check`                          | exit 0              |
| Lint       | `pnpm exec eslint . --max-warnings 0`      | exit 0              |
| Unit tests | `pnpm test:run`                            | all pass            |
| One file   | `pnpm vitest run test/conversions.test.ts` | all pass            |
| Coverage   | `pnpm test:coverage`                       | ≥80% all metrics    |

## Scope

**In scope** (the only files you should modify):

- `src/utils/convert.ts`
- `src/utils/converter.ts`
- `test/conversions.test.ts`
- `test/converter.test.ts`

**Out of scope** (do NOT touch, even though they look related):

- `src/utils/clamp.ts` — reuse as-is; its default 0–1 range is relied on by `useInteraction`.
- `src/composables/useColorState.ts` — state layer; clamping belongs at the parse boundary, not here.
- `hexToRgba` (convert.ts:46-68) — already validates; hex digits cannot exceed range.
- The memoize cache block (convert.ts:166-193) — plan 002 owns it; do not restructure it here.
- Output formatting functions (`hsvaTo*String`) — inputs are valid once parsing clamps.

## Git workflow

- Branch: `fix/clamp-color-parsing`
- Conventional commits, e.g. `fix: clamp out-of-range color channels at parse boundaries`
- Pre-commit hook runs lint-staged automatically. Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add clamping helpers in convert.ts

In `src/utils/convert.ts`, import `clamp` from `./clamp` and add two small helpers near the top (after the `COLOR_PATTERNS` block):

```ts
const normalizeHue = (h: number): number => ((h % 360) + 360) % 360
const clampAlpha = (a: number): number => clamp(a, 0, 1)
```

**Verify**: `pnpm type-check` → exit 0

### Step 2: Clamp the string parsers

Apply clamping in each parser, keeping the existing structure:

- `rgbaStringToHsva`: wrap each channel in `clamp(…, 0, 255)` and alpha in `clampAlpha(…)`.
- `hslaStringToHsva`: `h: normalizeHue(parseHue(...))`, `s`/`l` in `clamp(…, 0, 100)`, alpha in `clampAlpha`.
- `hsvaStringToHsva`: same shape for `s`/`v`, hue normalized, alpha clamped.
- `hwbStringToHsva`: hue normalized, alpha clamped (`w`/`b` are already clamped inside `hwbaToHsva` — leave that).
- `cmykStringToCmyk`: each of `c`/`m`/`y`/`k` in `clamp(…, 0, 100)`.

**Verify**: `pnpm vitest run test/conversions.test.ts` → all existing tests still pass

### Step 3: Clamp the object-color entry points

In `src/utils/converter.ts` `parseColorValue` (lines 148-191), clamp the object branches the same way before handing off:

- RGB branch: channels `clamp(…, 0, 255)`, alpha `clamp(…, 0, 1)`.
- HSL branch: `h` normalized modulo 360, `s`/`l` `clamp(…, 0, 100)`, alpha clamped.
- HSV branch: same ranges as HSL but with `v`.
- HWB branch: it currently builds an `hwb(...)` string and re-parses it — leave that mechanism, but clamp `a` before interpolation (w/b are clamped downstream).
- CMYK branch: clamp all four to 0–100 (either here or rely on `cmykToRgba`; pick ONE place — prefer clamping in `cmykToRgba` inputs is NOT allowed since that file section belongs to internal math; clamp in the branch here).

Import `clamp` from `./clamp` in `converter.ts` (path is `./clamp` relative to `src/utils/`). Export `normalizeHue` from `convert.ts` if you need it in `converter.ts`.

**Verify**: `pnpm type-check` → exit 0

### Step 4: Write the regression tests

See Test plan. Then run the full gates.

**Verify**: `pnpm test:run` → all pass; `pnpm exec eslint . --max-warnings 0` → exit 0

## Test plan

Model tests after the existing style in `test/conversions.test.ts` (plain `expect(convert.fn(...)).toEqual(...)` — see its `describe('CMYK')` block). Add a `describe('out-of-range clamping')` group covering:

- `rgbaStringToHsva('rgb(300, -20, 500)')` equals `rgbaStringToHsva('rgb(255, 0, 255)')`
- `rgbaStringToHsva('rgba(0, 0, 0, 5)')` has `a === 1`; alpha `-1` gives `a === 0`
- `hslaStringToHsva('hsl(0, 150%, 120%)')` equals `hslaStringToHsva('hsl(0, 100%, 100%)')`
- `hslaStringToHsva('hsl(480, 50%, 50%)')` has `h === 120` (hue normalized, not clamped)
- `hsvaStringToHsva('hsv(0, 150%, -10%)')` has `s === 100`, `v === 0`
- `cmykStringToCmyk('cmyk(150%, -10%, 0%, 0%)')` equals `{ c: 100, m: 0, y: 0, k: 0 }`
- In `test/converter.test.ts`: `parseColorValue({ r: 300, g: 0, b: -5 })` equals `parseColorValue({ r: 255, g: 0, b: 0 })`; `parseColorValue({ h: 400, s: 50, l: 50 })` has `h === 40`

Verification: `pnpm vitest run test/conversions.test.ts test/converter.test.ts` → all pass, including the new group.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm exec eslint . --max-warnings 0` exits 0
- [ ] `pnpm test:run` exits 0; new clamping tests exist and pass
- [ ] `pnpm test:coverage` exits 0 (thresholds ≥80% hold)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The code at the cited lines doesn't match the excerpts (drift since `a9f15a3`).
- Any _existing_ test asserts out-of-range passthrough behavior (that would mean unclamped values are an intentional contract — report before changing it).
- Clamping requires modifying `hsvaToRgba`/`rgbaToHsva` internals beyond the parse boundary.
- Coverage drops below 80% and can't be restored by the new tests alone.

## Maintenance notes

- Plan 002 (cache object leak) touches the same two files — land this first; 002's excerpts assume this plan's changes may exist (it re-checks line positions via its own drift check).
- If OKLCH/P3 parsing is added later (README roadmap), the same clamp-at-boundary rule applies; gamut mapping is a different, harder problem — don't conflate.
- Reviewer should scrutinize: hue must be _normalized_ (mod 360), never clamped to 100.
