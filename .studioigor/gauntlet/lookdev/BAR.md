# Gauntlet — lookdev (key frame)

Trigger: the user marked look-dev v1 (day and night) "not it"; the reason given: "too empty / flat" (2026-12-10).
Bar (frozen): ref/eastward-town.jpg (dense hand-made detail, liked); secondary ref/deathroad-horde.jpg (horde readability, liked).
Lenses (rotate one per round): 1 layer density (props, clutter, ground texture, shadows) · 2 value structure (squint) · 3 signature techniques of ART_BIBLE at full strength · 4 light and material.
Capture (frozen): npm run build >/dev/null && node tools/capture.mjs --dir dist --url "/?debug=1&scene=lookdev&night=0" --seed 1 --wait-for "window.__tlc?.ready()" --out .studioigor/gauntlet/lookdev/rounds/NN/cap --duration 1 --every 1 && cp .studioigor/gauntlet/lookdev/rounds/NN/cap/frame_000.png .studioigor/gauntlet/lookdev/rounds/NN/artifact.png
