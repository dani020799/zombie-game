# THE LAST CURE — Progress Tracker

> Shared status board for all agents. **Read this first** before starting work.
> The design and stage definitions are in [PLAN.md](PLAN.md). QA reports go in `docs/qa/reports/`.
> **Who edits**: Claude updates this file (the user's rule: only Claude writes plan files). Codex reports results in the room, and Claude records them here.

**Last updated**: 2026-12-10 · **Plan version**: v3.3 · **Current stage**: studioigor phase 6 — Mechanics; M01–M05 ✅ (S1, S2 done); next: M06 the System · **Pipeline**: studioigor (branch `studioigor`, state in `.studioigor/`)

## Status legend
`⬜ Not started` · `👀 Reviewed (by Codex, not yet approved by user)` · `⏳ Awaiting user approval` · `🔨 In progress` · `🧪 In QA (Codex)` · `🔧 Fixing` · `✅ Approved by user` · `⛔ Blocked`

## Restore points (git tags)
Every finished stage gets a commit and an annotated tag, so we can always go back.
| tag | what | how to go back |
|---|---|---|
| `stage/S0-setup` | S0 project setup (approved, QA pass) | `git switch -c restore-S0 stage/S0-setup` |
| `stage/phase5-lookdev` (+ `lookdev-v1`) | style locked + look-dev approved | `git switch -c restore-lookdev stage/phase5-lookdev` |
| `stage/S1-combat` (+ `mech/M01..M03`) | combat gym: feel approved, QA pass | `git switch -c restore-S1 stage/S1-combat` |
| `stage/M04-guns` (+ `mech/M04`) | guns + noise: feel approved, QA pass | `git switch -c restore-M04 stage/M04-guns` |
| `stage/S2-survival` (+ `mech/M05`) | S2 done: guns + survival/loot, QA pass | `git switch -c restore-S2 stage/S2-survival` |

List all: `git tag -n`. Going back creates a new branch from the tag; nothing is deleted.

## Pipeline
From 2026-12-10 the game is built with the **studioigor** pipeline (the user's choice). PLAN.md stays the design document; `.studioigor/` holds the phase gates (`python3 ~/.claude/skills/studioigor/scripts/studio.py status`). Each mechanic is built in a **gym**, a separate test scene with tuning sliders, and the user plays it before it is locked. Codex QAs each gym and stage as before.

| studioigor phase | Our stages | Status |
|---|---|---|
| 1 Idea | Planning | ✅ pitch approved; hook H2 "abandoned neighbours return" → M18 |
| 2 Style | — (new) | ✅ "Bloody 16-bit moshav", 3/4 camera (.studioigor/ART_BIBLE.md) |
| 3 Platform/engine | Planning | decided by the user (browser, Phaser 3.90) |
| 4 Environment | S0 | ✅ verified, S0 approved |
| 5 Assets & look-dev | — (new) | ✅ script-drawn pixel art (`npm run art`), look-dev approved (`?scene=lookdev`, N = night) |
| 6 Mechanics (gyms) | S1–S3, S5–S7 | M01–M17 in .studioigor/DESIGN.md |
| 7 Vertical slice | S4 (Milestone 1) | |
| 8 Content | S8 | |
| 9 Polish | S9 | |
| 10 Release | S10 | |

## Stage overview

| Stage | Name | Status | Commit | QA report | Notes |
|---|---|---|---|---|---|
| — | Planning | ✅ | — | — | Plan v3.3 approved by the user 2026-12-10 |
| S0 | Setup | ✅ | `f96fbd0` | [S0.md](docs/qa/reports/S0.md): **Pass** on retest | QA passed 2026-12-10 |
| S1 | Core combat | ✅ Feel locked by the user (PT-01); Codex QA **Pass** at 66b3753 | `66b3753` (tag `stage/S1-combat`) | [M01-M03.md](docs/qa/reports/M01-M03.md): Fail at c4db723 → **Pass** at 66b3753 | `?scene=combat_gym`; M01–M03 on design D1 "Flow combo" |
| S2 | Survival + loot (+ M04 guns) | ✅ M04 + M05: feel approved (PT-02, PT-03), Codex QA Pass | M04 `23cee07`, M05 `916fc04` (tag `stage/S2-survival`) | [M04.md](docs/qa/reports/M04.md) Pass at 23cee07 · [M05.md](docs/qa/reports/M05.md): Fail at ecf3ea2 → **Pass** at 916fc04 | `?scene=combat_gym` (guns), `?scene=survival_gym` |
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
| S0-01 | S0 | P2 | README said Node 20+, but the toolchain needs 22.13+/24 | fixed in f96fbd0 — ✅ closed by Codex retest |
| M02-01 | S1 | P1 | hit-stop aged the combo buffer and dropped presses during the freeze | fixed: buffer on a gameplay clock (simTick), presses during hit-stop buffered in 66b3753 — ✅ closed by Codex retest |
| M01-01 | S1 | P2 | roll cooldown blocked 8 ticks instead of 9 | fixed: the cooldown starts counting the tick after the roll in 66b3753 — ✅ closed by Codex retest |
| M03-01 | S1 | P2 | lunge damage on the entry tick, missed on the last movement tick | fixed: damage only on ticks where the lunge moved in 66b3753 — ✅ closed by Codex retest |
| M03-02 | S1 | P2 | separation pushed walkers through the arena wall | fixed: collision re-applied after separation in 66b3753 — ✅ closed by Codex retest |
| M05-01 | S2 | P2 | one E release didn't rearm search | fixed: a release that cancels also rearms in 238e18f — ✅ closed by Codex retest |
| M05-02 | S2 | P2 | an emptied container masked a nearby one | fixed: exhausted containers aren't searchable in 238e18f — ✅ closed by Codex retest |
| M05-03 | S2 | P2 | search could start while firing or in hit-stop | fixed: starts only on a gameplay tick with no action/damage in 238e18f — ✅ closed by Codex retest |
| M05-04 | S2 | P2 | breaking a weapon changed damage mid-swing | fixed: the multiplier is captured at swing start in 238e18f — ✅ closed by Codex retest |
| M05-05 | S2 | P2 | gym shortcuts worked with the inventory open | fixed: input blocked while the inventory is open (I still closes), incl. 6/7/8 in 916fc04 — ✅ closed by Codex retest |
| M05-06 | S2 | P2 | the inventory rebuilt buttons and lost focus | fixed: rebuild only when contents change in 238e18f — ✅ closed by Codex retest |
| M05-07 | S2 | P3 | ×600 overcounted starvation at the zero crossing | fixed: only time at zero counts in 238e18f — ✅ closed by Codex retest |
| M05-08 | S2 | P3 | reset(seed) didn't reach survival loot | fixed: survival uses the reset seed in 238e18f — ✅ closed by Codex retest |
| M04-01 | S2 | P2 | X + LMB on one tick holstered and started a melee swing | fixed: a transition consumes the tick's attack/fire presses in 23cee07 — ✅ closed by Codex retest |
| M04-02 | S2 | P2 | an investigating walker could stay stuck on a crate forever | fixed: 45-tick stuck fallback → wander; a later shot redirects in 23cee07 — ✅ closed by Codex retest |
| M04-03 | S2 | P3 | a zero-length blocked shot damaged an overlapping walker | fixed: hit only strictly closer than the block in 23cee07 — ✅ closed by Codex retest |
| S0-02 | S0 | P3 | production scene showed the Backquote debug hint | fixed in f96fbd0 — ✅ closed by Codex retest |

## Deferred items (noted for later stages)
- S9 polish: the combat animation pass (Adam and walker poses, FX); the user's decision is to do it at polish, not before guns. Spec and QA criteria in .studioigor/BACKLOG.md.
- Roll presses during hit-stop are ignored (approved). If playtests show missed dodges, test roll buffering as a separate feel change, consumed only if the roll is legal when the freeze ends (Codex).
- S3: the clock's new-day event fires at 00:00, but daily missions roll over at **dawn**. The mission engine must use a dawn boundary, including time jumps across it (from Codex's S0 report).
- S4: tune `prologueRealMinutes` (12) and `firstNightRealMinutes` (10) after playtest.
- S3/S5: test the 3+ failure tier with no lockable ability; check the stat floor and infected cap.

## Log
- 2026-12-10 — Plan v1 → v3.3 written with the user and Codex. Skills from studioigor installed. Roles set: Claude is the developer, Codex is QA; message order is Claude first, then Codex (round-robin).
- 2026-12-10 — Codex confirmed PROGRESS.md works for QA. Planning marked 👀 Reviewed; S0 marked ⏳ awaiting user approval. At each handoff, the Commit and QA report columns will point to the exact revision and report.
- 2026-12-10 — User approved the plan. S0 built: all checks pass (typecheck, lint, 17 unit, build, 5 e2e). Handed to Codex for QA.
- 2026-12-10 — Codex S0 QA: Fail on the documented Node range (S0-01, P2) and a production debug hint (S0-02, P3); all other gates passed. Both fixed, sent for retest.
- 2026-12-10 — Codex S0 retest: **Pass** at f96fbd0 (S0-01, S0-02 closed). The user chose the full studioigor pipeline; `.studioigor/` initialised on branch `studioigor`, filled from PLAN.md, environment verified.
- 2026-12-10 — The user approved S0 (merged into main), the pitch card, and signature hook H2 "abandoned neighbours return as named zombies" (new mechanic M18, part of the first night). H1, H3, H4 rejected. Next: phase 2, style board.
- 2026-12-10 — Style locked ("Bloody 16-bit moshav", 3/4 camera). Asset strategy: own script-drawn pixel art, procedural SFX, CC0/CC-BY music. Look-dev v1 rejected as "too empty / flat" → 6 gauntlet rounds (detail and shadows, 2× zoom, moshav yard, side fences, purple night) → approved by the user. Next: the S1 combat gym.
- 2026-12-10 — The user chose combat design D1 "Flow combo". Combat core (deterministic 60 Hz, src/systems/combat) + combat gym (`?scene=combat_gym`, tuning panel on Tab, overlay on O, QA hooks window.__tlc.gym). 29 unit + 6 e2e tests green. Waiting for the user's playtest and Codex QA.
- 2026-12-10 — PT-01: the user played the combat gym, "Yes, want more". M01–M03 locked (tags mech/M01..M03). Codex QA in progress.
- 2026-12-10 — Codex combat QA at c4db723: Fail with 4 findings (M02-01 P1, M01-01, M03-01, M03-02 P2), report docs/qa/reports/M01-M03.md. All fixed with regression tests (34 unit); feel numbers unchanged.
- 2026-12-10 — Codex retest **Pass** at 66b3753: M02-01, M01-01, M03-01, M03-02 closed. M01–M03 done. Next: M04.
- 2026-12-10 — The user asked for a commit at every stage so we can go back: added annotated restore tags (stage/S0-setup, stage/phase5-lookdev, stage/S1-combat) and this table.
- 2026-12-10 — Animations deferred to polish (the user's decision). M04 guns (design D4 "Panic button") built into the combat gym: pistol + shotgun, per-weapon ammo, reload, noise → investigate/chase, edge rules agreed with Codex. 45 unit + 6 e2e tests green.
- 2026-12-10 — PT-02: the user played the guns, "Yes, want more" → M04 locked. Codex M04 QA Fail at 8b480d6 (M04-01, -02 P2; -03 P3), all fixed with regression tests (48 unit).
- 2026-12-10 — Codex M04 retest **Pass** at 23cee07: M04-01..03 closed. Restore tag stage/M04-guns. Next: M05.
- 2026-12-10 — M05 (design D7 "Light pressure"): survival module (needs, infection, search, inventory, rarity, durability) + survival gym (`?scene=survival_gym`, E search, I inventory, 6/7/8 needs time). Edge rules agreed with Codex. 60 unit + 6 e2e green.
- 2026-12-10 — PT-03: the user played the survival gym, "Yes, want more" → M05 locked (tag mech/M05). Waiting for Codex QA.
- 2026-12-10 — Codex M05 QA Fail at ecf3ea2 (6× P2, 2× P3; docs/qa/reports/M05.md). All 8 fixed with regression tests (66 unit + 7 e2e); feel numbers unchanged.
- 2026-12-10 — Codex M05 final retest **Pass** at 916fc04; M05-01..08 closed. S2 done → tag stage/S2-survival. Next: M06 the System.
