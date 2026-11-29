"""Step 2: snap each frame to its true pixel grid, clean the palette, save PNGs."""
import json
import numpy as np
from PIL import Image

NAMES = ["hangori", "brisket", "mochi", "grubble", "sprig"]
boxes = json.load(open("build/boxes.json"))


def grid_error(rgb, mask, s, ox, oy):
    h, w = mask.shape
    ys, xs = np.nonzero(mask)
    ix = np.floor((xs - ox) / s).astype(int)
    iy = np.floor((ys - oy) / s).astype(int)
    key = (iy - iy.min()) * (ix.max() - ix.min() + 1) + (ix - ix.min())
    n = np.bincount(key)
    err = 0.0
    for c in range(3):
        v = rgb[ys, xs, c].astype(float)
        m1 = np.bincount(key, v) / np.maximum(n, 1)
        err += ((v - m1[key]) ** 2).sum()
    return err / len(xs)


def best_grid(rgb, mask):
    best = None
    for s in np.arange(5.30, 6.31, 0.05):
        for ox in np.arange(0, s, 1.0):
            for oy in np.arange(0, s, 1.0):
                e = grid_error(rgb, mask, s, ox, oy)
                if best is None or e < best[0]:
                    best = (e, s, ox, oy)
    e, s, ox, oy = best
    # fine phase refinement
    for dx in np.arange(-0.75, 0.76, 0.25):
        for dy in np.arange(-0.75, 0.76, 0.25):
            e2 = grid_error(rgb, mask, s, ox + dx, oy + dy)
            if e2 < best[0]:
                best = (e2, s, ox + dx, oy + dy)
    return best


def downsample(rgb, mask, s, ox, oy):
    h, w = mask.shape
    nx = int(np.ceil((w - ox) / s)) + 1
    ny = int(np.ceil((h - oy) / s)) + 1
    out = np.zeros((ny, nx, 4), np.uint8)
    for j in range(ny):
        y0, y1 = oy + j * s, oy + (j + 1) * s
        for i in range(nx):
            x0, x1 = ox + i * s, ox + (i + 1) * s
            # inner part of the cell, away from blurry edges
            ya, yb = int(np.ceil(y0 + s * 0.25)), int(np.floor(y1 - s * 0.25))
            xa, xb = int(np.ceil(x0 + s * 0.25)), int(np.floor(x1 - s * 0.25))
            ya, xa = max(ya, 0), max(xa, 0)
            yb, xb = min(yb, h - 1), min(xb, w - 1)
            if yb < ya or xb < xa:
                continue
            cm = mask[ya:yb + 1, xa:xb + 1]
            if cm.mean() < 0.5:
                continue
            px = rgb[ya:yb + 1, xa:xb + 1][cm]
            out[j, i, :3] = np.median(px, 0)
            out[j, i, 3] = 255
    # trim empty border
    a = out[..., 3] > 0
    rows, cols = np.where(a.any(1))[0], np.where(a.any(0))[0]
    return out[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]


def quantize(frames, ncolors=48):
    """One palette per companion so all five stages share exact colors."""
    opaque = np.concatenate([f[f[..., 3] > 0][:, :3] for f in frames])
    strip = Image.fromarray(opaque.reshape(-1, 1, 3))
    pal_img = strip.quantize(colors=ncolors, method=Image.Quantize.MEDIANCUT)
    out = []
    for f in frames:
        rgb = Image.fromarray(f[..., :3]).quantize(palette=pal_img, dither=Image.Dither.NONE).convert("RGB")
        g = np.array(rgb)
        g = np.dstack([g, f[..., 3]])
        out.append(g)
    return out


def despeckle(f):
    """Drop isolated single opaque pixels (stray background bits)."""
    a = f[..., 3] > 0
    p = np.pad(a, 1)
    nb = sum(np.roll(np.roll(p, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)
             if (dy, dx) != (0, 0))[1:-1, 1:-1]
    f = f.copy()
    f[a & (nb <= 1), 3] = 0
    return f


if __name__ == "__main__":
    report = {}
    for name in NAMES:
        rgb = np.array(Image.open(f"sheets/{name}.png").convert("RGB"))
        owner = np.load(f"build/work_{name}_owner.npy")
        frames = []
        for k, (x0, y0, x1, y1) in enumerate(boxes[name]["boxes"]):
            sub = rgb[y0:y1, x0:x1]
            m = owner[y0:y1, x0:x1] == k
            # every sheet is a 240 x 131 pixel image upscaled to 1408 x 768
            s = 1408 / 240
            ox, oy = (5.5 - x0) % s, (5.25 - y0) % s
            f = despeckle(downsample(sub, m, s, ox - s, oy - s))
            frames.append(f)
            print(name, k, f.shape[:2])
        frames = quantize(frames)
        for k, f in enumerate(frames):
            Image.fromarray(f, "RGBA").save(f"build/native_{name}_{k}.png")
        report[name] = [list(f.shape[:2]) for f in frames]
    json.dump(report, open("build/native_sizes.json", "w"))
