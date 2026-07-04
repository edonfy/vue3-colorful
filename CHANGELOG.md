All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

## 0.5.7 (2026-07-04)

### Patch Changes

- Clamp out-of-range RGB, HSL, HSV, HWB, and CMYK parse inputs at color boundaries and normalize hue values.
- Return defensive object copies from formatted RGB/HSL values so consumers cannot mutate shared conversion cache entries.
- Treat `null` and `undefined` `modelValue` updates as blank clears, matching empty-string behavior.
- Add SSR render coverage for core picker entries and broaden `useInteraction` drag behavior coverage.
- Defer drag `getBoundingClientRect()` reads into the requestAnimationFrame path to reduce per-pointermove layout work.
- Add localized label keys for preset and recent-color sections.
- Support `@floating-ui/vue` v2 while preserving v1 compatibility.
- Refresh the bundle size baseline after the Vite 8 build output update.
- Move release example deployment into a reusable workflow.
- Align the package Node.js engine floor with the upgraded Vite and ESLint toolchain.

## 0.5.5 (2026-05-12)

### Patch Changes

- Reject color strings with trailing invalid characters across RGB, HSL, HSV, HWB, and CMYK parsing.
- Keep invalid initial `modelValue` inputs blank instead of showing the default red preview.
- Refresh the size baseline for the current public runtime entries and add visual snapshot tolerance for minor rendering drift.

## 0.5.4 (2026-03-31)

### Patch Changes

- Replace `--vc-body-height` CSS variable with `aspect-ratio: 1 / 1` on the saturation area to prevent height collapse when addon sections are present. The `--vc-height` variable now controls both width and the saturation panel's natural height.

## 0.5.3 (2026-03-28)

### Patch Changes

- Preserve the picker body's saturation area when input, presets, and recent-color sections are shown by treating the interactive body height independently from the overall component height.
- Stabilize active preset and recent swatch indicators with an SVG checkmark to avoid visual snapshot drift across environments.

## 0.5.2 (2026-03-28)

### Patch Changes

- Prevent recent-color history from updating when an interaction ends without emitting a new committed value.
- Prevent preset and recent swatch clicks from committing an in-progress text-input draft before applying the selected color.

## 0.5.1 (2026-03-28)

### Patch Changes

- Remove module-level generated ARIA IDs from `ColorInput` and `ColorPickerPopover` so the package does not depend on render-order-based accessibility wiring.
- Refresh the README around component selection, popover setup, object value mode, and common picker behaviors.

## 0.5.0

### Minor Changes

- 23f08ad: Remove the `vue3-colorful/tailwind` subpath and move `ColorPickerPopover` to
  `vue3-colorful/popover` so the root entry stays focused on the core picker bundle.

  Also add committed recent-color history, keep HEX output opaque when `showAlpha={false}`,
  and harden popover rendering for SSR environments.

### ⚠️ Breaking Changes

- Removed the `vue3-colorful/tailwind` helper entry and its Tailwind-specific package support.
- Moved `ColorPickerPopover` to the dedicated `vue3-colorful/popover` subpath so the root entry stays lightweight.

### 🐛 Fixes

- Added the in-memory `showRecent` / `maxRecentColors` flow for committed colors without coupling it to presets.
- Ensured HEX output stays 6-digit when `showAlpha={false}`.
- Added saturation slider range metadata and guarded popover floating setup for SSR-safe rendering.

## 0.5.0-alpha.2 (2026-03-26)

### 🧹 Internal Improvements

- 🧱 Split `BasePicker` into focused UI sections for body, input, actions, info, and presets to reduce internal coupling ahead of the next control features.
- 🎨 Hardened style isolation for popover and trigger rendering by forwarding theme tokens across teleported content and normalizing built-in control styles.
- ♿ Tightened `ColorPickerPopover` trigger semantics with clearer dialog relationships, focus handling, and regression coverage for the refactored structure.

## 0.5.0-alpha.0 (2026-03-26)

### 🚀 Alpha Preview

- ✨ Added `disabled`, `readOnly`, `editable`, `clearable`, and `active-change` support across picker interactions, inputs, presets, eyedropper, and popover trigger flows.
- 🧩 Added `ColorPickerPanel`, expanded `ColorPickerPopover` expose APIs, and introduced `HexColorInput` for triggerless and input-only integrations.
- 🎨 Added object value mode, recent colors, and `HWB` picker/model support.
- 📚 Refreshed the README, example app, integration demos, and visual regression coverage for the new APIs and behaviors.

## 0.4.6

### Patch Changes

- Fix published TypeScript declaration imports by replacing internal source alias imports with relative paths, so npm consumers can type-check installed packages without unresolved `@/types` references.

## 0.4.5 (2026-03-26)

### 🐛 Bug Fixes

- 🐛 **Review Follow-ups**: Fixed invalid `ColorInput` blur emission, aligned README exports, and tightened public contract checks.
- 🎨 **Example App**: Restored dedicated `view` routes for visual regression, refreshed snapshots, and fixed the Hex demo saturation height.
- ♿ **Runtime Behavior**: Improved blank color handling, preset normalization, hue slider ARIA metadata, and pointer capture guards.

### 🏠 Tooling

- 🧪 **Visual Testing**: Switched visual coverage to the Vite example app and kept stable snapshot entrypoints.
- 🏗️ **Demo Infrastructure**: Replaced the old Storybook setup with a TSX example app plus size/performance baseline tooling.

---

## 0.4.4 (2026-03-25)

### 🐛 Bug Fixes

- 🐛 **Docs**: Fixed incorrect CSS import path (`dist/style.css` → `dist/vue3-colorful.css`).
- 🐛 **Docs**: Fixed Tailwind plugin import syntax (named import → default import).
- 🐛 **Docs**: Updated coverage badge (92% → 94%), test count (94 → 100+), and removed unused CSS variables from theming table.
- 📦 **Exports**: Added `./style.css` subpath export to `package.json`.

---

## 0.4.3 (2026-03-25)

### 🧹 Code Quality

- 🧹 **Audit**: Import order, type safety, dead code removal, and test coverage improvements.

---

## 0.4.2 (2026-03-25)

### 🐛 Bug Fixes

- 🐛 **ColorInput**: Synced `lastEmittedValue` to prevent stale state on external updates.
- 🐛 **useColorState**: Improved echo handling to avoid redundant emissions.
- 🐛 **Hue**: Semantic `End` key behavior aligned with slider orientation.
- ⌨️ **useInteraction**: Added dev warnings for missing pointer capture.
- 🎨 **Styles**: Added `contain` performance hints to interactive elements.

---

## 0.4.1 (2025-03-25)

### 🐛 Bug Fixes

- 🐛 **Popover Animation**: Refactored `ColorPickerPopover` to use CSS-driven `data-status` transitions, eliminating flicker at (0,0) and adding smooth exit animation.
- 🐛 **Lint**: Fixed `Pointer` component missing `default` prop; replaced `@ts-ignore` with `@ts-expect-error` in `Eyedropper`.

### ⚡ Performance

- ⚡ **Bundle Size**: Reduced core bundle from ~15.5KB to ~7.2KB gzip by removing inline style computation in favor of CSS class-driven animation.

### 🧪 Testing

- ✅ Added 4 new animation status tests for `ColorPickerPopover` (94 total).

---

## 0.4.0 (2025-03-25)

### 🚀 Major Improvements

- ✨ **Popover Mode**: Added `ColorPickerPopover`, a built-in compact floating picker using `@floating-ui`.
- 🧩 **Ecosystem Plugins**: Native integration for **Tailwind CSS**, **UnoCSS**, and **Nuxt 3**.
- 🌓 **Dark Mode**: Premium dark theme support across all components.
- ♿ **WCAG 2.1 Compliance**: Full ARIA support, screen reader compatibility, and refined contrast.

### 🏠 Infrastructure

- 🏗️ **Package Architecture**: Fixed critical `package.json` export paths (`main`, `module`, `require`) for full CJS/ESM compatibility.
- 📦 **Optimized Bundling**: Externalized `@floating-ui/vue`, reducing the core bundle size by **~50%**.
- 🔌 **Nuxt Module**: Fixed CSS resolution and added `ColorPickerPopover` to auto-imports.

### 🐛 Bug Fixes

- 🐛 **Interaction**: Fixed vertical direction inversion in `Hue`/`Alpha`. Added `pointercancel` support and a right-click guard.
- 🐛 **Reactivity**: Fixed `useColorState` empty string sync and prevented double-emission in `ColorInput`.
- 🐛 **UI/UX**: Encoded SVG data URLs, added `prefers-reduced-motion`, and ensured global `border-box` layout.

---

## 0.3.0 (2025-03-24)

## 0.2.2

### Added

- ✨ Structural refactor of `BasePicker` to support stable vertical layouts with presets and input
- 🎨 Refined vertical orientation with 12px gaps and polished 6px padding for alignment
- 🌓 Improved saturation area border-radius for vertical layout consistency
- ⌨️ Fully documented manual input, dark mode, and theming in README

### Fixed

- 🐛 Corrected vertical slider dimensions (no longer squashed in flex row)
- 🐛 Fixed pointer clipping in vertical orientation by adding container safety zones
- 🐛 Resolved presets and manual input displacement when vertical mode is active

## 0.2.1

### Patch Changes

- - 📝 Update README.md with detailed accessibility (a11y) support, Storybook integration, and modern tech stack information
  - ✨ Final polish for the premium demo and project structure documentation

## 0.2.0

### Minor Changes

- - ♿ Add accessibility (a11y) support with full keyboard navigation
  - 🎨 Redesign example app with a modern "premium" UI and copy-to-clipboard functionality
  - 📚 Integrate Storybook 10 for interactive component documentation and testing
  - 🦋 Initialize Changesets for professional versioning and changelog management
  - ⚡ Upgrade core dependencies (Vite 6, Vitest 3, UnoCSS) and optimize build configuration
  - 🛠 Added build analysis tool (rollup-plugin-visualizer) and .npmignore for smaller bundle size

### Added

- Test coverage configuration with @vitest/coverage-v8
- GitHub Actions CI/CD workflows
- Prettier code formatting
- Husky pre-commit hooks
- EditorConfig for consistent editor settings
- LICENSE file
- CONTRIBUTING guide

### Changed

- Upgraded Vue to ^3.5.0
- Upgraded TypeScript to ^5.8.0
- Upgraded Vite to ^6.0.0
- Upgraded Vitest to ^3.0.0
- Switched from npm to pnpm package manager
- Updated peer dependency to Vue 3.5+

### Fixed

- ESLint configuration with Prettier integration

## [0.1.1] - 2024-03-20

### Added

- Initial release
- Color picker component with Hex, RGB, HSV, HSL, CMYK support
- Alpha channel support
- TypeScript definitions
- Vue 3 Composition API and JSX components

### Features

- Multiple color format support
- Tiny bundle size (~3KB gzipped)
- Zero dependencies (except Vue 3)
- Full TypeScript support
- Responsive design
