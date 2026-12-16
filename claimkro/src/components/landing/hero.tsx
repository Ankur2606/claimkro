/**
 * The first viewport: the figure, and the one sentence that says what it is.
 *
 * Nothing here animates. The figure is the headline, it is server rendered at
 * its real size, and it does not move after paint.
 */
import type { ReactNode } from 'react';
import { COPY } from '@/lib/copy';
import { groupIndian, rupees } from '@/lib/money';
import { Arrow } from './arrow';
import styles from './hero.module.css';

type Props = {
  shop: string;
  city: string;
  runAtLabel: string;
  carriedPaise: number;
  statedPaise: number;
  valuePaise: number;
  href?: string;
  /** the band belongs to the figure's column, so the scale reads as a scale */
  band?: ReactNode;
};

export function Hero({ shop, city, runAtLabel, carriedPaise, statedPaise, valuePaise, href = '/demo', band }: Props) {
  const sub = COPY.hero.sub
    .replace('{cover}', rupees(statedPaise))
    .replace('{register}', rupees(valuePaise));

  return (
    <section className={styles.hero} id="number" aria-labelledby="hero-h">
      <div className={`shell ${styles.inner}`}>
        <p className="eyebrow">{COPY.hero.label}</p>

        {/* three rows: the figure, the sentence that says what it is, then the
            band at the figure's own width. The band is the number's scale, so it
            is never wider than the number above it. */}
        <div className={styles.grid}>
          <div className={styles.figureCol}>
            <p className={styles.figure} aria-label={`${rupees(carriedPaise)} carried on a total loss`}>
              <span className={styles.currency} aria-hidden="true">Rs</span>
              <span className={styles.number} aria-hidden="true">{groupIndian(carriedPaise / 100)}</span>
            </p>
            <p className={styles.figureLabel}>
              <span>{shop}, {city}</span>
              <span className={styles.runLine}> · run {runAtLabel}</span>
            </p>
          </div>

          <div className={styles.copy}>
            <h1 id="hero-h" className={styles.h1}>{COPY.hero.headline}</h1>
            <p className={styles.sub}>{sub}</p>
            <div className={styles.cta}>
              <a className="btn" href={href}>{COPY.hero.primary}</a>
              <p className={styles.friction}>{COPY.hero.friction}</p>
            </div>
            <a className="btn-ghost" href="#register">
              {COPY.hero.secondary}
              <Arrow />
            </a>
          </div>

          {band && <div className={styles.bandSlot}>{band}</div>}
        </div>
      </div>
    </section>
  );
}
