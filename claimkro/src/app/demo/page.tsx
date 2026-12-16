import '@/app/cine.css';
import Link from 'next/link';
import { createHash } from 'node:crypto';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { DOCUMENT_PAGES } from '@/lib/document';
import { RegisterSheet } from '@/components/landing/register-sheet';

export const dynamic = 'force-dynamic';

/** The demo shop, on the same fixture and the same run as the landing page. */
export default function DemoPage() {
  const run = buildDemoRun();
  const d = demoDetail();
  const hash = createHash('sha256').update(JSON.stringify(run)).digest('hex');
  const hashShort = `${hash.slice(0, 4)}…${hash.slice(-4)}`.toUpperCase();
  const packId = `PACK-${hash.slice(0, 8).toUpperCase()}`;
  const policy = d.policy as { policy_no: string; cover: string };
  const [coverFrom, coverTo] = policy.cover.split(' to ');
  const share = Math.round((run.cover.stated_paise / run.register.value_paise) * 1000) / 10;
  const preparedLabel = new Date(run.run_at).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).replace(',', '').toUpperCase() + ' IST';

  return (
    <div className="cine demo">
      <header className="shell nav">
        <Link href="/" className="wordmark">ClaimKro</Link>
        <nav className="links" aria-label="Sections">
          <Link href="/#number">The number</Link>
          <Link href="/#clause">The clause</Link>
          <Link href="/policy">Policy</Link>
        </nav>
        <div className="right">
          <Link className="nav-link" href="/">Back to the page</Link>
        </div>
      </header>

      <section className="shell demo-head">
        <p className="eyebrow">Demo shop · no account · {preparedLabel}</p>
        <h1>{run.shop.name}, {run.shop.city}</h1>
        <p className="demo-lede">
          The register below is built from one sweep of three shelves and ninety days of the
          merchant&apos;s own payments. The evidence pack is the same rows, sealed.
        </p>
        <dl className="demo-figures">
          <div><dt>Register value</dt><dd>{rupees(run.register.value_paise)}</dd></div>
          <div><dt>Range</dt><dd>{rupees(run.register.band_low_paise)} to {rupees(run.register.band_high_paise)}</dd></div>
          <div><dt>Stated cover</dt><dd>{rupees(run.cover.stated_paise)}</dd></div>
          <div><dt>Carried on a total loss</dt><dd className="deficit">{rupees(run.cover.carried_paise)}</dd></div>
        </dl>
      </section>

      <section className="shell demo-sheet">
        <RegisterSheet
          merchant={run.shop}
          policyNo={policy.policy_no}
          coverFrom={coverFrom}
          coverTo={coverTo}
          pages={DOCUMENT_PAGES}
          hash={hashShort}
          runId={hashShort.replace('…', '')}
          preparedLabel={preparedLabel}
          valuePaise={run.register.value_paise}
          lowPaise={run.register.band_low_paise}
          highPaise={run.register.band_high_paise}
          statedPaise={run.cover.stated_paise}
          carriedPaise={run.cover.carried_paise}
          deductionPaise={run.cover.average_clause_deduction_paise}
          sharePct={share}
        />
      </section>

      <section className="shell demo-block">
        <h2>Reconciliation, ninety days of payments and settlements</h2>
        <table className="demo-table">
          <thead>
            <tr>
              <th scope="col">SKU</th>
              <th scope="col" className="num">Shelf</th>
              <th scope="col" className="num">Ledger</th>
              <th scope="col" className="num">Variance</th>
              <th scope="col" className="num">Rupees</th>
              <th scope="col">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {d.reconciliation.map((r) => (
              <tr key={`${r.sku}-${r.shelf}`}>
                <th scope="row">{r.sku}</th>
                <td className="num">{r.shelf || 'none'}</td>
                <td className="num">{r.expected || 'none'}</td>
                <td className="num">{r.variance || 'none'}</td>
                <td className="num">{r.variance_rupees ? rupees(Math.round(r.variance_rupees * 100)) : 'none'}</td>
                <td className="demo-verdict">{r.verdict}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="shell demo-block">
        <h2>The ten checks the pack runs</h2>
        <ul className="demo-checks">
          {d.claim.checks.map((c) => (
            <li key={c.name}>
              <span className={`demo-flag ${c.result}`}>{c.result}</span>
              <span className="demo-check-name">{c.name.replace(/_/g, ' ')}</span>
              <span className="demo-check-reason">{c.reason}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="shell demo-seal">
        <h2>Sealed</h2>
        <dl>
          <div><dt>Pack id</dt><dd>{packId}</dd></div>
          <div><dt>Pages</dt><dd>{DOCUMENT_PAGES}</dd></div>
          <div><dt>Hash</dt><dd>{hash.slice(0, 16)}…</dd></div>
          <div><dt>Register value at seal</dt><dd>{rupees(run.register.value_paise)}</dd></div>
        </dl>
        <p className="demo-note">
          The hash is taken from the run, so a change to the fixture changes the pack id. The
          detector in this build runs offline and spends no tokens.
        </p>
      </section>

      <footer className="foot">
        <div className="shell">
          <div className="cols">
            <div>
              <Link href="/">The page</Link>
              <Link href="/policy">Policy</Link>
            </div>
            <div>Demo merchant with a synthetic ledger. Nothing here is submitted to Paytm.</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
