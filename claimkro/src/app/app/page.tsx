import { buildDemoRun } from '@/lib/demo/run';
import { rupees } from '@/lib/money';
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

  return (
    <div className="g">
      <Dashboard
        register={rupees(register)}
        cover={rupees(cover)}
        gap={rupees(gap)}
        sharePct={sharePct}
        packets={run.sweep.lines}
        captures={run.sweep.captures}
      />
    </div>
  );
}
