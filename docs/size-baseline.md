# Size Baseline

Baseline generated from the current `dist/` artifacts.

| File                     |           Raw |         Gzip |       Brotli |
| ------------------------ | ------------: | -----------: | -----------: |
| `dist/index.cjs`         |      1.43 KiB |        608 B |        521 B |
| `dist/index.js`          |      1.66 KiB |        671 B |        589 B |
| `dist/popover.cjs`       |      4.75 KiB |     1.78 KiB |     1.56 KiB |
| `dist/popover.js`        |      6.00 KiB |     2.09 KiB |     1.84 KiB |
| `dist/vue3-colorful.css` |      9.60 KiB |     2.32 KiB |     2.02 KiB |
| **Total**                | **23.45 KiB** | **7.44 KiB** | **6.50 KiB** |

## Refresh

```bash
pnpm build
pnpm size:baseline
```

## Notes

- Includes public runtime entry files derived from `package.json`.
- Excludes declaration files (`.d.ts`).
- Use `pnpm size` for a terminal-only report.
