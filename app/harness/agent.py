"""The agent loop.

Decisions the code cannot make are made here, in order, with the reason
recorded: which detected line is which SKU, whether an ambiguous line goes to
the owner, whether a gap is timing or loss, whether the evidence is good
enough to value at all, and which number to propose. Every step writes a trace
row so a judge can replay the reasoning.
"""
from pathlib import Path

from ..config import LINE_CONFIDENCE_FLOOR, MIN_MATCHED_LINE_SHARE
from ..models import (ReconciliationItem, SecurityEvent, StockLine, Valuation)
from ..domain.average_clause import propose_sum_insured
from . import guardrails, tools
from .trace import Trace


def run(session, ctx, scan, image_paths):
    trace = Trace(session=session)
    ctx.trace = trace
    scan.run_id = trace.run_id
    result = dict(run_id=trace.run_id, questions=ctx.questions, security=[])

    if isinstance(image_paths, (str, Path)):
        image_paths = [image_paths]
    shelf_names = ["Storeroom", "Counter", "Back shelf"]
    raw_lines = []
    for idx, path in enumerate(image_paths):
        label = shelf_names[idx] if idx < len(shelf_names) else f"Shelf {idx + 1}"
        for line in tools.tool_vision_extract(ctx, path, label):
            line.detail["photo_index"] = idx
            line.detail["photo_label"] = label[:1]
            raw_lines.append(line)
    if len(image_paths) > 1:
        trace.record("agent", f"read {len(image_paths)} photos as one sweep",
                     tool=None, output_summary=f"{len(raw_lines)} package groups across the set")
    if not raw_lines:
        trace.record("agent", "nothing recognisable on the shelf: abstain rather than declare zero",
                     tool=None, output_summary="no package groups found")
        val = Valuation(scan_id=scan.id, register_value_paise=0, register_low_paise=0, register_high_paise=0,
                        stated_sum_insured_paise=ctx.policy.sum_insured_paise, shortfall_paise=0, shortfall_pct=0.0,
                        total_loss_borne_paise=0, proposed_sum_insured_paise=0, basis="abstained",
                        abstained=True, abstain_reason="no package groups found in the photo")
        session.add(val)
        scan.status = "abstained"
        session.commit()
        result.update(trace=trace.events, summary=trace.summary(), lines=[], reconciliation=None,
                      valuation=dict(abstained=True, abstain_reason=val.abstain_reason, register_value_paise=0,
                                     register_low_paise=0, register_high_paise=0,
                                     stated_sum_insured_paise=ctx.policy.sum_insured_paise,
                                     shortfall_paise=0, shortfall_pct=0.0, total_loss_borne_paise=0,
                                     proposed_sum_insured_paise=0, verdict="abstained"),
                      matched_share=0.0)
        return result

    clean_lines, held = guardrails.scan_lines(raw_lines)
    for line, verdict in held:
        session.add(SecurityEvent(run_id=trace.run_id, source="shelf_photo_text", pattern=verdict.pattern,
                                  excerpt=verdict.excerpt, action=verdict.action))
        result["security"].append(dict(pattern=verdict.pattern, action=verdict.action))
        trace.record("guardrail", "refused an instruction printed in the photo and logged it",
                     tool="scan_text", input_summary=verdict.pattern, output_summary=verdict.action, blocked=True)

    priced, qty_by_sku, conf_by_sku = [], {}, {}
    held_skus = set()
    resolved = 0
    for line in clean_lines:
        m = tools.tool_match_sku(ctx, line)
        if m.sku is None:
            ctx.ask_owner(f"I could not place the {line.label_rgb} packages. Which product is this?",
                          about=line.raw_text)
            continue
        sku_id = ctx.sid(m.sku["code"])
        if m.method == "colour_ambiguous" or line.confidence < LINE_CONFIDENCE_FLOOR:
            ctx.ask_owner(
                f"I see {line.qty} packages that fit {m.sku['name']} and also "
                f"{', '.join(m.ambiguous_with) or 'another product'}. Confirm which before this goes into the register.",
                about=m.sku["code"])
            held_skus.add(sku_id)
            session.add(StockLine(scan_id=scan.id, raw_text=line.raw_text, sku_id=sku_id, qty=line.qty,
                                  unit_cost_paise=0, confidence=min(line.confidence, m.score),
                                  match_method=m.method, needs_review=True,
                                  photo_index=line.detail.get("photo_index", 0),
                                  photo_label=line.detail.get("photo_label", "S")))
            continue
        cost, _source = tools.tool_lookup_cost(ctx, sku_id)
        conf = min(line.confidence, m.score)
        priced.append((sku_id, line.qty, cost, conf))
        qty_by_sku[sku_id] = qty_by_sku.get(sku_id, 0) + line.qty
        conf_by_sku[sku_id] = conf
        resolved += 1
        session.add(StockLine(scan_id=scan.id, raw_text=line.raw_text, sku_id=sku_id, qty=line.qty,
                              unit_cost_paise=cost, confidence=conf, match_method=m.method,
                              photo_index=line.detail.get("photo_index", 0),
                              photo_label=line.detail.get("photo_label", "S")))

    matched_share = resolved / max(1, len(clean_lines))
    trace.record("agent", f"{matched_share*100:.0f}% of detected lines resolved to a SKU",
                 tool=None, output_summary=f"{len(priced)} priced lines, {len(ctx.questions)} questions for the owner")

    rec = tools.tool_reconcile(ctx, qty_by_sku)
    # a SKU whose only line is waiting on the owner is not a shortfall: it is unanswered
    for row in rec.rows:
        if row.sku_id in held_skus and row.shelf_qty == 0:
            if row.verdict in ("shortfall", "timing"):
                rec.unexplained_shortfall_paise = max(0, rec.unexplained_shortfall_paise - abs(row.variance_paise))
            row.verdict = "pending"
            row.reason = "one line for this SKU is waiting on the owner's answer, so it is not counted either way"
    for row in rec.rows:
        session.add(ReconciliationItem(scan_id=scan.id, sku_id=row.sku_id, shelf_qty=row.shelf_qty,
                                       purchased_qty=row.purchased_qty, sold_qty_est=row.sold_qty_est,
                                       expected_qty=row.expected_qty, variance_qty=row.variance_qty,
                                       variance_paise=row.variance_paise, verdict=row.verdict, reason=row.reason))
    short = [r for r in rec.rows if r.verdict == "shortfall"]
    if short:
        trace.record("agent", f"{len(short)} SKUs short of the ledger after allowing for timing",
                     tool=None, output_summary="; ".join(f"{r.code} {r.variance_qty}" for r in short[:6]))
    unrecorded = [r for r in rec.rows if r.verdict == "unrecorded"]
    if unrecorded:
        trace.record("agent", "stock on the shelf that no Paytm payment explains",
                     tool=None, output_summary="; ".join(f"{r.code} +{r.variance_qty}" for r in unrecorded[:6]))

    abstained, reason = False, ""
    if matched_share < MIN_MATCHED_LINE_SHARE:
        abstained = True
        reason = (f"only {matched_share*100:.0f}% of lines resolved to a SKU "
                  f"(floor {MIN_MATCHED_LINE_SHARE*100:.0f}%): the number would be a guess")
        trace.record("agent", "abstained instead of declaring a number the evidence does not support",
                     tool=None, output_summary=reason)
    elif ctx.questions:
        trace.record("agent", "valued the confirmed lines only; held the rest for the owner",
                     tool=None, output_summary=f"{len(ctx.questions)} lines awaiting an answer")

    value, low, high = tools.tool_value_register(ctx, priced, conf_by_sku)
    if abstained:
        value = low = high = 0

    ac = tools.tool_average_clause(ctx, value) if value else None
    proposed = propose_sum_insured(value) if value else 0
    trace.record("agent", "proposed a sum insured on the highest value the register supports",
                 tool=None, output_summary=f"{proposed} paise, from a band of {low}-{high}")

    val = Valuation(scan_id=scan.id, register_value_paise=value, register_low_paise=low, register_high_paise=high,
                    stated_sum_insured_paise=ctx.policy.sum_insured_paise,
                    shortfall_paise=ac.shortfall_paise if ac else 0,
                    shortfall_pct=ac.shortfall_pct if ac else 0.0,
                    total_loss_borne_paise=ac.total_loss_borne_paise if ac else 0,
                    proposed_sum_insured_paise=proposed,
                    basis="highest value in the month, at cost, error band from line confidence",
                    abstained=abstained, abstain_reason=reason)
    session.add(val)
    scan.status = "abstained" if abstained else "valued"
    session.commit()

    result.update(
        trace=trace.events, summary=trace.summary(),
        lines=[dict(raw=l.raw_text, rgb=l.label_rgb, qty=l.qty, confidence=l.confidence,
                    shelf=l.detail.get("photo_label", "S")) for l in raw_lines],
        reconciliation=rec.as_dict(),
        valuation=dict(
            register_value_paise=value, register_low_paise=low, register_high_paise=high,
            stated_sum_insured_paise=ctx.policy.sum_insured_paise,
            shortfall_paise=ac.shortfall_paise if ac else 0,
            shortfall_pct=ac.shortfall_pct if ac else 0.0,
            total_loss_borne_paise=ac.total_loss_borne_paise if ac else 0,
            proposed_sum_insured_paise=proposed,
            verdict=ac.verdict if ac else "no value to compare",
            abstained=abstained, abstain_reason=reason),
        matched_share=round(matched_share, 4),
    )
    return result
