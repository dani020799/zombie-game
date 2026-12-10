# Research: stack (2026-12-10)

Sources: npm registry (phaser, vite, vitest, @playwright/test, eslint versions and engines, checked 2026-12-10); Phaser 3 TextStyle docs (`rtl` option); the user's decisions in PLAN.md.

## Facts
- Phaser latest: 4.2.1 (2026-07). The last 3.x: 3.90.0 (2025-05), stable, the most tutorials and examples.
- Phaser 3 Text supports `rtl: true` (canvas direction rtl → the browser does the bidi). It adds a hidden canvas to the DOM per RTL label (verified in S0).
- Vite 8 requires Node ^20.19 || >=22.12; Vitest 5 requires ^22.12 || ^24 || >=26; ESLint 10 requires ^20.19 || ^22.13 || >=24 → project engines ^22.13 || ^24 || >=26 (Codex S0-01).

## Conclusions
- The platform is the browser and the engine is Phaser 3.90, both chosen by the user. Phaser 4 is noted as a future migration option, not now.
- 2D top-down plus a separate side-view duel scene fit Phaser scenes well.

## What it changes
- Nothing new: it confirms PLAN.md §1 and §11.
