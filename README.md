# Luster

The bridge from a brand palette to an accessible product color system — for designers who own
the first half and not the second. Standalone, client-side, light + dark, accessible by construction.

Product canon and specs live in the vault (`06 Products/Luster/`). This repo is the build.

## Layout

- `packages/engine` — the product. Headless OKLCH brand→system generation, framework-free.
  Accessible **by construction** (solve for the color that hits the ratio; never generate-then-check).
- `apps/web` — Vite + React + TS shell that consumes the engine.

## Develop

```sh
pnpm install
pnpm -r typecheck
pnpm -r test        # engine: the by-construction invariant suite
pnpm --filter @luster/web dev
```

## Non-negotiables (Canon)

- **L8** client-side only — no backend/auth/storage in v1.
- **L7** OKLCH; culori in the hot path, colorjs.io as the test oracle, hand-rolled WCAG in the inner loop; contrast-function-agnostic.
- **L6** dual-mode; accessibility passes in light **and** dark.
- **L9** WCAG 2.2 AA, by construction, one user-facing verdict; OKLCH lightness-distance guardrail for dark.
