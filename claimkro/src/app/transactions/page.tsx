import { WorkspaceShell } from '@/components/product/shell';
import { MoneyTrail, type TrailRow } from '@/components/product/money-trail';
import { PurchaseImport } from '@/components/product/purchases';
import { workspacePage } from '@/lib/product/page-access';
import { dateLong, loadMoneyTrail } from '@/lib/product/money-trail';
import s from '@/components/product/product.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Money trail · ClaimKro' };

/**
 * The ledger. Three totals kept small at the top, then one row per record with
 * the search, the date range and the type and category chips in the same card,
 * because a shopkeeper reads a ledger top to bottom and does not want three
 * posters before the first row.
 */
export default async function Transactions() {
  const access = await workspacePage();
  const { sample } = access;
  const data = await loadMoneyTrail(access, 60);
  // The register against the cover is a different kind of number from the
  // transactions below it: one is what the shelf was worth on the day it was
  // counted, the other is money that moved. The page says which is which.
  const last = await access.db.scan.findFirst({ where: { merchantId: access.shop.id, valuation: { isNot: null } }, orderBy: [{ capturedAt: 'desc' }, { id: 'desc' }], select: { capturedAt: true, valuation: { select: { registerValue: true, statedCover: true } } } });
  const register = last?.valuation ? {
    value: last.valuation.registerValue,
    cover: last.valuation.statedCover || null,
    date: dateLong(last.capturedAt),
  } : null;
  const rows: TrailRow[] = data.rows.map(row => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    amount: row.amount,
    at: row.at,
    day: row.day,
    date: row.date,
    short: row.short,
    reference: row.reference,
    categories: [...new Set(row.lines.map(line => line.category))].sort(),
    lines: row.lines.map(line => ({ name: line.name, qty: line.qty, unitCost: line.unitCost })),
  }));
  return <WorkspaceShell active="/transactions" compact title="Money trail" label={sample ? 'Sample records' : 'Supplier and settlement records'} detail={sample ? 'Sample supplier payments and Paytm settlements, simulated for this demo. In a live shop they would come from its Paytm records. No money moves here.' : 'This workspace uses records you import. It is not connected to Paytm or your bank.'}>
    <MoneyTrail rows={rows} register={register} totals={{ paid: data.paid, settled: data.in, net: data.in - data.paid, payments: data.payments, settlements: data.settlements }} sample={sample} />
    {!sample && <section className={`${s.card} ${s.trailImport}`}><h2>Import supplier payments</h2><p className={s.note}>A payment you import is the supplier cost the sweep prices against.</p><PurchaseImport refreshAfterImport /></section>}
  </WorkspaceShell>;
}
