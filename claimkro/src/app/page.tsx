import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { COPY } from '@/lib/copy';
import { TopBar, SiteFooter } from '@/components/k/chrome';
import { Workflow } from '@/components/landing/workflow';

export const dynamic = 'force-dynamic';

/**
 * The front door. A shopkeeper's phone, then a judge's laptop: one serif line,
 * two lines of copy, one way in, and the mechanism explained by moving it.
 * Every figure in the motion and the proof line is read from the run.
 */
export default function Landing() {
  const run = buildDemoRun();
  const cover = run.cover.stated_paise;
  const register = run.register.value_paise;
  const carried = run.cover.carried_paise;
  const low = run.register.band_low_paise;
  const high = run.register.band_high_paise;

  return (
    <div className="k-page">
      <TopBar link="Open the app" href="/demo" />

      <p className="k-label" style={{ marginTop: 40 }}>Stock cover for shops</p>
      <h1 className="k-hero" style={{ marginTop: 12 }}>
        Insurance pays on what you can prove.
      </h1>
      <p className="k-body" style={{ marginTop: 18, color: 'var(--ink2)' }}>
        ClaimKro photographs your shelves, reconciles them against the payments you already take, and tells
        you what your cover does not reach.
      </p>
      <p style={{ marginTop: 28 }}>
        <Link className="k-btn" href="/demo">See the product</Link>
      </p>

      <Workflow
        beats={[
          { label: 'Photograph the shelf', line: 'Three photos a week on the phone he already has.', figure: '3 shelves', caption: 'The camera opens with no permission prompt.' },
          { label: 'Reconcile the payments', line: 'Ninety days of supplier payments and settlements, out of the Paytm account the shop already holds.', figure: '90 days', caption: 'A line that shrank against the ledger is shrinkage.' },
          { label: 'The register appears', line: 'One register at cost, with a band around it taken from how sure each line is.', figure: rupees(register), caption: `Range ${rupees(low)} to ${rupees(high)}.` },
          { label: 'The gap opens', line: 'The cover he bought against the register he can prove.', figure: rupees(carried), caption: 'That is what he carries himself on a total loss.' },
        ]}
      />

      <ol className="k-rows" style={{ marginTop: 40, listStyle: 'none', counterReset: 'step' }}>
        <li className="k-row" style={{ alignItems: 'flex-start' }}>
          <span className="k-rl" style={{ display: 'flex', gap: 12 }}>
            <span className="k-label" style={{ paddingTop: 3 }}>01</span>
            <span>
              <span style={{ color: 'var(--ink)', fontSize: 15 }}>Sweep three shelves</span>
              <span className="k-sec" style={{ display: 'block', marginTop: 4 }}>
                Three photos a week on the phone he already has. The camera opens with no permission prompt.
              </span>
            </span>
          </span>
        </li>
        <li className="k-row" style={{ alignItems: 'flex-start' }}>
          <span className="k-rl" style={{ display: 'flex', gap: 12 }}>
            <span className="k-label" style={{ paddingTop: 3 }}>02</span>
            <span>
              <span style={{ color: 'var(--ink)', fontSize: 15 }}>Price the gap</span>
              <span className="k-sec" style={{ display: 'block', marginTop: 4 }}>
                Payments, settlements and the sweep become one register at cost, with a band around it.
              </span>
            </span>
          </span>
        </li>
        <li className="k-row" style={{ alignItems: 'flex-start' }}>
          <span className="k-rl" style={{ display: 'flex', gap: 12 }}>
            <span className="k-label" style={{ paddingTop: 3 }}>03</span>
            <span>
              <span style={{ color: 'var(--ink)', fontSize: 15 }}>Hand over the pack</span>
              <span className="k-sec" style={{ display: 'block', marginTop: 4 }}>
                The same sheet becomes the evidence pack a surveyor reads, sealed with a hash.
              </span>
            </span>
          </span>
        </li>
      </ol>

      <p className="k-sec" style={{ marginTop: 24 }}>
        {COPY.measured.foot}
      </p>

      <p style={{ marginTop: 32 }}>
        <Link className="k-btn ghost" href="/demo/pack">Open the evidence pack</Link>
      </p>

      <p className="k-sec" style={{ marginTop: 36 }}>
        Built by Team Leviathan. <Link href="/about" style={{ borderBottom: '1px solid var(--line)' }}>Three people</Link>, named.
      </p>

      <SiteFooter />
    </div>
  );
}
