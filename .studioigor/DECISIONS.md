# Decisions

One line = one decision. `by`: user — the user decided; agent — the agent decided on its own
(the user chose "you decide" or the question wasn't worth their time). A cancelled
decision is not deleted: a new line says "replaces #N".

| # | date | phase | decision | options | by | why |
|---|---|---|---|---|---|---|
| 1 | 2026-12-10 | 1 | existing game: studioigor pipeline adopted on top of PLAN.md v3.3; PLAN.md stays the design doc, .studioigor holds gates | — | user | user chose option (b), full pipeline, 2026-12-10 |
| 2 | 2026-12-10 | 1 | platform: browser; engine: Phaser 3.90 + Vite + TypeScript, 2D; Hebrew RTL | — | user | user answers in the planning round (PLAN.md §1) |
| 3 | 2026-12-10 | 1 | signature hook: H2 'abandoned neighbours return as named zombies' → M18; H1, H3, H4 rejected | H1 infection as power; H2 abandoned neighbours; H3 glitching System; H4 noise as a weapon | user | game-designer hooks multiSelect |
| 4 | 2026-12-10 | 1 | pitch card and pillars approved | — | user | pitch question: Approve |
| 5 | 2026-12-10 | 1 | S0 approved; merge S0 into main; user saw the game running at localhost:5173 | — | user | S0 sign-off question: Approve |
| 6 | 2026-12-10 | 2 | style locked: 'Bloody 16-bit moshav' — blood-16bit base + dense hand-made moshav detail by day + warm lamp pools at night; CRT and generated concepts rejected | — | agent | user liked blood-16bit, lit rooms, moshav refs; answered 'chose yourself' on locking the mix |
| 7 | 2026-12-10 | 2 | camera: 3/4 top-down (oblique) | 3/4 top-down; straight overhead | user | camera question |
| 8 | 2026-12-10 | 5 | asset strategy: own script-drawn pixel art (tools/pixelart, ART_BIBLE palette) for all visuals; procedural SFX (ZzFX); packs only after a style test; no AI-generated sprites | — | user | assets question: Approve |
| 9 | 2026-12-10 | 5 | music: free CC0/CC-BY tracks (OpenGameArt, incompetech), credits in the license registry | — | user | music question |
| 10 | 2026-12-10 | 5 | look-dev approved: day v2 (2x zoom, moshav street/yard, ground detail, shadows) + night v3 (purple-blue ambient, small warm glows) | — | user | look-dev question: Approve, after the 'too empty/flat' gauntlet (6 rounds) |
| 11 | 2026-12-10 | 6 | core combat design: D1 'Flow combo' (3-hit chain + heavy, roll-cancel, dodge-attack); D2 rejected, D3 deferred as a twist | — | user | combat design question |
| 12 | 2026-12-10 | 6 | M01-M03 locked: combat feel approved in PT-01 | — | user | playtest: Yes, want more |
| 13 | 2026-12-10 | 6 | combat animation pass (Adam walk/roll/swings/heavy/hurt/death; walker walk/wind-up/lunge/stagger/death; dust, blood spray) deferred to phase 9 polish; go straight to M04 guns | now before M04 (Claude + Codex recommended); at polish | user | user: 'lets do animations at the polish stage now go straight to guns' |
| 14 | 2026-12-10 | 6 | guns design: D4 'Panic button' (strong, very scarce, loud; noise pulls walkers); D5 rejected, D6 deferred as a twist | — | user | M04 design question |
| 15 | 2026-12-10 | 6 | survival design: D7 'Light pressure'; D8 rejected; D9 rarity perks deferred to M06 | — | user | M05 design question |
| 16 | 2026-12-10 | 6 | System design: D10 'Classic System'; D11 rejected (later candidate), D12 rejected | — | user | M06 design question |
| 17 | 2026-12-10 | 6 | ability keys Q/E/R/F; search moves E→G; gym restart R→Backspace; K opens the System window | 1234; QFGT; QERF (move search) | user | M06 key question |
