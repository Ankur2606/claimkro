import Link from 'next/link';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { TopBar, TabBar } from '@/components/k/chrome';
import { SignOut } from '@/components/k/sign-out';
import { EditShop } from '@/components/k/edit-shop';
import { GroupLabel, ICON, Rows } from '@/components/k/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile · ClaimKro' };

/** Who is asking, and the two ways out: the policy behind the shop, or the door. */
export default async function Profile() {
  const account = await getAccount();
  const db = database();
  const merchant =
    account && db
      ? await db.merchant.findFirst({
          where: { id: account.merchantId },
          select: { name: true, city: true, paytmMid: true, createdAt: true },
        })
      : null;
  const policy =
    account && db
      ? await db.policy.findFirst({
          where: { merchantId: account.merchantId },
          orderBy: { createdAt: 'desc' },
          select: { insurer: true, policyNo: true, endsOn: true },
        })
      : null;

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/app" />

      <p className="k-label" style={{ marginTop: 24 }}>Profile</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>{merchant ? merchant.name : 'The demo shop'}</h1>
      <p className="k-sec" style={{ marginTop: 8 }}>
        {account ? account.email : 'No account. This is the demo shop, open to anyone.'}
      </p>

      <ul className="k-rows" style={{ marginTop: 28 }}>
        <li className="k-row">
          <span className="k-rl">Email</span>
          <span className="k-rv">{account ? account.email : 'None'}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Shop</span>
          <span className="k-rv">{merchant ? merchant.name : 'Demo shop'}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">City</span>
          <span className="k-rv">{merchant ? merchant.city : 'Bhopal'}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Paytm id</span>
          <span className="k-rv">{merchant?.paytmMid ?? 'Not set'}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Policy</span>
          <span className="k-rv">{policy ? policy.policyNo : 'Demo policy'}</span>
        </li>
      </ul>

      <GroupLabel>Correct these two rows</GroupLabel>
      <EditShop name={merchant?.name ?? 'The demo shop'} city={merchant?.city ?? 'Bhopal'} canEdit={Boolean(account)} />
      {!account ? (
        <p className="k-sec" style={{ marginTop: 10 }}>
          The demo shop is read only. Sign in to hold a shop of your own.
        </p>
      ) : null}

      <GroupLabel>Where to go</GroupLabel>
      <Rows
        label="Where to go"
        items={[
          { icon: ICON.shield, label: 'Policies', sub: 'Every policy held, and its renewal', href: '/policies' },
          { icon: ICON.file, label: 'Documents', sub: 'The library, with what each file is', href: '/documents' },
          { icon: ICON.clock, label: 'The policy read', sub: 'What the cover pays, and the clocks', href: '/policy' },
          { icon: ICON.money, label: 'Transactions', sub: 'What went out, what came in', href: '/transactions' },
          { icon: ICON.pack, label: 'Your claim', sub: 'The frames and the checks', href: '/claims' },
        ]}
      />

      <div className="k-block" style={{ marginTop: 22, paddingBottom: 18 }}>
        {account ? (
          <SignOut />
        ) : (
          <>
            <p className="k-sec" style={{ marginTop: 16 }}>
              Sign in to hold a register of your own under your address.
            </p>
            <Link className="k-btn" href="/signin" style={{ marginTop: 12 }}>
              Sign in
            </Link>
            <Link className="k-btn ghost" href="/signin" style={{ marginTop: 10 }}>
              Start a shop
            </Link>
          </>
        )}
      </div>

      <TabBar active="/profile" />
    </div>
  );
}
