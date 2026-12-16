import Link from 'next/link';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { rupees } from '@/lib/money';
import { TopBar, TabBar } from '@/components/k/chrome';
import { GroupLabel, ICON, Rows } from '@/components/k/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Policies · ClaimKro' };

const DAY = (d: Date) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** What each policy is doing today, in the merchant's terms. */
function standing(endsOn: Date): { badge: string; tone: 'ok' | 'wait' | 'bad' } {
  const days = Math.ceil((endsOn.getTime() - Date.now()) / 86400000);
  if (days < 0) return { badge: 'ended', tone: 'bad' };
  if (days <= 30) return { badge: `${days} days left`, tone: 'wait' };
  return { badge: 'in force', tone: 'ok' };
}

/**
 * Every policy the shop holds, not one card: what it covers, for how much, and
 * when it comes up for renewal. A merchant with two policies should see two.
 */
export default async function Policies() {
  const account = await getAccount();
  const db = database();
  const policies =
    account && db
      ? await db.policy.findMany({
          where: { merchantId: account.merchantId },
          orderBy: { endsOn: 'asc' },
          select: {
            id: true,
            insurer: true,
            policyNo: true,
            product: true,
            sumInsured: true,
            startsOn: true,
            endsOn: true,
          },
        })
      : [];

  const cover = policies.reduce((sum, p) => sum + p.sumInsured, 0);

  return (
    <div className="k-page has-tabs">
      <TopBar link="Your account" href="/start" />

      <p className="k-label" style={{ marginTop: 24 }}>Policies</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>The cover this shop holds</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        {policies.length === 0
          ? 'No policy on this shop yet.'
          : `${policies.length} ${policies.length === 1 ? 'policy' : 'policies'}, ${rupees(cover)} of cover between them.`}
      </p>

      {policies.length > 0 ? (
        <>
          <GroupLabel>In order of renewal</GroupLabel>
          <Rows
            label="Policies"
            items={policies.map((p) => {
              const state = standing(p.endsOn);
              return {
                icon: ICON.shield,
                label: p.insurer,
                sub: `${p.product} · ${p.policyNo} · renews ${DAY(p.endsOn)}`,
                value: rupees(p.sumInsured),
                badge: state.badge,
                tone: state.tone,
                href: '/policy',
              };
            })}
          />
        </>
      ) : (
        <p className="k-note">
          <b>Nothing on file</b>
          A policy is read from the insurer&rsquo;s own document. Until one is on file, the register can be priced but
          the gap cannot be compared to cover.
        </p>
      )}

      <p className="k-sec" style={{ marginTop: 22 }}>
        <Link href="/policy" style={{ borderBottom: '1px solid var(--ink)' }}>What the policy pays, and the clocks on a claim</Link>
      </p>

      <TabBar active="/start" />
    </div>
  );
}
