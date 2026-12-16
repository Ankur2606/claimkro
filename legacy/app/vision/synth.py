"""Synthetic shelf photos with exact ground truth.

A case is a list of (sku_code, qty). The generator lays the units out along
shelf rows without overlap, draws each one in the SKU's package colour with a
printed label band, then applies a horizontal light falloff, mild blur and
sensor noise so it reads like a phone photo. Ground truth is the input list,
so the eval set never depends on what any detector thinks it saw.
"""
import json
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from ..domain.catalog import rows as catalog_rows

BY_CODE = {r["code"]: r for r in catalog_rows()}

WIDTH = 1600
MARGIN = 30
ROW_H = 92
SHELF_THICK = 9


def _size_px(size_class):
    return {"S": (46, 56), "M": (54, 66), "L": (62, 80)}[size_class]


def _layout(items, rnd):
    rows, cur, x = [], [], MARGIN
    for code, qty in items:
        w, h = _size_px(BY_CODE[code]["size_class"])
        for _ in range(qty):
            if x + w > WIDTH - MARGIN:
                rows.append(cur)
                cur, x = [], MARGIN
            cur.append((code, x, w, h))
            x += w + rnd.randint(4, 10)
    if cur:
        rows.append(cur)
    return rows


def generate(path: Path, items, seed: int = 0, missing=(), occlude=()):
    """items: list of (code, qty). missing: codes drawn turned away (not countable)."""
    rnd = random.Random(seed)
    rows = _layout(items, rnd)
    height = MARGIN + len(rows) * ROW_H + 60
    img = Image.new("RGB", (WIDTH, height), (236, 232, 224))
    d = ImageDraw.Draw(img)

    for i in range(len(rows) + 1):
        y = MARGIN + i * ROW_H
        d.rectangle([0, y, WIDTH, y + SHELF_THICK], fill=(146, 118, 88))

    for r, row in enumerate(rows):
        baseline = MARGIN + (r + 1) * ROW_H - 6
        for code, x, w, h in row:
            meta = BY_CODE[code]
            hidden = code in missing
            faded = code in occlude
            fill = tuple(int(meta["label_rgb"][i:i + 2], 16) for i in (1, 3, 5))
            if hidden:
                fill = (228, 224, 216)
            box = [x, baseline - h, x + w, baseline]
            d.rounded_rectangle(box, radius=4, fill=fill, outline=(48, 48, 48))
            if not hidden:
                ly = box[1] + int(h * 0.30)
                d.rectangle([box[0] + 3, ly, box[2] - 3, ly + int(h * 0.42)], fill=(250, 250, 248))
                d.text((box[0] + 5, ly + 3), meta["brand"][:10], fill=(15, 15, 15))
                d.text((box[0] + 5, ly + int(h * 0.2)), f"{meta['units_per_carton']}u", fill=(70, 70, 70))
            if faded:
                d.rectangle(box, fill=(214, 210, 203))

    # horizontal light falloff that keeps hue, then blur and noise
    import numpy as np
    arr = np.asarray(img, dtype=np.float32)
    ramp = np.linspace(1.0, 0.93, WIDTH, dtype=np.float32)[None, :, None]
    arr = np.clip(arr * ramp, 0, 255)
    img = Image.fromarray(arr.astype("uint8")).filter(ImageFilter.GaussianBlur(0.5))
    px = img.load()
    for _ in range(int(WIDTH * height * 0.012)):
        x0 = rnd.randrange(WIDTH)
        y0 = rnd.randrange(height)
        r, g, b = px[x0, y0]
        n = rnd.randint(-8, 8)
        px[x0, y0] = (max(0, min(255, r + n)), max(0, min(255, g + n)), max(0, min(255, b + n)))

    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    return {"path": str(path), "items": [{"code": c, "qty": q} for c, q in items],
            "hidden": list(missing), "occluded": list(occlude)}


def generate_set(out_dir: Path, items, seed: int = 0, photos: int = 3, missing=()):
    """Split the shelf across a few photos, the way a real sweep is shot.

    One photo of a ten lakh shop is seven hundred cartons and the detector starts
    merging neighbours. Three photos of about a third each keeps every carton
    separable, and the register is the sum.
    """
    out_dir.mkdir(parents=True, exist_ok=True)
    buckets = [[] for _ in range(photos)]
    for i, (code, qty) in enumerate(sorted(items)):
        per = qty // photos
        for b in range(photos):
            take = per + (1 if b < qty % photos else 0)
            if take:
                buckets[b].append((code, take))
    shots = []
    for i, bucket in enumerate(buckets):
        path = out_dir / f"shelf-{seed}-{i + 1}.png"
        truth = generate(path, bucket, seed=seed + i, missing=missing)
        shots.append(truth)
    return shots


def write_case(out_dir: Path, case_id: str, items, seed: int, missing=(), occlude=()):
    out_dir.mkdir(parents=True, exist_ok=True)
    truth = generate(out_dir / f"{case_id}.png", items, seed=seed, missing=missing, occlude=occlude)
    truth["case_id"] = case_id
    (out_dir / f"{case_id}.json").write_text(json.dumps(truth, indent=2))
    return truth
