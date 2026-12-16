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
 * The front door. A shopkeeper's phone, then a judge's laptop: one line that
 * states the problem, one sentence that states the mechanism, one way in, and
 * then the product itself, moving, in the reader's own hands.
 *
 * Everything below the headline is either a figure read from the stored run or a
 * screen captured from the build, which is why there is no illustration of a
 * dashboard anywhere on this page.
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
      figure: `${run.sweep.captures} captures, ${run.sweep.captures} hashes`,
      media: {
        kind: 'phone',
        src: '/shots/sweep-390.webp',
        alt: 'The sweep screen on a phone: the camera dial and the three shelves to capture',
        cap: ['The sweep', 'on a phone'],
      },
    },
    {
      ...LANDING.loop.beats[1],
      figure: '90 days, two trails',
      media: {
        kind: 'frame',
        src: '/shots/sources-crop.webp',
        alt: 'The sources screen: the three captures, the two money trails and the reconciliation',
        cap: ['The sources', '90 days, two trails'],
        width: 860,
        height: 800,
      },
    },
    {
      ...LANDING.loop.beats[2],
      figure: rupees(register),
      media: {
        kind: 'frame',
        src: '/shots/register-crop.webp',
        alt: 'The register screen: the figure at display size with the cover bar under it',
        cap: ['The register', rupees(register)],
        width: 860,
        height: 800,
      },
    },
    {
      ...LANDING.loop.beats[3],
      figure: rupees(gap),
      media: {
        kind: 'frame',
        src: '/shots/clause-crop.webp',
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
            <Link href="/demo" className={styles.go}>
              {LANDING.nav.cta}
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.shell}>
          <div className={styles.heroGrid}>
            <div>
              <p className={styles.kicker}>{LANDING.hero.kicker}</p>
              <h1 className={styles.h1}>{LANDING.hero.h1}</h1>
              <p className={styles.lede}>{LANDING.hero.lede}</p>
              <Link href="/demo" className={styles.cta}>
                {LANDING.hero.cta}
                <span className={styles.ctaArrow} aria-hidden="true">
                  &#8594;
                </span>
              </Link>
            </div>

            <figure className={styles.plate}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className={styles.plateImg}
                src="/plates/plate-shop.webp"
                alt="A two ink risograph print of a kirana shop counter at dusk"
                width={900}
                height={1125}
                decoding="async"
              />
              <figcaption className={styles.plateCap}>{LANDING.hero.plateCap}</figcaption>
            </figure>
          </div>

          <Band
            registerPaise={register}
            coverPaise={cover}
            gapPaise={gap}
            sharePct={sharePct}
            runId={run.harness.run_id}
          />
        </div>
      </section>

      <Loop beats={beats} />

      <section className={styles.plateBand} aria-label="What a sweep sees">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.plateBandImg}
          src="/plates/plate-shelf-band.webp"
          alt="A two ink print of a shop shelf, every packet a line of stock"
          width={1400}
          height={538}
          loading="lazy"
          decoding="async"
        />
        <p className={styles.plateBandCap}>
          <span>What a sweep sees: one shelf, every packet a line</span>
          <span>{`${run.sweep.lines} lines priced, ${run.sweep.held} held for the owner`}</span>
        </p>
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
