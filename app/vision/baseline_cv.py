"""Offline vision baseline: colour segmentation + blob counting.

No network, no API key. It reads a shelf photo, finds package-shaped blobs in
each SKU label colour, counts them and estimates a size class from blob area.
It cannot read the printed label, so two SKUs with near-identical colours are
genuinely ambiguous to it. That is measured, not hidden.
"""
from pathlib import Path
from typing import List

import numpy as np
from PIL import Image
from scipy import ndimage

from ..domain.catalog import rows as catalog_rows
from .base import DetectedLine, VisionProvider

MIN_BLOB_PX = 180
COLOUR_TOLERANCE = 70


def _rgb(hexstr):
    return np.array([int(hexstr[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)


def _blob_areas(mask):
    """Connected-component areas of a boolean mask (4-connectivity)."""
    labels, n = ndimage.label(mask)
    if n == 0:
        return []
    counts = np.bincount(labels.ravel())[1:]
    return [int(c) for c in counts if c >= MIN_BLOB_PX]


class BaselineVision(VisionProvider):
    name = "baseline_cv"

    def extract(self, image_path: Path) -> List[DetectedLine]:
        img = Image.open(image_path).convert("RGB")
        img.thumbnail((900, 700))
        arr = np.asarray(img, dtype=np.float32)
        h, w, _ = arr.shape
        flat = arr.reshape(-1, 3)

        skus = catalog_rows()
        colours = {s["code"]: _rgb(s["label_rgb"]) for s in skus}

        # every pixel goes to its nearest catalog colour, and only if it is
        # close enough to be a package at all
        codes = list(colours)
        stack = np.stack([np.linalg.norm(flat - colours[c], axis=1) for c in codes], axis=1)
        nearest = np.argmin(stack, axis=1)
        nearest_dist = np.min(stack, axis=1).reshape(h, w)
        nearest = nearest.reshape(h, w)

        blobs_by_code = {}
        for i, code in enumerate(codes):
            mask = (nearest == i) & (nearest_dist < COLOUR_TOLERANCE)
            if mask.sum() < MIN_BLOB_PX:
                continue
            areas_here = _blob_areas(mask)
            if areas_here:
                blobs_by_code[code] = [(a, None) for a in areas_here]

        areas = [a for lst in blobs_by_code.values() for a, _ in lst]
        if not areas:
            return []
        areas.sort()
        s_cut = areas[len(areas) // 3]
        l_cut = areas[(2 * len(areas)) // 3]

        lines: List[DetectedLine] = []
        for code, blobs in blobs_by_code.items():
            if not blobs:
                continue
            a_list = [a for a, _ in blobs]
            med = float(np.median(a_list))
            spread = float(np.mean([abs(a - med) / med for a in a_list])) if med else 1.0
            size_class = "S" if med <= s_cut else ("L" if med > l_cut else "M")
            conf = max(0.35, min(0.95, 0.95 - spread * 0.9))
            meta = next(s for s in skus if s["code"] == code)
            lines.append(DetectedLine(
                raw_text=f"{meta['label_rgb']} label x{len(blobs)}",
                label_rgb=meta["label_rgb"],
                size_class=size_class,
                qty=len(blobs),
                confidence=round(conf, 3),
                detail={"median_blob_px": round(med, 1), "area_spread": round(spread, 3)},
            ))
        lines.sort(key=lambda l: -l.qty)
        return lines
