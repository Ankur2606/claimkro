import Link from 'next/link';
import { TopBar } from '@/components/k/chrome';
import { Portal } from '@/components/auth/portal';

export const metadata = { title: 'Open your shop · ClaimKro' };

/** One screen, one field, one button. The account creation and the sign in. */
export default function PortalPage() {
  return (
    <div className="k-page">
      <TopBar link="See it work" href="/tour" />
      <p className="k-label" style={{ marginTop: 26 }}>Your shop</p>
      <Portal />
      <p className="k-sec" style={{ marginTop: 26 }}>
        <Link href="/tour" style={{ borderBottom: '1px solid var(--ink)' }}>See it work first</Link> if you would rather
        look before you sign up.
      </p>
    </div>
  );
}
