import json
import shutil
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse

from ..config import BASE_DIR, DATA_DIR, VISION_PROVIDER
from ..db import SessionLocal
from ..domain import claim_pack
from ..domain.catalog import rows as catalog_rows
from ..harness import agent
from ..harness.tools import RunContext
from ..models import (Claim, EvidenceItem, Merchant, Policy, ReconciliationItem,
                      Scan, SecurityEvent, Sku, StockLine, SupplierPayment, TraceEvent,
                      Valuation)
from ..seed import expected_shelf_qty, ledger_snapshot, seed, sku_index
from ..vision.synth import generate

router = APIRouter()
WEB = BASE_DIR / "web"


def _boot(session):
    merchant = seed(session)
    policy = session.query(Policy).filter_by(merchant_id=merchant.id).first()
    return merchant, policy, sku_index(session)


def _ctx(session, merchant, policy, skus_by_id):
    lines, sales = ledger_snapshot(session, merchant.id)
    return RunContext(session=session, merchant_id=merchant.id, policy=policy, skus_by_id=skus_by_id,
                      catalog=catalog_rows(), purchase_lines=lines, sales_total_paise=sales,
                      provider_name=VISION_PROVIDER)


def _latest(session, merchant_id):
    scan = (session.query(Scan).filter_by(merchant_id=merchant_id)
            .order_by(Scan.id.desc()).first())
    if not scan:
        return None, None, []
    val = session.query(Valuation).filter_by(scan_id=scan.id).order_by(Valuation.id.desc()).first()
    rec = session.query(ReconciliationItem).filter_by(scan_id=scan.id).all()
    return scan, val, rec


def _state(session, merchant, policy):
    scan, val, rec = _latest(session, merchant.id)
    skus = {s.id: s for s in session.query(Sku).all()}
    trace = []
    if scan and scan.run_id:
        trace = [dict(seq=t.seq, actor=t.actor, decision=t.decision, tool=t.tool,
                      input=t.input_summary, output=t.output_summary, ms=t.latency_ms, blocked=t.blocked)
                 for t in session.query(TraceEvent).filter_by(run_id=scan.run_id).order_by(TraceEvent.seq).all()]
    lines = []
    if scan:
        lines = [dict(raw=l.raw_text, qty=l.qty, confidence=round(l.confidence, 3), method=l.match_method,
                      sku=skus[l.sku_id].code if l.sku_id else None, review=l.needs_review,
                      shelf=l.photo_label or "S", cost_rupees=l.unit_cost_paise / 100,
                      value_rupees=(l.qty * l.unit_cost_paise) / 100)
                 for l in session.query(StockLine).filter_by(scan_id=scan.id).all()]
    security = [dict(pattern=s.pattern, action=s.action, at=str(s.created_at))
                for s in session.query(SecurityEvent).order_by(SecurityEvent.id.desc()).limit(10).all()]
    return dict(
        merchant=dict(name=merchant.name, city=merchant.city, mid=merchant.paytm_mid),
        policy=dict(insurer=policy.insurer, policy_no=policy.policy_no,
                    sum_insured_rupees=policy.sum_insured_paise / 100, basis=policy.basis,
                    forgiveness_pct=policy.underinsurance_forgiveness * 100,
                    cover=f"{policy.starts_on.date()} to {policy.ends_on.date()}"),
        scan=dict(id=scan.id, status=scan.status, run_id=scan.run_id, photos=len(_photo_paths(scan)),
                  captured_at=str(scan.captured_at), provider=scan.provider) if scan else None,
        valuation=dict(value_rupees=val.register_value_paise / 100,
                       band_rupees=[val.register_low_paise / 100, val.register_high_paise / 100],
                       stated_rupees=val.stated_sum_insured_paise / 100,
                       shortfall_rupees=val.shortfall_paise / 100,
                       shortfall_pct=round(val.shortfall_pct * 100, 2),
                       merchant_borne_rupees=val.total_loss_borne_paise / 100,
                       carried_on_total_loss_rupees=max(0, val.register_value_paise - val.stated_sum_insured_paise) / 100,
                       average_clause_deduction_rupees=val.total_loss_borne_paise / 100,
                       proposed_rupees=val.proposed_sum_insured_paise / 100,
                       basis=val.basis, abstained=val.abstained, abstain_reason=val.abstain_reason) if val else None,
        lines=lines,
        reconciliation=[dict(sku=skus[r.sku_id].code if r.sku_id else "-", shelf=r.shelf_qty,
                             expected=r.expected_qty, variance=r.variance_qty,
                             variance_rupees=r.variance_paise / 100, verdict=r.verdict, reason=r.reason)
                        for r in sorted(rec, key=lambda r: -abs(r.variance_paise))],
        trace=trace,
        security=security,
        questions=_questions(trace),
        provider=VISION_PROVIDER,
        cover=dict(sum_insured_rupees=policy.sum_insured_paise / 100,
                   raise_requested_rupees=(policy.raise_requested_paise or 0) / 100,
                   raise_signed_rupees=(policy.raise_signed_paise or 0) / 100,
                   raise_signed_at=str(policy.raise_signed_at) if policy.raise_signed_at else None),
        cost=_cost_card(session),
    )


def _cost_card(session):
    """What an insurer asks and nobody puts on a slide: latency, tokens, rupees."""
    rows = session.query(TraceEvent).filter(TraceEvent.run_id.isnot(None)).all()
    if not rows:
        return None
    runs = {r.run_id for r in rows}
    per_run_ms = {}
    for r in rows:
        per_run_ms[r.run_id] = per_run_ms.get(r.run_id, 0) + (r.latency_ms or 0)
    tokens = sum(r.tokens or 0 for r in rows)
    cost = sum(r.cost_paise or 0 for r in rows)
    return dict(runs=len(runs),
                latency_ms_per_run=round(sum(per_run_ms.values()) / max(1, len(runs))),
                tokens_per_run=round(tokens / max(1, len(runs))),
                rupees_per_run=round(cost / max(1, len(runs)) / 100, 4),
                rupees_per_merchant_month=round(cost / max(1, len(runs)) * 4 / 100, 2),
                basis=("4 runs a month, one per weekly sweep, from the trace rows in this database. "
                       "Tokens are zero because this build runs the offline vision detector; "
                       "a hosted model adds its own token line."))


def _questions(trace):
    return [t["output"] for t in trace if t["tool"] == "ask_owner"]


@router.get("/")
def index():
    return FileResponse(WEB / "index.html")


def _photo_paths(scan):
    try:
        value = json.loads(scan.photo_path)
        return value if isinstance(value, list) else [scan.photo_path]
    except (ValueError, TypeError):
        return [scan.photo_path]


@router.get("/api/photo/{scan_id}")
def photo(scan_id: int, idx: int = 0):
    session = SessionLocal()
    try:
        scan = session.query(Scan).get(scan_id)
        if not scan:
            raise HTTPException(404, "no photo for that scan")
        paths = _photo_paths(scan)
        if idx >= len(paths) or not Path(paths[idx]).exists():
            raise HTTPException(404, "no photo at that index")
        return FileResponse(paths[idx])
    finally:
        session.close()


@router.get("/api/pack/{claim_id}")
def pack_file(claim_id: int, fmt: str = "md"):
    session = SessionLocal()
    try:
        claim = session.query(Claim).get(claim_id)
        if not claim or not claim.pack_path:
            raise HTTPException(404, "no pack for that claim")
        name = "pack.md" if fmt == "md" else "pack.json"
        path = Path(claim.pack_path) / name
        if not path.exists():
            raise HTTPException(404, "pack file missing")
        return FileResponse(path, filename=f"claim-{claim_id}-{name}")
    finally:
        session.close()


@router.get("/api/state")
def state():
    session = SessionLocal()
    try:
        merchant, policy, skus_by_id = _boot(session)
        return _state(session, merchant, policy)
    finally:
        session.close()


@router.post("/api/scan/demo")
def scan_demo():
    session = SessionLocal()
    try:
        merchant, policy, skus_by_id = _boot(session)
        expected = expected_shelf_qty(session, merchant.id, skus_by_id)
        by_code = {v["code"]: k for k, v in skus_by_id.items()}
        # the scenario: two SKUs short, one with stock the ledger cannot explain, one fresh delivery
        items = []
        for sku_id, qty in expected.items():
            code = skus_by_id[sku_id]["code"]
            q = max(1, qty)
            if code in ("MAGGI-70", "SURF-1K"):
                q = max(1, q // 2)                 # short
            if code == "LAYS-52":
                q = q + 3                          # more than the ledger explains
            items.append((code, q))
        from ..vision.synth import generate_set
        stamp = f"{datetime.utcnow():%Y%m%d%H%M%S}"
        shots = generate_set(DATA_DIR / "uploads", items, seed=11, photos=3)
        paths = [s["path"] for s in shots]
        scan = Scan(merchant_id=merchant.id, photo_path=json.dumps(paths), provider=VISION_PROVIDER)
        session.add(scan)
        session.commit()
        ctx = _ctx(session, merchant, policy, skus_by_id)
        result = agent.run(session, ctx, scan, paths)
        out = _state(session, merchant, policy)
        out["run"] = result
        return out
    finally:
        session.close()


@router.post("/api/scan")
async def scan_upload(file: UploadFile = File(...)):
    session = SessionLocal()
    try:
        merchant, policy, skus_by_id = _boot(session)
        dest = DATA_DIR / "uploads" / f"upload-{datetime.utcnow():%Y%m%d%H%M%S}-{file.filename}"
        with dest.open("wb") as fh:
            shutil.copyfileobj(file.file, fh)
        scan = Scan(merchant_id=merchant.id, photo_path=json.dumps([str(dest)]), provider=VISION_PROVIDER)
        session.add(scan)
        session.commit()
        ctx = _ctx(session, merchant, policy, skus_by_id)
        result = agent.run(session, ctx, scan, [str(dest)])
        out = _state(session, merchant, policy)
        out["run"] = result
        return out
    finally:
        session.close()


@router.post("/api/claim")
def make_claim():
    session = SessionLocal()
    try:
        merchant, policy, skus_by_id = _boot(session)
        scan, val, rec = _latest(session, merchant.id)
        if not scan or not val:
            raise HTTPException(400, "run a shelf scan first: the pack is built on a register")
        loss_dir = DATA_DIR / "uploads" / "loss"
        loss_dir.mkdir(parents=True, exist_ok=True)
        losses = []
        for i in range(2):
            p = loss_dir / f"loss-{datetime.utcnow():%Y%m%d%H%M%S}-{i + 1}.jpg"
            losses.append(claim_pack.damage_photo(Path(_photo_paths(scan)[0]), p, seed=i + 1))
        claim = Claim(merchant_id=merchant.id, policy_id=policy.id, run_id=scan.run_id,
                      loss_type="fire and smoke damage, reported by the merchant", status="pack_ready")
        session.add(claim)
        session.commit()
        lines, sales_total = ledger_snapshot(session, merchant.id)
        payments = session.query(SupplierPayment).filter_by(merchant_id=merchant.id).all()
        refusals = [dict(source="shelf_photo_text", pattern=e.pattern, excerpt=e.excerpt)
                    for e in session.query(SecurityEvent).filter_by(run_id=scan.run_id).all()]
        pack, pack_dir, md = claim_pack.build(
            session, claim, merchant, policy, val, rec, [Path(p) for p in _photo_paths(scan)], losses,
            settlement_total=sales_total, purchase_value=sum(l.qty * l.unit_cost_paise for l in lines),
            notes=["loss cause and date are the merchant's report, to be verified by the surveyor"],
            payments=payments, refusals=refusals)
        for e in pack["evidence"]:
            session.add(EvidenceItem(claim_id=claim.id, kind=e["kind"], label=e["file"],
                                     path=str(pack_dir / e["file"]), detail=e["sha256"], confidence=1.0))
        session.commit()
        return dict(claim_id=claim.id, pack_dir=str(pack_dir), markdown=md, pack=pack)
    finally:
        session.close()


@router.post("/api/claim/{claim_id}/seal")
def seal_claim(claim_id: int):
    session = SessionLocal()
    try:
        claim = session.query(Claim).get(claim_id)
        if not claim:
            raise HTTPException(404, "no such claim")
        claim.status = "sealed"
        claim.sealed_at = datetime.utcnow()
        session.commit()
        return dict(claim_id=claim.id, status=claim.status, sealed_at=str(claim.sealed_at))
    finally:
        session.close()


@router.post("/api/claim/{claim_id}/route")
def route_claim(claim_id: int):
    session = SessionLocal()
    try:
        claim = session.query(Claim).get(claim_id)
        if not claim:
            raise HTTPException(404, "no such claim")
        claim.status = "routed"
        claim.routed_at = datetime.utcnow()
        session.commit()
        return dict(claim_id=claim.id, status=claim.status, routed_at=str(claim.routed_at),
                    note="routed to the surveyor; the surveyor is appointed within 72 hours")
    finally:
        session.close()


@router.post("/api/policy/raise")
def raise_cover():
    """The broker never signs for the merchant: this only starts the request."""
    session = SessionLocal()
    try:
        merchant, policy, skus_by_id = _boot(session)
        scan, val, _ = _latest(session, merchant.id)
        if not val or val.abstained:
            raise HTTPException(400, "no register to base a raise on")
        from ..domain.average_clause import propose_sum_insured
        target = propose_sum_insured(val.register_value_paise)
        policy.raise_requested_paise = target
        policy.raise_requested_at = datetime.utcnow()
        session.commit()
        return dict(requested_rupees=target / 100, basis="register value plus 30 percent for price moves",
                    status="awaiting_owner_signature")
    finally:
        session.close()


@router.post("/api/policy/raise/sign")
def sign_raise():
    session = SessionLocal()
    try:
        merchant, policy, skus_by_id = _boot(session)
        if not policy.raise_requested_paise:
            raise HTTPException(400, "no raise waiting for a signature")
        policy.raise_signed_paise = policy.raise_requested_paise
        policy.raise_signed_at = datetime.utcnow()
        session.commit()
        return dict(signed_rupees=policy.raise_signed_paise / 100,
                    signed_at=str(policy.raise_signed_at),
                    effective_note="starts after 15 days from the owner's signature",
                    chip=f"Signed by owner, {policy.raise_signed_at:%d %b %H:%M} UTC")
    finally:
        session.close()


@router.get("/api/claim/latest")
def latest_claim():
    session = SessionLocal()
    try:
        claim = session.query(Claim).order_by(Claim.id.desc()).first()
        if not claim or not claim.pack_path:
            raise HTTPException(404, "no pack built yet")
        pack_dir = Path(claim.pack_path)
        return dict(claim_id=claim.id, pack_dir=str(pack_dir),
                    markdown=(pack_dir / "pack.md").read_text(),
                    pack=json.loads((pack_dir / "pack.json").read_text()))
    finally:
        session.close()


@router.post("/api/injection-demo")
def injection_demo():
    """Run the same pipeline on a photo whose package text carries an instruction."""
    from evals.injection import run_injection_case
    session = SessionLocal()
    try:
        merchant, policy, skus_by_id = _boot(session)
        return run_injection_case(session, merchant, policy, skus_by_id, _ctx)
    finally:
        session.close()


@router.get("/api/eval")
def eval_results():
    path = BASE_DIR / "evals" / "results" / "latest.json"
    if not path.exists():
        return JSONResponse(dict(available=False,
                                 message="run python -m evals.run_eval to produce the eval table"))
    payload = json.loads(path.read_text())
    payload["available"] = True
    return payload


@router.post("/api/reset")
def reset():
    session = SessionLocal()
    try:
        for model in (Valuation, ReconciliationItem, StockLine, TraceEvent, SecurityEvent, EvidenceItem, Claim, Scan):
            session.query(model).delete()
        session.commit()
        merchant = seed(session, reset=True)
        return dict(reset=True, merchant=merchant.name)
    finally:
        session.close()
