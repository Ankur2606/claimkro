/**
 * The page's two grounds, and the fold between them.
 *
 * Each zone paints its own background, so a ground can never be a function of
 * scroll: there is no scroll position at which a nav, a card or a shadow sits on
 * a colour that was not chosen. The fold is a hard edge in the tree, not a ramp.
 */
import type { ReactNode } from 'react';
import { rupees } from '@/lib/money';
import styles from './zones.module.css';

export function DarkZone({ children }: { children: ReactNode }) {
  return (
    <section className={styles.dark} data-zone="estimate">
      {children}
    </section>
  );
}

export function PaperZone({ children }: { children: ReactNode }) {
  return (
    <section className={styles.paper} data-zone="evidence">
      {children}
    </section>
  );
}

type FoldProps = {
  /** the band's hatch, in the same percentages of the measure, so the column
   *  below the band is the same column and the handover is one shape */
  hatchLeft: number;
  hatchWidth: number;
  nightLabel: string;
  paperLabel: string;
  line: string;
  note: string;
  carriedPaise: number;
};

/**
 * The fold. One hard edge: night above, paper below, and the gap hatch running
 * straight through it so the handover is drawn rather than described. The
 * hatch's width is the shortfall itself, the same share the band hatched.
 */
export function Fold({ hatchLeft, hatchWidth, nightLabel, paperLabel, line, note, carriedPaise }: FoldProps) {
  return (
    <section
      className={styles.fold}
      style={{ ['--hatch-left' as string]: `${hatchLeft}%`, ['--hatch' as string]: `${hatchWidth}%` }}
      aria-label="The fold: the estimate ends here and the evidence begins"
    >
      <div className={styles.halfNight} aria-hidden="true" />
      <div className={styles.halfPaper} aria-hidden="true" />

      <div className={`shell ${styles.inner}`}>
        <div className={styles.nightCopy}>
          <p className={styles.k}>{nightLabel}</p>
          <p className={styles.line}>{line}</p>
        </div>
        <div className={styles.paperCopy}>
          <p className={styles.k}>{paperLabel}</p>
          <p className={styles.note}>
            {note.split('{figure}')[0]}
            <strong className={styles.noteFigure}>{rupees(carriedPaise)}</strong>
            {note.split('{figure}')[1]}
          </p>
        </div>

        <div className={styles.hatchCol} aria-hidden="true" data-hatch>
          <div className={styles.hatchNight} />
          <div className={styles.hatchPaper} />
        </div>
      </div>

      <div className={styles.rule} aria-hidden="true" />
    </section>
  );
}
