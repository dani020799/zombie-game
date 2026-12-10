# THE LAST CURE — Game Plan

> Status: **v3.3**. It includes all of the user's answers (2026-12-10) and the Codex QA review. The QA test plan is section 14.
> Progress tracking: [PROGRESS.md](PROGRESS.md) (stage status, done and next tasks).
> Roles: **User** is the game owner and decides design questions. **Claude** is the main developer and owns this file. **Codex** does QA.
> Room order: Claude posts first, then Codex.
> All design questions are decided (section 12).

---

## 1. Fixed decisions

| Topic | Decision |
|---|---|
| Perspective | 2D **top-down**. **Boss fights** switch to a **1-on-1 side-view versus-fighter arena** (see 5.4). |
| Platform | **Browser**, built with **Phaser 3** (TypeScript + Vite) |
| Language | **Hebrew**: all UI, dialogue and text, laid out right-to-left (RTL) |
| Art | **Retro** pixel art: 16×16 tiles scaled ×3, limited palette |
| Tone | **Dark and bloody**: blood splatter, gore, dismemberment in pixel style |
| Protagonist | **Adam (אדם)**, 16, a farmer on a remote *moshav*. He is orphaned in the opening. |
| Combat | **Fast action**: dodge, melee **combos**, guns, System abilities with cooldowns (bottom corner of the screen) |
| Saves | **Bed at base + safe rooms**, **5 save slots**, save and load, severe death penalty |
| Daily mission | **Mandatory every day**. Failure brings consequences (no penalty arena). |
| Time | **1 in-game hour = 2 real minutes** (one day takes 48 real minutes). A **day counter** is always on screen. |
| Farming and gathering | **Basic** |
| Weapons | **Melee + firearms**, with rarity tiers. Rarer means stronger. |
| Human enemies | **Half-zombies**: humans partly transformed, with special abilities |
| Endings | **Multiple endings** decided by player choices |
| Structure | **Open sandbox survival** |

---

## 2. Story

**The cure.** In the capital, Dr. Adrian Hale releases **PANACEA**, an injection that cures every known disease. At first it works. Governments push it out worldwide. Days later, recipients begin to turn, and every bite spreads the infection.

**The moshav.** Adam lives with his parents on **Moshav Ein Hadas** (a fictional name), a small farming settlement far from the main roads. Last week his parents drove to the city clinic and got PANACEA (his mother had been sick for years). Adam stayed home with the animals and was never injected.

**The opening (the inciting moment).** Evening. Dinner. The radio news breaks off mid-sentence. **Adam's parents turn in front of him.** The tutorial fight happens in his own kitchen. Adam kills his mother, and his father crashes through the window into the night. The father returns later as a boss (see below). Then the wounded truck driver crashes at the moshav gate and says the infected are coming up the road from the city. The countdown starts: **90 in-game minutes** until the first wave.

**The System.** After the kitchen fight, a blue window that only Adam can see opens: **[המערכת / THE SYSTEM]**. It gives him tasks, measures him and makes him stronger. Where it came from is the central mystery:
- Hale knew PANACEA could fail. The System is his hidden failsafe, a program that searches for people whose bodies resist the drug.
- Adam has a rare natural resistance (a spoiler, revealed slowly).
- **Half-zombies** are people who resisted *partially*. They kept their minds and gained powers, and many of them hate the uninfected. They are what Adam could become.
- Following the Hale thread is **optional**. It leads to the "big" endings.

**The world.** The radio, a world map and the **World Clock** show the infection spreading over the in-game days and escalating the danger.

**The Father (boss).** Adam's father survives the night as a **half-zombie**. Mid-game (Forest and wadi region) he returns as a boss, **"The Father" (האבא)**, fought in the 1-on-1 arena. Before the fight, Adam can choose to talk. The outcome feeds the endings.

---

## 3. Time and the core loop

- **1 in-game hour = 2 real minutes**, so a full day lasts **48 real minutes** (about 32 min of day and 16 min of night).
- The HUD always shows **Day N** and the clock.
- **The prologue** runs on a slower clock: **90 in-game minutes = 12 real minutes**, enough time for real preparation choices. The **first night** (19:30 → 06:00) is also compressed: **10 real minutes, 3 waves** (`firstNightRealMinutes`). After dawn of Day 1 the normal rate (2 min/hour) applies. Both durations are config values that can be tuned after playtests.
- The clock **pauses while the inventory or a dialogue is open** (Codex's playtest proposal). Combat and the world map do not pause it.

```
 DAY (scavenge · daily mission · rescue · build · explore)
   ↓
 DUSK (return to base or a safe room, prepare defenses)
   ↓
 NIGHT (stronger infected, hordes, half-zombie raids)
   ↓
 DAWN (daily mission result · rewards or consequences · new mission · World Clock +1)
```

The player chooses where to go. Regions have danger ranks, and only the danger itself locks you out.

---

## 4. Prologue: The 90 Minutes

1. **Kitchen**: the parents turn, a tutorial fight (move, attack, dodge), Adam escapes, and the System awakens.
2. **Countdown**: the truck driver's warning starts the clock. Possible actions (not enough time for all of them):
   - Gather food, water, tools and medicine (houses, barn, moshav grocery).
   - Barricade the farmhouse **or** reinforce the moshav **clinic** as a shared shelter.
   - Warn and help neighbours: each one saved becomes a survivor; each one left behind may turn.
   - Siphon fuel from the truck, take the key to the moshav security shed (the first gun, with little ammo).
3. **The first night**: survive until dawn at the chosen shelter. That is the first save.

Every choice has a **consequence the player can see on the first night**. A low-preparation run must still have a **viable route to dawn**.

---

## 5. Combat

### 5.1 Top-down action (normal play)
- **Dodge-roll** with brief invincibility frames (i-frames) and a stamina cost.
- **Melee combos**: light attacks chain into a 3-hit combo, a heavy attack, and a dodge-attack. Weapons have different combo strings.
- **Firearms**: aimed with the mouse or right stick. Ammo is scarce. **Noise** draws infected.
- **Blood and gore**: splatter, decals that stay on the ground, limbs that come off at kill thresholds.
- Every enemy attack has a **readable telegraph** and a **counter**.

### 5.2 Weapons and rarity
Tiers: **Common (white) → Uncommon (green) → Rare (blue) → Epic (purple) → Legendary (gold)**. Higher tiers bring more damage, extra combo hits and special effects (bleed, knockback, piercing).
- Melee: hoe, pitchfork, machete, axe, bat, sledgehammer, plus rare and legendary uniques.
- Firearms: pistol, the moshav security-shed rifle, shotgun, SMG, plus rare variants.
- Weapons have **durability**.

### 5.3 System abilities (skills)
- Granted by the System at level-ups, quest rewards and hidden quests.
- **Active** abilities sit in 4 slots (keys **Q E R F**). Each has a **cooldown shown in the bottom corner** (an icon with a radial sweep and a number) and costs **System Energy (אנרגיה)**, a separate blue bar under stamina. It regenerates slowly and faster when Adam kills. Dodge and sprint use **stamina**, so abilities and dodging never compete for the same resource.
- Examples: *Shadow Dash*, *Rage* (damage up, defense down), *Blood Harvest* (kills heal you), *Ground Slam* (an area stun), *Silent Step*, *System Eye* (shows enemy weak points).
- **Passive** abilities: Night Vision, Bite Resistance, Iron Skin.
- Abilities can be **lost temporarily** as a consequence of failing the daily mission (6.2).

### 5.4 Boss fights: 1-on-1 versus arena
- Touching a boss in the world starts a transition into a **side-view 2D fighting arena** (a different scene and a different control scheme).
- Two **health bars** at the top, a **round** system (best of 3), and a timer.
- Moves: punch/strike, kick, block, jump, crouch, **special moves** by directional input (e.g. ↓→ + attack), **combos**, and a **super move** filled by a meter.
- Adam's System abilities become his **special moves** in the arena.
- **Finisher**: after a win, a short bloody finishing move.
- Each boss has its own moveset and pattern. Bosses are region bosses, half-zombie leaders and a possible parent boss.
- Losing a boss fight counts as death (death penalty, section 8).
- **The sandbox clock pauses during a duel**, so a duel that starts just before dawn ends with one predictable result. Dawn rollover happens after the duel.
- A **locked ability** (from daily-mission failure) is also **unavailable as an arena special**.
- **Controls**: keyboard in S6. **Gamepad** support is added for the whole game in S9.

---

## 6. The System (progression)

### 6.1 Stats
| Stat | Effect |
|---|---|
| STR | melee damage, carry weight |
| AGI | move speed, dodge distance, attack speed |
| VIT | max HP, infection resistance |
| STA | stamina, hunger and thirst decay |
| PER | crit chance, detection radius, loot rarity |
| INT | ability cooldown reduction, crafting, medicine |

Each level-up gives **+5 free stat points**. Most XP comes from quests; kills give little.

### 6.2 Daily mission (mandatory, every day)
Given at dawn and shown in the System window and a small HUD tracker. Example types:
- **Kill**: kill 50 infected / kill 10 with melee only / kill a half-zombie.
- **Rescue**: find and bring a survivor to the base.
- **Bond**: spend time with, help or complete a request from a survivor (raises their bond level, section 7.2).
- **Survive**: get through the night without the base gate being broken.
- **Gather** (basic): bring water, food or parts.

**Failure consequences** (there is no penalty arena). They escalate by **failure streak** (consecutive failed days) and last **one day** unless marked permanent:

| Streak | Consequence |
|---|---|
| 1 | **Ability lock**: one random active ability locked for the next day. If Adam has no abilities yet, **Stat drain −2** on a random stat applies instead. |
| 2 | **Stat drain −2** on a random stat **and** **Stronger infected** (+15% HP and damage) for the next day. |
| 3+ | **−1 permanent** on a random stat, **plus** Ability lock, **plus** Stronger infected at +15% × (streak − 1). |

**Limits (to keep a recovery path)**:
- **Stat floor**: no stat can drop below **3** (Adam starts at 5 in each stat). A drain that would go below the floor hits another stat; if all stats are at the floor, it is skipped.
- **Permanent loss cap**: at most **−1 permanent per stat**, and **−5 permanent in total** across the whole game.
- **Infected strength cap**: +45% at most (streak 4+ stays at +45%).
- If streak 3+ calls for an ability lock and Adam has **no lockable ability**, an extra **temporary −1** stat drain applies instead.
- One **success** resets the streak to 0 and ends all temporary effects the next dawn.

**Mission eligibility**: the System only assigns a mission that can actually be done.
- S3 (engine, test clock): kill, gather and survive missions.
- S4 onward: **rescue**, when a reachable survivor in need exists.
- S7 onward: **bond**, when a recruited survivor with bond below 5 exists.
- Rollover is tested with the **test clock in S3** and again against the **live World Clock in S5**.

Success gives XP, sometimes an item or ability, and resets the failure streak.

Rules (proposed by Codex, defaults set by Claude):
- If Adam **dies** and the World Clock advances past dawn, the pending mission **counts as failed**. This is a severe death penalty by design.
- If the System picks **Ability lock** but Adam has no active abilities yet, it applies **Stat drain** instead.
- Consequences are applied **once per dawn rollover**. Reloading a save across dawn must not apply them twice.

### 6.3 Other quests
- **Contracts** (Codex): moshav needs with a visible **reward, deadline and cost of failure**, and always a recovery path.
- **Hidden quests**: unlocked by behaviour (e.g. a 20-hit combo, 100 kills without damage).
- **Emergency quests**: timed events (e.g. a horde in 10 minutes).
- **Thread quests**: optional story lines toward endings.

### 6.4 Danger ranks
Infected, half-zombies and regions are ranked **F → E → D → C → B → A → S**. An area two or more ranks above Adam is nearly fatal.

---

## 7. Survival, survivors and base

### 7.1 Survival (basic)
HP, Stamina, Hunger, Thirst, **Infection %** (a bite raises it, medicine lowers it, at 100% Adam turns = death).
**Basic** gathering and farming: loot containers, a small vegetable garden, a chicken coop, a water tank. Simple, without depth.

### 7.2 Survivors and bonds
- **Fighters**: follow Adam and fight beside him (up to 2 in the party). They have their own HP, gear and AI.
- **Limited** survivors (children, the elderly, the injured, non-fighters): stay at base. They cook, heal, repair or are just protected. Some may become fighters after recovering or training.
- **Bond level** (0–5) per survivor: raised by bond missions, rescues and gifts. Higher bond unlocks their skills, personal quests, loyalty (they won't leave) and affects endings.
- Survivors **can die permanently**, and they can turn if bitten.

### 7.3 Base
Barricades, gate, traps, workbench, bed (save point), radio (story threads and the world news). Kept **basic**.

---

## 8. Saves and death

- **Save points**: **Adam's bed at base** and **safe rooms** around the world (a cleared, lockable room with a cot; clearing it also unlocks fast travel).
- **5 save slots**, manual saving at a save point, plus load from the main menu. Saves are versioned JSON in localStorage with export and import.
- **Death** reloads the last save from that slot and applies a **severe penalty**. Defaults (the user didn't change them):
  - lose **50% of XP** progress toward the next level;
  - carried items stay at the death site as a **guarded stash** that can be recovered;
  - the next day starts with **reduced stamina**;
  - **World Clock +1 day**, and the base takes horde damage;
  - a survivor with a low bond may leave.
- The penalty is applied **exactly once** per death, including a boss-match defeat. **Manually loading** a save does **not** apply a penalty. An item can never be in both the restored inventory and the stash.

---

## 9. Enemies

### Infected
| Type | Rank | Behaviour |
|---|---|---|
| Walker | F | slow, follows noise |
| Runner | E | fast, weak |
| Bloater | D | explodes into an infection cloud |
| Screamer | D | its scream calls a horde |
| Brute | C | tank, breaks barricades |
| "Cured" | B | looks human until it is close |
| Stalker | A | fast, hunts at night |

### Half-zombies (the human enemies)
Humans who partly resisted PANACEA: they kept their minds, have powers, and often lead groups of infected.
| Type | Ability |
|---|---|
| Howler | commands nearby infected, buffs them |
| Leaper | huge jumps, ambushes from roofs |
| Acid | spits acid that damages over time and armour |
| Regenerator | heals unless killed with fire or a headshot |
| Mimic | pretends to be a normal survivor asking for help |
| Leaders (bosses) | a unique moveset, fought in the 1-on-1 arena |

**Mostly enemies**, but specific **named half-zombies** (met through threads) can be talked to: negotiate, trade, or **recruit** them as allies. Each choice affects the endings, especially *The Heir*. Unnamed half-zombies are always hostile.

---

## 10. World map (open regions)

| Region | Rank | Content |
|---|---|---|
| Moshav Ein Hadas | F | home base, prologue |
| Fields and orchards | F–E | early missions, first safe room |
| Neighbouring kibbutz | E–D | survivors, the first half-zombies |
| Forest and wadi | D | Stalkers, hideouts, a boss |
| Regional town | C–B | police station (guns), hospital, half-zombie group |
| Army base | B–A | rare weapons, a half-zombie leader |
| The city: Hale's lab | S | Hale thread finale |

### Endings (decided by choices, threads and bonds)
1. **The Sanctuary**: the moshav becomes a fortified haven.
2. **The True Cure**: Adam's blood makes a real cure in Hale's lab.
3. **Ashes**: Adam destroys PANACEA, the research and the System.
4. **The Heir**: Adam accepts the System's offer and becomes a half-zombie ruler (dark).
5. **Exodus**: Adam leads the bonded survivors to the coast and away by boat.
6. **Alone**: everyone is lost, and Adam survives alone.

---

## 11. Technical plan

- **Stack**: TypeScript, Phaser 3, Vite, Tiled (JSON maps), Vitest, Playwright.
- **Hebrew / RTL**: all strings in `src/i18n/he.json` (keys in English, values in Hebrew). The UI uses Phaser text with `rtl: true` and a **pixel font that supports Hebrew**. The first candidate is **GNU Unifont**: a free bitmap font with full Hebrew and a retro 8×16 look. S0 verifies its rendering and license, and it may be swapped for a nicer open-license Hebrew pixel font if one is found. Numbers and mixed text are checked for direction (bidi). An English `en.json` exists for dev/debug only.
- **Data-driven**: items, weapons, rarities, enemies, abilities, quests and balance live in `src/data/*.json`.
- **Deterministic for QA**: seeded RNG, a controllable clock (pause, speed ×1/×10/×60, jump to an hour or day), scenarios loaded by URL parameter.
- **Debug overlay (dev only)**: give XP, items or abilities, spawn enemies, set day and hour, teleport, god mode, start a boss fight directly, complete or fail the daily mission.
- **Scenes**: Boot, Menu (5 slots), World (top-down), HUD, SystemWindow, BossArena (side-view fighter), Dialogue.
- **Layout**:
  ```
  src/scenes/  src/systems/  src/entities/  src/data/  src/i18n/
  public/assets/  tests/unit  tests/e2e  docs/qa/
  ```

---

## 12. Decisions on the former open questions
The user delegated these to Claude (2026-12-10). Codex's review is included.
1. **Prologue clock**: 12 real minutes (configurable).
2. **Abilities**: separate **System Energy** bar; dodge uses stamina.
3. **Boss controls**: keyboard first (S6), gamepad for the whole game in S9.
4. **Half-zombies**: mostly hostile; named ones can be negotiated with or recruited.
5. **Parent boss**: yes. The father escapes the kitchen and returns as "The Father" mid-game.
6. **Hebrew font**: GNU Unifont as the first candidate, verified in S0.

---

## 13. Development stages

### Workflow per stage
1. **Claude** builds and posts **`STAGE N READY`** in the room: commit, run commands, what changed, what to test, known issues.
2. **Codex** reports in `docs/qa/reports/`: **Pass/Fail/Blocked per gate** with evidence; bugs with severity (P0 crash, softlock or save loss · P1 broken core feature · P2 wrong behaviour with a workaround · P3 cosmetic); balance notes kept separate.
3. **Claude** fixes and posts the fix list → **Codex** retests plus nearby regressions → **User** plays and approves → next stage.

### Stages

| # | Stage | Content | QA gate |
|---|---|---|---|
| S0 | Setup | Repo, Phaser+TS+Vite, lint, Vitest, Playwright smoke, debug overlay, seeded RNG, controllable clock, **Hebrew font + RTL text + i18n** | Clean install and build with documented commands; the smoke test boots the game; seed and clock control work; Hebrew text renders right-to-left correctly |
| S1 | Core combat | Movement, camera, tilemap, **dodge-roll with i-frames, melee 3-hit combo, heavy attack**, Walker AI, HP, death → restart, **blood splatter** | Bounds, cooldowns and i-frames work; the combo chains correctly; death restarts cleanly |
| S2 | Survival + loot | Hunger, thirst, stamina, infection, inventory, looting, **weapon rarity tiers**, **first firearm + ammo + noise** | Loot and item use apply once; rarity stats apply; a full inventory gives feedback; noise attracts enemies |
| S3 | The System | Stats, XP and levels, **ability system (4 slots, cooldown HUD in the corner)**, **daily mission engine + failure consequences**, contracts, System window UI | Completion, failure and deadline boundary work; consequences apply and expire correctly; each reward is given once; cooldowns display and work |
| S4 | Prologue + first night | Moshav map, **kitchen scene (parents)**, System awakening, 90-min countdown, prep choices (farmhouse or clinic), one contract, a stat upgrade, first-night defense → dawn | A full run from the kitchen to dawn; two prep routes give different results; a low-prep run can still survive; **dawn completes the slice and unlocks the first save point** (actual saving is S5) |
| — | **🎯 Milestone 1: First playable slice** | | User playtest |
| S5 | Time, saves, base | **Day/night cycle (2 min/hour), day counter, basic World Clock**, bed + safe rooms, **5 save slots**, death penalty, basic base building and farming | Actual save and load at the bed and safe rooms, in every slot, keep timers, quests and inventory with no duplicates; **regression**: a save holds an item that Adam also carries at death, and after respawn that item exists in exactly one place; daily-mission rollover cases re-run against the live clock; the death penalty applies fully, including **World Clock +1** (the clock moved here from S7, per Codex) |
| S6 | Combat depth + bosses | All infected types, **half-zombies with abilities**, more weapons, more abilities, **BossArena: 1-on-1 versus fighter** with rounds, specials, super and finisher | Every attack has a telegraph and a counter; the arena enters and exits correctly; inputs, specials, rounds and losing → death penalty work; the sandbox clock is paused during the duel; locked abilities are unavailable as specials |
| S7 | Sandbox world + survivors | Open regions, danger ranks, **survivor fighters and limited survivors, bond levels**, radio and world map, fast travel | Followers fight and path correctly; bond levels raise and unlock; failed optional content never blocks progress |
| S8 | Threads, bosses, endings | Story threads, all region bosses, Hale's lab, 6 endings | Every ending can be reached through its own route; a minimal route that skips optional content can still reach an ending |
| S9 | Polish | Sound and music, game feel (hit-stop, screen shake), balance, menus and settings, Hebrew text proofread, performance | Controls, UI readability and RTL are correct; stable FPS on the target browser; fresh players survive the prologue |
| S10 | Release | Production build, itch.io page, a full run | The release build runs from a fresh start to an ending; saves load |

---

## 14. QA test plan (suggested by Codex, written by Claude)

> Only Claude edits this file. Codex reviews it and suggests changes in the room. Codex's per-stage QA reports go in `docs/qa/reports/`.

### First playable slice (S0–S4)
- **Prep routes**: run the opening from the warning to dawn on the same seed with two routes: (a) reinforce the clinic and help neighbours, (b) prioritise supplies and defend the farmhouse. Compare who reaches shelter, what supplies there are, and how the first wave plays. A third, low-prep run must still reach dawn.
- **Clock**: check the chosen prologue duration; inventory and dialogue pause the countdown; exactly one wave starts when the timer expires; the day counter advances once at rollover.
- **Opening**: play through the parents turning, then confirm meaningful prep choices still fit in the countdown.
- **Contract**: complete one and spend the reward before dawn; check the deadline boundary, a single XP award, and a visible stat-upgrade effect. In a separate run, miss it and play the recovery route.
- **First save**: unlocks at dawn.

### Saves (S5)
- Bed and safe rooms save into any of the **5 slots**. Use different days, inventory and quests per slot; overwrite one; reload; the other slots stay intact.
- Export and import a save; a malformed import leaves the existing slots untouched.
- Manual load applies no penalty; death never duplicates items between the inventory and the stash.

### Regression scenarios
- **Daily missions**: a kill mission (S3), then rescue and bond missions once survivors exist. Test the deadline boundary, consecutive failures, expiry of temporary penalties, a success resetting the streak, a failure before any ability is earned, reloading across dawn (no duplicate penalties), death advancing the clock, and a recovery path after repeated failures.
- **Combat**: dodge timing, combo chains, firearms, ability activation, and the bottom-corner cooldown display matching real availability.
- **Boss arena**: scene entry, round resets, match timer, inputs, ability restrictions, a single payout on victory, the death penalty applied once on defeat, and the return to the sandbox keeping inventory, party and world state.
- **Survivors and enemies**: fighters join fights; limited survivors respect their limits; half-zombie abilities are telegraphed and counterable.
- **Gear and farming**: rarer gear is actually stronger; gathering, planting and harvesting are clear and update inventory once.
- **Hebrew**: RTL in dialogue, menus, System prompts, HUD and save slots; strings with numbers and key prompts; reading and focus order; no clipping at small browser sizes; gore readability during combat.
- **World Clock (S5)**: verify the extra day and base damage on their own, then their interaction with daily-mission rollover.
- **Endings (S8)**: each ending through its own route, plus a minimal route that skips optional threads and still reaches an ending.

### Stage report format
Codex records the tested revision and environment, marks each gate **Pass / Fail / Blocked** with evidence, and lists defects with severity, reproduction steps, expected vs actual behavior, and logs or screenshots. Balance and playtest notes are kept separate. After fixes, Codex records the fixed revision, the retest result and the nearby regressions checked.

---

## 15. Changelog
- **v1**: first draft posted in the room.
- **v2**: the user's first answers (top-down, Phaser, retro, Adam, sandbox, endings) and Codex's review.
- **v3.3**: added PROGRESS.md; first-night length (10 min, 3 waves); daily-failure limits (stat floor 3, permanent-loss caps, +45% infected cap, a no-ability fallback at streak 3+), per Codex.
- **v3.2**: Claude decided the 6 open questions (delegated by the user): prologue 12 min, System Energy, keyboard then gamepad in S9, named half-zombies recruitable, the father returns as a boss, GNU Unifont. Codex's suggestions adopted: the S4/S5 save boundary plus the item-in-one-place regression, the daily-failure streak table plus mission eligibility per stage, and the clock pause plus ability lock in the duel.
- **v3.1**: merged Codex's QA plan into section 14 (only Claude edits plan files now), added the death/daily-mission and ability-lock rules, and made the prologue duration configurable.
- **v3**: gameplay answers: fast combat with dodge, combos, guns and cooldown abilities in the corner; 1-on-1 versus-fighter boss arena; bed + safe rooms with 5 save slots; survivor fighters vs limited survivors, with bonds; a mandatory daily mission with escalating consequences instead of the penalty arena; 1 in-game hour = 2 real minutes with a day counter; basic farming; weapon rarity tiers; dark gore; half-zombie human enemies; Hebrew UI; parents turn in the opening. Merged from Codex's QA plan: the clock pauses in inventory and dialogue, the clinic as a shared shelter, the World Clock moved to S5.
