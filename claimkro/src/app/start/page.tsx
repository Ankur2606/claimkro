import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { packHash, hashShort } from '@/lib/pack/hash';
import { getAccount } from '@/lib/auth/account';
import { TopBar, TabBar } from '@/components/k/chrome';
import { GroupLabel, ICON, Rows } from '@/components/k/ui';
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
      <TopBar link="The register" href="/app" />

      <p className="k-label" style={{ marginTop: 24 }}>You</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>{run.shop.name}</h1>
      <p className="k-sec" style={{ marginTop: 8 }}>
        {run.shop.city} · {account ? account.email : 'demo shop, no account'}
      </p>

      <GroupLabel>What is held</GroupLabel>
      <Rows
        label="What is held"
        items={[
          {
            icon: ICON.shield,
            label: 'Policy',
            sub: `${policy.insurer} ${policy.policy_no}`,
            value: rupees(run.cover.stated_paise),
            href: '/policy',
          },
          { icon: ICON.register, label: 'Register', sub: 'Priced from the last sweep', value: rupees(run.register.value_paise), href: '/app' },
          { icon: ICON.pack, label: 'Pack', sub: 'Sealed evidence', value: hash, href: '/claims' },
        ]}
      />

      <p className="k-body" style={{ marginTop: 26 }}>
        The register, the photographs and the pack are yours. ClaimKro holds them so you can hand them to a
        surveyor, and gives them back on request. Export takes a copy of all three as one file. Delete removes
        them and ends the session with them.
      </p>

      <div className="k-block" style={{ marginTop: 24 }}>
        <AccountActions signedIn={Boolean(account)} />
      </div>

      <GroupLabel>Where to go</GroupLabel>
      <Rows
        label="Where to go"
        items={[
          { icon: ICON.you, label: 'Profile', sub: 'Who the shop is held for', href: '/profile' },
          { icon: ICON.money, label: 'Transactions', sub: 'What went out, what came in', href: '/transactions' },
          { icon: ICON.file, label: 'Your claim', sub: 'The frames and the checks', href: '/claims' },
          { icon: ICON.shield, label: 'Policies', sub: 'Every policy held, and its renewal', href: '/policies' },
          { icon: ICON.pack, label: 'Documents', sub: 'The library, with what each file is', href: '/documents' },
          { icon: ICON.clock, label: 'The policy read', sub: 'What the cover pays, and the clocks', href: '/policy' },
        ]}
      />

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
