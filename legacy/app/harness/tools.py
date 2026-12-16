"""The agent's tools. Each one is a plain function over an explicit context so
the same code runs inside the app and inside the eval harness.

Money decisions (the register value, the proposed sum insured, the average
clause) are computed in Python here, never by a model. The model's job is the
reconciliation judgment: which line is which SKU, whether a gap is timing or
theft, what to ask the owner, and whether the evidence is good enough to
declare at all.
"""
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from ..domain import average_clause, matching, reconcile
from ..vision.baseline_cv import BaselineVision


@dataclass
class RunContext:
    session: object
    merchant_id: int
    policy: object
    skus_by_id: dict
    catalog: list
    purchase_lines: list
    sales_total_paise: int
    provider_name: str = "baseline"
    questions: list = field(default_factory=list)
    trace: object = None
    sku_id_by_code: dict = field(default_factory=dict)

    def sid(self, code):
        """Catalog rows carry no database id; resolve it once per code."""
        if code in self.sku_id_by_code:
            return self.sku_id_by_code[code]
        from ..models import Sku
        row = self.session.query(Sku).filter_by(code=code).first()
        self.sku_id_by_code[code] = row.id
        return row.id

    def ask_owner(self, question, about=None):
        q = {"question": question, "about": about}
        self.questions.append(q)
        if self.trace:
            self.trace.record("human", "asked the owner a question instead of guessing",
                              tool="ask_owner", input_summary=about or "", output_summary=question)
        return q


def get_provider(name: str):
    if name in ("baseline", "baseline_cv"):
        return BaselineVision()
    if name == "injected":
        from ..vision.injected_demo import InjectedVision
        return InjectedVision()
    if name in ("openai", "gemini"):
        from ..vision.llm_provider import get_llm_provider
        return get_llm_provider(name)
    raise ValueError(f"unknown vision provider {name}")


def tool_vision_extract(ctx, image_path, shelf_name=None):
    provider = get_provider(ctx.provider_name)
    lines = provider.extract(image_path)
    if ctx.trace:
        where = f"the {shelf_name} capture" if shelf_name else "the shelf photo"
        ctx.trace.record("tool", f"read {where}, {len(lines)} package groups found",
                         tool="vision_extract", input_summary=str(image_path),
                         output_summary="; ".join(f"{l.label_rgb} x{l.qty} ({l.confidence})" for l in lines[:8]))
    return lines


def tool_match_sku(ctx, line):
    from ..domain import matching
    m = matching.match_line(line, catalog=ctx.catalog)
    if ctx.trace:
        ctx.trace.record("tool", f"matched line to {m.sku['code'] if m.sku else 'nothing'} by {m.method}",
                         tool="match_sku", input_summary=line.raw_text,
                         output_summary=f"{m.reason} (score {m.score})")
    return m


def tool_lookup_cost(ctx, sku_id):
    """Unit cost from what the merchant actually paid, falling back to the master."""
    paid = [pl for pl in ctx.purchase_lines if pl.sku_id == sku_id]
    if paid:
        cost = int(round(sum(p.qty * p.unit_cost_paise for p in paid) / sum(p.qty for p in paid)))
        source = "purchase ledger"
    else:
        cost = ctx.skus_by_id[sku_id]["cost_paise"]
        source = "sku master"
    return cost, source


def tool_reconcile(ctx, shelf_qty_by_sku):
    from ..domain import reconcile
    rec = reconcile.build(ctx.purchase_lines, ctx.sales_total_paise, shelf_qty_by_sku, ctx.skus_by_id)
    last_purchase = {}
    for pl in ctx.purchase_lines:
        last_purchase[pl.sku_id] = max(last_purchase.get(pl.sku_id, pl.purchased_on), pl.purchased_on)
    recent_cut = datetime.utcnow() - timedelta(days=5)
    for row in rec.rows:
        if row.verdict == "shortfall" and last_purchase.get(row.sku_id, datetime(2000, 1, 1)) > recent_cut:
            row.verdict = "timing"
            row.reason = ("short of the ledger but the last purchase is inside the settlement window: "
                          "likely a delivery not yet scanned, not a loss")
    if ctx.trace:
        ctx.trace.record("tool", f"reconciled {len(rec.rows)} SKUs against 90 days of payments and settlements",
                         tool="reconcile",
                         input_summary=f"purchases {rec.purchases_value_paise} paise, settlements {rec.sales_value_paise} paise",
                         output_summary=f"shortfall {rec.unexplained_shortfall_paise} paise, unrecorded {rec.unrecorded_paise} paise")
    return rec


def tool_value_register(ctx, lines_with_cost, confidence_by_sku=None):
    """Register value with an error band. The band comes from line confidence:
    a line the vision step was unsure about widens the band, it does not get
    quietly counted at face value."""
    value = 0
    low = 0
    high = 0
    for sku_id, qty, cost, conf in lines_with_cost:
        value += qty * cost
        low += int(qty * cost * min(1.0, max(0.0, conf)))
        high += int(qty * cost * (1 + (1 - conf) * 0.5))
    if ctx.trace:
        ctx.trace.record("tool", "valued the shelf at cost with an error band from line confidence",
                         tool="value_register",
                         input_summary=f"{len(lines_with_cost)} priced lines",
                         output_summary=f"value {value} paise, band {low}-{high} paise")
    return value, low, high


def tool_average_clause(ctx, register_value_paise):
    from ..domain import average_clause
    out = average_clause.evaluate(register_value_paise, ctx.policy.sum_insured_paise,
                                 ctx.policy.underinsurance_forgiveness)
    if ctx.trace:
        ctx.trace.record("tool", "compared the register value with the stated sum insured",
                         tool="average_clause",
                         input_summary=f"register {register_value_paise}, stated {ctx.policy.sum_insured_paise}",
                         output_summary=out.verdict)
    return out
