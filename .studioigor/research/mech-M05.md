# M05 Survival needs + loot + inventory + rarity — research (2026-12-10)
Sources: PLAN.md §6 (needs: HP, stamina, hunger, thirst, fatigue, infection %; basic gathering), §5.2 (rarity white/green/blue/purple/gold, durability), §8 (death); CONCEPT pillar "Preparation decides the night", anti-pillar "not a deep crafting sim"; genre knowledge (unverified numbers, starting guesses only): Don't Starve (hunger as a slow, readable clock), Project Zomboid (deep needs that become a chore = what we avoid), Death Road to Canada (fast looting runs, quick choices), Diablo-style rarity colours (instantly readable loot).
How the references do it: needs work best as a slow pressure with clear thresholds and penalties, not micromanagement; loot is fun when opening a container is fast, shows rarity at a glance, and forces a choice (carrying space).
Time base: 1 in-game hour = 2 real min (PLAN). So "per in-game hour" rates are what the player feels.
Starting numbers:
- Hunger 100 → 0 in about 24 in-game h (−4.2/h); Thirst 100 → 0 in about 12 h (−8.3/h); thresholds: <30 = a penalty (stamina regen −50% / walk speed −10%), 0 = 1 HP per in-game minute.
- Infection %: +12 per walker hit (bite chance 50% per damage event); natural +0.5%/h while above 0; antibiotics −40; at 100 = death (turn).
- Fatigue: deferred to S5 (sleep needs the day/night system).
- Containers: search = hold E for 40 ticks (interruptible, makes a small noise of 60 px); a loot table per container type (kitchen cupboard, toolbox, car trunk, fridge).
- Inventory: a grid of 12 slots; stackable consumables; weapons have durability (melee 60 hits, rarity raises it).
- Rarity: white common → green +10% dmg → blue +20% & +1 perk → purple +35% & 2 perks → gold unique; drop weights 60/25/10/4/1.
On Phaser: inventory UI as a separate overlay scene (pauses the clock per PLAN: inventory pauses time), RTL Hebrew item names from i18n; item data in src/data/items.json.
Risks: needs becoming a chore (keep 2 visible bars + 1 infection meter); inventory UI in RTL; loot feeling random rather than chosen.
