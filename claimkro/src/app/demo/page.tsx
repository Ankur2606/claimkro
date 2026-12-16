import Link from 'next/link';
import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { FORGIVENESS } from '@/lib/domain/averageClause';
import { TopBar, TabBar } from '@/components/k/chrome';

export const dynamic = 'force-dynamic';

/**
 * The register. The figure at display size, the bar under it, three rows that
 * say where the figure comes from, the range the sweep supports, then four rows
 * that open into the sweep, the reconciliation and the pack. No table sits here.
 */
export default function Register() {
  const run = buildDemoRun();
  const d = demoDetail();

  const register = run.register.value_paise;
  const cover = run.cover.stated_paise;
  const carried = run.cover.carried_paise;
  const low = run.register.band_low_paise;
  const high = run.register.band_high_paise;
  const share = (cover / register) * 100;
  const allowance = Math.round(FORGIVENESS * 100);
  const held = d.lines.filter((l) => l.review).length;

  return (
    <div className="k-page has-tabs">
      <TopBar link="The pack" href="/demo/pack" />

      <p className="k-label" style={{ marginTop: 24 }}>The register</p>
      <p className="k-d1" style={{ marginTop: 12 }}>{rupees(register)}</p>

      <div className="k-bar2" style={{ marginTop: 26, gridTemplateColumns: `${share}% 1fr` }} aria-hidden="true">
        <span className="covered" />
        <span className="uncovered" />
      </div>

      <ul className="k-rows" style={{ marginTop: 22 }}>
        <li className="k-row">
          <span className="k-rl">Cover you bought</span>
          <span className="k-rv">{rupees(cover)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Stock in the shop</span>
          <span className="k-rv">{rupees(register)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Not covered</span>
          <span className="k-rv gap">{rupees(carried)}</span>
        </li>
      </ul>
      <p className="k-range">
        Range <b>{rupees(low)}</b> to <b>{rupees(high)}</b>
      </p>

      <p className="k-body" style={{ marginTop: 24 }}>
        Cover is {share.toFixed(2)} percent of the register. The {allowance} percent allowance does not
        absorb it.
      </p>

      <div className="k-block" style={{ marginTop: 28 }}>
        <Link className="k-rowlink" href="/demo/clause">
          <span>How the average clause works</span>
          <span className="k-chev">&rsaquo;</span>
        </Link>

        <details className="k-open">
          <summary><span>The {d.lines.length} lines from the sweep</span><span className="chev">{held} held</span></summary>
          <div className="k-inside">
            <ul className="k-rows" style={{ borderTop: 0 }}>
              {d.lines.map((l, i) => (
                <li key={i} className="k-row small">
                  <span className="k-rl" style={{ maxWidth: '62%' }}>{l.raw}</span>
                  <span className="k-rv">
                    {l.value_rupees ? rupees(Math.round(l.value_rupees * 100)) : `${l.qty} held`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </details>

        <details className="k-open">
          <summary><span>The {d.reconciliation.length} SKUs reconciled</span><span className="chev">Open</span></summary>
          <div className="k-inside">
            <ul className="k-rows" style={{ borderTop: 0 }}>
              {d.reconciliation.map((r) => (
                <li key={r.sku} className="k-row small">
                  <span className="k-rl">
                    {r.sku} <span style={{ color: 'var(--ink3)' }}>{r.verdict}</span>
                  </span>
                  <span className="k-rv">{rupees(Math.round(r.variance_rupees * 100))}</span>
                </li>
              ))}
            </ul>
          </div>
        </details>

        <Link className="k-rowlink" href="/demo/pack">
          <span>Evidence pack</span>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="k-side">Not sealed</span>
            <span className="k-chev">&rsaquo;</span>
          </span>
        </Link>
      </div>

      <TabBar active="/demo" />
    </div>
  );
}
