"""Build the 30-case eval set with ground truth.

Each case is a synthetic shelf photo plus the exact list of SKUs and quantities
drawn into it. Three case families:
  clean      - every SKU visible and countable
  occluded   - one SKU is turned away / faded, so a detector should miss it
  ambiguous  - two SKUs with near-identical package colours are on the shelf,
               so a colour-only detector has to guess between them
"""
import json
import random
from pathlib import Path

from app.domain.catalog import rows as catalog_rows
from app.vision.synth import write_case

OUT = Path(__file__).parent / "cases"
CODES = [r["code"] for r in catalog_rows()]
NEAR_TWINS = [("TOOR-DAL", "CHANA-DAL"), ("OIL-SUN-1L", "OIL-MUST-1L"), ("RICE-SELA", "SUGAR-1K")]


def build(n_clean=24, n_occluded=3, n_ambiguous=3, seed=2026):
    rnd = random.Random(seed)
    cases = []
    idx = 0
    for family, count in (("clean", n_clean), ("occluded", n_occluded), ("ambiguous", n_ambiguous)):
        for _ in range(count):
            idx += 1
            case_id = f"case-{idx:02d}-{family}"
            picks = rnd.sample(CODES, k=rnd.randint(4, 8))
            items = [(c, rnd.randint(1, 6)) for c in picks]
            missing, occlude = (), ()
            if family == "occluded":
                hidden = rnd.choice(picks)
                items = [(c, q) for c, q in items if c != hidden]
                items.append((hidden, rnd.randint(1, 4)))
                missing = (hidden,)
            if family == "ambiguous":
                pair = rnd.choice(NEAR_TWINS)
                for c in pair:
                    if c not in [x for x, _ in items]:
                        items.append((c, rnd.randint(2, 5)))
            truth = write_case(OUT, case_id, items, seed=rnd.randint(1, 10**6),
                               missing=missing, occlude=occlude)
            truth["family"] = family
            (OUT / f"{case_id}.json").write_text(json.dumps(truth, indent=2))
            cases.append(truth)
    (OUT / "index.json").write_text(json.dumps(
        [{"case_id": c["case_id"], "family": c["family"], "items": c["items"]} for c in cases], indent=2))
    return cases


if __name__ == "__main__":
    cases = build()
    print(f"wrote {len(cases)} cases to {OUT}")
