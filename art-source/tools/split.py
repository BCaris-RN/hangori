"""Step 1: background mask and frame split for each sprite sheet."""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage

import os
os.makedirs("build", exist_ok=True)
NAMES = ["hangori", "brisket", "mochi", "grubble", "sprig"]


def bg_mask(rgb):
    """Background = pixels connected to the border that are near-white, plus pale
    glow pixels (light, low contrast) connected to that background."""
    f = rgb.astype(np.int32)
    dist_white = np.sqrt(((255 - f) ** 2).sum(-1))
    near_white = dist_white < 60
    lab, _ = ndimage.label(near_white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    # pale glow: bright pixels touching the background (e.g. Mochi's halo)
    light = f.min(-1) > 175
    lab2, _ = ndimage.label(light | bg)
    keep = set(np.unique(lab2[bg])) - {0}
    bg2 = np.isin(lab2, list(keep)) & light
    # enclosed background (e.g. between a bow and its string): pure white pockets.
    # Cream art (frosting, napkins) averages well away from pure white, so it stays.
    lab3, n3 = ndimage.label(near_white & ~(bg | bg2))
    for i in range(1, n3 + 1):
        region = lab3 == i
        if region.sum() > 100 and dist_white[region].mean() < 6:
            bg2 |= region
    return bg | bg2


def frames(fg):
    """Split foreground into 5 frames by empty-column gaps."""
    lab, n = ndimage.label(fg, structure=np.ones((3, 3)))
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    clean = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 40])
    objs = ndimage.find_objects(lab)
    big = [i for i in np.argsort(-sizes)[:5] if sizes[i] > 3000]
    if len(big) == 5:
        # five separate bodies: attach every small piece to the body nearest in x
        boxes = {i: [objs[i][1].start, objs[i][0].start, objs[i][1].stop, objs[i][0].stop] for i in big}
        for j, s in enumerate(sizes):
            if j in big or s < 40:
                continue
            cx = (objs[j][1].start + objs[j][1].stop) / 2
            k = min(big, key=lambda i: 0 if boxes[i][0] <= cx <= boxes[i][2] else min(abs(cx - boxes[i][0]), abs(cx - boxes[i][2])))
            b = boxes[k]
            b[0] = min(b[0], objs[j][1].start); b[1] = min(b[1], objs[j][0].start)
            b[2] = max(b[2], objs[j][1].stop); b[3] = max(b[3], objs[j][0].stop)
        out = sorted((tuple(int(v) for v in b) for b in boxes.values()), key=lambda b: b[0])
        # per-frame masks, so neighbours that share columns don't bleed in
        owner = np.full(lab.shape, -1)
        for j, s in enumerate(sizes):
            if s < 40:
                continue
            cx = (objs[j][1].start + objs[j][1].stop) / 2
            owner[lab == j + 1] = int(np.argmin([0 if b[0] <= cx < b[2] else min(abs(cx - b[0]), abs(cx - b[2])) for b in out]))
        return clean, out, owner
    cols = clean.any(0)
    runs, start = [], None
    for x, c in enumerate(cols):
        if c and start is None:
            start = x
        if not c and start is not None:
            runs.append([start, x]); start = None
    if start is not None:
        runs.append([start, len(cols)])
    # merge runs separated by small gaps until 5 remain
    while len(runs) > 5:
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = int(np.argmin(gaps))
        runs[i] = [runs[i][0], runs[i + 1][1]]; del runs[i + 1]
    out = []
    for x0, x1 in runs:
        rows = np.where(clean[:, x0:x1].any(1))[0]
        out.append((x0, int(rows[0]), x1, int(rows[-1]) + 1))
    owner = np.full(lab.shape, -1)
    for k, (x0, _, x1, _) in enumerate(out):
        owner[:, x0:x1][clean[:, x0:x1]] = k
    return clean, out, owner


if __name__ == "__main__":
    report = {}
    for name in NAMES:
        rgb = np.array(Image.open(f"sheets/{name}.png").convert("RGB"))
        bg = bg_mask(rgb)
        clean, boxes, owner = frames(~bg)
        np.save(f"build/work_{name}_mask.npy", clean)
        np.save(f"build/work_{name}_owner.npy", owner)
        fgpix = rgb[clean]
        report[name] = {"boxes": boxes, "mean_fg": fgpix.mean(0).round().tolist()}
        print(name, len(boxes), boxes, report[name]["mean_fg"])
    json.dump(report, open("build/boxes.json", "w"))
