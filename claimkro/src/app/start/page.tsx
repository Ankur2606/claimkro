import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { packHash, hashShort } from '@/lib/pack/hash';
import { getAccount } from '@/lib/auth/account';
import { TopBar, TabBar } from '@/components/k/chrome';
import { AccountActions } from '@/components/k/account-actions';
import { InstallHint } from '@/components/pwa/register';
import { SignOut } from '@/components/k/sign-out';

export const dynamic = 'force-dynamic';

/**
 * The account. What is held, who it belongs to, and the two actions that make
 * the claim checkable: take a copy, or remove everything. On the demo there is
 * no account, and the screen says so rather than pretending a delete happened.
 */
export default async function You() {
  const account = await getAccount();
  const run = buildDemoRun();
  const d = demoDetail();
  const hash = hashShort(packHash(run));
  const policy = d.policy as { insurer: string; policy_no: string };

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/demo" />

      <p className="k-label" style={{ marginTop: 24 }}>You</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>{run.shop.name}</h1>
      <p className="k-sec" style={{ marginTop: 8 }}>
        {run.shop.city} · {account ? account.email : 'demo shop, no account'}
      </p>

      <ul className="k-rows" style={{ marginTop: 28 }}>
        <li className="k-row">
          <span className="k-rl">Policy</span>
          <span className="k-rv">{policy.insurer} {policy.policy_no}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Cover</span>
          <span className="k-rv">{rupees(run.cover.stated_paise)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Register</span>
          <span className="k-rv">{rupees(run.register.value_paise)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Pack</span>
          <span className="k-rv">{hash}</span>
        </li>
      </ul>

      <p className="k-body" style={{ marginTop: 26 }}>
        The register, the photographs and the pack are yours. ClaimKro holds them so you can hand them to a
        surveyor, and gives them back on request. Export takes a copy of all three as one file. Delete removes
        them and ends the session with them.
      </p>

      <div className="k-block" style={{ marginTop: 24 }}>
        <AccountActions signedIn={Boolean(account)} />
      </div>

      <div style={{ marginTop: 22 }}>
        <Link className="k-rowlink" href="/profile">
          <span>Profile</span>
          <span className="k-chev">Open</span>
        </Link>
        <Link className="k-rowlink" href="/transactions">
          <span>Transactions</span>
          <span className="k-chev">Open</span>
        </Link>
        <Link className="k-rowlink" href="/claims">
          <span>Your claim</span>
          <span className="k-chev">Open</span>
        </Link>
      </div>

      <div className="k-block" style={{ marginTop: 22, paddingBottom: 18 }}>
        {account ? (
          <SignOut />
        ) : (
          <Link className="k-btn" href="/signin" style={{ marginTop: 16 }}>
            Sign in
          </Link>
        )}
      </div>

      <InstallHint />

      {!account && (
        <p className="k-sec" style={{ marginTop: 22 }}>
          <Link href="/start/setup" style={{ borderBottom: '1px solid var(--ink)' }}>Set up your own shop</Link>{' '}
          to hold a register under your own number.
        </p>
      )}

      <TabBar active="/start" />
    </div>
  );
}
