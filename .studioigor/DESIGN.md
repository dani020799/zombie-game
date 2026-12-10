# Design — The Last Cure

A living document. Changes after playtests — with a line in "Changelog".

## Mechanics
<!-- Statuses: idea → spec → gym → playtest → locked, or cut. tier: mvp — needed
for the vertical slice; full — later. Before a mechanic — research research/mech-<id>.md. -->
| id | mechanic | tier | pillar | status | scene | notes |
|---|---|---|---|---|---|---|
| M01 | movement + dodge-roll (i-frames) | mvp | Fast and lethal combat | locked | combat_gym | S1 |
| M02 | melee: 3-hit combo + heavy attack, blood | mvp | Fast and lethal combat | locked | combat_gym | S1 |
| M03 | Walker AI: wander/chase/attack with telegraph | mvp | Fast and lethal combat | locked | combat_gym | S1 |
| M04 | firearms + ammo + noise that attracts | mvp | Fast and lethal combat | locked | combat_gym (guns) | S2 |
| M05 | survival needs + loot + inventory + rarity | mvp | Preparation decides the night | idea | gym/loot | S2 |
| M06 | System: XP, levels, stats, 4 abilities + cooldowns + Energy | mvp | Earned strength | idea | gym/system | S3 |
| M07 | mandatory daily mission + escalating consequences | mvp | Earned strength | idea | gym/system | S3 |
| M08 | prologue: kitchen, 90-min countdown, prep choices | mvp | Preparation decides the night | idea | prologue | S4 |
| M09 | first-night defense (barricades, 3 waves) | mvp | Preparation decides the night | idea | prologue | S4 |
| M10 | 1-on-1 boss duel arena (side-view) | full | Fast and lethal combat | idea | gym/duel | S6 |
| M11 | saves: bed + safe rooms, 5 slots, death penalty | full | Choices with a price | idea | — | S5 |
| M12 | day/night 2 min/h, day counter, World Clock | full | Preparation decides the night | idea | — | S5 |
| M13 | basic base building + farming | full | Preparation decides the night | idea | — | S5 |
| M14 | half-zombies with abilities + infected types | full | Fast and lethal combat | idea | — | S6 |
| M15 | survivors: fighters/limited, bonds 0–5 | full | Choices with a price | idea | — | S7 |
| M16 | open regions, ranks F–S, fast travel | full | Earned strength | idea | — | S7 |
| M17 | story threads + 6 endings | full | Choices with a price | idea | — | S8 |
| M18 | abandoned neighbours return as named zombies (hook H2) | mvp | Choices with a price | idea | prologue | S4 (first night) |

## Game designer ideas
<!-- references/gamedesigner.md. Statuses: proposed → approved → M## | rejected (why) | deferred.
Do not propose rejected ideas again. Do not implement unapproved ones. -->
| id | idea | why it's fun | cost S/M/L | point (phase) | status |
|---|---|---|---|---|---|
| H1 | Infection as power: high Infection % gives half-zombie powers but brings Adam closer to turning | a risky power-vs-survival bargain | M | 1 | rejected (user, 2026-12-10) |
| H2 | Abandoned neighbours return as named zombies with their traits and items | prologue choices haunt you, stories to retell | S | 1 | approved → M18 |
| H3 | Glitching System: corrupted quests with big rewards, clues to the mystery | risky gambles, a living mystery | M | 1 | rejected (user, 2026-12-10) |
| D1 | Combat design A "Flow combo": 3-hit light chain + heavy, roll cancels recovery, dodge-attack | fast, fluid, readable | M | 6 | approved → M01–M03 |
| D2 | Combat design B "Commit & punish": stamina swings, perfect-dodge slow-mo | tense, deliberate | M | 6 | rejected (user chose D1) — keep perfect-dodge as a possible twist |
| D3 | Combat design C "Blood momentum": clean hits build a speed meter and a finisher | a snowballing frenzy | M | 6 | deferred — candidate twist after the playtest |
| D4 | Guns design A "Panic button": strong but very scarce guns; every shot pulls walkers from far away | the tension of "I fired... now they're all coming" | M | 6 | approved → M04 |
| D5 | Guns design B "Loud & tactical": thrown bottles, aim steadying | crowd control | M | 6 | rejected (user chose D4) |
| D6 | Guns design C "Gun-melee hybrid": a point-blank execution at the end of the combo | brutal style | M | 6 | deferred — candidate twist |
| H4 | Noise as a weapon: visible sound waves, lure hordes with bottles and car alarms | smart play instead of fighting everything | M | 1 | rejected (user, 2026-12-10) |

## Content
<!-- phase 8 (references/production.md): one line per unit. Statuses: sketch → blockout → art → final. -->
| id | new | signature moment | difficulty 1–10 | axes of difference from the neighbor | story beat | status |
|---|---|---|---|---|---|---|

## Progression and meta
- levels: XP mainly from missions; +5 points per level; Job Trials at 10/20/30 → classes; ranks F–S (PLAN.md §6)

## Economy
<!-- resource: sources → sinks, rate (a guess is fine) -->
- ammo: loot (rare) → shooting; food/water: loot, garden, water tank → hunger/thirst; materials: loot → barricades/repairs; weapon durability → repair/replace

## Difficulty
- philosophy: hard but fair; danger by rank, preparation is rewarded; always a way to recover (PLAN.md §6.2, §8)
- axes: rank of region/enemy, World Clock (day), night, daily-failure streak

## Mechanic specs
<!-- ### M01 — Name
what · why (pillar) · controls · rules · parameters (in data files) ·
acceptance criteria · "feel" (targets) · research: research/mech-M01.md -->

### M01 — Movement + dodge-roll (design D1 "Flow combo")
- hypothesis: if rolling through an attack at the last moment is reliable and cheap, the player plays aggressively and rolls through walker lunges on purpose; visible as rolling toward an enemy rather than away.
- pillar: Fast and lethal combat · controls: WASD move (8-way, diagonals normalised), mouse aim, Space roll (physical key codes).
- rules (60 Hz ticks): roll 19 ticks / 56 px in the move direction (toward the aim if standing still); i-frames ticks 3–15; cooldown 9; 20 stamina paid on tick 0; a denied roll costs nothing (event rollDenied).
- parameters: src/data/tuning/combat.json → player, roll.
- feel: input → movement ≤2 ticks; reaches full speed in 7 ticks, stops in 5; roll entry: squash + dust on tick 0; anti-reference: "ice".
- acceptance: rolling through a walker lunge on ticks 3–15 takes no damage; ticks 0–2 or 16–18 take it; 3 rolls in a row drain to 40 stamina; the user to "is it fun?": yes.
- research: research/mech-M01.md

### M02 — Melee combo + heavy + blood
- hypothesis: if every hit has hit-stop, a flash, knockback and blood that stays, clearing a wave feels powerful; visible as the user re-spawning waves without being asked.
- pillar: Fast and lethal combat · controls: left mouse = light (chain 1-2-3), right mouse = heavy; roll + attack within the dodge-cancel window = dodge-attack (light 1 with +20 px lunge).
- rules: light 1–2 5/3/10 ticks, light 3 7/4/16, heavy 16/5/24 (15 stamina); an attack press in any phase is buffered for 18 ticks and consumed on the first tick after recovery; roll-cancel from recovery tick 4; each target is hit at most once per swing; simultaneous hits → hit-stop = max (3/5/7 ticks), freezing everything including the buffer.
- parameters: combat.json → attacks, combo.
- feel: hit-stop as above; a 2-tick white flash; knockback 40/40/120/160 px/s; camera shake only on light 3 and heavy (100 ms, decaying); a blood decal on every hit, a big splat and a corpse on a kill.
- acceptance: a light chain kills a walker (30 HP) in 3 hits; a heavy plus one light kills; never a double hit per swing; the user: "is it fun?" yes.
- research: research/mech-M02.md

### M03 — Walker AI
- hypothesis: if walkers telegraph clearly and punish greed, one walker is easy, three need rolling, and eight force retreat and positioning; visible as the user rolling during telegraphs.
- pillar: Fast and lethal combat · rank F.
- rules: wander 34 px/s → notice (≤110 px, 18-tick pause) → chase 48 px/s → within 18 px: telegraph 27 ticks (red flash, hop back) → heading locks on the last telegraph tick → lunge 7 ticks at 120 px/s, at most 1 damage event (12) → recover 36 ticks (the punish window) → chase; a hit interrupts with a 15-tick stagger; HP 30; soft separation between walkers.
- parameters: combat.json → walker.
- acceptance: a lateral roll during the telegraph always avoids the lunge; 8 walkers don't stack into one blob; the user: "is it fun?" yes.
- research: research/mech-M03.md

### M04 — Firearms + ammo + noise (design D4 "Panic button")
- hypothesis: if a gun saves you in a panic but every shot calls the neighbourhood, the player saves bullets and shoots only when cornered; visible as the user switching back to melee after shooting and reacting to the incoming walkers.
- pillar: Fast and lethal combat + Preparation decides the night · controls: X draw/holster the gun (10-tick draw), C swap pistol↔shotgun, in gun mode LMB fire, RMB reload (auto-reload on an empty click), Space roll (cancels a reload).
- rules (60 Hz ticks): pistol: hitscan, first walker hit, 22 dmg, cooldown 14, mag 8, reload 60, spread ±3° (seeded), range 220, noise 260. Shotgun: 6 pellets ±15°, 8 dmg each, range 110, cooldown 40, mag 2, reload 45 per shell (interruptible by firing when ≥1 shell is loaded, or by rolling), knockback 160, noise 380. Move speed ×0.75 in gun mode. No firing during a roll or a melee attack, and no gun input buffer.
- noise: each shot emits {pos, radius}; walkers in wander/notice/chase/investigate within the radius → chase if Adam is within their notice radius, otherwise investigate (walk to the noise point at chase speed; on arrival → wander). Walkers in telegraph/lunge/recover/stagger/dead ignore it. Shown as an expanding ring plus walkers turning.
- parameters: src/data/tuning/combat.json → guns, noise.
- feel: muzzle flash 2 ticks, a 1-tick tracer, a recoil kick of 2 px, a casing decal; hit-stop 2 on a pistol hit, 4 on a shotgun hit; camera shake on the shotgun.
- acceptance: the pistol kills a walker in 2 hits; 1 shotgun blast at ≤40 px kills; a shot draws walkers from outside their notice range; the user: "is it fun?" yes.
- edge rules (agreed with QA): tick order 1 transitions (roll > X > C, cancel reload) → 2 timers (draw, both cooldowns, reload; completion transfers rounds) → 3 reload press → 4 fire; a cancel on the completion tick wins; the first ready tick accepts a shot; per-weapon mag/reserve/cooldown, cooldowns count while holstered; presses during draw/swap discarded; rays from the collision centre, stopped by range/obstacles/walls; a blocked shot still uses ammo and makes noise; shotgun pellets on the pre-shot state, damage summed, one knockback and one hit event per walker; noise audible at dist ≤ radius, the target is the latest shot, investigate → chase when Adam is within notice; an investigating walker with <0.2 px progress for 45 ticks gives up → wander (QA M04-02); an X/C transition consumes the tick's attack/fire presses (M04-01); a ray hits only targets strictly closer than the block (M04-03); dryFire/reload clicks make no noise.
- research: research/mech-M04.md

## Changelog
| date | what | why |
|---|---|---|
| 2026-12-10 | M04 locked after PT-02 | the user: "Yes, want more" |
| 2026-12-10 | M01–M03 locked after PT-01 | the user: "Yes, want more" |
| 2026-12-10 | M01–M03 spec'd on design D1 "Flow combo" | the user chose D1 out of 3 designs |
