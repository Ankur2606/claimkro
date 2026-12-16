/**
 * The figure: the register drawn to scale, the cover laid over it, and the
 * rupees that fall outside both. It is the whole argument of the product in one
 * bar, so it is drawn from the run's own paise. Two colours only: covered stock
 * is ink, because covered is the normal state and needs no colour of its own,
 * and the gap is the page's one accent, because that is the only number the
 * product exists to name.
 *
 * The bar is drawn at its real width from the first paint. It sits under the
 * hero, so it is already on screen when the page opens: a bar that fills as you
 * scroll would open as an empty rectangle, which reads as a broken element
 * rather than as a reveal. The page's scroll driven work is the loop, below.
 */
import { rupees } from '@/lib/money';
import { LANDING } from '@/lib/landing-copy';
import styles from './landing.module.css';

type Props = {
  registerPaise: number;
  coverPaise: number;
  gapPaise: number;
  sharePct: number;
  runId: string;
};

export function Band({ registerPaise, coverPaise, gapPaise, sharePct, runId }: Props) {
  const gapPct = 100 - sharePct;

  return (
    <div className={styles.band}>
      <div className={styles.bandHead}>
        <span className={styles.bandLabel}>{LANDING.band.head}</span>
        <span className={styles.runId}>{runId}</span>
      </div>

      <div
        className={styles.track}
        data-mechanism="band"
        role="img"
        aria-label={`${rupees(coverPaise)} of cover against ${rupees(registerPaise)} of stock, leaving ${rupees(gapPaise)} uncovered`}
      >
        <div className={styles.covered} data-band="covered" style={{ width: `${sharePct}%` }} />
        <div className={styles.gap} data-band="gap" style={{ width: `${gapPct}%` }} />
      </div>

      <dl className={styles.bandFoot} data-band="foot">
        <div>
          <dt>{LANDING.band.coverK}</dt>
          <dd>{rupees(coverPaise)}</dd>
        </div>
        <div>
          <dt>{LANDING.band.stockK}</dt>
          <dd>{rupees(registerPaise)}</dd>
        </div>
        <div>
          <dt>{LANDING.band.gapK}</dt>
          <dd className={styles.gapValue}>{rupees(gapPaise)}</dd>
        </div>
      </dl>
    </div>
  );
}
