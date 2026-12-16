import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { COPY, DISCLAIMER } from '@/lib/copy';
import s from '@/components/landing/m3.module.css';

export const dynamic = 'force-dynamic';

/**
 * The front door, built as the app it installs as. Material 3, dark, one
 * accent, tonal surfaces instead of hairlines, and the register itself at
 * reading size: the page leads with the screen rather than a picture of it,
 * because a shopkeeper recognises the screen and a judge cannot fake one.
 *
 * Every figure comes from the stored run. The copy says what to do next in
 * each section, not what the idea is.
 */
export default function Landing() {
  const run = buildDemoRun();
  const register = run.register.value_paise;
  const cover = run.cover.stated_paise;
  const gap = run.cover.carried_paise;
  const sharePct = Number(((cover / register) * 100).toFixed(2));
  const gapPct = Number((100 - sharePct).toFixed(2));

  const steps = [
    {
      n: '1',
      title: 'Photograph three shelves',
      line: 'Counter, storeroom, back shelf. The camera in the phone he already owns.',
      href: '/start/setup',
      cta: 'Set up the camera',
    },
    {
      n: '2',
      title: 'Open the register',
      line: 'Every line at what he paid, inside the band the sweep is sure of.',
      href: '/demo',
      cta: 'Open the register',
    },
    {
      n: '3',
      title: 'Hand over the pack',
      line: 'The claim pack names the photo behind every line it prices.',
      href: '/demo/pack',
      cta: 'See the pack',
    },
  ];

  return (
    <div className={`m3 ${s.page}`}>
      <header className={s.bar}>
        <Link href="/" className={s.brand}>
          ClaimKro
        </Link>
        <nav className={s.barNav} aria-label="The product">
          <Link href="/demo">Register</Link>
          <Link href="/sweep">Sweep</Link>
          <Link href="/proof">Proof</Link>
          <Link href="/policy">Policy</Link>
        </nav>
        <Link href="/demo" className={s.barCta}>
          Open the register
        </Link>
      </header>

      <main className={s.main}>
        <section className={s.hero} aria-labelledby="hero-h">
          <div className={s.heroCopy}>
            <p className={s.eyebrow}>Stock cover for shops</p>
            <h1 id="hero-h" className={s.h1}>
              Nobody counted the stock before the policy was signed.
            </h1>
            <p className={s.lede}>
              ClaimKro counts it from three photographs a week, then prices the part of the loss the cover
              does not reach.
            </p>
            <div className={s.actions}>
              <Link href="/demo" className={s.filled}>
                Open the register
              </Link>
            </div>
            <p className={s.note}>No account. It opens on a stored run.</p>
          </div>

          <div className={s.screen}>
            <div className={s.screenTop}>
              <span className={s.screenTitle}>Register</span>
              <span className={s.screenId}>{run.harness.run_id}</span>
            </div>
            <p className={s.bigFigure}>{rupees(register)}</p>
            <p className={s.figureLabel}>Stock in the shop, at cost</p>
            <div
              className={s.track}
              role="img"
              aria-label={`${rupees(cover)} of cover against ${rupees(register)} of stock, leaving ${rupees(gap)} uncovered`}
            >
              <span className={s.barCovered} style={{ width: `${sharePct}%` }} />
              <span className={s.barGap} style={{ width: `${gapPct}%` }} />
            </div>
            <dl className={s.rows}>
              <div>
                <dt>Cover you bought</dt>
                <dd>{rupees(cover)}</dd>
              </div>
              <div>
                <dt>Not covered</dt>
                <dd className={s.loss}>{rupees(gap)}</dd>
              </div>
            </dl>
            <Link href="/demo/clause" className={s.screenAction}>
              See how the clause prices it
            </Link>
          </div>
        </section>

        <section className={s.steps} aria-label="What to do next">
          {steps.map((st) => (
            <Link key={st.n} href={st.href} className={s.step}>
              <span className={s.stepNum}>{st.n}</span>
              <h2 className={s.stepTitle}>{st.title}</h2>
              <p className={s.stepLine}>{st.line}</p>
              <span className={s.stepCta}>{st.cta}</span>
            </Link>
          ))}
        </section>

        <section className={s.proof} aria-label="Measured">
          <h2 className={s.proofHead}>Measured on thirty test shelves</h2>
          <dl className={s.figures}>
            <div>
              <dt>Lines read</dt>
              <dd>{run.proof.recall_pct} percent</dd>
            </div>
            <div>
              <dt>Median value error</dt>
              <dd>{run.proof.variance_median_pct} percent</dd>
            </div>
            <div>
              <dt>Wrong SKUs named</dt>
              {/* the run stores SKU precision, so the wrong count is what is left of it */}
              <dd>{100 - run.proof.sku_precision_pct}</dd>
            </div>
            <div>
              <dt>Test shelves</dt>
              <dd>{run.proof.cases}</dd>
            </div>
          </dl>
        </section>
      </main>

      <footer className={s.foot}>
        <div>
          <p className={s.footLine}>ClaimKro, stock cover priced from the shop&apos;s own record.</p>
          <p className={s.fine}>
            {COPY.footer.note} {DISCLAIMER} Demo merchant, staged data, no account needed. Built by Team
            Leviathan.
          </p>
        </div>
        <nav className={s.footLinks} aria-label="The company">
          <a href="mailto:bhavyapratapsinghtomar@gmail.com">bhavyapratapsinghtomar@gmail.com</a>
          <a href="https://github.com/Ankur2606/claimkro">GitHub</a>
          {COPY.footer.links.map((l) => (
            <Link key={l.label} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
      </footer>

      <nav className={s.bottomNav} aria-label="Sections">
        <Link href="/demo" className={`${s.navItem} ${s.navOn}`}>
          <span className={s.pill} aria-hidden="true" />
          Register
        </Link>
        <Link href="/sweep" className={s.navItem}>
          <span className={s.pill} aria-hidden="true" />
          Sweep
        </Link>
        <Link href="/proof" className={s.navItem}>
          <span className={s.pill} aria-hidden="true" />
          Proof
        </Link>
      </nav>
    </div>
  );
}
