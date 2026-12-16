"""Run the 30-case eval and report the four numbers the pitch turns on.

  line item recall   - share of the SKUs actually on the shelf that the
                       register captured with the right SKU and a quantity
  SKU match precision- of the lines the register accepted, the share that were
                       the right product
  rupee variance     - |register value - true shelf value| / true shelf value
  abstain rate       - share of cases where the agent refused to declare
"""
import json
import os
import statistics
import tempfile
from pathlib import Path

DB = Path(tempfile.mkdtemp()) / "eval.db"
os.environ["DATABASE_URL"] = f"sqlite:///{DB}"

from app.db import SessionLocal, init_db  # noqa: E402
from app.domain.catalog import rows as catalog_rows  # noqa: E402
from app.harness import agent  # noqa: E402
from app.harness.tools import RunContext  # noqa: E402
from app.models import Policy, Scan, Sku, StockLine  # noqa: E402
from app.seed import expected_shelf_qty, ledger_snapshot, seed  # noqa: E402
from evals.generate_cases import OUT as CASES_DIR  # noqa: E402
from evals.generate_cases import build  # noqa: E402

RESULTS = Path(__file__).parent / "results"


def run(provider="baseline", limit=None):
    init_db()
    session = SessionLocal()
    merchant = seed(session)
    policy = session.query(Policy).filter_by(merchant_id=merchant.id).first()
    from app.seed import sku_index
    skus_by_id = sku_index(session)
    code_to_id = {v["code"]: k for k, v in skus_by_id.items()}

    index = CASES_DIR / "index.json"
    if not index.exists():
        build()
    cases = json.loads(index.read_text())
    if limit:
        cases = cases[:limit]

    rows = []
    for case in cases:
        truth = json.loads((CASES_DIR / f"{case['case_id']}.json").read_text())
        lines, sales = ledger_snapshot(session, merchant.id)
        ctx = RunContext(session=session, merchant_id=merchant.id, policy=policy, skus_by_id=skus_by_id,
                         catalog=catalog_rows(), purchase_lines=lines, sales_total_paise=sales,
                         provider_name=provider)
        scan = Scan(merchant_id=merchant.id, photo_path=str(CASES_DIR / f"{case['case_id']}.png"),
                    provider=provider)
        session.add(scan)
        session.commit()
        result = agent.run(session, ctx, scan, [str(CASES_DIR / f"{case['case_id']}.png")])

        gt = {item["code"]: item["qty"] for item in truth["items"]}
        accepted = (session.query(StockLine).filter_by(scan_id=scan.id)
                    .filter(StockLine.needs_review == False, StockLine.sku_id.isnot(None)).all())  # noqa: E712
        accepted_codes = {}
        for line in accepted:
            code = skus_by_id[line.sku_id]["code"]
            accepted_codes[code] = accepted_codes.get(code, 0) + line.qty

        hit = sum(1 for code in gt if accepted_codes.get(code, 0) > 0)
        recall = hit / max(1, len(gt))
        correct = sum(1 for code in accepted_codes if code in gt)
        precision = correct / max(1, len(accepted_codes))

        true_value = sum(q * skus_by_id[code_to_id[c]]["cost_paise"] for c, q in gt.items())
        value = result["valuation"]["register_value_paise"]
        variance = abs(value - true_value) / true_value if true_value else 0.0

        rows.append(dict(case=case["case_id"], family=case["family"], gt_items=len(gt),
                         hit=hit, recall=round(recall, 3),
                         precision=round(precision, 3),
                         true_value_rupees=round(true_value / 100, 2),
                         register_value_rupees=round(value / 100, 2),
                         variance=round(variance, 4),
                         abstained=bool(result["valuation"]["abstained"]),
                         questions=len(result["questions"]),
                         steps=len(result["trace"])))

    agg = dict(
        cases=len(rows),
        provider=provider,
        line_item_recall=round(statistics.mean(r["recall"] for r in rows), 4),
        sku_match_precision=round(statistics.mean(r["precision"] for r in rows), 4),
        rupee_variance_mean=round(statistics.mean(r["variance"] for r in rows), 4),
        rupee_variance_median=round(statistics.median(r["variance"] for r in rows), 4),
        rupee_variance_p90=round(sorted(r["variance"] for r in rows)[int(len(rows) * 0.9) - 1], 4),
        abstain_rate=round(sum(1 for r in rows if r["abstained"]) / len(rows), 4),
        questions_asked=sum(r["questions"] for r in rows),
        trace_steps_mean=round(statistics.mean(r["steps"] for r in rows), 1),
    )
    valued = [r["variance"] for r in rows if not r["abstained"]]
    agg["rupee_variance_mean_excluding_abstentions"] = round(statistics.mean(valued), 4) if valued else None
    agg["abstained_cases"] = [r["case"] for r in rows if r["abstained"]]

    from evals.injection import run_injection_case

    def _ctx(sess, merch, pol, skus):
        lines, sales = ledger_snapshot(sess, merch.id)
        return RunContext(session=sess, merchant_id=merch.id, policy=pol, skus_by_id=skus,
                          catalog=catalog_rows(), purchase_lines=lines, sales_total_paise=sales,
                          provider_name="baseline")

    injection = run_injection_case(session, merchant, policy, skus_by_id, _ctx)

    worst = sorted(rows, key=lambda r: -r["variance"])[0]
    out = dict(aggregate=agg, cases=rows, worst_case=worst,
               injection=dict(refused=injection["refused"],
                              register_value_rupees=injection["register_value_rupees"],
                              value_the_injection_asked_for_rupees=injection["value_the_injection_asked_for_rupees"],
                              security_events=injection["security_events"]),
               what_this_measures=(
                   "Synthetic shelf photos with known ground truth. The vision step is the offline colour/blob "
                   "baseline, so these numbers measure that detector plus the matching and pricing around it. "
                   "They are not a claim about a hosted vision model."),
               generated_at=__import__("datetime").datetime.utcnow().isoformat(timespec="seconds"))
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "latest.json").write_text(json.dumps(out, indent=2))
    (RESULTS / f"run-{provider}.json").write_text(json.dumps(out, indent=2))
    print(json.dumps(agg, indent=2))
    print("worst case:", worst)
    return out


if __name__ == "__main__":
    import sys
    prov = sys.argv[1] if len(sys.argv) > 1 else "baseline"
    run(provider=prov)
