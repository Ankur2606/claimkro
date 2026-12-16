/**
 * DEMO DATA. Not a merchant's records.
 *
 * The demo shop has no Paytm history of its own, and the money trail check is
 * worthless if it has nothing to compare against, so this is a small, plausible
 * kirana purchase ledger written for the demo and nothing else. It is seeded
 * only into the demo shop (demo@claimkro.app), it is labelled as demo data on
 * the account screen, and it is dated before the demo sweep so a payment can
 * honestly be said to explain stock the shelf held.
 *
 * When a real merchant signs in, no row here is ever copied to their shop. The
 * seed runs once, only when the demo shop has no payments.
 */
import type { PrismaClient } from '@prisma/client';
import { CATALOG } from '@/lib/domain/catalog';

type LedgerLine = { skuCode: string; qty: number };

const SUPPLIERS = [
  { supplier: 'Bhopal Beverages', utr: 'UTR-DEMO-8841203', daysBefore: 9, note: 'invoice BB/2026/1180, GST bill enclosed' },
  { supplier: 'Malwa Grocery Distributors', utr: 'UTR-DEMO-8844471', daysBefore: 7, note: 'invoice MGD/2026/0774, GST bill enclosed' },
  { supplier: 'Narmada FMCG Supply', utr: 'UTR-DEMO-8848022', daysBefore: 5, note: 'invoice NF/2026/0312, GST bill enclosed' },
];

const SETTLEMENTS = [
  { bankRef: 'SETTLE-DEMO-55019', daysBefore: 8, amountPaise: 1_850_000 },
  { bankRef: 'SETTLE-DEMO-55174', daysBefore: 4, amountPaise: 2_240_000 },
];

/** Cartons, rounded up, that would cover a shelf quantity. */
function cartonsFor(units: number, perCarton: number): number {
  return Math.max(1, Math.ceil(units / Math.max(1, perCarton)));
}

export async function seedDemoLedger(db: PrismaClient, merchantId: string, sweepAt: Date): Promise<number> {
  const existing = await db.supplierPayment.count({ where: { merchantId } });
  if (existing > 0) return 0;

  const scan = await db.scan.findFirst({
    where: { merchantId },
    orderBy: { capturedAt: 'desc' },
    select: { lines: { select: { skuCode: true, qty: true, decision: true } } },
  });
  const accepted = (scan?.lines ?? []).filter((l) => l.decision === 'accept');
  const wanted = accepted.length
    ? accepted
    : CATALOG.slice(0, 10).map((s) => ({ skuCode: s.code, qty: 20, decision: 'accept' }));

  const perCarton = new Map(CATALOG.map((s) => [s.code, s.unitsPerCarton]));
  const cost = new Map(CATALOG.map((s) => [s.code, s.costPaise]));

  // Split the shelf across three suppliers so the list reads like a shop's week
  // rather than one invoice for everything.
  const buckets: LedgerLine[][] = [[], [], []];
  wanted.forEach((line, i) => {
    const units = line.qty;
    const per = perCarton.get(line.skuCode) ?? 1;
    buckets[i % buckets.length].push({ skuCode: line.skuCode, qty: cartonsFor(units, per) });
  });

  let created = 0;
  for (let i = 0; i < SUPPLIERS.length; i += 1) {
    const spec = SUPPLIERS[i];
    const lines = buckets[i];
    if (!lines.length) continue;
    const amount = lines.reduce((sum, l) => {
      const per = perCarton.get(l.skuCode) ?? 1;
      const unitCost = cost.get(l.skuCode) ?? 0;
      return sum + l.qty * per * unitCost;
    }, 0);
    const paidAt = new Date(sweepAt.getTime() - spec.daysBefore * 24 * 60 * 60 * 1000);
    await db.supplierPayment.create({
      data: {
        merchantId,
        supplier: spec.supplier,
        amount: Math.max(1, amount),
        utr: spec.utr,
        paidAt,
        note: `${spec.note} (demo data)`,
        lines: { create: lines.map((l) => ({ skuCode: l.skuCode, qty: l.qty, unitCost: cost.get(l.skuCode) ?? 0 })) },
      },
    });
    created += 1;
  }

  for (const s of SETTLEMENTS) {
    await db.settlement.create({
      data: {
        merchantId,
        settledAt: new Date(sweepAt.getTime() - s.daysBefore * 24 * 60 * 60 * 1000),
        amount: s.amountPaise,
        bankRef: s.bankRef,
      },
    });
  }

  return created;
}
