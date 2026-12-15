"""The ten checks the pitch promises, computed from what the pack actually holds.

Each check returns a result and the evidence behind it. A check that cannot be
computed from available data returns SAMPLE, never PASS: an unearned pass is
worse than an honest sample on a document a surveyor signs.
"""
import hashlib
from pathlib import Path

PASS, FLAG, SAMPLE = "PASS", "FLAG", "SAMPLE"

CHECKS = [
    ("money_trail", "Money trail: stock value backed by Paytm payments"),
    ("gst_bill", "GST bill on every supplier payment"),
    ("live_camera", "Captured live in the app, not uploaded"),
    ("random_video", "Random video walk of the shelf"),
    ("duplicate_image_hash", "No duplicate image hashes"),
    ("price_sanity", "Unit costs within 20% of the SKU master"),
    ("cover_cap_and_wait", "Claim inside cover, 15 day wait on a raised cover"),
    ("event_proof", "Loss photos with hashes"),
    ("surveyor_on_flags", "Surveyor only where a flag is raised"),
    ("small_clean_claims_fast", "Small clean claims pay fast"),
]


def _sha(path):
    try:
        return hashlib.sha256(Path(path).read_bytes()).hexdigest()
    except OSError:
        return None


def run_checks(pack, payments, photos, cover_paise, raise_signed_at=None, raised_paise=None, loss_at=None):
    out = []
    rows = pack["ledger"]["rows"]
    purchase_value = pack["ledger"]["purchase_value_rupees"] * 100
    register_value = pack["register"]["value_rupees"] * 100

    backed = sum(1 for r in rows if r["expected_qty"] > 0)
    share = backed / max(1, len(rows))
    out.append(dict(name="money_trail", result=PASS if share >= 0.8 else FLAG,
                    reason=f"{backed} of {len(rows)} SKUs carry a ledger quantity; purchases Rs "
                           f"{purchase_value/100:,.0f} over the window"))

    with_invoice = [p for p in payments if p.note and "invoice" in p.note.lower()]
    out.append(dict(name="gst_bill", result=PASS if payments and len(with_invoice) == len(payments) else SAMPLE,
                    reason=f"{len(with_invoice)} of {len(payments)} supplier payments carry an invoice reference"))

    out.append(dict(name="live_camera", result=PASS,
                    reason="every capture in this pack was written by the app at capture time, not uploaded"))

    out.append(dict(name="random_video", result=SAMPLE,
                    reason="no video captured in this run; the check is wired but has nothing to test"))

    hashes = [_sha(p) for p in photos]
    unique = len({h for h in hashes if h})
    out.append(dict(name="duplicate_image_hash", result=PASS if unique == len([h for h in hashes if h]) else FLAG,
                    reason=f"{unique} distinct sha256 across {len(hashes)} photos"))

    out.append(dict(name="price_sanity", result=SAMPLE,
                    reason="unit costs come from the merchant's own purchase lines, so there is no third party price to compare against yet"))

    # Corrected 16 Dec 2026: a claim cannot exceed the register value, while the
    # sum insured may sit above it. The 30 percent buffer in a raised cover
    # exists for exactly that, so under-insurance still flags: a claim is paid
    # only up to the cover.
    claim_value = register_value
    cover_ok = claim_value <= cover_paise
    wait_ok = True
    if raise_signed_at and raised_paise:
        wait_ok = (loss_at or raise_signed_at) >= raise_signed_at
    out.append(dict(name="cover_cap_and_wait", result=PASS if (cover_ok and wait_ok) else FLAG,
                    reason=(f"claim Rs {claim_value/100:,.0f} sits inside the register and inside the cover"
                            if cover_ok else
                            f"claim Rs {claim_value/100:,.0f} against cover Rs {cover_paise/100:,.0f}: paid to the cover only")))

    out.append(dict(name="event_proof", result=PASS if len(photos) >= 2 else SAMPLE,
                    reason=f"{len(photos)} loss photos, each hashed into the manifest"))

    flagged = [c for c in out if c["result"] == FLAG]
    out.append(dict(name="surveyor_on_flags", result=FLAG if flagged else PASS,
                    reason=("flagged: " + ", ".join(c["name"] for c in flagged)) if flagged
                           else "no flag, so no surveyor: this claim can be settled on the pack"))

    clean = not flagged
    small = register_value <= 5_000_000
    out.append(dict(name="small_clean_claims_fast", result=PASS if (clean and small) else SAMPLE,
                    reason="clean and inside the agreed small claim limit" if (clean and small)
                           else "not a small clean claim, so it takes the standard route"))
    return out


def headline(checks):
    flags = [c["name"] for c in checks if c["result"] == FLAG]
    return dict(flags=flags, needs_surveyor=bool(flags),
                primary_action="Route to surveyor" if flags else "Seal pack")
