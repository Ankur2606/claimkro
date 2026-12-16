from datetime import datetime

from sqlalchemy import (Boolean, Column, DateTime, Float, ForeignKey, Integer,
                        String, Text)
from sqlalchemy.orm import relationship

from .db import Base


def now():
    return datetime.utcnow()


class Merchant(Base):
    __tablename__ = "merchants"
    id = Column(Integer, primary_key=True)
    name = Column(String(160), nullable=False)
    city = Column(String(80))
    paytm_mid = Column(String(40))
    created_at = Column(DateTime, default=now)


class Policy(Base):
    __tablename__ = "policies"
    id = Column(Integer, primary_key=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    insurer = Column(String(120))
    policy_no = Column(String(60))
    sum_insured_paise = Column(Integer, nullable=False)
    basis = Column(String(40), default="sum_insured")
    underinsurance_forgiveness = Column(Float, default=0.15)
    starts_on = Column(DateTime)
    ends_on = Column(DateTime)
    raise_requested_paise = Column(Integer)
    raise_requested_at = Column(DateTime)
    raise_signed_paise = Column(Integer)
    raise_signed_at = Column(DateTime)
    merchant = relationship("Merchant")


class Sku(Base):
    __tablename__ = "skus"
    id = Column(Integer, primary_key=True)
    code = Column(String(40), unique=True, nullable=False)
    name = Column(String(120), nullable=False)
    brand = Column(String(80))
    pack = Column(String(40))
    unit = Column(String(12), default="pcs")
    mrp_paise = Column(Integer, nullable=False)
    cost_paise = Column(Integer, nullable=False)
    label_rgb = Column(String(20))
    category = Column(String(60))
    units_per_carton = Column(Integer, default=1)


class PurchaseLine(Base):
    __tablename__ = "purchase_lines"
    id = Column(Integer, primary_key=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    payment_id = Column(Integer, ForeignKey("supplier_payments.id"))
    sku_id = Column(Integer, ForeignKey("skus.id"), nullable=False)
    qty = Column(Integer, nullable=False)
    unit_cost_paise = Column(Integer, nullable=False)
    purchased_on = Column(DateTime, nullable=False)
    sku = relationship("Sku")


class SupplierPayment(Base):
    __tablename__ = "supplier_payments"
    id = Column(Integer, primary_key=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    supplier = Column(String(120), nullable=False)
    amount_paise = Column(Integer, nullable=False)
    utr = Column(String(40), unique=True)
    paid_at = Column(DateTime, nullable=False)
    channel = Column(String(30), default="paytm_upi")
    note = Column(String(200))


class Settlement(Base):
    __tablename__ = "settlements"
    id = Column(Integer, primary_key=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    settled_at = Column(DateTime, nullable=False)
    amount_paise = Column(Integer, nullable=False)
    bank_ref = Column(String(40), unique=True)
    gross_sales_paise = Column(Integer, nullable=False)


class Scan(Base):
    __tablename__ = "scans"
    id = Column(Integer, primary_key=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    photo_path = Column(String(300))
    captured_at = Column(DateTime, default=now)
    provider = Column(String(40))
    status = Column(String(20), default="pending")
    run_id = Column(String(40), index=True)


class StockLine(Base):
    __tablename__ = "stock_lines"
    id = Column(Integer, primary_key=True)
    scan_id = Column(Integer, ForeignKey("scans.id"), nullable=False)
    raw_text = Column(String(200))
    sku_id = Column(Integer, ForeignKey("skus.id"))
    qty = Column(Integer, default=0)
    unit_cost_paise = Column(Integer, default=0)
    confidence = Column(Float, default=0.0)
    match_method = Column(String(40))
    needs_review = Column(Boolean, default=False)
    quarantined = Column(Boolean, default=False)
    photo_index = Column(Integer, default=0)
    photo_label = Column(String(20), default="S")
    sku = relationship("Sku")


class ReconciliationItem(Base):
    __tablename__ = "reconciliation_items"
    id = Column(Integer, primary_key=True)
    scan_id = Column(Integer, ForeignKey("scans.id"), nullable=False)
    sku_id = Column(Integer, ForeignKey("skus.id"))
    shelf_qty = Column(Integer, default=0)
    purchased_qty = Column(Integer, default=0)
    sold_qty_est = Column(Integer, default=0)
    expected_qty = Column(Integer, default=0)
    variance_qty = Column(Integer, default=0)
    variance_paise = Column(Integer, default=0)
    verdict = Column(String(40))
    reason = Column(String(300))
    sku = relationship("Sku")


class Valuation(Base):
    __tablename__ = "valuations"
    id = Column(Integer, primary_key=True)
    scan_id = Column(Integer, ForeignKey("scans.id"), nullable=False)
    register_value_paise = Column(Integer, nullable=False)
    register_low_paise = Column(Integer, nullable=False)
    register_high_paise = Column(Integer, nullable=False)
    stated_sum_insured_paise = Column(Integer, nullable=False)
    shortfall_paise = Column(Integer, nullable=False)
    shortfall_pct = Column(Float, nullable=False)
    total_loss_borne_paise = Column(Integer, nullable=False)
    proposed_sum_insured_paise = Column(Integer, nullable=False)
    basis = Column(String(80))
    abstained = Column(Boolean, default=False)
    abstain_reason = Column(String(300))
    created_at = Column(DateTime, default=now)


class Claim(Base):
    __tablename__ = "claims"
    id = Column(Integer, primary_key=True)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    policy_id = Column(Integer, ForeignKey("policies.id"))
    run_id = Column(String(40))
    loss_type = Column(String(60))
    loss_at = Column(DateTime, default=now)
    status = Column(String(30), default="draft")   # draft | pack_ready | sealed | routed
    pack_path = Column(String(300))
    sealed_at = Column(DateTime)
    routed_at = Column(DateTime)
    created_at = Column(DateTime, default=now)


class EvidenceItem(Base):
    __tablename__ = "evidence_items"
    id = Column(Integer, primary_key=True)
    claim_id = Column(Integer, ForeignKey("claims.id"), nullable=False)
    kind = Column(String(40))
    label = Column(String(200))
    path = Column(String(300))
    detail = Column(Text)
    confidence = Column(Float, default=0.0)


class TraceEvent(Base):
    __tablename__ = "trace_events"
    id = Column(Integer, primary_key=True)
    run_id = Column(String(40), index=True, nullable=False)
    seq = Column(Integer, nullable=False)
    actor = Column(String(30))
    decision = Column(String(200))
    tool = Column(String(60))
    input_summary = Column(Text)
    output_summary = Column(Text)
    latency_ms = Column(Integer, default=0)
    tokens = Column(Integer, default=0)
    cost_paise = Column(Integer, default=0)
    blocked = Column(Boolean, default=False)
    created_at = Column(DateTime, default=now)


class SecurityEvent(Base):
    __tablename__ = "security_events"
    id = Column(Integer, primary_key=True)
    run_id = Column(String(40))
    source = Column(String(120))
    pattern = Column(String(120))
    excerpt = Column(Text)
    action = Column(String(120))
    created_at = Column(DateTime, default=now)
