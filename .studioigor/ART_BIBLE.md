# Art bible — The Last Cure

<!-- Phase 2 (references/style.md). Brief. Changes only by the user's decision. -->
Locked 2026-12-10, from the user's likes on board style-r1. The user chose "you decide" on the mix and the 3/4 camera.

## Direction
"Bloody 16-bit moshav": a dense, hand-made pixel village where every fight leaves blood that stays. Warm, dusty days; nights in pools of lamp light.

## What we steal from
- Real moshav aerial photos: the map layout (a ring road, straight rows of houses, fields and greenhouses).
- 16-bit era top-down action games: chunky readable sprites and permanent blood decals.
- Hand-crafted pixel towns: lived-in clutter (laundry, tanks, crates, signs).

## Palette
Measured from the liked images, then pushed for readability:
- **Day base (dominant):** dust ochre `#c8a36a`, sage `#9fa27f`, olive shade `#696858`, plaster white `#e8e0cc`
- **Night base (dominant):** blue-black `#0b1013`, plum-black `#241720`, dark teal `#293636`
- **Lamp light (secondary):** warm amber `#f2a541`; light falls off to `#774943`
- **Blood (reserved accent = violence and danger):** fresh `#c0182c`, old/dried `#620f27`. Nothing else in the world is this red.
- **The System (reserved accent = the System and UI only):** cold cyan `#4fc3f7` on a deep navy `#0b2a4a`
- **Forbidden:** neon pink and magenta floors (too Miami); pure black outside night shadows; saturated green except foliage.

## Lighting
- Day: a high sun from the top-left, short hard 1-tile shadows at noon that grow long and orange at dusk.
- Night (look-dev v3, approved): a **dim purple-blue ambient** (multiply `#5a4c86`) where everything stays readable, plus **small warm glows** (lamps, windows, Adam's lantern, about 3 tiles across, 3 subtle steps). No big light rings and no near-black darkness (both rejected).
- Post-processing (Phaser postFX): a subtle vignette always; bloom only on muzzle flash, ability effects and the System window; a palette shift toward blue at night.

## Form and materials
- Characters 16×24 px on a 16×16 grid, chunky heads (about 1/3 of the height), a 1-pixel dark outline (`#140812`), readable silhouettes in a horde.
- Buildings: low flat-roofed plaster houses with fronts visible (3/4), solar water heaters on the roofs, fences, greenhouses (plastic sheen = 2 highlight pixels), irrigation pipes.
- No smooth gradients or anti-aliasing; at most 2 dithering steps, only in the sky and in light falloff.

## Camera and composition
- 3/4 top-down (oblique): building fronts and characters are seen from the front-top.
- Internal resolution 640×360, integer scaled; **the world camera is zoomed 2× (a 320×180 world view)**, and the HUD sits on its own 1× camera (look-dev v2). The camera follows Adam with slight look-ahead toward the aim; shake on heavy hits.
- The boss duel arena is a separate side view in the same palette.

## UI
- The pixel font is GNU Unifont (Hebrew, RTL). The System window is a cyan frame with a 1-pixel bright edge on navy, with a faint scanning shimmer.
- HUD top-right (RTL): Day N · clock, HP/stamina/Energy bars. Ability cooldowns bottom-left as 4 square icons with a radial sweep.
- Damage numbers are white with a dark outline; critical hits are blood-red.

## Signature techniques
- **Permanent blood**: splatter decals stay on the ground (pooled into a render texture); a fight's history is readable. This is the dominant technique.
- **Hit juice**: 2–3 frames of hit-stop, a white flash on the struck sprite, and knockback on every melee hit.
- **Night ambient + small warm glows**: a purple-blue multiply overlay with small warm light stamps (approved v3).
- **System glow**: the cyan bloom is reserved for the System window and abilities, so the "magic" is unmistakable.
- **Lived-in moshav**: dense props (laundry lines, gas tanks, irrigation pipes, crates) so the village feels real.

## Forbidden
- Big stepped light rings and near-black nights (rejected in look-dev v1/v2).
- Empty, flat ground: every frame needs structure (buildings, fences, clutter) around the action (look-dev v1 rejected as "too empty / flat").
- A CRT/scanline filter or a 1-bit/4-colour look (rejected on the board).
- A generic "AI art" look: soft painted pixels, inconsistent pixel sizes, mixed resolutions (both generated concepts were rejected).
- Neon Miami floors, cartoon pastel zombies, a narrow flashlight cone as the only light.

## References
- Board `boards/style-r1` (feedback.json): liked: all 5 of `refs/blood-16bit`; `refs/night-red` (lit rooms a899d8b2, de10f74f, a6fa5623); `refs/sunbleached-moshav` (e49d985f, 18fb4f86, both aerials). Rejected: all of `refs/crt-lofi`, the Darkwood cone 90025977, both generated concepts.
