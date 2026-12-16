import Link from 'next/link';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { rupees } from '@/lib/money';
import { TopBar, TabBar } from '@/components/k/chrome';
import { Badge, Chips, Ico, ICON, Seg, Spark } from '@/components/k/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Transactions · ClaimKro' };

const day = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

type Row = {
  id: string;
  at: Date;
  who: string;
  ref: string;
  amount: number;
  direction: 'out' | 'in';
};

const TABS = [
  { key: 'all', label: 'Everything' },
  { key: 'paid', label: 'Paid to suppliers' },
  { key: 'settled', label: 'Settled in' },
];

const RANGES = [
  { key: 'all', label: 'All' },
  { key: 'month', label: 'This month' },
  { key: 'last', label: 'Last month' },
];

/** The same month test everywhere, in the shop's own clock. */
function inRange(date: Date, range: string): boolean {
  if (range === 'all') return true;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  if (range === 'month') return date >= start;
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return date >= prev && date < start;
}

/**
 * The rows themselves, not a panel pretending to be a page. Supplier payments
 * out of the merchant account and settlements into it, straight from the shop's
 * own records, newest first, with the running balance each row leaves behind.
 */
export default async function Transactions({
  searchParams,
}: {
  searchParams: { tab?: string; range?: string };
}) {
  const account = await getAccount();
  const db = database();
  const tab = TABS.some((t) => t.key === searchParams.tab) ? (searchParams.tab as string) : 'all';
  const range = RANGES.some((r) => r.key === searchParams.range) ? (searchParams.range as string) : 'all';

  const payments =
    account && db
      ? await db.supplierPayment.findMany({
          where: { merchantId: account.merchantId },
          orderBy: { paidAt: 'desc' },
          take: 60,
          select: { id: true, supplier: true, amount: true, paidAt: true, utr: true },
        })
      : [];
  const settlements =
    account && db
      ? await db.settlement.findMany({
          where: { merchantId: account.merchantId },
          orderBy: { settledAt: 'desc' },
          take: 60,
          select: { id: true, amount: true, settledAt: true, bankRef: true },
        })
      : [];

  const all: Row[] = [
    ...payments.map((p) => ({
      id: p.id,
      at: p.paidAt,
      who: p.supplier,
      ref: p.utr,
      amount: p.amount,
      direction: 'out' as const,
    })),
    ...settlements.map((s) => ({
      id: s.id,
      at: s.settledAt,
      who: 'Settlement',
      ref: s.bankRef,
      amount: s.amount,
      direction: 'in' as const,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  // The running balance, oldest first, so each row can carry the line up to
  // itself. One row on its own draws no line: a sparkline of one value is a dot.
  const oldestFirst = [...all].reverse();
  const running: number[] = [];
  let balance = 0;
  for (const row of oldestFirst) {
    balance += row.direction === 'in' ? row.amount : -row.amount;
    running.push(balance);
  }
  const balanceUpTo = new Map<string, number[]>();
  oldestFirst.forEach((row, i) => balanceUpTo.set(row.id, running.slice(0, i + 1)));

  const shown = all.filter((row) => {
    if (!inRange(row.at, range)) return false;
    if (tab === 'paid') return row.direction === 'out';
    if (tab === 'settled') return row.direction === 'in';
    return true;
  });

  const shownOut = shown.filter((r) => r.direction === 'out').reduce((sum, r) => sum + r.amount, 0);
  const shownIn = shown.filter((r) => r.direction === 'in').reduce((sum, r) => sum + r.amount, 0);

  const query = (next: { tab?: string; range?: string }) => {
    const params = new URLSearchParams();
    const t = next.tab ?? tab;
    const r = next.range ?? range;
    if (t !== 'all') params.set('tab', t);
    if (r !== 'all') params.set('range', r);
    const qs = params.toString();
    return qs ? `/transactions?${qs}` : '/transactions';
  };

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/app" />

      <p className="k-label" style={{ marginTop: 24 }}>Transactions</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>What went out, what came in</h1>

      <Seg
        label="Which trail"
        items={TABS.map((t) => ({ label: t.label, href: query({ tab: t.key }), active: t.key === tab }))}
      />
      <Chips
        label="Which period"
        items={RANGES.map((r) => ({ label: r.label, href: query({ range: r.key }), active: r.key === range }))}
      />

      {!account && (
        <p className="k-note">
          <b>No account on this copy</b>
          The demo shop runs on a stored run, so it has no payment rows to list. Sign in to read your own.
        </p>
      )}

      {account && shown.length === 0 && (
        <p className="k-note">
          <b>Nothing in this view</b>
          No rows match this trail and this period. Widen the period, or choose Everything.
        </p>
      )}

      {shown.length > 0 && (
        <>
          <ul className="k-list" style={{ marginTop: 18 }}>
            {shown.map((row) => (
              <li key={row.id} className="k-item">
                <span className="k-item-link">
                  <span className="k-item-ico">
                    <Ico path={row.direction === 'in' ? ICON.money : ICON.shop} size={18} />
                  </span>
                  <span className="k-item-body">
                    <span className="k-item-label">{row.who}</span>
                    <span className="k-item-sub">
                      {day(row.at)} · {row.ref}
                    </span>
                  </span>
                  <Spark values={balanceUpTo.get(row.id) ?? []} tone={row.direction === 'out' ? 'bad' : 'ok'} />
                  <span className="k-item-value">
                    {row.direction === 'out' ? '-' : '+'}
                    {rupees(row.amount)}
                  </span>
                  {row.direction === 'in' ? <Badge tone="ok">settled</Badge> : null}
                </span>
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: 24, marginTop: 16, flexWrap: 'wrap' }}>
            <p className="k-sec">Out in these rows: {rupees(shownOut)}</p>
            <p className="k-sec">In in these rows: {rupees(shownIn)}</p>
          </div>
        </>
      )}

      <p className="k-sec" style={{ marginTop: 26 }}>
        <Link href="/start" style={{ borderBottom: '1px solid var(--ink)' }}>Back to your account</Link>
      </p>

      <TabBar active="/transactions" />
    </div>
  );
}
