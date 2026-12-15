"""Line -> SKU matching.

Two signals: the carton colour the detector reported, and the size class it
estimated from blob area. Colour decides; size only breaks a tie. Ambiguity is
judged on colour distance alone, so a near-twin pair is always flagged and
never silently picked. A text-reading provider can pass the printed brand and
settle it.
"""
from dataclasses import dataclass

from .catalog import rows as catalog_rows

# RGB distance inside which two SKUs are treated as indistinguishable by colour.
AMBIGUITY_RGB = 45.0
# A pixel group this far from every SKU is not a package we know.
MAX_MATCH_RGB = 150.0
SIZE_BONUS = 0.03


def _rgb(hexstr):
    return tuple(int(hexstr[i:i + 2], 16) for i in (1, 3, 5))


def _dist(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b)) ** 0.5


@dataclass
class Match:
    sku: dict | None
    method: str
    score: float
    ambiguous_with: list
    reason: str


def match_line(line, catalog=None, text_hint: str | None = None) -> Match:
    catalog = catalog or catalog_rows()
    if text_hint:
        for sku in catalog:
            hay = f"{sku['brand']} {sku['name']} {sku['pack']}".lower()
            if text_hint.lower() in hay:
                return Match(sku, "text", 0.99, [], f"printed label names {sku['brand']}")

    target = _rgb(line.label_rgb)
    scored = sorted(((_dist(target, _rgb(s["label_rgb"])), s) for s in catalog), key=lambda t: t[0])
    best_d, best = scored[0]
    if best_d > MAX_MATCH_RGB:
        return Match(None, "no_match", 0.0, [], f"colour {line.label_rgb} is {best_d:.0f} from every SKU")

    rivals = [(d, s) for d, s in scored[1:] if d - best_d <= AMBIGUITY_RGB]
    if rivals:
        # prefer the rival whose size class agrees with the blob area, then the closer colour
        pool = [(best_d, best)] + rivals
        if line.size_class:
            pool.sort(key=lambda t: (t[1]["size_class"] != line.size_class, t[0]))
        else:
            pool.sort(key=lambda t: t[0])
        pick_d, pick = pool[0]
        others = [s["code"] for _, s in pool if s["code"] != pick["code"]]
        return Match(pick, "colour_ambiguous", round(min(0.62, 1 - pick_d / 441), 3), others,
                     f"colour {line.label_rgb} also fits {', '.join(others)}")

    score = 1 - best_d / 441
    if line.size_class and best["size_class"] == line.size_class:
        score += SIZE_BONUS
    return Match(best, "colour", round(min(score, 0.95), 3), [], f"colour distance {best_d:.0f}")
