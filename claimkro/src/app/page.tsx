import '@/app/landing.css';
import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { Landing } from '@/components/landing/lp';
import { SiteFooter } from '@/components/k/chrome';

export const dynamic = 'force-dynamic';

/**
 * The landing. It sells the product and nothing else; the product is at /demo
 * and onboarding is at /start/setup. Every figure on it is read from the run.
 */
export default function Home() {
  const run = buildDemoRun();
  const held = run.sweep.lines - run.sweep.priced;
  const figures = {
    register: rupees(run.register.value_paise),
    band: `${rupees(run.register.band_low_paise)} to ${rupees(run.register.band_high_paise)}`,
    held,
    lines: run.sweep.lines,
    recall: `${run.proof.recall_pct}%`,
    variance: `${run.proof.variance_median_pct}%`,
  };

  return (
    <>
      <Landing figures={figures} />
      <div className="footwrap">
        <div className="lp"><div className="shell"><SiteFooter /></div></div>
      </div>
    </>
  );
}
