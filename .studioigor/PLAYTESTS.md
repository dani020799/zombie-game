# Playtests

One session — one section. The user's feedback — verbatim. The first question is always "is it fun?".

<!--
## PT-01 — 2026-09-28 — M01 Drift (gym)
- build: <commit> · run: `<command>`
- what we tried: …
- is it fun? … · feedback (verbatim): …
- conclusions → actions: …
-->

## PT-01 — 2026-12-10 — combat gym (M01 movement + roll, M02 melee combo, M03 walker), design D1 "Flow combo", revision c4db723
- things to try: the 3-hit chain + heavy; 8 walkers (key 5); roll through or sideways during the red wind-up; roll → click dodge-attack; Tab sliders
- is it fun? **"Yes, want more"** (the user, verbatim choice)
- tuning changes: none requested; default combat.json kept
- next: lock M01–M03 (Codex QA running in parallel; QA fixes don't change the feel numbers without the user)

## PT-02 — 2026-12-10 — M04 guns in the combat gym, design D4 "Panic button", revision 8b480d6
- things to try: X draw the pistol, LMB shoot, RMB reload; C the shotgun up close; spawn 3, fire once, watch far walkers come to the sound; run dry, then X to melee
- is it fun? **"Yes, want more"** (the user, verbatim choice)
- tuning changes: none
- next: lock M04; fix Codex QA findings M04-01..03 without changing the feel numbers

## PT-03 — 2026-12-10 — M05 survival gym, design D7 "Light pressure", revision ecf3ea2
- things to try: hold E to search a cupboard/fridge/car; I bag (pauses) and use food/water; ×600 time to watch needs drop below 30%; get hit for infection, use antibiotics; equip a found machete/axe (rarity colour)
- is it fun? **"Yes, want more"** (the user, verbatim choice)
- tuning changes: none
- next: lock M05; Codex QA in parallel
