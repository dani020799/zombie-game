# Technology — The Last Cure

<!-- Phase 3 (references/stack.md). -->
ENGINE: web
ENGINE VERSION: Phaser 3.90.0 + Vite 8 + TypeScript 5.9
DIMENSION: 2D
LANGUAGE: TypeScript
PLATFORMS: browser (desktop Chrome/Firefox/Edge first; itch.io as the likely release target)

## Decision
- context: a 2D top-down action game with pixel art, Hebrew RTL UI, for the browser; automated QA by Codex through Playwright.
- options: Phaser 3 — mature, huge docs base, an RTL Text option, the user named it / con: older WebGL renderer. Phaser 4 — new renderer / con: younger, fewer examples. Godot web export — a strong editor / con: heavy web build, the user chose a browser game with Phaser.
- choice and why: Phaser 3.90 (the user's choice, 2026-12-10). The last 3.x line, the most material available for the agent.
- consequences: assets are pixel sprites and Tiled maps; boss duels are a separate Phaser scene; saves in localStorage plus export.

## Budgets
60 fps on a mid-range laptop with 40 enemies and blood decals on screen; JS bundle < 2 MB gzip-free over Phaser; first load < 5 s.

## Project structure
src/core (rng, clock, config, session) · src/scenes · src/systems · src/entities · src/data (json balance) · src/i18n (he/en) · src/ui · src/debug · public/assets · tests/unit · tests/e2e
