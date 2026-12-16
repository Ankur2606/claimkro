'use client';

/**
 * The figure: the register drawn to scale, the cover laid over it, and the
 * rupees that fall outside both. It is the whole argument of the product in one
 * bar, so it is drawn from the run's own paise and the gap is hatched rather
 * than filled, because a hatch is what a printer uses for what is missing.
 *
 * The bar fills as the reader scrolls it into view. With reduced motion it is
 * simply there, finished, at the same proportions.
 */
import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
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
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 95%', 'start 55%'] });
  const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const gapIn = useTransform(scrollYProgress, [0.5, 1], [0, 1]);

  const gapPct = 100 - sharePct;

  return (
    <div className={styles.band} ref={ref}>
      <div className={styles.bandHead}>
        <span>{LANDING.band.head}</span>
        <span>{runId}</span>
      </div>

      <div className={styles.track} data-mechanism="band" role="img" aria-label={`${rupees(coverPaise)} of cover against ${rupees(registerPaise)} of stock, leaving ${rupees(gapPaise)} uncovered`}>
        <motion.div
          className={styles.covered}
          data-band="covered"
          style={reduce ? { width: `${sharePct}%` } : { width: `${sharePct}%`, scaleX }}
        />
        <motion.div
          className={styles.gap}
          data-band="gap"
          style={reduce ? { width: `${gapPct}%` } : { width: `${gapPct}%`, opacity: gapIn }}
        />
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
