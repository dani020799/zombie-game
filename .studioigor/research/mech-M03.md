# M03 Walker AI — research (2026-12-10)
Sources: Death Road to Canada (horde: slow walkers that become lethal in numbers); studioigor PLAN.md §9 (Walker rank F, slow, follows noise); the telegraph-and-counter rule (PLAN.md §5.1, Codex gate S1/S6).
How the references do it: walkers are slow (≤60% of player speed), groan when they notice you, have a short lunge with a visible wind-up, and lose interest beyond a range.
Numbers: speed 34 px/s wander, 48 chase (player walks 90); notice radius 110 px (day) — noise extends it later (M04); attack: telegraph 0.45 s (arms raised + a red eye flash + a small hop back), lunge 0.12 s at 120 px/s, hitbox 14 px, damage 12 (HP 100), recovery 0.6 s (the punish window); HP 30 → light 10 / heavy 25 → a light combo kills in 3 hits; separation between walkers (soft circle push) so a horde reads as a crowd, not a stack.
States: idle/wander → notice (groan, 0.3 s pause) → chase → telegraph → lunge → recover → chase | stagger (on hit, 0.25 s) | dead (corpse + blood).
On Phaser: simple steering (seek + separation) in a pure system; no pathfinding in the gym (an open yard plus a few colliders); A* (easystar or a grid BFS) later for the moshav map.
Risk: walkers clumping into one blob; walkers not threatening enough in ones → the gym spawns waves of 1, 3, 8.
