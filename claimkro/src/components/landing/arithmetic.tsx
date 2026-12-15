'use client';
/** The average clause, worked on our numbers, with the one chart on the page. */
import { COPY } from '@/lib/copy';
import styles from './arithmetic.module.css';

export function Arithmetic() {
  return (
    <section className="sec tall" id="arithmetic">
      <div className="shell grid2">
        <div>
          <h2 style={{ color: 'var(--night-ink-0)' }}>{COPY.arithmetic.h}</h2>
          <p className={styles.note}>{COPY.arithmetic.note}</p>
        </div>
        <div>
          <p className={styles.body}>{COPY.arithmetic.p1}</p>

          <figure className={styles.figure} aria-label="Stock worth fifty lakh, insured for forty, a ten lakh loss paid at eight">
            <div className={styles.bar}>
              <span className={styles.barLabel}>{COPY.arithmetic.figA}</span>
              <span className={styles.track}><span className={styles.fillInk} style={{ width: '100%' }} /></span>
              <span className={styles.barValue}>Rs 50,00,000</span>
            </div>
            <div className={styles.bar}>
              <span className={styles.barLabel}>{COPY.arithmetic.figB}</span>
              <span className={styles.track}><span className={styles.fillCover} style={{ width: '80%' }} /></span>
              <span className={styles.barValue}>Rs 40,00,000</span>
            </div>
            <div className={styles.bar}>
              <span className={styles.barLabel}>{COPY.arithmetic.figC}</span>
              <span className={styles.track}>
                <span className={styles.fillCover} style={{ width: '80%' }} />
                <span className={styles.fillGap} style={{ width: '20%' }} />
              </span>
              <span className={styles.barValue}>Rs 8,00,000 of 10,00,000</span>
            </div>
          </figure>

          <p className={styles.body}>{COPY.arithmetic.p2}</p>
          <p className={styles.body}>{COPY.arithmetic.p3}</p>
        </div>
      </div>
    </section>
  );
}
