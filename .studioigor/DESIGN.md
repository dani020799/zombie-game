# Design — The Last Cure

A living document. Changes after playtests — with a line in "Changelog".

## Mechanics
<!-- Statuses: idea → spec → gym → playtest → locked, or cut. tier: mvp — needed
for the vertical slice; full — later. Before a mechanic — research research/mech-<id>.md. -->
| id | mechanic | tier | pillar | status | scene | notes |
|---|---|---|---|---|---|---|
| M01 | movement + dodge-roll (i-frames) | mvp | Fast and lethal combat | idea | gym/combat | S1 |
| M02 | melee: 3-hit combo + heavy attack, blood | mvp | Fast and lethal combat | idea | gym/combat | S1 |
| M03 | Walker AI: wander/chase/attack with telegraph | mvp | Fast and lethal combat | idea | gym/combat | S1 |
| M04 | firearms + ammo + noise that attracts | mvp | Fast and lethal combat | idea | gym/guns | S2 |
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

## Changelog
| date | what | why |
|---|---|---|
