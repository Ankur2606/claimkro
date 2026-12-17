import Link from 'next/link';

export const metadata = { title: 'Page not found · ClaimKro' };

/**
 * The default Next.js 404 is a bare white page that looks like the site broke.
 * This one keeps the product's colours and offers the two ways back.
 */
export default function NotFound() {
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--ck-bg, #090D10)', color: 'var(--ck-text, #E8ECEF)' }}>
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <p style={{ margin: 0, fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ck-text-2, #9AA4AD)' }}>404</p>
        <h1 style={{ margin: '8px 0 12px', fontSize: 28, lineHeight: 1.2, fontWeight: 600 }}>This page isn&rsquo;t here</h1>
        <p style={{ margin: '0 0 24px', color: 'var(--ck-text-2, #9AA4AD)' }}>The link may be old, or the address has a typo. Your stock record and claim files are safe.</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/app" style={{ padding: '10px 18px', borderRadius: 10, background: 'var(--ck-accent, #42F58D)', color: 'var(--ck-on-accent, #06210F)', fontWeight: 600, textDecoration: 'none' }}>Open the dashboard</Link>
          <Link href="/" style={{ padding: '10px 18px', borderRadius: 10, border: '1px solid var(--ck-border, #2A3138)', color: 'inherit', textDecoration: 'none' }}>Home page</Link>
        </div>
      </div>
    </main>
  );
}
