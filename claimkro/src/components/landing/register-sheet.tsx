/**
 * The register, rendered as the document it is: live from the same run the page
 * is built from, at the size it would print. Watermark, page count, register id
 * and hash all come from the run, not from a string in the markup.
 */
import { COPY } from '@/lib/copy';
import { rupees } from '@/lib/money';
import { Band } from './band';
import { BandSmall } from './band-small';
import { Stamp } from './stamp';
import styles from './register-sheet.module.css';

type Props = {
  merchant: { name: string; city: string };
  policyNo: string;
  coverFrom: string;
  coverTo: string;
  pages: number;
  hash: string;
  runId: string;
  preparedLabel: string;
  valuePaise: number;
  lowPaise: number;
  highPaise: number;
  statedPaise: number;
  carriedPaise: number;
  deductionPaise: number;
  sharePct: number;
};

export function RegisterSheet(p: Props) {
  const rows: [string, string, boolean][] = [
    ['Register value', rupees(p.valuePaise), false],
    ['Register range', `${rupees(p.lowPaise)} to ${rupees(p.highPaise)}`, false],
    ['Cover as a share of stock', `${p.sharePct}%`, false],
    ['Carried on a total loss', rupees(p.carriedPaise), true],
    ['Average clause deduction', rupees(p.deductionPaise), false],
    ['Payments undeclared', 'none in the window', false],
  ];

  return (
    <article className={styles.sheet} aria-label={`The register, page 1 of ${p.pages}`}>
      <div className={styles.watermark} aria-hidden="true">ClaimKro</div>

      <header className={styles.head}>
        <div>
          <p className={styles.brand}>ClaimKro</p>
          <p className={styles.docTitle}>The register</p>
        </div>
        <div className={styles.headRight}>
          <p>{p.policyNo} · {p.pages} pages</p>
          <p>Prepared {p.preparedLabel}</p>
        </div>
      </header>

      <div className={styles.stampWrap}><Stamp /></div>

      <div className={styles.shop}>
        <h3 className={styles.shopName}>{p.merchant.name}, {p.merchant.city}</h3>
        <p className={styles.policyLine}>
          Policy {p.policyNo} · Cover {rupees(p.statedPaise)} · {p.coverFrom} to {p.coverTo}
        </p>
      </div>

      <div className={styles.bandBox}>
        <Band tone="paper" compact valuePaise={p.valuePaise} lowPaise={p.lowPaise} highPaise={p.highPaise} statedPaise={p.statedPaise} />
      </div>

      <BandSmall
        valuePaise={p.valuePaise}
        lowPaise={p.lowPaise}
        highPaise={p.highPaise}
        statedPaise={p.statedPaise}
        carriedPaise={p.carriedPaise}
        deductionPaise={p.deductionPaise}
      />

      <dl className={styles.rows}>
        {rows.map(([k, v, isGap]) => (
          <div key={k} className={styles.row}>
            <dt>{k}</dt>
            <dd className={isGap ? styles.gap : undefined}>{v}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.signs}>
        <div className={styles.sign}>
          <span className={styles.signLine} aria-hidden="true" />
          <span className={styles.signLabel}>Sum insured signed by the owner · {p.preparedLabel.slice(0, 11)}</span>
        </div>
        <div className={styles.sign}>
          <span className={`${styles.signLine} ${styles.signEmpty}`} aria-hidden="true" />
          <span className={styles.signLabel}>Surveyor, signed on loss · line empty</span>
        </div>
      </div>

      <footer className={styles.foot}>
        <span>Not an insurance contract</span>
        <span>Owner signs · surveyor signs on loss</span>
        <span>Page 1 of {p.pages} · run {p.runId}</span>
      </footer>
    </article>
  );
}
