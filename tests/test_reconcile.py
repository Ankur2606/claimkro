from app.domain.reconcile import build


class PL:
    def __init__(self, sku_id, qty, cost):
        self.sku_id, self.qty, self.unit_cost_paise = sku_id, qty, cost


def test_expected_qty_and_verdicts():
    skus = {1: dict(code="A", mrp_paise=1000, cost_paise=900), 2: dict(code="B", mrp_paise=1000, cost_paise=900)}
    lines = [PL(1, 100, 900), PL(2, 100, 900)]
    # settlements of 90,000 paise -> 90 units sold split pro rata by purchase value, so 45 each
    rec = build(lines, 90_000, {1: 55, 2: 10}, skus)
    rows = {r.sku_id: r for r in rec.rows}
    assert rows[1].expected_qty == 55 and rows[1].verdict == "match"
    assert rows[2].verdict == "shortfall"
    assert rec.unexplained_shortfall_paise > 0


def test_stock_above_ledger_is_unrecorded():
    skus = {1: dict(code="A", mrp_paise=1000, cost_paise=900)}
    rec = build([PL(1, 10, 900)], 0, {1: 40}, skus)
    assert rec.rows[0].verdict == "unrecorded"
    assert rec.unrecorded_paise == 30 * 900
