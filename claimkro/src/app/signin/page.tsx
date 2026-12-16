import Link from 'next/link';
import { TopBar } from '@/components/k/chrome';
import { EmailLink } from '@/components/auth/email-link';

export const metadata = { title: 'Sign in · ClaimKro' };

export default function SignIn() {
  return (
    <div className="k-page">
      <TopBar link="The demo" href="/app" />
      <p className="k-label" style={{ marginTop: 26 }}>Your account</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>Sign in</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        Your own shop, its register and its claims, held under this address. The demo needs none of this.
      </p>
      <EmailLink mode="signin" />
      <p className="k-sec" style={{ marginTop: 26 }}>
        <Link href="/app" style={{ borderBottom: '1px solid var(--ink)' }}>Open the demo shop</Link> with no account.
      </p>
    </div>
  );
}
