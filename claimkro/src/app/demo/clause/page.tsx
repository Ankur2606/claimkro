import Link from 'next/link';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { TopBar, TabBar } from '@/components/k/chrome';
import { RUN_TRUSTWORTHY } from '@/lib/demo/trust';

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

  /* The clause page's whole job is arithmetic on a register. While the register we
     hold is the wrong one, the page shows the method and no money: a wrong figure
     here is the worst page on the site to be wrong on. */
  if (!RUN_TRUSTWORTHY) {
    return (
      <div className="k-page has-tabs">
        <TopBar link="The register" href="/app" />
        <p className="k-label" style={{ marginTop: 24 }}>The clause, as arithmetic</p>
        <h1 className="k-d2" style={{ marginTop: 12 }}>The average clause, in words</h1>
        <p className="k-sec" style={{ marginTop: 12 }}>
          On a total loss the policy does not pay the sum insured and stop. It compares the sum insured with what the
          stock was worth, and it reduces the claim by the same proportion that the cover falls short. If the cover is
          three quarters of the register, three quarters of the loss is paid and the rest is the shop&rsquo;s.
        </p>
        <ul className="k-rows" style={{ marginTop: 22 }}>
          <li className="k-row"><span className="k-rl">Step one</span><span className="k-rv">The register, priced from the shelf</span></li>
          <li className="k-row"><span className="k-rl">Step two</span><span className="k-rv">The cover, from the policy schedule</span></li>
          <li className="k-row"><span className="k-rl">Step three</span><span className="k-rv">The ratio of the two</span></li>
          <li className="k-row"><span className="k-rl">Step four</span><span className="k-rv">The claim, reduced by that ratio</span></li>
          <li className="k-row"><span className="k-rl">Step five</span><span className="k-rv">What the shop carries</span></li>
        </ul>
        <p className="k-note" style={{ marginTop: 22 }}>
          <b>No figures on this page yet</b>
          The register in this build is being rebuilt, so the arithmetic here runs without numbers rather than on a
          figure we know is wrong. The numbers come back with the new run.
        </p>
        <TabBar active="/demo" />
      </div>
    );
  }

  return (
    <div className="k-page has-tabs">
      <TopBar link="The register" href="/app" />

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
          <span className="k-rv">{rupees(register)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Deducted by the clause</span>
          <span className="k-rv">{rupees(deduction)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Leaves</span>
          <span className="k-rv">{rupees(register - deduction)}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Capped at the sum insured</span>
          <span className="k-rv">{rupees(Math.max(0, register - deduction - cover))}</span>
        </li>
        <li className="k-row">
          <span className="k-rl">Paid</span>
          <span className="k-rv">{rupees(cover)}</span>
        </li>
      </ul>
      <p className="k-sec" style={{ marginTop: 14 }}>
        The carried figure and the average clause deduction are different numbers. The first is the gap on a
        total loss, where the sum insured is the ceiling. The second is what the clause takes off a claim at
        the register value, with the fifteen percent band the standard shop product carries.
      </p>

      <div className="k-block">
        <Link className="k-btn" href="/start">Raise cover to {rupees(high)}</Link>
        <p className="k-sec">
          The top of the register range, {rupees(low)} to {rupees(high)}. Nothing is added on top of it.
        </p>
      </div>

      <TabBar active="/demo" />
    </div>
  );
}
