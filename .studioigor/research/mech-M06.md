# M06 The System: XP, levels, stats, abilities, System window — research (2026-12-10)
Sources: PLAN.md §5.3 (4 active slots Q/E/R/F with cooldowns in the corner, System Energy bar, abilities from level-ups and quests), §6.1 (STR/AGI/VIT/STA/PER/INT, +5 points per level, XP mostly from quests), §12 decision 2 (a separate System Energy bar; dodge uses stamina); CONCEPT pillar "Earned strength"; genre knowledge (unverified, starting guesses only): "game-interface" web novels (blue status windows, notification sounds, quests and penalties), ARPG cooldown UIs (radial sweep), Hades boons (abilities change how you fight, not just numbers).
Conflict to resolve: PLAN puts abilities on Q/E/R/F, but E is now search (M05) and R is restart in gyms. Options: abilities on 1/2/3/4, or move search to F and abilities to Q/R/T/G… → decided in the design question.
How the references do it: the "System" fantasy is carried by the window itself (a bracketed title, terse game-like text, a sound) and by visible, immediate stat effects; level-ups are moments (a freeze-frame, a fanfare, choosing points).
Numbers (starting):
- XP to next level: 100 × level^1.5 (L1→2 = 100, L2→3 = 283, L5→6 = 1118); kills: walker 5 XP (deliberately small); quest XP comes in M07.
- +5 free points per level; each stat starts at 5 (PLAN failure floor 3).
- Stat effects (per point above 5): STR +4% melee damage; AGI +2% move speed and +2% attack speed (shorter recovery); VIT +6 max HP; STA +5 max stamina and +4% regen; PER +3% crit chance (crit ×1.5), +4% notice radius of loot glints; INT −3% ability cooldowns.
- System Energy: 100 max, regen 1.5/s, +4 per kill.
- 4 starting abilities (the first unlocks at level 2, then 3, 4, 5): Shadow Dash (a long invulnerable dash, 25 energy, cooldown 6 s), Rage (8 s: +40% damage, −20% defence, 40 energy, cd 25 s), Blood Harvest (5 s: kills heal 8 HP, 30 energy, cd 20 s), Ground Slam (an area stun of 60 px for 1 s, 45 energy, cd 18 s).
- System window: a level-up freeze of 0.6 s, the panel slides in, a points allocation screen (pauses like the inventory).
On Phaser: the ability system as pure logic on top of CombatWorld mods (like M05); cooldown HUD as radial graphics; the System window as a DOM/RTL panel.
