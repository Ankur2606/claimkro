import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { COPY, DISCLAIMER } from '@/lib/copy';
import { Poster } from '@/components/landing/poster';
import { Scrub } from '@/components/landing/scrub';
import s from '@/components/landing/plakat.module.css';

export const dynamic = 'force-dynamic';

/**
 * The front door as a printed poster. One subject per screen: the photograph,
 * then the gap, then the three things to do, then the measured band. Plakatstil,
 * one named aesthetic, built from the tokens in src/app/plakat.css and the guide
 * in design/design-guide.md.
 *
 * Every figure comes from the stored run. The copy says what to do, not what the
 * idea is, and it is deliberately short.
 */
export default function Landing() {
  const run = buildDemoRun();
  const register = run.register.value_paise;
  const cover = run.cover.stated_paise;
  const gap = run.cover.carried_paise;
  const sharePct = Number(((cover / register) * 100).toFixed(2));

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
      title: 'Read the register',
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
    <div className={`pl ${s.page}`}>
      <header className={s.bar}>
        <div className={s.barIn}>
          <Link href="/" className={s.mark}>
            ClaimKro
          </Link>
          <Link href="/demo" className={s.barGo}>
            Open the register
          </Link>
        </div>
      </header>

      <main>
        <section className={s.hero} aria-labelledby="hero-h">
          <div className={s.shell}>
            <p className={s.label}>Stock cover for shops</p>
            <h1 id="hero-h" className={s.headline}>
              Nobody counted the stock before the policy was signed.
            </h1>
            <p className={s.lede}>
              ClaimKro counts it from three photographs a week, then prices the part of the loss the cover does
              not reach.
            </p>
            <div className={s.actions}>
              <Link href="/demo" className={s.filled}>
                Open the register
              </Link>
            </div>
            <p className={s.note}>No account. It opens on a stored run.</p>
          </div>

        </section>

        <figure className={s.shot}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/photos/astra-counter-2000.webp"
            alt="A shopkeeper behind his counter looking at a phone, shelves of stock behind him"
            width={2000}
            height={1333}
            decoding="async"
          />
          <figcaption className={s.shotCap}>
            <span>The counter, and the phone he already owns.</span>
            <span>Generated image</span>
          </figcaption>
        </figure>

        <Scrub posterSrc="/seq/seq-0096.webp" />

        <Poster
          registerPaise={register}
          coverPaise={cover}
          gapPaise={gap}
          sharePct={sharePct}
          runId={run.harness.run_id}
          capturedAt={run.run_at.slice(0, 10)}
          shelves={run.sweep.shelves.length}
        />

        <section className={s.steps} aria-label="What to do next">
          {steps.map((st) => (
            <Link key={st.n} href={st.href} className={s.step}>
              <div className={s.stepTop}>
                <span className={s.stepNum}>{st.n}</span>
                <h2 className={s.stepTitle}>{st.title}</h2>
              </div>
              <p className={s.stepLine}>{st.line}</p>
              <span className={s.stepCta}>{st.cta}</span>
            </Link>
          ))}
        </section>

        <section className={s.proof} aria-label="Measured">
          <div className={s.shell}>
            <h2 className={s.proofHead}>Measured on thirty test shelves</h2>
            <dl className={s.proofFigures}>
              <div>
                <dt>Lines read</dt>
                <dd>{run.proof.recall_pct}%</dd>
              </div>
              <div>
                <dt>Median value error</dt>
                <dd>{run.proof.variance_median_pct}%</dd>
              </div>
              <div>
                <dt>Wrong SKUs named</dt>
                <dd>{100 - run.proof.sku_precision_pct}</dd>
              </div>
              <div>
                <dt>Test shelves</dt>
                <dd>{run.proof.cases}</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer className={s.foot}>
        <div className={s.shell}>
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
    </div>
  );
}
