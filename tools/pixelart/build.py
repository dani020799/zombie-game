"""Pixel-art builder for The Last Cure.

All sprites are drawn here, from ASCII grids (characters) or small procedural
painters (buildings, props, ground, blood), using ONLY the ART_BIBLE palette.
Output: public/assets/sprites/*.png (horizontal frame strips).

Run:  npm run art   (= .venv/bin/python tools/pixelart/build.py)
"""

from __future__ import annotations

import math
import os
import random
import sys

from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "assets", "sprites")

# --- Palette (ART_BIBLE) -----------------------------------------------------
P: dict[str, str | None] = {
    ".": None,
    "K": "#140812",  # outline
    # dust / day ground
    "d": "#d9bb85", "o": "#c8a36a", "O": "#a5834f", "D": "#8a6a3e",
    # sage / olive
    "g": "#9fa27f", "G": "#696858",
    # foliage
    "f": "#6b7a3a", "F": "#4a5428", "v": "#8c9a4c",
    # plaster
    "w": "#e8e0cc", "W": "#c4baa3", "S": "#8c8270",
    # roof / concrete
    "q": "#b5ab94", "Q": "#8f8774",
    # metal
    "m": "#9aa3a8", "M": "#5e666b",
    # greenhouse plastic
    "l": "#cfd8d0", "L": "#a7b3ab", "i": "#f4f1e6",
    # wood
    "u": "#8a5a3a", "U": "#5e3c26",
    # fruit / lamp
    "y": "#e08a2c", "a": "#f2a541",
    # windows
    "n": "#2b3a44", "N": "#4f6a78",
    # asphalt
    "t": "#6e6a62", "T": "#57534c",
    # blood (reserved)
    "r": "#c0182c", "R": "#620f27",
    # human
    "s": "#d9a066", "h": "#3b2a20", "b": "#5b6c80", "B": "#3f4a5a", "p": "#4a4038", "P": "#2e2822",
    # infected
    "z": "#8f9a72", "Z": "#5f6a4c", "c": "#7a6a5a", "C": "#54483d", "e": "#c0182c",
    # System (reserved)
    "x": "#4fc3f7", "X": "#0b2a4a",
}


def rgba(ch: str) -> tuple[int, int, int, int]:
    hx = P[ch]
    if hx is None:
        return (0, 0, 0, 0)
    return (int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16), 255)


def grid(rows: list[str], w: int) -> Image.Image:
    for i, r in enumerate(rows):
        if len(r) != w:
            raise ValueError(f"row {i} has width {len(r)} != {w}: {r!r}")
        for ch in r:
            if ch not in P:
                raise ValueError(f"unknown palette char {ch!r} in row {i}")
    img = Image.new("RGBA", (w, len(rows)))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            img.putpixel((x, y), rgba(ch))
    return img


def strip(frames: list[Image.Image]) -> Image.Image:
    w, h = frames[0].size
    out = Image.new("RGBA", (w * len(frames), h))
    for i, f in enumerate(frames):
        out.paste(f, (i * w, 0))
    return out


class Canvas:
    """Tiny procedural painter on a palette."""

    def __init__(self, w: int, h: int):
        self.img = Image.new("RGBA", (w, h))
        self.w, self.h = w, h

    def px(self, x: int, y: int, ch: str) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.img.putpixel((x, y), rgba(ch))

    def rect(self, x: int, y: int, w: int, h: int, ch: str) -> None:
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.px(xx, yy, ch)

    def hline(self, x: int, y: int, w: int, ch: str) -> None:
        self.rect(x, y, w, 1, ch)

    def vline(self, x: int, y: int, h: int, ch: str) -> None:
        self.rect(x, y, 1, h, ch)

    def outline(self, x: int, y: int, w: int, h: int, ch: str = "K") -> None:
        self.hline(x, y, w, ch)
        self.hline(x, y + h - 1, w, ch)
        self.vline(x, y, h, ch)
        self.vline(x + w - 1, y, h, ch)

    def disc(self, cx: float, cy: float, r: float, ch: str) -> None:
        for yy in range(int(cy - r - 1), int(cy + r + 2)):
            for xx in range(int(cx - r - 1), int(cx + r + 2)):
                if (xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2 <= r * r:
                    self.px(xx, yy, ch)

    def outline_alpha(self, ch: str = "K") -> None:
        """1px outline around every opaque region."""
        src = self.img.copy()
        for y in range(self.h):
            for x in range(self.w):
                if src.getpixel((x, y))[3] != 0:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and src.getpixel((nx, ny))[3] != 0:
                        self.px(x, y, ch)
                        break


# --- Characters (16x24, facing the camera) -----------------------------------
ADAM = [
    "................",
    "......KKKK......",
    ".....KhhhhK.....",
    "....KhhhhhhK....",
    "....KhhhhhhK....",
    "....KhsssshK....",
    "....KsKssKsK....",
    "....KssssssK....",
    ".....KsssSK.....",
    "......KssK......",
    "....KKbbbbKK....",
    "...KbbbbbbbbK...",
    "...KbBbbbbBbK...",
    "...KbKbbbbKbK...",
    "...KsKbbbbKsK...",
    "...KsKBBBBKsK...",
    "....KKppppKK....",
    ".....KppppK.....",
    ".....KpPPpK.....",
    ".....KpKKpK.....",
    ".....KpKKpK.....",
    ".....KPKKPK.....",
    "....KuuKKuuK....",
    "....KKKK.KKKK...",
]

WALKER = [
    "................",
    "................",
    "......KKKK......",
    ".....KzzzzK.....",
    "....KzZzzzzK....",
    "....KzzzzzzK....",
    "....KeKzzKeK....",
    "....KzzzzzzK....",
    ".....KzRRzK.....",
    "......KzzK......",
    "..KKKKccccKKKK..",
    ".KzzKcccCccKzzK.",
    ".KZKcCccccrcKZK.",
    "..K.KcccccccK.K.",
    "....KcCcccccK...",
    "....KCCrCCCCK...",
    "....KKccccKK....",
    ".....KCccCK.....",
    ".....KcKKcK.....",
    ".....KcKKZK.....",
    ".....KZK.KcK....",
    ".....KZK.KCK....",
    "....KKKK.KKKK...",
    "................",
]


def bob(rows: list[str], top: int, bottom: int, dx: int = 0, dy: int = 0) -> list[str]:
    """Shift rows[top:bottom] by (dx, dy) to make a second animation frame."""
    w = len(rows[0])
    out = list(rows)
    part = rows[top:bottom]
    if dx:
        part = [("." * dx + r)[:w] if dx > 0 else (r + "." * -dx)[-dx:] for r in part]
    for i in range(top, bottom):
        out[i] = "." * w
    for i, r in enumerate(part):
        y = top + i + dy
        if 0 <= y < len(out):
            out[y] = r
    return out


def characters() -> None:
    adam = [grid(ADAM, 16), grid(bob(ADAM, 0, 16, dy=1), 16)]
    strip(adam).save(os.path.join(OUT, "adam_idle.png"))
    walker = [grid(WALKER, 16), grid(bob(WALKER, 2, 10, dx=1), 16)]
    strip(walker).save(os.path.join(OUT, "walker.png"))


# --- Buildings and props -----------------------------------------------------
def house(variant: int) -> Image.Image:
    rnd = random.Random(100 + variant)
    w, h = 64, 48
    c = Canvas(w, h)
    roof_h = 10
    # roof slab (seen from above, front edge visible)
    c.rect(1, 1, w - 2, roof_h, "q")
    for _ in range(18):
        c.px(rnd.randint(2, w - 3), rnd.randint(2, roof_h - 1), "Q")
    c.hline(1, roof_h, w - 2, "Q")  # parapet shade
    # solar water heater on the roof
    sx = 6 if variant % 2 == 0 else w - 22
    c.rect(sx, 3, 14, 4, "n")
    c.hline(sx, 3, 14, "N")
    c.rect(sx + 2, 1, 10, 2, "m")
    c.hline(sx + 2, 1, 10, "i")
    c.outline(sx - 1, 0, 16, 8)
    # wall
    c.rect(1, roof_h + 1, w - 2, h - roof_h - 2, "w")
    c.rect(1, h - 6, w - 2, 4, "W")  # dusty base
    c.hline(1, roof_h + 1, w - 2, "S")  # shadow under roof edge
    for _ in range(25):
        c.px(rnd.randint(2, w - 3), rnd.randint(roof_h + 3, h - 7), "W")
    # windows with shutters
    for wx in (8, 40) if variant != 2 else (8, 26, 44):
        c.rect(wx, roof_h + 8, 12, 10, "n")
        c.rect(wx + 1, roof_h + 9, 4, 4, "N")
        c.vline(wx + 6, roof_h + 8, 10, "W")
        c.hline(wx - 1, roof_h + 18, 14, "S")
        c.outline(wx - 1, roof_h + 7, 14, 12)
    # door
    dx = 26 if variant != 2 else 52
    if variant != 2:
        c.rect(dx, roof_h + 14, 11, h - roof_h - 16, "u")
        c.vline(dx + 5, roof_h + 14, h - roof_h - 16, "U")
        c.px(dx + 8, roof_h + 24, "a")
        c.outline(dx - 1, roof_h + 13, 13, h - roof_h - 14)
    # outline
    c.outline(0, 0, w, h)
    return c.img


def water_tower() -> Image.Image:
    c = Canvas(28, 56)
    # tank
    c.rect(3, 2, 22, 18, "m")
    c.rect(3, 2, 22, 3, "i")
    c.rect(3, 15, 22, 5, "M")
    for x in range(5, 24, 4):
        c.vline(x, 5, 10, "M")
    c.outline(2, 1, 24, 20)
    # legs
    for x in (5, 22):
        c.rect(x, 21, 2, 33, "M")
        c.vline(x - 1, 21, 33, "K")
        c.vline(x + 2, 21, 33, "K")
    for y in (28, 40):
        c.hline(7, y, 15, "M")
    for i in range(10):
        c.px(7 + i, 30 + i, "M")
        c.px(21 - i, 30 + i, "M")
    c.hline(3, 54, 6, "K")
    c.hline(20, 54, 6, "K")
    return c.img


def greenhouse() -> Image.Image:
    w, h = 64, 36
    c = Canvas(w, h)
    for x in range(1, w - 1):
        # arch top profile
        t = abs((x - w / 2) / (w / 2))
        top = int(2 + 8 * t * t)
        c.rect(x, top, 1, h - top - 1, "l")
        if x % 8 == 0:
            c.vline(x, top, h - top - 1, "L")
    for y in range(12, h - 1, 6):
        c.hline(1, y, w - 2, "L")
    # highlights on the plastic
    for x in range(10, 22):
        c.px(x, 5 if x < 16 else 4, "i")
    c.px(44, 6, "i")
    c.px(45, 6, "i")
    # open end (dark)
    c.rect(28, 20, 8, 15, "G")
    c.rect(29, 22, 6, 13, "F")
    c.outline_alpha()
    return c.img


def citrus_tree() -> Image.Image:
    rnd = random.Random(7)
    c = Canvas(20, 26)
    c.rect(9, 16, 3, 9, "u")
    c.vline(9, 16, 9, "U")
    c.disc(10, 10, 8.5, "F")
    c.disc(9, 9, 7.5, "f")
    c.disc(8, 7, 4, "v")
    for _ in range(7):
        x, y = rnd.randint(4, 15), rnd.randint(5, 15)
        c.px(x, y, "y")
    c.outline_alpha()
    return c.img


def lamp_post() -> Image.Image:
    c = Canvas(10, 36)
    c.rect(4, 6, 2, 29, "M")
    c.rect(1, 2, 8, 4, "a")
    c.hline(1, 2, 8, "d")
    c.rect(2, 1, 6, 1, "M")
    c.rect(3, 33, 4, 2, "M")
    c.outline_alpha()
    return c.img


def laundry_line() -> Image.Image:
    c = Canvas(48, 28)
    for x in (2, 45):
        c.rect(x, 4, 2, 23, "u")
        c.vline(x, 4, 23, "U")
    for x in range(3, 46):
        c.px(x, 6 + (1 if 10 < x < 38 else 0), "M")
    # clothes: shirt, towel, trousers
    c.rect(9, 8, 8, 7, "b")
    c.rect(7, 8, 2, 3, "b")
    c.rect(17, 8, 2, 3, "b")
    c.hline(9, 14, 8, "B")
    c.rect(22, 8, 7, 9, "w")
    c.hline(22, 12, 7, "y")
    c.rect(33, 8, 7, 4, "p")
    c.rect(33, 12, 3, 7, "p")
    c.rect(37, 12, 3, 7, "p")
    c.outline_alpha()
    return c.img


def fence_side() -> Image.Image:
    """Fence running toward the camera (3/4): a post at the top, a rail run down to the next post."""
    c = Canvas(16, 16)
    c.rect(7, 0, 2, 4, "u")
    c.vline(7, 0, 4, "U")
    c.rect(7, 10, 2, 6, "u")
    c.vline(7, 10, 6, "U")
    c.vline(6, 2, 12, "M")
    c.vline(9, 4, 10, "M")
    c.outline_alpha()
    return c.img


def fridge() -> Image.Image:
    c = Canvas(14, 22)
    c.rect(1, 1, 12, 20, "w")
    c.rect(1, 1, 12, 2, "i")
    c.hline(1, 8, 12, "W")
    c.vline(10, 3, 4, "M")
    c.vline(10, 10, 6, "M")
    c.rect(1, 19, 12, 2, "W")
    c.outline(0, 0, 14, 22)
    return c.img


def cupboard() -> Image.Image:
    c = Canvas(18, 20)
    c.rect(1, 1, 16, 18, "u")
    c.rect(1, 1, 16, 2, "d")
    c.vline(9, 3, 16, "U")
    c.px(7, 10, "a")
    c.px(11, 10, "a")
    c.hline(1, 17, 16, "U")
    c.outline(0, 0, 18, 20)
    return c.img


def car() -> Image.Image:
    c = Canvas(46, 26)
    c.rect(2, 9, 42, 12, "N")
    c.rect(8, 2, 28, 9, "N")
    c.rect(10, 3, 11, 6, "n")
    c.rect(23, 3, 11, 6, "n")
    c.hline(10, 3, 11, "m")
    c.hline(23, 3, 11, "m")
    c.hline(2, 9, 42, "m")
    c.rect(2, 16, 42, 2, "B")
    c.px(3, 12, "a")
    c.px(42, 12, "r")
    for x in (9, 35):
        c.disc(x, 21, 3.5, "K")
        c.disc(x, 21, 1.5, "M")
    c.outline_alpha()
    return c.img


def fence() -> Image.Image:
    c = Canvas(16, 16)
    for x in (1, 13):
        c.rect(x, 3, 2, 12, "u")
        c.vline(x, 3, 12, "U")
    c.hline(0, 6, 16, "M")
    c.hline(0, 10, 16, "M")
    c.outline_alpha()
    return c.img


def crate() -> Image.Image:
    c = Canvas(16, 16)
    c.rect(1, 3, 14, 12, "u")
    c.rect(1, 3, 14, 3, "d")
    c.hline(1, 9, 14, "U")
    for i in range(12):
        c.px(2 + i, 14 - i // 2, "U")
    c.outline(0, 2, 16, 14)
    return c.img


def gas_tank() -> Image.Image:
    c = Canvas(10, 18)
    c.rect(1, 3, 8, 14, "b")
    c.vline(2, 4, 12, "m")
    c.vline(7, 4, 12, "B")
    c.rect(3, 1, 4, 2, "M")
    c.outline_alpha()
    return c.img


# --- Ground tiles (16x16) ----------------------------------------------------
def ground_dust(seed: int) -> Image.Image:
    rnd = random.Random(seed)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, "o")
    for _ in range(14):
        c.px(rnd.randrange(16), rnd.randrange(16), "d")
    for _ in range(10):
        c.px(rnd.randrange(16), rnd.randrange(16), "O")
    if seed % 3 == 0:
        x, y = rnd.randrange(2, 14), rnd.randrange(2, 14)
        c.px(x, y, "D")
        c.px(x + 1, y, "O")
    return c.img


def ground_asphalt(seed: int) -> Image.Image:
    rnd = random.Random(seed)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, "t")
    for _ in range(16):
        c.px(rnd.randrange(16), rnd.randrange(16), "T")
    for _ in range(4):
        c.px(rnd.randrange(16), rnd.randrange(16), "Q")
    return c.img


def ground_field(seed: int) -> Image.Image:
    rnd = random.Random(seed)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, "O")
    for y in (2, 7, 12):
        c.hline(0, y, 16, "D")
        for x in range(0, 16, 3):
            c.px(x + rnd.randint(0, 1), y - 1, "f")
            c.px(x + 1, y - 2, "v")
    return c.img


def ground_grass(seed: int) -> Image.Image:
    rnd = random.Random(seed)
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, "g")
    for _ in range(16):
        c.px(rnd.randrange(16), rnd.randrange(16), "G")
    for _ in range(8):
        c.px(rnd.randrange(16), rnd.randrange(16), "v")
    return c.img


def tiles() -> None:
    frames = (
        [ground_dust(s) for s in range(4)]
        + [ground_asphalt(s) for s in range(2)]
        + [ground_field(s) for s in range(2)]
        + [ground_grass(s) for s in range(2)]
    )
    strip(frames).save(os.path.join(OUT, "ground.png"))


# --- Blood decals (24x24) ----------------------------------------------------
def blood(seed: int) -> Image.Image:
    rnd = random.Random(1000 + seed)
    c = Canvas(24, 24)
    cx, cy = 12 + rnd.uniform(-2, 2), 12 + rnd.uniform(-2, 2)
    c.disc(cx, cy, rnd.uniform(4.5, 6.5), "R")
    c.disc(cx - 0.5, cy - 0.5, rnd.uniform(3, 4.5), "r")
    for _ in range(rnd.randint(4, 7)):  # streaks
        ang = rnd.uniform(0, 6.283)
        ln = rnd.uniform(5, 10)
        for k in range(int(ln)):
            x = cx + math.cos(ang) * (4 + k)
            y = cy + math.sin(ang) * (4 + k) * 0.8
            c.px(int(x), int(y), "r" if k < ln * 0.6 else "R")
    for _ in range(rnd.randint(5, 9)):  # droplets
        c.px(rnd.randrange(24), rnd.randrange(24), rnd.choice("rR"))
    return c.img



# --- Ground detail (16x16 overlays) -----------------------------------------
def detail_frames() -> list[Image.Image]:
    frames: list[Image.Image] = []
    # 0-2 dry grass tufts
    for seed in range(3):
        rnd = random.Random(200 + seed)
        c = Canvas(16, 16)
        bx = rnd.randint(4, 10)
        for k in range(rnd.randint(5, 8)):
            x = bx + rnd.randint(-3, 3)
            h = rnd.randint(2, 5)
            for j in range(h):
                c.px(x + (j // 3) * rnd.choice((-1, 1)), 13 - j, "d" if j == h - 1 else "O")
        c.hline(bx - 3, 14, 7, "D")
        frames.append(c.img)
    # 3-4 green weeds
    for seed in range(2):
        rnd = random.Random(300 + seed)
        c = Canvas(16, 16)
        cx = rnd.randint(5, 10)
        for k in range(6):
            x, y = cx + rnd.randint(-3, 3), 9 + rnd.randint(0, 4)
            c.px(x, y, "f")
            c.px(x, y - 1, "v")
        c.px(cx, 14, "F")
        c.px(cx + 1, 14, "F")
        frames.append(c.img)
    # 5-6 stones
    for seed in range(2):
        rnd = random.Random(400 + seed)
        c = Canvas(16, 16)
        for k in range(rnd.randint(2, 4)):
            x, y = rnd.randint(3, 11), rnd.randint(6, 12)
            c.rect(x, y, 2, 2, "Q")
            c.px(x, y, "q")
            c.hline(x, y + 2, 2, "D")
        frames.append(c.img)
    # 7-8 cracks in dry earth
    for seed in range(2):
        rnd = random.Random(500 + seed)
        c = Canvas(16, 16)
        x, y = rnd.randint(2, 6), rnd.randint(3, 12)
        for k in range(11):
            c.px(x, y, "D")
            x += 1
            y += rnd.choice((-1, 0, 0, 1))
            if rnd.random() < 0.25:
                c.px(x, y + 1, "D")
        frames.append(c.img)
    # 9 tyre ruts (tileable horizontally)
    c = Canvas(16, 16)
    for y in (4, 11):
        c.hline(0, y, 16, "O")
        c.hline(0, y + 1, 16, "D")
        for x in range(0, 16, 4):
            c.px(x, y, "D")
    frames.append(c.img)
    # 10 paving slab tile
    c = Canvas(16, 16)
    c.rect(0, 0, 16, 16, "q")
    c.hline(0, 7, 16, "Q")
    c.hline(0, 15, 16, "Q")
    c.vline(7, 0, 7, "Q")
    c.vline(15, 8, 8, "Q")
    c.vline(3, 8, 7, "Q")
    c.px(10, 3, "W")
    c.px(12, 11, "S")
    frames.append(c.img)
    # 11 road kerb (top edge of the road)
    c = Canvas(16, 16)
    c.rect(0, 12, 16, 4, "W")
    c.hline(0, 12, 16, "w")
    c.hline(0, 15, 16, "S")
    for x in range(0, 16, 8):
        c.vline(x, 12, 4, "S")
    frames.append(c.img)
    # 12 litter: a can and paper
    c = Canvas(16, 16)
    c.rect(5, 9, 2, 3, "m")
    c.px(5, 9, "i")
    c.rect(9, 11, 3, 2, "w")
    c.px(11, 11, "W")
    frames.append(c.img)
    # 13 dry bush
    rnd = random.Random(600)
    c = Canvas(16, 16)
    c.disc(8, 10, 5, "G")
    c.disc(7, 9, 3.5, "g")
    for _ in range(6):
        c.px(rnd.randint(4, 12), rnd.randint(6, 13), "O")
    c.outline_alpha()
    frames.append(c.img)
    return frames


def details() -> None:
    strip(detail_frames()).save(os.path.join(OUT, "detail.png"))


def decals() -> None:
    strip([blood(s) for s in range(4)]).save(os.path.join(OUT, "blood.png"))


def props() -> None:
    strip([house(v) for v in range(3)]).save(os.path.join(OUT, "house.png"))
    water_tower().save(os.path.join(OUT, "water_tower.png"))
    greenhouse().save(os.path.join(OUT, "greenhouse.png"))
    citrus_tree().save(os.path.join(OUT, "citrus_tree.png"))
    lamp_post().save(os.path.join(OUT, "lamp_post.png"))
    fence().save(os.path.join(OUT, "fence.png"))
    fence_side().save(os.path.join(OUT, "fence_side.png"))
    fridge().save(os.path.join(OUT, "fridge.png"))
    cupboard().save(os.path.join(OUT, "cupboard.png"))
    car().save(os.path.join(OUT, "car.png"))
    laundry_line().save(os.path.join(OUT, "laundry_line.png"))
    crate().save(os.path.join(OUT, "crate.png"))
    gas_tank().save(os.path.join(OUT, "gas_tank.png"))


def main() -> int:
    os.makedirs(OUT, exist_ok=True)
    characters()
    props()
    tiles()
    decals()
    details()
    print("sprites written to", os.path.normpath(OUT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
