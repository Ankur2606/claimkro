import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { packHash, hashShort } from '@/lib/pack/hash';
import { TIMELINES } from '@/lib/domain/timelines';
import { TopBar, TabBar } from '@/components/k/chrome';
import { SealPack } from '@/components/k/seal';

export const dynamic = 'force-dynamic';

/**
 * The pack. Five rows of what it holds with the counts at the right, the one
 * sentence about sealing, the regulator's clocks, and the one action. The
 * clocks are the circular's, written as copy, never read from the payload.
 */
export default function Pack() {
  const run = buildDemoRun();
  const d = demoDetail();
  const hash = hashShort(packHash(run));

  const policy = d.policy as { policy_no: string };
  const swept = new Date(run.run_at).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const weekOf = new Date(run.run_at).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
  });

  const clock = (key: string) => TIMELINES.find((t) => t.key === key)!;
  const surveyor = clock('surveyor_allocation') as { hours: number };
  const report = clock('survey_report') as { days: number };
  const decision = clock('insurer_decision') as { days: number };

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/demo" />

      <p className="k-label" style={{ marginTop: 24 }}>Evidence pack</p>
      <h1 className="k-d2" style={{ marginTop: 12 }}>Nothing leaves the phone until you seal it.</h1>

      <ul className="k-rows" style={{ marginTop: 28 }}>
        <li className="k-row">
          <span className="k-rl">Shelf photographs, swept {swept}</span>
          <span className="k-rv">{run.sweep.captures}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Register, week of {weekOf}</span>
          <span className="k-rv">{rupees(run.register.value_paise)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Policy schedule {policy.policy_no}</span>
          <span className="k-rv">{rupees(run.cover.stated_paise)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Sweep lines, with the trace</span>
          <span className="k-rv">{d.lines.length}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">SKUs reconciled against payments</span>
          <span className="k-rv">{d.reconciliation.length}</span>
        </li>
      </ul>

      <p className="k-body" style={{ marginTop: 22, color: 'var(--ink2)' }}>
        Sealed on this phone, hashed on the server. The surveyor gets the pack, not the account.
      </p>
      <p className="k-body" style={{ marginTop: 12, color: 'var(--ink2)' }}>
        Surveyor within <span style={{ color: 'var(--ink)' }}>{surveyor.hours} hours</span>, report within{' '}
        <span style={{ color: 'var(--ink)' }}>{report.days} days</span>, decision within{' '}
        <span style={{ color: 'var(--ink)' }}>{decision.days} days</span>.
      </p>

      <div className="k-block" style={{ marginTop: 28 }}>
        <SealPack hash={hash} />
        <p className="k-sec" style={{ marginTop: 12 }}>
          {d.claim.evidence.length} hashed captures, the ledger window, the reconciliation and the checks. The
          regulator&rsquo;s clocks are the IRDAI master circular of 2024, not this run&rsquo;s numbers.
        </p>
      </div>

      <TabBar active="/demo/pack" />
    </div>
  );
}
