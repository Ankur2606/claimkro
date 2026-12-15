/**
 * Register reconciliation, ported from the Python service.
 *
 * Purchases come from the merchant's Paytm supplier payments (each carries
 * invoice lines). Sales come from settlements, which are rupee totals with no
 * SKU detail, so sales are allocated pro rata to the purchase mix and converted
 * to units at MRP. Expected on hand = purchased - estimated sold. The shelf scan
 * says what is actually there. The gap is the finding.
 */
export const UNEXPLAINED_SHORTFALL_TOLERANCE = 0.08;

export type PurchaseLine = { skuCode: string; qty: number; unitCostPaise: number; purchasedOn?: string };
export type SkuRef = { code: string; mrpPaise: number; costPaise: number };

export type LedgerRow = {
  skuCode: string;
  purchasedQty: number;
  purchasedValuePaise: number;
  soldQtyEst: number;
  shelfQty: number;
  expectedQty: number;
  varianceQty: number;
  variancePaise: number;
  verdict: 'match' | 'shortfall' | 'unrecorded' | 'timing' | 'pending';
  reason: string;
};

export type Reconciliation = {
  rows: LedgerRow[];
  purchasesValuePaise: number;
  salesValuePaise: number;
  unexplainedShortfallPaise: number;
  unrecordedPaise: number;
  matchedShare: number;
};

export function build(
  purchaseLines: PurchaseLine[],
  salesTotalPaise: number,
  shelfQtyBySku: Record<string, number>,
  skusByCode: Record<string, SkuRef>,
  tolerance = UNEXPLAINED_SHORTFALL_TOLERANCE,
): Reconciliation {
  const ledgers = new Map<string, LedgerRow>();
  let totalPurchase = 0;
  for (const pl of purchaseLines) {
    let led = ledgers.get(pl.skuCode);
    if (!led) {
      led = {
        skuCode: pl.skuCode, purchasedQty: 0, purchasedValuePaise: 0, soldQtyEst: 0,
        shelfQty: 0, expectedQty: 0, varianceQty: 0, variancePaise: 0, verdict: 'match', reason: '',
      };
      ledgers.set(pl.skuCode, led);
    }
    led.purchasedQty += pl.qty;
    led.purchasedValuePaise += pl.qty * pl.unitCostPaise;
    totalPurchase += pl.qty * pl.unitCostPaise;
  }

  for (const led of ledgers.values()) {
    if (totalPurchase <= 0) continue;
    const share = led.purchasedValuePaise / totalPurchase;
    const mrp = Math.max(1, skusByCode[led.skuCode]?.mrpPaise ?? 1);
    led.soldQtyEst = Math.round((salesTotalPaise * share) / mrp);
  }

  const out: Reconciliation = {
    rows: [], purchasesValuePaise: totalPurchase, salesValuePaise: salesTotalPaise,
    unexplainedShortfallPaise: 0, unrecordedPaise: 0, matchedShare: 0,
  };
  let matched = 0;
  for (const led of ledgers.values()) {
    const cost = skusByCode[led.skuCode]?.costPaise ?? 0;
    led.shelfQty = shelfQtyBySku[led.skuCode] ?? 0;
    led.expectedQty = Math.max(0, led.purchasedQty - led.soldQtyEst);
    led.varianceQty = led.shelfQty - led.expectedQty;
    led.variancePaise = led.varianceQty * cost;
    const base = Math.max(led.expectedQty, 1);
    const gap = Math.abs(led.varianceQty) / base;
    if (gap <= tolerance) {
      led.verdict = 'match';
      led.reason = 'shelf count agrees with the ledger inside tolerance';
      matched += 1;
    } else if (led.varianceQty < 0) {
      led.verdict = 'shortfall';
      led.reason = `${Math.abs(led.varianceQty)} cartons short of the ledger (${Math.round(gap * 100)}% of expected)`;
      out.unexplainedShortfallPaise += Math.abs(led.variancePaise);
    } else {
      led.verdict = 'unrecorded';
      led.reason = `${led.varianceQty} cartons more than the ledger: a purchase not in the Paytm ledger yet`;
      out.unrecordedPaise += led.variancePaise;
    }
    out.rows.push(led);
  }
  out.matchedShare = matched / Math.max(1, ledgers.size);
  out.rows.sort((a, b) => Math.abs(b.variancePaise) - Math.abs(a.variancePaise));
  return out;
}
