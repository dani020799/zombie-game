# Environment — The Last Cure

<!-- Phase 4 (references/environment.md). Commands verified by a real run.
VERIFIED is switched only by `studio.py verify`. CAPTURE writes images to
.studioigor/captures/. -->
VERIFIED: yes

## Installed
| tool | version | why |
|---|---|---|
| Node.js | 24.15.0 (.nvmrc 24; engines ^22.13 \|\| ^24 \|\| >=26) | runtime for Vite/Vitest/ESLint |
| Phaser | 3.90.0 | game engine |
| Vite | 8.4 | dev server + build |
| TypeScript | 5.9 (strict) | language |
| Vitest | 5.1 | unit tests (clock, rng, i18n; later formulas, saves) |
| Playwright + Chromium | 1.65.2 | e2e smoke + frame capture |
| ESLint 10 + typescript-eslint, Prettier | — | lint/format |
| GNU Unifont subset | 18.0.02 | Hebrew pixel font |

## Agent integrations
- Playwright MCP (user scope, @playwright/mcp 0.0.86): a browser for the agent; available from the next session.
- nanobanana MCP (image generation): concept frames for the style board (phase 2).
- gimp MCP: pixel art touch-ups. blender MCP: not needed (2D).
- conversation-hub: room "zombie-game" with Codex (QA).

## Commands
RUN: npm run dev   (http://localhost:5173, debug tools on; ` opens the debug panel)
TEST: npm test && npm run typecheck && npm run lint
BUILD: npm run build   (dist/)
CAPTURE: npm run build >/dev/null && node tools/capture.mjs --dir dist --url "/?debug=1" --seed 1 --wait-for "window.__tlc?.ready()" --selector "#game canvas" --out .studioigor/captures/main --duration 4 --every 1
EDITOR: code .   (Tiled for maps from S1)

## Pitfalls
- Phaser RTL Text adds a hidden canvas per label: select the game canvas with `#game canvas` + first().
- The debug API window.__tlc exists only in dev or with ?debug=1.
- The repo lives on an NTFS drive (ntfs3); file modes are not tracked.
