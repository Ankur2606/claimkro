import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { rupees, toPaise } from '@/lib/money';
import { Dashboard } from '@/components/app/dashboard';

export const dynamic = 'force-dynamic';

/**
 * The app, at /app, which is also the manifest start_url so an installed app
 * opens here. No name, no email, no waiting: the shop is already open.
 */
export default function AppHome() {
  const run = buildDemoRun();
  const register = run.register.value_paise;
  const cover = run.cover.stated_paise;
  const gap = run.cover.carried_paise;
  const sharePct = Number(((cover / register) * 100).toFixed(2));

  // The ledger panel is the proof that the stock figure reconciles against what
  // the shop actually bought and sold. The five largest variances, so the rows
  // that need explaining are the rows shown.
  const rows = demoDetail().reconciliation;
  const ledger = [...rows]
    .sort((a, b) => Math.abs(b.variance_rupees) - Math.abs(a.variance_rupees))
    .slice(0, 5)
    .map((r) => ({
      sku: r.sku,
      amount: rupees(toPaise(Math.abs(r.variance_rupees))),
      state:
        r.verdict === 'match'
          ? 'agrees'
          : r.verdict === 'timing'
            ? 'not scanned yet'
            : 'short',
    }));
  const agrees = rows.filter((r) => r.verdict === 'match').length;

  return (
    <div className="g">
      <Dashboard
        register={rupees(register)}
        cover={rupees(cover)}
        gap={rupees(gap)}
        sharePct={sharePct}
        packets={run.sweep.lines}
        captures={run.sweep.captures}
        ledger={ledger}
        ledgerTotal={rows.length}
        ledgerAgree={agrees}
      />
    </div>
  );
}
