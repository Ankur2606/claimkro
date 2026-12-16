import Link from 'next/link';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { TopBar, TabBar } from '@/components/k/chrome';
import { SignOut } from '@/components/k/sign-out';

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
      <TopBar link="The register" href="/demo" />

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

      <div style={{ marginTop: 22 }}>
        <Link className="k-rowlink" href="/policy">
          <span>Your policy</span>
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
