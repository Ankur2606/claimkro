import { WorkspaceShell } from '@/components/product/shell';
import { MoneyTrail, type TrailRow } from '@/components/product/money-trail';
import { PurchaseImport } from '@/components/product/purchases';
import { workspacePage } from '@/lib/product/page-access';
import { loadMoneyTrail } from '@/lib/product/money-trail';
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
  return <WorkspaceShell active="/transactions" compact title="Money trail" label={sample ? 'Sample records' : 'Supplier and settlement records'} detail={sample ? 'These transactions are sample data for testing the live sweep. No money moves.' : 'This workspace uses records you import. It is not connected to Paytm or your bank.'}>
    <MoneyTrail rows={rows} totals={{ paid: data.paid, settled: data.in, net: data.in - data.paid, payments: data.payments, settlements: data.settlements }} sample={sample} />
    {!sample && <section className={`${s.card} ${s.trailImport}`}><h2>Import supplier payments</h2><p className={s.note}>A payment you import is the supplier cost the sweep prices against.</p><PurchaseImport refreshAfterImport /></section>}
  </WorkspaceShell>;
}
