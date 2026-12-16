import Link from 'next/link';
import { COPY } from '@/lib/copy';

const CONTACT = 'bhavyapratapsinghtomar@gmail.com';
const REPO = 'https://github.com/Ankur2606/claimkro';

/** The bar at the top of a screen: the wordmark, and one way on. */
export function TopBar({ link, href }: { link: string; href: string }) {
  return (
    <div className="k-bar">
      <Link href="/" className="k-word">ClaimKro</Link>
      <Link href={href} className="k-link">{link}</Link>
    </div>
  );
}

const TABS = [
  { href: '/', label: 'Home', d: 'M3 10.5 12 3l9 7.5V21H3z' },
  { href: '/app', label: 'Register', d: 'M4 4h16v16H4zM4 10h16M10 10v10' },
  { href: '/claims', label: 'Pack', d: 'M6 3h9l3 3v15H6zM9 12h6M9 16h6' },
  { href: '/transactions', label: 'Money', d: 'M4 7h16v10H4zM8 12h.01M16 12h.01' },
  { href: '/start', label: 'You', d: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6' },
];

/** Four screens, one bar. Fixed on a phone, a row of links on a desk. */
export function TabBar({ active }: { active: string }) {
  return (
    <>
      {/* the bar is fixed, so the page reserves its height here rather than each
          screen guessing a bottom padding and the last line hiding behind it */}
      <div className="k-tabspad" aria-hidden="true" />
      <nav className="k-tabs" aria-label="Screens">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.href === active ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.d} /></svg>
          {t.label}
        </Link>
      ))}
      </nav>
    </>
  );
}

/** The company banner. One ink rule, the address as a mailto, GitHub once. */
export function SiteFooter() {
  return (
    <footer className="k-foot">
      <p className="k-word">Team Leviathan</p>
      <p className="k-sec">ClaimKro, stock cover priced from the shop&rsquo;s own record.</p>
      <p className="k-label" style={{ marginTop: 24 }}>Contact</p>
      <p style={{ display: 'flex', gap: 20, alignItems: 'baseline', flexWrap: 'wrap', marginTop: 2 }}>
        <a className="mail" href={`mailto:${CONTACT}`} style={{ marginTop: 10 }}>{CONTACT}</a>
        <a className="k-sec" href={REPO} style={{ borderBottom: '1px solid var(--line)', paddingBottom: 2 }}>GitHub</a>
      </p>
      <p className="k-meta" style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {COPY.footer.links.map((l) => (
          <Link key={l.label} href={l.href} style={{ borderBottom: '1px solid var(--line)' }}>{l.label}</Link>
        ))}
      </p>
      <p className="k-fine">
        Demo merchant, staged data, no account needed. Paytm assists the merchant under a written mandate and
        receives nothing from the insurer. Nothing here is submitted to Paytm.
      </p>
    </footer>
  );
}
