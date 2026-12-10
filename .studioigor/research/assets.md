# Research: assets (2026-12-10)

Sources: studioigor references/assets.md (sources table); web search "CC0 16x16 top-down zombie pixel art pack" (opengameart.org/content/topdown-shooter by Kenney (CC0), opengameart.org/content/top-down-2d-pixel-art (CC0, tiny), opengameart.org/content/zombie-rpg-sprites (license conflicts CC0 vs CC-BY-SA), alb-pixel-store.itch.io/zombie-city-assets (paid, no CC0)); Phaser lighting: noobongames.itch.io devlog "night map in Phaser 3" (dark overlay plus destination-out cut-outs), docs.phaser.io LightPipeline (Light2D is WebGL-only and needs normal maps for pixel art), phaser.io news 2026/05 Phaser 4 dynamic lighting.

## Packs vs ART_BIBLE
- There is no CC0 pack in our look: 3/4 view, 16-bit, a Mediterranean moshav, bloody. Kenney Topdown Shooter is straight overhead and cartoony (it fails the camera and form style test). Small OpenGameArt sets clash in style. Itch packs are paid or have unclear licenses.
- So: **own pixel art, drawn by script**. Sprites are defined as pixel grids in Python with the ART_BIBLE palette only, rendered to PNG sheets. One author, one palette, one grid, so the style is consistent. Hand-tuned per sprite; no Aseprite on Linux (could be added later).
- Image generation (nanobanana) is NOT used for game sprites: the user rejected both generated concepts (the "AI look", inconsistent pixel sizes). At most it could be a mood reference.

## Lighting (night lamp pools)
- Phaser 3 Light2D needs normal maps and doesn't do occlusion. We use a **dark RenderTexture overlay (MULTIPLY) with erased radial light stamps** per lamp: cheap, works on all sprites and tiles, matches "lamp pools".
- Phaser 4 has better built-in lighting (2026), but we stay on 3.90 (decided).

## Sound
- SFX: procedural (ZzFX in code, CC0-equivalent) for hits, shots and UI; Kenney audio (CC0) for impacts and footsteps if needed.
- Music: to be decided with the user (CC0/CC-BY vs own vs generated).

## What it changes
- ASSETS.md strategy: own pixel art by script for everything visual; procedural SFX; music by the user's choice.
