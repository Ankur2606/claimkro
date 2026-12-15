"""Synthetic but internally consistent shop: 12 fast-moving SKUs, 90 days of
Paytm supplier payments with invoice lines, and 90 days of settlements.

The photo the demo scans is generated from this ledger, so the register and
the shelf photo agree except where the scenario deliberately breaks them.
"""
import random
from datetime import datetime, timedelta
from pathlib import Path

from .config import DATA_DIR
from .domain.catalog import rows as catalog_rows
from .models import Merchant, Policy, PurchaseLine, Settlement, Sku, SupplierPayment

# COKE-750 is deliberately left out: it shares a carton colour with THUMS-750, and the
# demo merchant carries one red cola. The twin pair still exists in the master and in
# the eval set, which is where the ambiguity is measured.
FAST_MOVERS = ["PARLEG-80", "BRIT-GD", "LAYS-52", "MAGGI-70", "KURK-90", "THUMS-750",
               "AMUL-BTR", "TATA-SLT", "AASH-ATTA", "FORT-OIL", "COLG-200", "SURF-1K"]
SUPPLIERS = ["Sharma Distributors", "Bhopal FMCG Agency", "Malwa Beverages", "Singh Wholesale"]
SOLD_FRACTION = 0.80          # share of purchase value that the settlements imply was sold
CARTONS_PER_DELIVERY = (44, 82)   # one package drawn in the shelf photo is one carton
DAYS = 90


def seed(session, reset=False):
    if reset:
        for model in (PurchaseLine, SupplierPayment, Settlement, Sku, Policy, Merchant):
            session.query(model).delete()
        session.commit()

    existing = session.query(Merchant).first()
    if existing:
        return existing

    merchant = Merchant(name="Sharma Kirana Store", city="Bhopal", paytm_mid="PAYTM-MID-8842119")
    session.add(merchant)
    session.flush()

    policy = Policy(merchant_id=merchant.id, insurer="ICICI Lombard", policy_no="IL-SHOP-4417-2026",
                    sum_insured_paise=800_000_00, basis="sum_insured", underinsurance_forgiveness=0.15,
                    starts_on=datetime(2026, 4, 1), ends_on=datetime(2027, 3, 31))
    session.add(policy)

    catalog = {r["code"]: r for r in catalog_rows()}
    skus = {}
    for code, meta in catalog.items():
        sku = Sku(code=code, name=meta["name"], brand=meta["brand"], pack=meta["pack"], unit=meta["unit"],
                  mrp_paise=meta["mrp_paise"], cost_paise=meta["cost_paise"], label_rgb=meta["label_rgb"],
                  category=meta["category"], units_per_carton=meta["units_per_carton"])
        session.add(sku)
        skus[code] = sku
    session.flush()

    rnd = random.Random(7)
    start = datetime.utcnow() - timedelta(days=DAYS)
    total_purchase = 0
    payment_no = 0
    # one delivery every 9 days: 10 deliveries, 4-6 invoice lines each
    for d in range(0, DAYS, 9):
        when = start + timedelta(days=d, hours=rnd.randint(9, 18))
        supplier = SUPPLIERS[payment_no % len(SUPPLIERS)]
        lines = rnd.sample(FAST_MOVERS, k=rnd.randint(4, 6))
        amount = 0
        payment = SupplierPayment(merchant_id=merchant.id, supplier=supplier, amount_paise=0,
                                  utr=f"UTR{rnd.randint(10**9, 10**10 - 1)}{payment_no:02d}",
                                  paid_at=when, channel="paytm_upi",
                                  note=f"invoice {supplier.split()[0][:4].upper()}/{2600 + payment_no}")
        session.add(payment)
        session.flush()
        for code in lines:
            qty = rnd.randint(*CARTONS_PER_DELIVERY)
            meta = catalog[code]
            unit_cost = int(meta["carton_cost_paise"] * rnd.uniform(0.97, 1.03))
            amount += qty * unit_cost
            total_purchase += qty * unit_cost
            session.add(PurchaseLine(merchant_id=merchant.id, payment_id=payment.id, sku_id=skus[code].id,
                                     qty=qty, unit_cost_paise=unit_cost, purchased_on=when))
        payment.amount_paise = amount
        payment_no += 1

    # settlements: daily, summing to SOLD_FRACTION of purchase value
    sales_total = int(total_purchase * SOLD_FRACTION)
    weights = [1.0 + 0.45 * ((d % 7) in (5, 6)) + rnd.uniform(-0.25, 0.25) for d in range(DAYS)]
    wsum = sum(weights)
    for d, w in enumerate(weights):
        amount = int(sales_total * w / wsum)
        session.add(Settlement(merchant_id=merchant.id,
                               settled_at=start + timedelta(days=d + 1, hours=6),
                               amount_paise=int(amount * 0.985), gross_sales_paise=amount,
                               bank_ref=f"STL{d:04d}{rnd.randint(1000, 9999)}"))
    session.commit()
    return merchant


def sku_index(session):
    """Carton-level view of the SKU master: every quantity in the register is cartons."""
    from .models import Sku
    out = {}
    for s in session.query(Sku).all():
        per = s.units_per_carton or 1
        out[s.id] = dict(code=s.code, name=s.name, mrp_paise=s.mrp_paise * per,
                         cost_paise=s.cost_paise * per, units_per_carton=per)
    return out


def ledger_snapshot(session, merchant_id):
    """Purchases grouped by SKU and the settlement total, for the agent context."""
    lines = session.query(PurchaseLine).filter_by(merchant_id=merchant_id).all()
    sales = sum(s.gross_sales_paise for s in session.query(Settlement).filter_by(merchant_id=merchant_id).all())
    return lines, sales


def expected_shelf_qty(session, merchant_id, skus_by_id):
    """What the ledger says should be on the shelf, using the same allocation
    the reconciliation uses, so the demo photo can be generated from it."""
    lines, sales_total = ledger_snapshot(session, merchant_id)
    from .domain.reconcile import build
    rec = build(lines, sales_total, {}, skus_by_id)
    return {r.sku_id: r.expected_qty for r in rec.rows}
