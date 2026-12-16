import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
import { Landing } from '@/components/landing/landing';

export const dynamic = 'force-dynamic';

/**
 * The front door. Every figure on it comes from the stored run, and the button
 * opens the working app rather than a form.
 */
export default function Home() {
  const run = buildDemoRun();
  const register = run.register.value_paise;
  const cover = run.cover.stated_paise;
  const gap = run.cover.carried_paise;
  const sharePct = Number(((cover / register) * 100).toFixed(2));
  const proof = run.proof;
  const reader = String(demoDetail().harness.provider).replace(/^model:/, '');

  return (
    <Landing
      register={rupees(register)}
      cover={rupees(cover)}
      gap={rupees(gap)}
      sharePct={sharePct}
      packets={run.sweep.lines}
      captures={run.sweep.captures}
      recall={`${proof.recall_pct}%`}
      variance={`${proof.variance_median_pct}%`}
      wrong={100 - proof.sku_precision_pct}
      shelves={proof.cases}
      reader={reader}
    />
  );
}
