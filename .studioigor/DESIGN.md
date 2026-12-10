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
| M05 | survival needs + loot + inventory + rarity | mvp | Preparation decides the night | locked | survival_gym | S2 |
| M06 | System: XP, levels, stats, 4 abilities + cooldowns + Energy | mvp | Earned strength | spec | system_gym | S3 |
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
| D7 | Survival design A "Light pressure": slow hunger/thirst, <30% penalties, infection from hits, quick searches, 12 slots, rarity colours | preparation without chores | M | 6 | approved → M05 |
| D8 | Survival design B "Harsh survival": fast drain, spoilage, loud searches, 8 slots | every trip a gamble | M | 6 | rejected (user chose D7) |
| D9 | Survival design C "Loot-first": strong rarity perks, System comments on finds | the jackpot feeling | M | 6 | deferred — rarity perks return with M06 (System) |
| D10 | System design A "Classic System": small kill XP, level-up freeze + blue window, 5 points per level, abilities unlocked at levels 2–5 | earned strength, the System fantasy | M | 6 | approved → M06 |
| D11 | System design B "Pick your power": choose 1 of 3 random abilities per level | build variety | L | 6 | rejected (user chose D10) — candidate for later levels |
| D12 | System design C "Stats only for now" | a smaller step | S | 6 | rejected (user chose D10) |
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

### M05 — Survival needs + loot + inventory + rarity (design D7 "Light pressure")
- hypothesis: if needs drain slowly with clear thresholds and every container is a quick, readable pick-up, the player plans short loot runs and feels "prepared" rather than nagged; visible as the user choosing which house to search and keeping bars above 30% without being told.
- pillar: Preparation decides the night · anti-pillar: not a deep crafting sim.
- controls: hold G near a container (≤14 px) to search (moved from E on 2026-12-10, the user's key choice for M06); I opens the inventory (pauses the game clock), click an item to use or equip; the HUD shows HP, stamina, hunger, thirst and infection %.
- needs (rates per in-game hour; 1 h = 7200 gameplay ticks; the gym has a needs-time multiplier for QA): hunger −4.17/h (100→0 in 24 h), thirst −8.33/h (12 h); either <30 → walk speed ×0.9 and stamina regen ×0.5 (not stacking); a need at 0 → −1 HP per in-game minute (120 ticks) per need.
- infection %: each walker damage event infects with chance 0.5 (seeded fork 'infection') → +12; while 0 < infection < 100, +0.5/h; antibiotics −40 (min 0); ≥100 → death (playerDead, cause "turned").
- search: hold E for 40 ticks; it emits noise 60 px once on the first tick; interrupted (progress reset) by releasing E, moving out of range, a roll, an attack, a shot or taking damage; on completion the container rolls its loot once (seeded by container id) and items go into the inventory while there is space; leftovers stay in the container.
- inventory: 12 slots; food and water stack to 5, medicine to 3; ammo goes straight into that gun's reserve; melee weapons have a rarity (white 60 / green 25 / blue 10 / purple 4 / gold 1 weights), a damage ×1/1.1/1.2/1.35/1.5 and durability 60/75/90/110/150 (−1 per melee hit, at 0 it breaks → fists ×0.5 damage); rarity perks are deferred to M06.
- items (src/data/items.json): bread +30 hunger, canned food +45, orange +15 hunger +10 thirst, water bottle +40 thirst, bandage +25 HP, antibiotics −40 infection, pistol ammo 6, shells 2, hoe / machete / axe.
- acceptance: from full, hunger hits 30 after about 16.8 in-game h and thirst after 8.4 h; a search completes in exactly 40 held ticks; each container's loot is the same for the same seed; the inventory never exceeds 12 slots; the user: "is it fun?" yes.
- edge rules (agreed with QA): the inventory pauses the whole simulation (use/equip allowed; resume at the same tick, no replayed input); search fills partial stacks, then free slots, the exact remainder stays; ammo goes to reserve even with a full bag; loot rolls once on first completion, a reopen takes leftovers; an interruption on tick 40 cancels before commit; E must be released and re-held after an interruption or completion; nearest container, ties → lower id; same-tick order combat → infection → needs damage; one terminal playerDead {cause combat|starve|turned}; an item is consumed only if it changes a stat (else itemUseDenied 'full'); the breaking swing keeps its multiplier, durability −1 per landed melee hit, one weaponBroke, fists next swing; misses and gun hits cost no durability.
- research: research/mech-M05.md

### M06 — The System: XP, levels, stats, abilities (design D10 "Classic System")
- hypothesis: if each level-up is a visible moment (freeze, the blue window, choosing points) and each ability changes how a fight plays, the player chases the next level and uses abilities on purpose; visible as the user spending points without a hint and opening fights with an ability.
- pillar: Earned strength · keys (the user's choice): abilities **Q E R F**; search moves to **G**; gym restart moves to **Backspace**; **K** opens the System window.
- XP: walker kill 5 XP (quests give most XP, M07); next level needs floor(100 × L^1.5) (L1→2 100, →3 282, →4 519, →5 800).
- level-up: a 36-tick freeze, then the System window opens (pauses like the inventory) with +5 points; it can be closed with points unspent (K reopens). Points are spent one at a time; there is no undo once the window closes.
- stats (start 5 each; effects per point above 5): STR melee damage +4%; AGI walk speed +2%; VIT max HP +6; STA max stamina +5 and regen +4%; PER crit chance +3% (crit ×1.5, melee and guns, seeded 'crit'); INT ability cooldowns −3% (floor ×0.5).
- System Energy: max 100, regen 1.5/s (0.025/tick), +4 per kill, starts full.
- abilities (unlocked at levels 2/3/4/5 into Q/E/R/F; cooldowns are gameplay ticks from activation, × the INT factor):
  - Q Shadow Dash: 96 px over 10 ticks, i-frames on all 10, 25 energy, cd 360; allowed when free or in attack recovery like a roll.
  - E Rage: 480 ticks, melee ×1.4 and damage taken ×1.2, 40 energy, cd 1500.
  - R Blood Harvest: 300 ticks, each kill heals 8 HP, 30 energy, cd 1200.
  - F Ground Slam: 12-tick wind-up (Adam can't act), then 8 damage + a 60-tick stun to walkers within 60 px, 45 energy, cd 1080.
- HUD: 4 slots bottom-left with a radial cooldown sweep and a lock icon before unlock; an energy bar; an XP bar and the level.
- parameters: src/data/tuning/system.json.
- acceptance: 20 walker kills reach level 2; points visibly change Adam (e.g. +VIT raises the HP bar max); each ability works and shows its cooldown; the user: "is it fun?" yes.
- research: research/mech-M06.md

## Changelog
| date | what | why |
|---|---|---|
| 2026-12-10 | M05 locked after PT-03 | the user: "Yes, want more" |
| 2026-12-10 | M04 locked after PT-02 | the user: "Yes, want more" |
| 2026-12-10 | M01–M03 locked after PT-01 | the user: "Yes, want more" |
| 2026-12-10 | M01–M03 spec'd on design D1 "Flow combo" | the user chose D1 out of 3 designs |
