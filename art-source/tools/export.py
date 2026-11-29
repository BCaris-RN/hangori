"""Step 3: write the app's sprite PNGs, the sprite manifest and the app icons."""
import json
import os
import numpy as np
from PIL import Image, ImageDraw

NAMES = ["hangori", "brisket", "mochi", "grubble", "sprig"]
OUT = "../public"
BG = (26, 26, 46, 255)        # theme background, #1a1a2e
PUMPKIN = (247, 147, 30, 255)

manifest = {}
for n in NAMES:
    os.makedirs(f"{OUT}/sprites/{n}", exist_ok=True)
    frames = [Image.open(f"build/native_{n}_{k}.png") for k in range(5)]
    canvas = max(max(f.width, f.height) for f in frames)
    manifest[n] = {"canvas": canvas,
                   "frames": [{"stage": k, "w": f.width, "h": f.height} for k, f in enumerate(frames)]}
    for k, f in enumerate(frames):
        f.save(f"{OUT}/sprites/{n}/{k}.png", optimize=True)

json.dump({
    "pixelArt": True,
    "note": "Stage 0 is the egg. Each PNG is cropped tight at native size. canvas is the size of the "
            "companion's biggest frame, so stages can be drawn bottom-centred at one shared scale and growth shows.",
    "companions": manifest,
}, open("../src/ui/sprite-manifest.json", "w"), indent=2)

# App icon: Hangori's horned stage-2 head on the app's dark purple, with a pumpkin disc.
os.makedirs(f"{OUT}/icons", exist_ok=True)
head = Image.open("build/native_hangori_2.png").crop((0, 0, 42, 34))
head = head.crop(head.getbbox())


def icon(size, scale):
    im = Image.new("RGBA", (size, size), BG)
    r, c = int(size * 0.36), size // 2
    ImageDraw.Draw(im).ellipse((c - r, c - r, c + r, c + r), fill=PUMPKIN)
    h = head.resize((head.width * scale, head.height * scale), Image.NEAREST)
    im.alpha_composite(h, ((size - h.width) // 2, (size - h.height) // 2 + int(size * 0.02)))
    return im


icon(512, 8).save(f"{OUT}/icons/icon-512.png", optimize=True)
icon(192, 3).save(f"{OUT}/icons/icon-192.png", optimize=True)
icon(180, 3).save(f"{OUT}/icons/apple-touch-icon.png", optimize=True)
icon(192, 3).resize((32, 32), Image.LANCZOS).save(f"{OUT}/icons/favicon-32.png", optimize=True)
