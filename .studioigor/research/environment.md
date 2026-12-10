# Research: environment for Web/Phaser (2026-12-10)

Sources: studioigor references/environment.md §8 (Web best setup); npm registry; local verification (S0 + studio.py verify).

## Best setup (web) vs what we have
| item | status |
|---|---|
| Node ≥ 22.13 (LTS 24) | ✅ 24.15.0, .nvmrc |
| Vite + TS + Phaser | ✅ Vite 8.4, TS 5.9 strict, Phaser 3.90 |
| Vitest, Playwright + Chromium in the project | ✅ |
| ESLint flat config + typescript-eslint, Prettier | ✅ |
| Playwright MCP for the agent | ✅ added at user scope (0.0.86), active from the next session |
| frame capture (tools/capture.mjs) | ✅ CAPTURE passes |
| capture hooks: ?seed=, ready flag | ✅ `?seed=`, `window.__tlc.ready()` (debug); add `window.__metrics` when there are mechanics |
| maps | Tiled (JSON) from S1 — not installed yet; maps can start as JSON/code |

## Conclusions
- The environment is complete for 2D web. No editor MCP exists for Phaser; the browser is the editor and Playwright MCP is the agent's eyes.
