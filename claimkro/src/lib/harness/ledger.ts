/**
 * The merchant's own records: ninety days of Paytm supplier payments with
 * invoice lines, the settlement total, and the policy they sit under.
 *
 * The ledger is data, not a fixture: it is the shop's book, captured once and
 * read by the harness at run time. Costs come from what this merchant actually
 * paid, and the register is valued at that cost.
 */
import ledgerData from '@/data/ledger.json';
import { cartonView } from '@/lib/domain/catalog';
import { build, type LedgerRow, type PurchaseLine, type Reconciliation } from '@/lib/domain/reconcile';

export type Ledger = {
  merchant: { name: string; city: string; mid: string };
  policy: { insurer: string; policyNo: string; sumInsuredPaise: number; forgiveness: number; startsOn: string; endsOn: string };
  settlementTotalPaise: number;
  purchaseLines: { skuCode: string; qty: number; unitCostPaise: number; purchasedOn: string }[];
  payments: { supplier: string; amountPaise: number; utr: string; paidAt: string }[];
};

export const LEDGER = ledgerData as Ledger;

export const CARTON_COSTS = cartonView();

export function purchaseLines(): PurchaseLine[] {
  return LEDGER.purchaseLines.map((l) => ({
    skuCode: l.skuCode,
    qty: l.qty,
    unitCostPaise: l.unitCostPaise,
    purchasedOn: l.purchasedOn,
  }));
}

/** Unit cost from what the merchant actually paid, falling back to the master. */
export function unitCost(skuCode: string): { costPaise: number; source: string } {
  const paid = LEDGER.purchaseLines.filter((l) => l.skuCode === skuCode);
  if (paid.length) {
    const qty = paid.reduce((n, l) => n + l.qty, 0);
    const value = paid.reduce((n, l) => n + l.qty * l.unitCostPaise, 0);
    return { costPaise: Math.round(value / qty), source: 'purchase ledger' };
  }
  return { costPaise: CARTON_COSTS[skuCode]?.costPaise ?? 0, source: 'sku master' };
}

export function lastPurchaseOn(skuCode: string): Date | null {
  const paid = LEDGER.purchaseLines.filter((l) => l.skuCode === skuCode);
  if (!paid.length) return null;
  const newest = paid.map((l) => l.purchasedOn).sort().at(-1) as string;
  return new Date(newest.replace(' ', 'T') + 'Z');
}

export function reconcile(shelfQtyBySku: Record<string, number>): Reconciliation & { rows: LedgerRow[] } {
  return build(purchaseLines(), LEDGER.settlementTotalPaise, shelfQtyBySku, CARTON_COSTS);
}
