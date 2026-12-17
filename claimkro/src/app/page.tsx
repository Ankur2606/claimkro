import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { Landing, type LandingFigures } from '@/components/landing/ck/landing';
import './landing.css';

export const dynamic = 'force-dynamic';

/**
 * The front door.
 *
 * Every figure on it is read out of the sample shop's stored run on each render,
 * so the page cannot drift from the app it is describing. Nothing is typed into
 * the markup by hand, and no figure about anybody's real shop appears here.
 */
/* The shop's clock. A run stamped 04:05 on the 16th in Bhopal is the 15th in
   UTC, and the app prints every date on its own screens in Asia/Kolkata, so this
   page has to print them the same way or the caption argues with the screenshot
   beside it. */
function dayMonth(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export default function Home() {
  const run = buildDemoRun();
  // The demo's stored run keeps the policy block loosely typed; the landing only
  // reads three strings out of it, so they are named here.
  const detail = demoDetail() as ReturnType<typeof demoDetail> & { policy: { insurer: string; policy_no: string; cover: string } };

  const figures: LandingFigures = {
    register: run.register.value_paise,
    bandLow: run.register.band_low_paise,
    bandHigh: run.register.band_high_paise,
    cover: run.cover.stated_paise,
    carried: run.cover.carried_paise,
    shortfallPct: run.cover.shortfall_pct,
    insurer: detail.policy.insurer,
    policyNo: detail.policy.policy_no,
    coverFrom: dayMonth(detail.policy.cover.split(' to ')[0]),
    coverTo: dayMonth(detail.policy.cover.split(' to ')[1]),
    shop: run.shop.name,
    city: run.shop.city,
    runDate: dayMonth(run.run_at),
    captures: run.sweep.captures,
    lines: run.sweep.lines,
    priced: run.sweep.priced,
    held: run.sweep.held,
  };

  return <Landing figures={figures} />;
}
