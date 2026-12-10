# M04 Firearms + ammo + noise — research (2026-12-10)
Sources: PLAN.md §5.1–5.2 (guns rare and loud; noise draws infected; rarity tiers; durability) and §9 (walker "follows noise"); research/mech-M03.md (walker notice 110 px, chase 48 px/s); genre knowledge (unverified numbers, used only as starting guesses): Project Zomboid (each gunshot has a hearing radius, the main risk of shooting), Death Road to Canada (scarce ammo, guns as a panic button), Hotline Miami (gunshots alert enemies across the level).
How the references do it: guns are strong but scarce; the real cost of a shot is the noise that pulls everything nearby; reloading is a vulnerable window; melee stays the default.
Numbers (starting values, in ticks at 60 Hz):
- Pistol: hitscan, damage 22 (a walker has 30 → 2 shots, or 1 shot + 1 light hit), fire cooldown 14, magazine 8, reload 60 (1 s), spread 3°, range 220 px, noise radius 260 px; recoil kick 2 px plus a muzzle flash for 2 ticks; a shell casing decal.
- Shotgun: 6 pellets × 8 damage in a 30° cone, range 110 px, cooldown 40, magazine 2, reload 90 (shell by shell, can be interrupted), knockback 160, noise 380 px.
- Ammo is separate from the magazine: start with pistol 16 and shotgun 4 in the gym.
- Noise: an event {pos, radius, tick}; any walker within the radius that is not attacking switches to 'investigate' (moves to the noise position at chase speed) or straight to 'chase' if Adam is within its notice radius. Walkers further than the radius ignore it. Visualised as an expanding ring (debug + subtle in-game).
- Aim: the mouse; a laser-dot or reticle; firing locks the facing; you can walk while aiming but not roll-cancel a reload (or can you? → design choice).
On Phaser: hitscan as a ray vs walker circles in pure code (deterministic, like M02), first hit for the pistol, all pellets for the shotgun; a tracer line for 1 tick; the hit uses the same hit/kill event path as melee (blood and hit-stop 2 ticks for the pistol).
Risks: guns making melee pointless (balance through ammo scarcity and noise); the noise-pull being invisible to the player (needs a clear cue: walkers turning toward the sound plus a ring).
