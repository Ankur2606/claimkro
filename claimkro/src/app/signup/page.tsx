import Link from 'next/link';
import { TopBar } from '@/components/k/chrome';
import { EmailLink } from '@/components/auth/email-link';

export const metadata = { title: 'Start a shop · ClaimKro' };

export default function SignUp() {
  return (
    <div className="k-page">
      <TopBar link="The demo" href="/app" />
      <p className="k-label" style={{ marginTop: 26 }}>Your account</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>Start a shop</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        One address, and the shop sits under it. The first sign in is the sign up, so there is nothing else to fill in.
      </p>
      <EmailLink mode="signup" />
      <p className="k-sec" style={{ marginTop: 26 }}>
        <Link href="/app" style={{ borderBottom: '1px solid var(--ink)' }}>Open the demo shop</Link> with no account.
      </p>
    </div>
  );
}
