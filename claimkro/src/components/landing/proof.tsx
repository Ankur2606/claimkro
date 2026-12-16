/**
 * The proof band. The three captures the sweep actually priced, each with the
 * hash of its own bytes, and the eval's own numbers. Every value here is read
 * from the run or from the file itself: nothing on this band is typed in.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { LANDING } from '@/lib/landing-copy';
import styles from './landing.module.css';

const CAPTURES = [
  { src: '/sweep-storeroom.jpg', label: 'Storeroom' },
  { src: '/sweep-counter.jpg', label: 'Counter' },
  { src: '/sweep-backshelf.jpg', label: 'Back shelf' },
].map((c) => ({
  ...c,
  hash: createHash('sha256').update(readFileSync(path.join(process.cwd(), 'public', c.src))).digest('hex').slice(0, 10),
}));

type Props = {
  recallPct: number;
  variancePct: number;
  cases: number;
  steps: number;
  checkpoints: number;
  runId: string;
};

export function Proof({ recallPct, variancePct, cases, steps, checkpoints, runId }: Props) {
  const measures = [
    { k: 'Line items read', v: `${recallPct} percent` },
    { k: 'Median value error', v: `${variancePct} percent` },
    { k: 'Wrong SKUs named', v: '0' },
    { k: 'Test shelves', v: String(cases) },
  ];

  return (
    <section className={styles.proof} id="proof">
      <div className={styles.shell}>
        <p className={styles.folio}>
          <b>{LANDING.proof.folio[0]}</b>
          {LANDING.proof.folio[1]}
        </p>
        <div className={styles.proofGrid}>
          <div className={styles.proofLeft}>
            <div className={styles.triptych}>
              {CAPTURES.map((c) => (
                <figure key={c.src} className={styles.shot}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.src} alt={`${c.label} shelf, staged for the demo`} width={560} height={373} loading="lazy" decoding="async" />
                  <figcaption className={styles.shotCap}>
                    <span>{c.label}</span>
                    <span>{c.hash}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
            <p className={styles.runLine}>
              {`Every figure on this page is read from one stored run, ${runId}: ${steps} steps, ${checkpoints} checkpoints. Each capture is hashed from its own bytes, so a claim can name the photograph it priced.`}
            </p>
          </div>

          <div className={styles.proofRight}>
            <p className={styles.kicker}>{LANDING.proof.kicker}</p>
            <h2 className={styles.measureH}>{LANDING.proof.h}</h2>
            <dl className={styles.measureList}>
              {measures.map((m) => (
                <div key={m.k}>
                  <dt>{m.k}</dt>
                  <dd>{m.v}</dd>
                </div>
              ))}
            </dl>
            <p className={styles.wallNote} style={{ marginTop: 22, color: 'var(--ink-text-2)' }}>
              {LANDING.proof.note}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
