import Link from 'next/link';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { rupees } from '@/lib/money';
import { TopBar, TabBar } from '@/components/k/chrome';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Transactions · ClaimKro' };

const day = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

/**
 * The rows themselves, not a panel pretending to be a page. Supplier payments
 * out of the merchant account and settlements into it, straight from the shop's
 * own records, newest first.
 */
export default async function Transactions() {
  const account = await getAccount();
  const db = database();

  const payments =
    account && db
      ? await db.supplierPayment.findMany({
          where: { merchantId: account.merchantId },
          orderBy: { paidAt: 'desc' },
          take: 25,
          select: { id: true, supplier: true, amount: true, paidAt: true, utr: true },
        })
      : [];
  const settlements =
    account && db
      ? await db.settlement.findMany({
          where: { merchantId: account.merchantId },
          orderBy: { settledAt: 'desc' },
          take: 25,
          select: { id: true, amount: true, settledAt: true, bankRef: true },
        })
      : [];

  const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
  const settledTotal = settlements.reduce((sum, s) => sum + s.amount, 0);

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/demo" />

      <p className="k-label" style={{ marginTop: 24 }}>Transactions</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>What went out, what came in</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        The shop&rsquo;s own records. The register is priced from these two trails, so they are shown as they are.
      </p>

      {!account && (
        <p className="k-note">
          <b>No account on this copy</b>
          The demo shop runs on a stored run, so it has no payment rows to list. Sign in to read your own.
        </p>
      )}

      {account && payments.length === 0 && settlements.length === 0 && (
        <p className="k-note">
          <b>Nothing yet</b>
          A shop that has just started has no payments behind it. Rows appear here as the Paytm account is read.
        </p>
      )}

      {payments.length > 0 && (
        <>
          <p className="k-label" style={{ marginTop: 28 }}>Paid to suppliers · {payments.length} rows</p>
          <ul className="k-rows" style={{ marginTop: 10 }}>
            {payments.map((p) => (
              <li className="k-row" key={p.id}>
                <span className="k-rl">{p.supplier}<br /><span style={{ color: 'var(--ink3)', fontSize: 12 }}>{day(p.paidAt)}</span></span>
                <span className="k-rv k-amount">{rupees(p.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="k-sec" style={{ marginTop: 10 }}>Paid out in these rows: {rupees(paidTotal)}</p>
        </>
      )}

      {settlements.length > 0 && (
        <>
          <p className="k-label" style={{ marginTop: 28 }}>Settled to the shop · {settlements.length} rows</p>
          <ul className="k-rows" style={{ marginTop: 10 }}>
            {settlements.map((s) => (
              <li className="k-row" key={s.id}>
                <span className="k-rl">Settlement<br /><span style={{ color: 'var(--ink3)', fontSize: 12 }}>{day(s.settledAt)}</span></span>
                <span className="k-rv k-amount">{rupees(s.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="k-sec" style={{ marginTop: 10 }}>Settled in these rows: {rupees(settledTotal)}</p>
        </>
      )}

      <p className="k-sec" style={{ marginTop: 26 }}>
        <Link href="/profile" style={{ borderBottom: '1px solid var(--ink)' }}>Back to the profile</Link>
      </p>

      <TabBar active="/transactions" />
    </div>
  );
}
