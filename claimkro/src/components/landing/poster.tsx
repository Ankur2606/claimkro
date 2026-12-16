'use client';

/**
 * The poster band: the one thing this product can print that no other product
 * can. The gap in rupees at poster scale, the rule under it drawn at the true
 * proportion as the sweep reads the shelf, and the plate in the corner carrying
 * the imprint of the run.
 *
 * Two motions, both from design/design-guide.md and both doing a job: the rule
 * draws because it is the reading, and the figure counts up because it is the
 * claim being made. Both run once, both are off under reduced motion, and the
 * finished state is what is server rendered, so nothing is ever half drawn on a
 * slow phone.
 */
import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';
import { rupees } from '@/lib/money';
import { MOTION } from '@/app/plakat';
import s from './plakat.module.css';

type Props = {
  registerPaise: number;
  coverPaise: number;
  gapPaise: number;
  sharePct: number;
  runId: string;
  capturedAt: string;
  shelves: number;
};

export function Poster({ registerPaise, coverPaise, gapPaise, sharePct, runId, capturedAt, shelves }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(gapPaise);

  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, gapPaise, {
      duration: MOTION.count.duration,
      ease: MOTION.count.ease,
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, reduce, gapPaise]);

  const drawn = reduce || inView;

  return (
    <section className={s.poster} aria-labelledby="poster-h">
      <div className={s.shell}>
        <p className={s.label}>The gap</p>
        <h2 id="poster-h" className={s.gapFigure} aria-label={`${rupees(gapPaise)} not covered`}>
          {rupees(shown)}
        </h2>
        <p className={s.gapLine}>
          Rupees of stock the cover you bought does not reach. The rest is his to carry.
        </p>

        <div className={s.ruleTrack} ref={ref} aria-hidden="true">
          <span
            className={s.ruleCovered}
            style={{ width: drawn ? `${sharePct}%` : 0, transitionDuration: `${MOTION.rule.duration}s` }}
          />
          <span className={s.ruleRest} aria-hidden="true" />
        </div>

        <dl className={s.figures}>
          <div>
            <dt>Cover you bought</dt>
            <dd>{rupees(coverPaise)}</dd>
          </div>
          <div>
            <dt>Stock in the shop</dt>
            <dd>{rupees(registerPaise)}</dd>
          </div>
          <div>
            <dt>Not covered</dt>
            <dd className={s.loss}>{rupees(gapPaise)}</dd>
          </div>
        </dl>

        <div className={s.plate}>
          <div>
            <span className={s.plateK}>Run</span>
            <span className={s.plateV}>{runId}</span>
          </div>
          <div>
            <span className={s.plateK}>Read</span>
            <span className={s.plateV}>{capturedAt}</span>
          </div>
          <div>
            <span className={s.plateK}>Shelves</span>
            <span className={s.plateV}>{shelves}</span>
          </div>
          <div>
            <span className={s.plateK}>Cover share</span>
            <span className={s.plateV}>{sharePct} percent</span>
          </div>
        </div>
      </div>
    </section>
  );
}
