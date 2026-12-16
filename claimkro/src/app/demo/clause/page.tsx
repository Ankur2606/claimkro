import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { TopBar, TabBar } from '@/components/k/chrome';

export const dynamic = 'force-dynamic';

/**
 * The clause as arithmetic. The ratio is the cover divided by the register,
 * printed to four places, and the sentence under it says what that ratio costs
 * in paise. The raise is the top of the band the register emits.
 */
export default function Clause() {
  const run = buildDemoRun();
  const cover = run.cover.stated_paise;
  const register = run.register.value_paise;
  const carried = run.cover.carried_paise;
  const deduction = run.cover.average_clause_deduction_paise;
  const high = run.register.band_high_paise;
  const low = run.register.band_low_paise;
  const ratio = cover / register;

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/demo" />

      <p className="k-label" style={{ marginTop: 24 }}>The clause, as arithmetic</p>
      <p className="k-d1" style={{ marginTop: 12 }}>
        <span style={{ whiteSpace: 'nowrap' }}>{rupees(cover)}</span>{' '}
        <span style={{ whiteSpace: 'nowrap' }}>&divide; {rupees(register)}</span>
      </p>
      <p className="k-d2" style={{ marginTop: 8, color: 'var(--ink2)' }}>= {ratio.toFixed(4)}</p>

      <p className="k-body" style={{ marginTop: 20 }}>
        He is covered for {Math.floor(ratio * 100)} paise of every rupee of stock. On a total loss the other{' '}
        {Math.round((1 - ratio) * 100)} paise come out of the shop.
      </p>

      <ul className="k-rows" style={{ marginTop: 32 }}>
        <li className="k-row">
          <span className="k-rl">Claim for the full register</span>
          <span className="k-rv">{rupees(register, { paise: true })}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Deducted by the clause</span>
          <span className="k-rv">{rupees(deduction, { paise: true })}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Leaves</span>
          <span className="k-rv">{rupees(register - deduction, { paise: true })}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Capped at the sum insured</span>
          <span className="k-rv">{rupees(Math.max(0, register - deduction - cover), { paise: true })}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Paid</span>
          <span className="k-rv">{rupees(cover, { paise: true })}</span>
        </li>
      </ul>
      <p className="k-sec" style={{ marginTop: 14 }}>
        The carried figure and the average clause deduction are different numbers. The first is the gap on a
        total loss, where the sum insured is the ceiling. The second is what the clause takes off a claim at
        the register value, with the fifteen percent band the standard shop product carries.
      </p>

      <div className="k-block">
        <Link className="k-btn" href="/start">Raise cover to {rupees(high)}</Link>
        <p className="k-sec" style={{ marginTop: 12 }}>
          The top of the register range, {rupees(low)} to {rupees(high)}. Nothing is added on top of it. This
          merchant is a demo with nothing to sign, so the button opens shop setup.
        </p>
      </div>

      <TabBar active="/demo" />
    </div>
  );
}
