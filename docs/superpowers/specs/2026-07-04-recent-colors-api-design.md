# Recent Colors Public API Design

Date: 2026-07-04

## Problem

`ColorPickerPanel` currently owns recent colors as private per-instance state.
Consumers can enable rendering with `showRecent`, but they cannot seed the list
from persisted app state or observe updates in order to persist them outside the
library. The README correctly states that recent colors are not written to
`localStorage`; the missing capability is not built-in persistence, but a public
state boundary that lets applications own persistence themselves.

The rendering path already treats recent colors like presets: `ColorPickerPanel`
passes an array into `BasePicker`, which passes it to `PickerRecentSection`.
That makes the feature a good fit for a small public API rather than a storage
subsystem.

## Invariants

- Recent colors are shown only when `showRecent` is true and the list is not
  empty.
- Draft input changes do not add recents; only committed changes are recorded.
- Hue, alpha, saturation, input, preset, and recent swatch commits all use the
  same committed-value path.
- Blank clears are never added to recent history.
- Entries are normalized with `formatColor(parseColorValue(value), 'hex',
  showAlpha)`, so alpha-aware pickers preserve alpha in the recent value.
- Duplicate entries move to the front instead of appearing twice.
- The list is trimmed to `maxRecentColors`; lowering `maxRecentColors` trims the
  existing list.
- Invalid recent values are recoverable user input and should warn with the
  existing `[vue3-colorful]` prefix, not throw.
- Selecting a recent swatch must not accidentally commit a focused draft input
  first; the current blur-suppression behavior must remain intact.

## Candidate A: Named v-model

API shape:

```tsx
<ColorPickerPanel
  v-model={color.value}
  v-model:recent-colors={recentColors.value}
  showRecent
/>
```

Props and emits:

```ts
recentColors: {
  type: Array as PropType<string[]>,
  default: undefined,
}

emits: ['update:modelValue', 'active-change', 'update:recentColors']
```

Behavior:

| Case | Behavior |
| --- | --- |
| `recentColors` omitted | Keep current uncontrolled private state. |
| `recentColors` provided | Render normalized, deduped, trimmed values from the prop. |
| New committed color in controlled mode | Emit `update:recentColors` with the next normalized list; do not mutate the rendered list until the parent updates the prop. |
| Parent passes more than `maxRecentColors` | Render and emit only the trimmed list. |
| Parent passes invalid values | Ignore invalid values and warn once per invalid entry during normalization. |

This follows Vue's named-model convention and matches the existing
`modelValue`/`update:modelValue` public contract. It gives advanced consumers a
true controlled mode for app-shared state, cross-tab sync, or persistence, while
preserving today's zero-config in-memory behavior when the prop is absent.

README-style persistence example:

```tsx
import { defineComponent, onMounted, ref, watch } from 'vue'
import { ColorPickerPanel } from 'vue3-colorful'

export default defineComponent({
  setup() {
    const color = ref('#3b82f6')
    const recentColors = ref<string[]>([])

    onMounted(() => {
      recentColors.value = JSON.parse(localStorage.getItem('theme-recents') ?? '[]')
    })

    watch(recentColors, (value) => {
      localStorage.setItem('theme-recents', JSON.stringify(value))
    })

    return () => (
      <ColorPickerPanel
        v-model={color.value}
        v-model:recent-colors={recentColors.value}
        showRecent
        maxRecentColors={8}
      />
    )
  },
})
```

Popover impact: `ColorPickerPopover` spreads picker props into
`ColorPickerPanel`, so the new prop can flow through the popover entry. The
popover wrapper must also forward `update:recentColors` if it declares the emit
explicitly; otherwise consumers using the popover cannot bind the named model.

## Candidate B: Seed + Event

API shape:

```tsx
<ColorPickerPanel
  v-model={color.value}
  initialRecentColors={persistedRecents.value}
  onRecent-colors-change={(next) => persist(next)}
  showRecent
/>
```

Props and emits:

```ts
initialRecentColors: {
  type: Array as PropType<string[]>,
  default: () => [],
}

emits: ['update:modelValue', 'active-change', 'recent-colors-change']
```

Behavior:

| Case | Behavior |
| --- | --- |
| Mount | Normalize, dedupe, and trim `initialRecentColors` once. |
| Parent state changes later | Ignored unless the component is remounted. |
| New committed color | Mutate internal list and emit the new list. |

This is simpler and avoids controlled-mode feedback loops, but it is weaker for
shared app state. It cannot naturally handle cross-tab updates, collaborative
theme editors, or route-level picker instances that should all reflect the same
recent list while mounted. Consumers would need key-based remounting to resync,
which is less predictable than Vue's named-model pattern.

## Prototype Findings

A throwaway prototype was created on branch `spike/recent-colors-api` in
`/private/tmp/vue3-colorful-recent-spike`.

Prototype summary:

- Files touched: `src/color-picker/commonPickerProps.ts`,
  `src/color-picker/ColorPickerPanel.tsx`, and `test/recent-colors.test.ts`.
- No changes were needed in `PickerRecentSection` or `BasePicker`.
- The rough implementation added a controlled/uncontrolled split inside
  `ColorPickerPanel`, normalized seeded prop values, emitted
  `update:recentColors` for controlled commits, and left uncontrolled behavior
  unchanged.
- The prototype added one seeded-state test and one controlled-update test.
- Verification passed in the prototype worktree:
  `corepack pnpm vitest run test/recent-colors.test.ts` and
  `corepack pnpm type-check`.

The only implementation wrinkle is avoiding parent/child feedback loops. The
prototype avoided loops by deriving rendered recents from `props.recentColors`
in controlled mode and emitting without mutating local state. The final build
should keep that shape and can reference the existing `useColorState` guard
pattern as prior art for separating draft and committed state.

## Recommendation

Use Candidate A: named `v-model:recent-colors`.

It is the most consistent API for Vue users, preserves the existing uncontrolled
default, and supports every realistic persistence model without adding storage
responsibility to the library. It also composes with `ColorPickerPopover` and
specialized pickers better than a one-shot seed prop, because the parent remains
the source of truth whenever it opts into control.

## Open Questions

- Should invalid seeded entries warn immediately during render, or should the
  implementation normalize them in a watcher to avoid repeated warnings from
  render-time computed evaluation?
- Should `recentColors` accept only strings, or also `AnyColor[]`? The prototype
  uses `string[]` to keep the public contract storage-friendly; broadening to
  `AnyColor[]` would be convenient but harder to serialize.
- Should `ColorPickerPopover` expose `update:recentColors` explicitly in its
  emits list, or should the prop/emits surface be shared through a helper type?
- Should specialized pickers document this prop, or should the README present it
  only as a common picker prop inherited by all picker components?

## Build Plan Outline

1. Add `recentColors?: string[]` to shared picker props and add
   `update:recentColors` to `ColorPickerPanel`, `ColorPickerPopover`, and any
   factory-generated picker emits that need to forward the named model.
2. Implement controlled/uncontrolled state in `ColorPickerPanel`:
   normalize seeded values, dedupe, trim to `maxRecentColors`, and emit
   normalized lists on commits.
3. Preserve all existing recent-color invariants, including commit-only capture,
   blank-clear exclusion, alpha-aware normalization, and blur suppression before
   recent swatch selection.
4. Add tests in `test/recent-colors.test.ts` for seeded rendering, controlled
   update emission, parent sync after `setProps`, max trimming, invalid seeded
   value warnings, and popover forwarding.
5. Update README common props, recent-colors behavior docs, and persistence
   example. Keep the non-persistence stance explicit: the library exposes state;
   applications own storage.
6. Run `pnpm type-check`, `pnpm vitest run test/recent-colors.test.ts
   test/popover.test.ts`, `pnpm test:run`, and `pnpm test:coverage`.
