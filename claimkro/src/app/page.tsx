import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { COPY, DISCLAIMER } from '@/lib/copy';
import { LANDING } from '@/lib/landing-copy';
import { Band } from '@/components/landing/band';
import { Loop, type Beat } from '@/components/landing/loop';
import { Wall } from '@/components/landing/wall';
import { Proof } from '@/components/landing/proof';
import styles from '@/components/landing/landing.module.css';

export const dynamic = 'force-dynamic';

/**
 * The front door, set as a printed sheet: a numbered folio on every section, one
 * photograph that leaves the grid, and the register drawn to scale on its own
 * ruled strip. A shopkeeper's phone, then a judge's laptop.
 *
 * Everything below the headline is either a figure read from the stored run or a
 * screen captured from the build. The images were made for this page and are
 * labelled as such, because a drawing would read as a drawing and a borrowed
 * photograph would read as a claim about a customer.
 */
export default function Landing() {
  const run = buildDemoRun();
  const register = run.register.value_paise;
  const cover = run.cover.stated_paise;
  const gap = run.cover.carried_paise;
  const sharePct = Number(((cover / register) * 100).toFixed(2));
  const deduction = run.cover.average_clause_deduction_paise;

  const beats: Beat[] = [
    {
      ...LANDING.loop.beats[0],
      side: 'a',
      figure: `${run.sweep.captures} captures, ${run.sweep.captures} hashes`,
      media: {
        kind: 'photo',
        src: '/photos/astra-shelf-1800.webp',
        alt: 'A phone held up at a shelf of oil, flour and packets, price tags clipped to the shelf edge',
        cap: ['The sweep', 'Three captures a week'],
      },
    },
    {
      ...LANDING.loop.beats[1],
      side: 'b',
      figure: rupees(register),
      media: {
        kind: 'frame',
        src: '/shots/register-1440-crop.webp',
        alt: 'The register screen: the figure at display size with the cover bar under it',
        cap: ['The register', rupees(register)],
        width: 860,
        height: 800,
      },
    },
    {
      ...LANDING.loop.beats[2],
      side: 'a',
      figure: rupees(gap),
      media: {
        kind: 'frame',
        src: '/shots/clause-1440-crop.webp',
        alt: 'The average clause screen: the deduction worked row by row',
        cap: ['The clause', rupees(deduction)],
        width: 860,
        height: 800,
      },
    },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <div className={styles.shell}>
          <div className={styles.barInner}>
            <Link href="/" className={styles.mark}>
              Claim<span>Kro</span>
            </Link>
            <p className={styles.barMeta}>Stock cover for shops</p>
            <Link href="/demo" className={styles.go}>
              {LANDING.nav.cta}
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.hero} id="register" aria-labelledby="hero-h">
        <div className={styles.shell}>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <p className={styles.folio}>
                <b>{LANDING.hero.folio[0]}</b>
                {LANDING.hero.folio[1]}
              </p>
              <h1 id="hero-h" className={styles.h1}>
                {LANDING.hero.h1}
              </h1>
              <p className={styles.lede}>{LANDING.hero.lede}</p>
              <div className={styles.actions}>
                <Link href="/demo" className={styles.cta}>
                  {LANDING.hero.cta}
                  <span className={styles.ctaArrow} aria-hidden="true">
                    &#8594;
                  </span>
                </Link>
                <span className={styles.ctaNote}>{LANDING.hero.note}</span>
              </div>
            </div>

            <div className={styles.heroShotWrap}>
            <figure className={styles.heroShot}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/photos/astra-counter-2000.webp"
                alt="A shopkeeper behind his counter looking at a phone, shelves of stock behind him"
                width={2000}
                height={1333}
                decoding="async"
              />
            </figure>
            <p className={styles.shotCap}>
              <span>{LANDING.hero.photoCap}</span>
              <span>{LANDING.hero.photoTag}</span>
            </p>
            </div>
          </div>
        </div>

        <div className={styles.bandWrap}>
          <div className={styles.shell}>
            <Band
              registerPaise={register}
              coverPaise={cover}
              gapPaise={gap}
              sharePct={sharePct}
              runId={run.harness.run_id}
            />
          </div>
        </div>
      </section>

      <Loop beats={beats} />

      <section className={styles.strip} aria-label={LANDING.strip.folio[1]}>
        <div className={styles.shell}>
          <p className={styles.folio}>
            <b>{LANDING.strip.folio[0]}</b>
            {LANDING.strip.folio[1]}
          </p>
          <div className={styles.stripGrid}>
            {LANDING.strip.items.map((item) => (
              <figure key={item.src} className={styles.stripItem}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.src} alt={item.alt} loading="lazy" decoding="async" />
                <figcaption className={styles.stripCap}>
                  <b>{item.cap}</b>
                  <span>{item.tag}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className={styles.stripNote}>{LANDING.strip.note}</p>
        </div>
      </section>

      <Wall />

      <Proof
        recallPct={run.proof.recall_pct}
        variancePct={run.proof.variance_median_pct}
        cases={run.proof.cases}
        steps={run.harness.steps}
        checkpoints={run.harness.checkpoints}
        runId={run.harness.run_id}
      />

      <footer className={styles.foot}>
        <div className={styles.shell}>
          <div className={styles.footGrid}>
            <div>
              <p className={styles.footWord}>Team Leviathan</p>
              <p className={styles.footLine}>{LANDING.foot.line}</p>
            </div>
            <nav className={styles.footLinks} aria-label="The company">
              <a href="mailto:bhavyapratapsinghtomar@gmail.com">bhavyapratapsinghtomar@gmail.com</a>
              <a href="https://github.com/Ankur2606/claimkro">GitHub</a>
              {COPY.footer.links.map((l) => (
                <Link key={l.label} href={l.href}>
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>
          <p className={styles.footFine}>
            {COPY.footer.note} {DISCLAIMER} Demo merchant, staged data, no account needed. Paytm assists the
            merchant under a written mandate and receives nothing from the insurer. Nothing here is submitted to
            Paytm.
          </p>
        </div>
      </footer>
    </div>
  );
}
