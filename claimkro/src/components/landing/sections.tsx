/** The paper half of the page: where the number comes from, the clause, the
 *  measurement, the refusals, the closing line. */
import Link from 'next/link';
import { COPY, DISCLAIMER } from '@/lib/copy';
import { rupees } from '@/lib/money';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Arrow } from './arrow';
import { FlowFigure, type FlowFigures } from './flow-figure';
import styles from './sections.module.css';

type ClauseRow = { label: string; lossPaise: number; paidPaise: number; carriesPaise: number; total: boolean };

type ReconRow = { sku: string; shelf: number; expected: number; variance: number; variance_rupees: number; verdict: string };

const VERDICT: Record<string, string> = {
  match: 'MATCHED',
  shortfall: 'SHRINKAGE',
  unrecorded: 'UNRECORDED',
  timing: 'TIMING',
  pending: 'HELD',
};

function VerdictChip({ verdict }: { verdict: string }) {
  const label = VERDICT[verdict] ?? verdict.toUpperCase();
  return <em className={`vchip ${label}`}>{label}</em>;
}

/** Each capture's hash is taken from that capture's own bytes, so three photos
 *  cannot share one hash and a claim can name which file it priced. */
const CAPTURES = [
  { src: '/sweep-storeroom.jpg', label: 'Storeroom', time: '22:24 UTC' },
  { src: '/sweep-counter.jpg', label: 'Counter', time: '22:24 UTC' },
  { src: '/sweep-backshelf.jpg', label: 'Back shelf', time: '22:24 UTC' },
].map((c) => ({
  ...c,
  hash: createHash('sha256').update(readFileSync(path.join(process.cwd(), 'public', c.src))).digest('hex').slice(0, 8),
}));

/**
 * Where the number comes from, shown rather than described: the three captures
 * the sweep priced, the two money trails that meet them, and the reconciliation
 * table where they meet.
 */
export function Sources({ paidPaise, bankedPaise, rows, lines, held }: { paidPaise: number; bankedPaise: number; rows: ReconRow[]; lines: number; held: number }) {
  const c = COPY.sources.cols;
  return (
    <section className="paper-sec sec" id="sources">
      <div className="shell">
        <p className="sec-eyebrow">{COPY.sources.eyebrow}</p>
        <h2>{COPY.sources.h}</h2>

        <div className={styles.sweep}>
          {CAPTURES.map((cap) => (
            <figure key={cap.src} className={styles.capture}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cap.src} alt={`${cap.label} shelf, staged for the demo: twelve rows of packaged stock`} width={560} height={373} className={styles.captureImg} decoding="async" />
              <figcaption className={styles.captureCap}>
                <span>{cap.label}</span>
                <span>{cap.time}</span>
                <span className={styles.hash}>{cap.hash}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className={styles.sweepNote}>{COPY.sources.sweepNote}</p>

        <div className={styles.trails}>
          <div>
            <p className={styles.k}>{COPY.sources.paid.k}</p>
            <p className={styles.figure}>{rupees(paidPaise)}</p>
            <p className={styles.p}>{COPY.sources.paid.p}</p>
          </div>
          <div>
            <p className={styles.k}>{COPY.sources.banked.k}</p>
            <p className={styles.figure}>{rupees(bankedPaise)}</p>
            <p className={styles.p}>{COPY.sources.banked.p}</p>
          </div>
          <div>
            <p className={styles.k}>{COPY.sources.reconK}</p>
            <p className={styles.figure}>{lines} lines · {held} held</p>
            <p className={styles.p}>{COPY.sources.recon}</p>
          </div>
        </div>

        <div className="recon-table">
          <table className={styles.recon}>
            <thead>
              <tr>
                <th scope="col">{c.sku}</th>
                <th scope="col" className={`${styles.num} ${styles.hideSm}`}>{c.shelf}</th>
                <th scope="col" className={`${styles.num} ${styles.hideSm}`}>{c.ledger}</th>
                <th scope="col" className={`${styles.num} ${styles.hideSm}`}>{c.variance}</th>
                <th scope="col" className={styles.num}>{c.rupees}</th>
                <th scope="col">{c.verdict}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.sku}-${r.shelf}`}>
                  <th scope="row">{r.sku}</th>
                  <td className={`${styles.num} ${styles.hideSm}`}>{r.shelf || 'none'}</td>
                  <td className={`${styles.num} ${styles.hideSm}`}>{r.expected || 'none'}</td>
                  <td className={`${styles.num} ${styles.hideSm}`}>{r.variance}</td>
                  <td className={styles.num}>{rupees(Math.round(r.variance_rupees * 100))}</td>
                  <td><VerdictChip verdict={r.verdict} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* below 600 the same rows read as two lines each, because six columns on
            a phone is what pushes the sheet past the screen */}
        <div className="recon-rows">
          {rows.map((r) => {
            const variancePaise = Math.round(r.variance_rupees * 100);
            const detail = [r.shelf ? `shelf ${r.shelf}` : 'no shelf', r.expected ? `ledger ${r.expected}` : 'no ledger', String(r.variance)];
            return (
              <div className="rv" key={`rv-${r.sku}-${r.shelf}`}>
                <div className="rv-l1">
                  <span className="rv-lab">{r.sku}</span>
                  <VerdictChip verdict={r.verdict} />
                </div>
                <div className="rv-l2">
                  <span className="rv-detail">{detail.join(' · ')}</span>
                  <span className={`rv-money${variancePaise < 0 ? ' neg' : ''}`}>{rupees(variancePaise)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Clause({ rows, sharePct, paidSharePct, coverPaise, figures }: { rows: ClauseRow[]; sharePct: number; paidSharePct: number; coverPaise: number; figures: FlowFigures }) {
  return (
    <section className="paper-sec tint sec" id="clause">
      <div className="shell">
        <p className="sec-eyebrow">{COPY.clause.eyebrow}</p>
        <h2>{COPY.clause.h}</h2>
        <FlowFigure figures={figures} />
        <div className={styles.clauseGrid}>
          <div>
            <p>{COPY.clause.p1}</p>
            <p className={styles.note}>
              {COPY.clause.note.replace('{share}', `${sharePct}%`).replace('{paidShare}', `${paidSharePct}%`)}
            </p>
            <p className={styles.note} style={{ borderTop: 0, paddingTop: 0, marginTop: 10 }}>{COPY.clause.scenarios}</p>
          </div>
          <table className={styles.claimTable}>
            <thead>
              <tr>
                <th scope="col">{COPY.clause.colLoss}</th>
                <th scope="col">
                  <span className={styles.wideOnly}>{COPY.clause.colPaid.replace('{cover}', rupees(coverPaise))}</span>
                  <span className={styles.narrowOnly}>{COPY.clause.colPaidShort}</span>
                </th>
                <th scope="col">{COPY.clause.colCarries}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.label}-${r.lossPaise}`} className={r.total ? styles.totalRow : undefined}>
                  <th scope="row">
                    <span className={styles.lossValue}>{rupees(r.lossPaise)}</span>
                    <span className={styles.lossLabel}>{r.total ? COPY.clause.totalLoss : COPY.clause.partial}</span>
                  </th>
                  <td>{rupees(r.paidPaise)}{r.total && <span className={styles.ceiling}>the ceiling</span>}</td>
                  <td className={r.total ? styles.gapCell : undefined}>{rupees(r.carriesPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function Measured({ proof }: { proof: { recall_pct: number; sku_precision_pct: number; variance_median_pct: number; abstain_pct: number; cases: number } }) {
  const items = [
    { k: COPY.measured.recall, v: `${proof.recall_pct}%` },
    { k: COPY.measured.precision, v: `${proof.sku_precision_pct}%` },
    { k: COPY.measured.variance, v: `${proof.variance_median_pct}%` },
    { k: COPY.measured.abstain, v: `${proof.abstain_pct}%` },
  ];
  return (
    <section className="paper-sec sec" id="measured">
      <div className="shell">
        <p className="sec-eyebrow">{COPY.measured.eyebrow}</p>
        <h2>{COPY.measured.h}</h2>
        <div className={styles.proof4}>
          {items.map((i) => (
            <div key={i.k}>
              <p className={styles.figure}>{i.v}</p>
              <p className={styles.k}>{i.k}</p>
            </div>
          ))}
        </div>
        <div className={styles.proofFoot}>
          <p>{COPY.measured.p}</p>
          <p className={styles.monoSmall}>{COPY.measured.foot}</p>
        </div>
      </div>
    </section>
  );
}

export function Refusals({ sampled, total, abstained, cases }: { sampled: number; total: number; abstained: number; cases: number }) {
  // the counts are the run's, so a copy edit cannot drift from the eval
  const body = (i: number) => {
    if (i === 0) return `On ${abstained} of ${cases} cases it declined to answer rather than guess.`;
    if (i === 1) return `${sampled} of ${total} checks have no third party source and pass nothing off as verified.`;
    return COPY.refuses.items[i].p;
  };
  return (
    <section className="paper-sec tint sec" id="refuses">
      <div className="shell">
        <p className="sec-eyebrow">{COPY.refuses.eyebrow}</p>
        <h2>{COPY.refuses.h}</h2>
        <p className={styles.refuseLede}>{COPY.refuses.lede}</p>
        <div className={styles.refuseGrid}>
          {COPY.refuses.items.map((item, i) => (
            <div key={item.h} className={styles.refuse}>
              <h3 className={styles.refuseH}>{item.h}</h3>
              <p className={styles.p}>{body(i)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Close() {
  return (
    <section className="paper-sec sec" id="close">
      <div className={`shell ${styles.closeGrid}`}>
        <h2 className={styles.closeH}>{COPY.close.h}</h2>
        <div className={styles.closeCta}>
          <Link className="btn btn-ink" href="/demo">{COPY.close.primary}</Link>
          <Link className="btn-ghost on-paper" href="/policy">
            {COPY.close.secondary}
            <Arrow />
          </Link>
        </div>
        <p className={styles.closeNote}>{COPY.close.note}</p>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="shell">
        <div className="foot-banner">
          <p className="wordmark">ClaimKro</p>
          <p className="foot-tag">Stock cover priced from the shop&rsquo;s own record, and the pack to prove it.</p>
        </div>
        <div className="foot-cols">
          <div>
            <h3>Try it</h3>
            <Link href="/demo">The product</Link>
            <Link href="/demo/pack">The evidence pack</Link>
            <Link href="/start">Set up a shop</Link>
          </div>
          <div>
            <h3>Contact</h3>
            <a href="mailto:bhavyapratapsinghtomar@gmail.com">bhavyapratapsinghtomar@gmail.com</a>
            <a href="https://github.com/Ankur2606/stock-register">GitHub</a>
          </div>
          <div>
            <h3>The small print</h3>
            {COPY.footer.links.map((l) => <Link key={l.label} href={l.href}>{l.label}</Link>)}
          </div>
        </div>
        <p className="disclaimer">{DISCLAIMER}</p>
      </div>
    </footer>
  );
}
