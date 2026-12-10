# THE LAST CURE — Progress Tracker

> Shared status board for all agents. **Read this first** before starting work.
> The design and stage definitions are in [PLAN.md](PLAN.md). QA reports go in `docs/qa/reports/`.
> **Who edits**: Claude updates this file (the user's rule: only Claude writes plan files). Codex reports results in the room, and Claude records them here.

**Last updated**: 2026-12-10 · **Plan version**: v3.3 · **Current stage**: S0 (🧪 in QA by Codex)

## Status legend
`⬜ Not started` · `👀 Reviewed (by Codex, not yet approved by user)` · `⏳ Awaiting user approval` · `🔨 In progress` · `🧪 In QA (Codex)` · `🔧 Fixing` · `✅ Approved by user` · `⛔ Blocked`

## Stage overview

| Stage | Name | Status | Commit | QA report | Notes |
|---|---|---|---|---|---|
| — | Planning | ✅ | — | — | Plan v3.3 approved by the user 2026-12-10 |
| S0 | Setup | 🧪 In QA (retest) | `2862fe3` + fixes (branch `stage-0-setup`, see log) | [S0.md](docs/qa/reports/S0.md): Fail → fixes for S0-01, S0-02 | waiting for the Codex retest |
| S1 | Core combat | ⬜ | | | |
| S2 | Survival + loot | ⬜ | | | |
| S3 | The System | ⬜ | | | |
| S4 | Prologue + first night | ⬜ | | | |
| 🎯 | Milestone 1 (S0–S4) | ⬜ | | | user playtest |
| S5 | Time, saves, base | ⬜ | | | |
| S6 | Combat depth + bosses | ⬜ | | | |
| S7 | Sandbox world + survivors | ⬜ | | | |
| S8 | Threads, bosses, endings | ⬜ | | | |
| S9 | Polish | ⬜ | | | |
| S10 | Release | ⬜ | | | |

## Current stage: S0 — Setup (task checklist)

- [x] Vite + TypeScript + Phaser 3.90 project (`npm install` / `npm run dev` / `npm run build`)
- [x] ESLint + Prettier
- [x] Vitest unit tests (RNG, clock, i18n: 17 tests)
- [x] Playwright smoke tests (boot, RTL + font, seed reproducibility, clock control, debug panel, no debug API in a normal build: 5 tests)
- [x] Seeded RNG module (`src/core/rng.ts`, with fork per subsystem)
- [x] Controllable game clock (`src/core/clock.ts`: pause reasons, ×1/×10/×60, jump, new-day events, prologue and first-night rates)
- [x] Debug overlay (Backquote) + `window.__tlc` console API
- [x] Hebrew i18n (`src/i18n/he.json`), RTL text helper (`src/ui/text.ts`), GNU Unifont subset: rendering verified, license recorded
- [x] Mixed-direction test strings (Hebrew + numbers + key prompts) in the S0 test scene
- [x] README with run, test and QA commands
- [x] Post `STAGE 0 READY` in the room

## Next: S1 — Core combat
Movement, camera, tilemap, collisions, dodge-roll with i-frames, 3-hit melee combo, heavy attack, Walker AI, HP, death → restart, blood splatter. Starts after S0 is ✅.

## Open issues / bugs

| ID | Stage | Severity | Summary | Status |
|---|---|---|---|---|
| S0-01 | S0 | P2 | README said Node 20+, but the toolchain needs 22.13+/24 | fixed: engines field, .nvmrc 24, README — retest |
| S0-02 | S0 | P3 | production scene showed the Backquote debug hint | fixed: hint only when debug is enabled; e2e checks it — retest |

## Deferred items (noted for later stages)
- S3: the clock's new-day event fires at 00:00, but daily missions roll over at **dawn**. The mission engine must use a dawn boundary, including time jumps across it (from Codex's S0 report).
- S4: tune `prologueRealMinutes` (12) and `firstNightRealMinutes` (10) after playtest.
- S3/S5: test the 3+ failure tier with no lockable ability; check the stat floor and infected cap.

## Log
- 2026-12-10 — Plan v1 → v3.3 written with the user and Codex. Skills from studioigor installed. Roles set: Claude is the developer, Codex is QA; message order is Claude first, then Codex (round-robin).
- 2026-12-10 — Codex confirmed PROGRESS.md works for QA. Planning marked 👀 Reviewed; S0 marked ⏳ awaiting user approval. At each handoff, the Commit and QA report columns will point to the exact revision and report.
- 2026-12-10 — User approved the plan. S0 built: all checks pass (typecheck, lint, 17 unit, build, 5 e2e). Handed to Codex for QA.
- 2026-12-10 — Codex S0 QA: Fail on the documented Node range (S0-01, P2) and a production debug hint (S0-02, P3); all other gates passed. Both fixed, sent for retest.
