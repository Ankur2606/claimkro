"""Register reconciliation.

Purchases come from the merchant's Paytm supplier payments (each payment
carries invoice lines). Sales come from Paytm settlements, which are rupee
totals with no SKU detail, so sales are allocated to SKUs pro rata to the
purchase mix and converted to units at MRP. Expected on hand = purchased -
estimated sold. The shelf scan says what is actually there. The gap is the
finding, and its verdict depends on its size and its direction.
"""
from dataclasses import dataclass, field

from ..config import UNEXPLAINED_SHORTFALL_TOLERANCE


@dataclass
class SkuLedger:
    sku_id: int
    code: str
    purchased_qty: int = 0
    purchased_value_paise: int = 0
    sold_qty_est: int = 0
    shelf_qty: int = 0
    expected_qty: int = 0
    variance_qty: int = 0
    variance_paise: int = 0
    verdict: str = "match"
    reason: str = ""

    def as_dict(self):
        return dict(self.__dict__)


@dataclass
class Reconciliation:
    rows: list = field(default_factory=list)
    purchases_value_paise: int = 0
    sales_value_paise: int = 0
    unexplained_shortfall_paise: int = 0
    unrecorded_paise: int = 0
    matched_share: float = 0.0

    def as_dict(self):
        return dict(rows=[r.as_dict() for r in self.rows],
                    purchases_value_paise=self.purchases_value_paise,
                    sales_value_paise=self.sales_value_paise,
                    unexplained_shortfall_paise=self.unexplained_shortfall_paise,
                    unrecorded_paise=self.unrecorded_paise,
                    matched_share=round(self.matched_share, 4))


def build(purchase_lines, sales_total_paise, shelf_qty_by_sku, skus_by_id, tolerance=None):
    """purchase_lines: rows with sku_id, qty, unit_cost_paise.
    shelf_qty_by_sku: {sku_id: qty} from the vision step.
    """
    tol = UNEXPLAINED_SHORTFALL_TOLERANCE if tolerance is None else tolerance
    ledgers = {}
    total_purchase = 0
    for pl in purchase_lines:
        led = ledgers.setdefault(pl.sku_id, SkuLedger(sku_id=pl.sku_id, code=skus_by_id[pl.sku_id]["code"]))
        led.purchased_qty += pl.qty
        led.purchased_value_paise += pl.qty * pl.unit_cost_paise
        total_purchase += pl.qty * pl.unit_cost_paise

    for sku_id, led in ledgers.items():
        if total_purchase <= 0:
            continue
        share = led.purchased_value_paise / total_purchase
        rupees = sales_total_paise * share
        mrp = max(1, skus_by_id[sku_id]["mrp_paise"])
        led.sold_qty_est = int(round(rupees / mrp))

    out = Reconciliation(purchases_value_paise=total_purchase, sales_value_paise=sales_total_paise)
    matched = 0
    for sku_id, led in ledgers.items():
        cost = skus_by_id[sku_id]["cost_paise"]
        led.shelf_qty = int(shelf_qty_by_sku.get(sku_id, 0))
        led.expected_qty = max(0, led.purchased_qty - led.sold_qty_est)
        led.variance_qty = led.shelf_qty - led.expected_qty
        led.variance_paise = led.variance_qty * cost
        base = max(led.expected_qty, 1)
        gap = abs(led.variance_qty) / base
        if gap <= tol:
            led.verdict = "match"
            led.reason = "shelf count agrees with the ledger inside tolerance"
            matched += 1
        elif led.variance_qty < 0:
            led.verdict = "shortfall"
            led.reason = f"{abs(led.variance_qty)} cartons short of the ledger ({gap*100:.0f}% of expected)"
            out.unexplained_shortfall_paise += abs(led.variance_paise)
        else:
            led.verdict = "unrecorded"
            led.reason = f"{led.variance_qty} cartons more than the ledger: a purchase that is not in the Paytm ledger yet"
            out.unrecorded_paise += led.variance_paise
        out.rows.append(led)

    out.matched_share = matched / max(1, len(ledgers))
    out.rows.sort(key=lambda r: -abs(r.variance_paise))
    return out
