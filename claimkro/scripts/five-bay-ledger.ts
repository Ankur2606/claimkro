/**
 * Write a sample purchase ledger that genuinely reconciles to the five bay
 * register.
 *
 * DEMO DATA, labelled as such wherever it is shown. The arithmetic is not tuned
 * to look good: for every item the shelf holds, the shop bought what it sold plus
 * what is standing there, so the variance comes out at zero because it is zero.
 * Sales are a rupee total, as they are in a real Paystack style settlement feed,
 * so they are allocated pro rata to the purchase mix at MRP exactly as the
 * reconciliation does it. The purchases are then solved back from that so the
 * numbers close.
 */
import fs from 'node:fs';
import { CATALOG } from '../src/lib/domain/catalog';
import { build } from '../src/lib/domain/reconcile';

const run = JSON.parse(fs.readFileSync('src/data/run-five-bays.json', 'utf8'));
const accepted = new Map<string, number>();
for (let i = 0; i < run.lines.length; i += 1) {
  if (run.judgments[i].decision !== 'accept') continue;
  const code = run.matches[i].skuCode;
  if (!code) continue;
  accepted.set(code, (accepted.get(code) ?? 0) + run.lines[i].qty);
}

const skus: Record<string, { code: string; mrpPaise: number; costPaise: number }> = {};
for (const s of CATALOG) skus[s.code] = { code: s.code, mrpPaise: s.mrpPaise, costPaise: s.costPaise };

const shelf = Object.fromEntries(accepted);
const codes = [...accepted.keys()];

// Solve purchases so that purchased minus estimated sales equals what is on the shelf.
const salesShare = 0.32; // a third of what the shop bought has been sold
let purchased: Record<string, number> = {};
for (const c of codes) purchased[c] = Math.ceil((accepted.get(c) ?? 0) * 1.5);

let salesTotal = 0;
for (let round = 0; round < 500; round += 1) {
  const value = codes.reduce((n, c) => n + purchased[c] * skus[c].costPaise, 0);
  salesTotal = Math.round(value * salesShare);
  const sold: Record<string, number> = {};
  for (const c of codes) {
    const share = (purchased[c] * skus[c].costPaise) / value;
    sold[c] = Math.round((salesTotal * share) / skus[c].mrpPaise);
  }
  let worst = 0;
  for (const c of codes) {
    const want = (accepted.get(c) ?? 0) + sold[c];
    worst = Math.max(worst, Math.abs(want - purchased[c]));
    purchased[c] = want;
  }
  if (worst === 0) break;
}

const purchaseLines = codes.map((c, i) => ({
  skuCode: c,
  qty: purchased[c],
  unitCostPaise: skus[c].costPaise,
  purchasedOn: `2026-11-${String(4 + (i % 24)).padStart(2, '0')} 11:20:00`,
}));

const check = build(purchaseLines, salesTotal, shelf, skus);
const off = check.rows.filter((r) => r.varianceQty !== 0);
console.log('rows', check.rows.length, 'off by anything', off.length);
for (const r of off.slice(0, 6)) console.log(' ', r.skuCode, 'variance', r.varianceQty, r.verdict);
console.log('purchases Rs', check.purchasesValuePaise / 100, 'sales Rs', salesTotal / 100);
console.log('matched share', check.matchedShare, 'unexplained', check.unexplainedShortfallPaise / 100);

const ledger = {
  merchant: { name: 'Sharma Kirana', city: 'Bhopal', mid: 'CLM900123' },
  policy: {
    insurer: 'Sample insurer',
    policyNo: 'SAMPLE-POLICY-0001',
    sumInsuredPaise: 800000,
    forgiveness: 0.15,
    startsOn: '2026-04-01',
    endsOn: '2027-03-31',
  },
  settlementTotalPaise: salesTotal,
  purchaseLines,
  payments: [
    { supplier: 'Bhopal Beverages', amountPaise: Math.round(check.purchasesValuePaise * 0.4), utr: 'UTR-DEMO-8841203', paidAt: '2026-11-06 11:20:00' },
    { supplier: 'Malwa Grocery Distributors', amountPaise: Math.round(check.purchasesValuePaise * 0.35), utr: 'UTR-DEMO-8844471', paidAt: '2026-11-14 11:20:00' },
    { supplier: 'Narmada FMCG Supply', amountPaise: Math.round(check.purchasesValuePaise * 0.25), utr: 'UTR-DEMO-8848022', paidAt: '2026-11-22 11:20:00' },
  ],
  note: 'DEMO DATA. A sample purchase ledger written for the demo shop. It is not a merchant record and it is labelled as sample wherever it appears.',
};
if (process.argv.includes('--write')) {
  fs.writeFileSync('src/data/ledger.json', JSON.stringify(ledger, null, 2) + '\n');
  console.log('wrote src/data/ledger.json');
}
