import Link from 'next/link';
import { TopBar } from '@/components/k/chrome';

export const dynamic = 'force-dynamic';

/**
 * The first screen after signing in, and the screen anyone without a shop lands
 * on. Two doors and no form: a stranger can look at a shop that is already
 * swept, or set up their own. Nothing here asks for a name, an address or a
 * card, and the sample door opens the product rather than a tour of it.
 */
export default function Welcome() {
  return (
    <div className="k-page">
      <TopBar link="Sign in" href="/signin" />

      <p className="k-label" style={{ marginTop: 28 }}>ClaimKro</p>
      <h1 className="k-d1" style={{ marginTop: 12 }}>Two ways in.</h1>
      <p className="k-sec" style={{ marginTop: 10 }}>
        Look around a shop that has already been swept, or set up your own.
      </p>

      <div style={{ display: 'grid', gap: 12, marginTop: 28 }}>
        <Link
          href="/api/auth/demo?next=/app"
          className="k-btn"
          style={{ textDecoration: 'none' }}
        >
          Look around with sample data
        </Link>

        <Link
          href="/signin"
          style={{
            display: 'grid',
            gap: 4,
            padding: '16px 18px',
            borderRadius: 16,
            border: '1px solid var(--line)',
            color: 'var(--ink)',
            textDecoration: 'none',
          }}
        >
          <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.01em' }}>Set up my shop</span>
          <span style={{ fontSize: 13, lineHeight: '20px', color: 'var(--ink2)' }}>
            Photograph the shelf, and the register is built from the photographs.
          </span>
        </Link>
      </div>

      <p style={{ marginTop: 24, fontSize: 12, lineHeight: '18px', color: 'var(--ink3)' }}>
        The sample shop is a real shop inside the product, with its own sweep and its own ledger. Nothing on it is yours,
        and it is marked as a sample wherever it appears.
      </p>
    </div>
  );
}
