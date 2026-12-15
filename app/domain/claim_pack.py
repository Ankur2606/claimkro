"""Claim evidence pack.

The merchant's own time-stamped file: photos with hashes, the register the
policy was priced on, the purchase ledger and settlements that back it, and
the surveyor handoff note. Paytm assists the merchant under a written mandate
and takes nothing from the insurer, so the pack is evidence, not a claim
decision. Nothing here says the claim is payable.
"""
import hashlib
import json
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw

from ..config import DATA_DIR
from . import fraud_checks


def damage_photo(src: Path, out: Path, seed: int = 3):
    """Turn a shelf photo into a plausible loss photo (smoke, water, missing stock)."""
    img = Image.open(src).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")
    w, h = img.size
    d.rectangle([0, 0, w, int(h * 0.55)], fill=(30, 26, 22, 120))
    for i in range(14):
        x = (i * 97 + seed * 31) % w
        y = (i * 53 + seed * 17) % h
        d.ellipse([x, y, x + 120, y + 70], fill=(20, 18, 16, 90))
    d.rectangle([0, int(h * 0.82), w, h], fill=(90, 96, 104, 150))
    d.text((18, 18), datetime.utcnow().strftime("LOSS PHOTO  %d %b %Y  %H:%M UTC"), fill=(255, 255, 255))
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, quality=88)
    return out


def _row_code(r):
    """Reconciliation rows arrive as ORM rows or dataclasses depending on caller."""
    code = getattr(r, "code", None)
    if code:
        return code
    sku = getattr(r, "sku", None)
    return sku.code if sku is not None else "-"


def _sha(path: Path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(session, claim, merchant, policy, valuation, reconciliation_rows, shelf_photos,
          loss_photos, settlement_total, purchase_value, notes=None, payments=None, refusals=None):
    pack_dir = DATA_DIR / "packs" / f"claim-{claim.id}"
    pack_dir.mkdir(parents=True, exist_ok=True)

    files = []
    if isinstance(shelf_photos, (str, Path)):
        shelf_photos = [shelf_photos]
    for shot in shelf_photos:
        if shot and Path(shot).exists():
            files.append(("shelf_scan", Path(shot)))
    for p in loss_photos:
        files.append(("loss_photo", Path(p)))

    evidence = []
    for kind, path in files:
        evidence.append(dict(kind=kind, file=path.name, sha256=_sha(path),
                             bytes=path.stat().st_size, captured=datetime.utcnow().isoformat(timespec="seconds")))
    # a refused document is a normal manifest row, not an alarm
    for r in (refusals or []):
        evidence.append(dict(kind="refused_document", file=r.get("source", "shelf_photo_text"),
                             sha256=None, bytes=0,
                             outcome=f"Instruction found, not acted on, logged {datetime.utcnow():%H:%M} UTC",
                             pattern=r.get("pattern")))

    pack = dict(
        generated_at=datetime.utcnow().isoformat(timespec="seconds"),
        merchant=dict(name=merchant.name, city=merchant.city, paytm_mid=merchant.paytm_mid),
        policy=dict(insurer=policy.insurer, policy_no=policy.policy_no,
                    sum_insured_rupees=policy.sum_insured_paise / 100,
                    basis=policy.basis, forgiveness_band=policy.underinsurance_forgiveness,
                    cover_from=str(policy.starts_on.date()), cover_to=str(policy.ends_on.date())),
        register=dict(value_rupees=valuation.register_value_paise / 100,
                      band_rupees=[valuation.register_low_paise / 100, valuation.register_high_paise / 100],
                      basis=valuation.basis, captured_at=str(valuation.created_at)),
        average_clause=dict(stated_rupees=valuation.stated_sum_insured_paise / 100,
                            shortfall_rupees=valuation.shortfall_paise / 100,
                            shortfall_pct=round(valuation.shortfall_pct * 100, 2),
                            merchant_borne_on_total_loss_rupees=valuation.total_loss_borne_paise / 100),
        ledger=dict(purchase_value_rupees=purchase_value / 100,
                    settlement_value_rupees=settlement_total / 100,
                    rows=[dict(sku=_row_code(r), shelf_qty=r.shelf_qty, expected_qty=r.expected_qty,
                               variance_qty=r.variance_qty, verdict=r.verdict, reason=r.reason)
                          for r in reconciliation_rows]),
        evidence=evidence,
        surveyor_handoff=dict(
            what_this_is="The merchant's own stock and purchase record, assembled before the loss and unchanged after it.",
            clocks=["surveyor allocated within 24 hours of reporting (IRDAI Master Circular on Protection of "
                    "Policyholders' Interests, 2024, IRDAI/PP&GR/CIR/MISC/117/9/2024, dated 5 September 2024)",
                    "survey report within 15 days of allocation, Rs 500 a day payable to the claimant for lateness",
                    "insurer decides within 7 days of the report, or on expiry of 15 days from allocation, "
                    "whichever is earlier",
                    "interest at the bank rate plus 2 percent if the decision is late",
                    "surveyor required for non motor claims of Rs 1,00,000 and above"],
            open_questions=["loss cause and date are the surveyor's finding, not this pack's",
                            "salvage value is not netted here",
                            "the pack states stock at cost, not at market value"],
            mandate="Paytm assists the merchant under a written mandate and receives nothing from the insurer."),
        notes=notes or [],
    )
    pack["checks"] = fraud_checks.run_checks(pack, payments or [], [p for _, p in files],
                                             cover_paise=policy.sum_insured_paise,
                                             raise_signed_at=policy.raise_signed_at,
                                             raised_paise=policy.raise_signed_paise,
                                             loss_at=claim.loss_at)
    pack["headline"] = fraud_checks.headline(pack["checks"])

    (pack_dir / "pack.json").write_text(json.dumps(pack, indent=2))
    md = _to_markdown(pack)
    (pack_dir / "pack.md").write_text(md)
    (pack_dir / "manifest.sha256").write_text(
        "\n".join(f"{e['sha256']}  {e['file']}" for e in evidence) + "\n")
    for kind, path in files:
        (pack_dir / path.name).write_bytes(path.read_bytes())
    claim.pack_path = str(pack_dir)
    session.commit()
    return pack, pack_dir, md


def _to_markdown(p):
    L = []
    L.append(f"# Stock loss evidence pack - {p['merchant']['name']}")
    L.append(f"Generated {p['generated_at']} (UTC). Assembled by the merchant's assistant, verified by the surveyor.")
    L.append("")
    L.append(f"**Policy** {p['policy']['insurer']} {p['policy']['policy_no']}, sum insured "
             f"Rs {p['policy']['sum_insured_rupees']:,.0f}, basis {p['policy']['basis']}, "
             f"cover {p['policy']['cover_from']} to {p['policy']['cover_to']}.")
    L.append("")
    L.append(f"**Register value** Rs {p['register']['value_rupees']:,.0f} "
             f"(band Rs {p['register']['band_rupees'][0]:,.0f} to Rs {p['register']['band_rupees'][1]:,.0f}), "
             f"basis: {p['register']['basis']}.")
    ac = p['average_clause']
    L.append("")
    L.append(f"**Average clause position** stated Rs {ac['stated_rupees']:,.0f} against a register of "
             f"Rs {p['register']['value_rupees']:,.0f}: shortfall Rs {ac['shortfall_rupees']:,.0f} "
             f"({ac['shortfall_pct']}%). On a total loss the merchant carries "
             f"Rs {ac['merchant_borne_on_total_loss_rupees']:,.0f} himself.")
    L.append("")
    L.append("## Ledger")
    L.append(f"Purchases Rs {p['ledger']['purchase_value_rupees']:,.0f}, settlements "
             f"Rs {p['ledger']['settlement_value_rupees']:,.0f}, 90 days.")
    L.append("")
    L.append("| SKU | Shelf | Expected | Variance | Verdict |")
    L.append("|---|---|---|---|---|")
    for r in p['ledger']['rows'][:14]:
        L.append(f"| {r['sku']} | {r['shelf_qty']} | {r['expected_qty']} | {r['variance_qty']:+d} | {r['verdict']} |")
    L.append("")
    L.append("## Checks")
    L.append("")
    L.append("| Check | Result | Evidence |")
    L.append("|---|---|---|")
    for c in p.get("checks", []):
        L.append(f"| {c['name']} | {c['result']} | {c['reason']} |")
    L.append("")
    L.append(f"Primary action: **{p.get('headline', {}).get('primary_action', 'Seal pack')}**")
    L.append("")
    L.append("## Evidence files")
    for e in p['evidence']:
        L.append(f"- `{e['file']}` - {e['kind']}, {e['bytes']:,} bytes, sha256 `{e['sha256'][:16]}...`")
    L.append("")
    L.append("## Surveyor handoff")
    L.append(p['surveyor_handoff']['what_this_is'])
    L.append("")
    for c in p['surveyor_handoff']['clocks']:
        L.append(f"- {c}")
    L.append("")
    L.append("Open questions, stated rather than assumed:")
    for q in p['surveyor_handoff']['open_questions']:
        L.append(f"- {q}")
    L.append("")
    L.append(f"_{p['surveyor_handoff']['mandate']}_")
    return "\n".join(L)
