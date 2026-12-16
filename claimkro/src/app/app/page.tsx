import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readAnySession } from '@/lib/auth/session';
import { rupees, toPaise } from '@/lib/money';
import { Dashboard } from '@/components/app/dashboard';
import { InstallHint } from '@/components/pwa/register';
import { EmptyShop } from '@/components/app/empty-shop';

/* The rebuilt run has not landed, so this shop has no register of its own and
   the screen says so. The stored run stays where it belongs, on the staged demo
   at /demo. One line to flip when the new run arrives. */
const REGISTER_READY = false;

export const dynamic = 'force-dynamic';

/**
 * The app, at /app, which is also the manifest start_url so an installed app
 * opens here. No name, no email, no waiting: the shop is already open.
 */
export default async function AppHome() {
  // A session with no shop behind it has nothing here to look at, so it goes to
  // the account screen to open one. The check is here rather than in the sign in
  // link, so every way into the app lands a new merchant in the right place.
  if (readAnySession(cookies())) {
    const { getAccount } = await import('@/lib/auth/account');
    const account = await getAccount();
    if (!account) redirect('/start');
  }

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
    .slice(0, 6)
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

  // The coverage band is drawn from the run's own band, so a merchant can see
  // where their cover stops and the stock carries on without a number to read.
  const bandHigh = run.register.band_high_paise;
  const bandLow = run.register.band_low_paise;
  const band = {
    coverPct: Number(((cover / bandHigh) * 100).toFixed(2)),
    lowPct: Number(((bandLow / bandHigh) * 100).toFixed(2)),
    registerPct: Number(((register / bandHigh) * 100).toFixed(2)),
  };

  if (!REGISTER_READY) return <div className="g"><EmptyShop /></div>;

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
        band={band}
        checks={run.checks}
      />
      <InstallHint />
    </div>
  );
}
