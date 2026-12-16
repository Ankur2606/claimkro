import '@/app/cine.css';
import Link from 'next/link';
import { Footer } from '@/components/landing/sections';

export const dynamic = 'force-dynamic';

/**
 * The front door. It says what the product is and gives one way in; the
 * product itself, the register, the clause, the pack and the account, lives
 * behind it at /demo. This page is being rebuilt as a motion explainer, so
 * what is here now is deliberately the smallest true version of it.
 */
const TEAM = [
  { name: 'Bhavya Pratap Singh Tomar', initials: 'BT', github: 'https://github.com/Ankur2606' },
  { name: 'Ayush', initials: 'A', github: '' },
  { name: 'Bhavya Madan', initials: 'BM', github: '' },
];

export default function Landing() {
  return (
    <div className="cine">
      <div style={{ background: 'var(--ink-ground)', color: 'var(--ink-text)' }}>
        <header className="shell nav">
          <Link href="/" className="wordmark">ClaimKro</Link>
          <nav className="links" aria-label="Sections">
            <a href="#what">What it does</a>
            <a href="#who">Who built it</a>
          </nav>
          <div className="right">
            <Link className="nav-link" href="/demo">See the product</Link>
          </div>
        </header>

        <section className="shell" id="what" style={{ padding: '96px 32px 88px', maxWidth: 980 }}>
          <p className="eyebrow">Stock insurance for a kirana shop</p>
          <h1
            style={{
              fontFamily: 'var(--figure)',
              fontSize: 'clamp(34px, 6vw, 62px)',
              lineHeight: 1.04,
              letterSpacing: '-0.02em',
              margin: '14px 0 0',
              maxWidth: '16ch',
            }}
          >
            The sum insured is a guess. This prices it.
          </h1>
          <p style={{ fontFamily: 'var(--voice)', fontSize: 18, lineHeight: '28px', color: 'var(--ink-text-2)', maxWidth: '54ch', margin: '22px 0 0' }}>
            A shop&rsquo;s fire policy covers a number nobody measured. ClaimKro builds the register from the
            merchant&rsquo;s own supplier payments and a weekly sweep of three shelves, prices what the policy
            leaves him carrying on a total loss, and turns the same sheet into the evidence pack a surveyor
            reads.
          </p>
          <p style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'center', margin: '34px 0 0' }}>
            <Link className="btn" href="/demo">See the product</Link>
            <Link className="btn-ghost" href="/demo/pack">Open the evidence pack</Link>
          </p>
          <p style={{ fontFamily: 'var(--voice)', fontSize: 13, lineHeight: '20px', color: 'var(--ink-label)', margin: '26px 0 0' }}>
            Demo merchant, staged data, no account needed. Nothing here is submitted to Paytm.
          </p>
        </section>

        <section className="shell" id="who" style={{ padding: '0 32px 96px', maxWidth: 980 }}>
          <p className="eyebrow">Team Leviathan</p>
          <h2 style={{ fontFamily: 'var(--figure)', fontSize: 30, lineHeight: '36px', letterSpacing: '-0.02em', margin: '12px 0 0' }}>
            Three people, one number that should not be a guess.
          </h2>
          <ul className="team">
            {TEAM.map((person) => (
              <li key={person.name}>
                <span className="team-photo" aria-hidden="true">{person.initials}</span>
                <span className="team-name">{person.name}</span>
                <span className="team-links">
                  {person.github ? <a href={person.github}>GitHub</a> : <span className="team-pending">GitHub</span>}
                  <span className="team-pending">LinkedIn</span>
                </span>
              </li>
            ))}
          </ul>
          <p style={{ fontFamily: 'var(--voice)', fontSize: 13, lineHeight: '20px', color: 'var(--ink-label)', margin: '18px 0 0', maxWidth: '54ch' }}>
            Photographs and profile links go in the slots above with the new page.
          </p>
        </section>
      </div>
      <Footer />
    </div>
  );
}
