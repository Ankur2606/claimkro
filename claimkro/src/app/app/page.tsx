import { buildDemoRun, demoDetail } from '@/lib/demo/run';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readAnySession } from '@/lib/auth/session';
import { rupees, toPaise } from '@/lib/money';
import { Dashboard, type DashboardView } from '@/components/app/dashboard';
import { InstallHint } from '@/components/pwa/register';
import { InstallGate } from '@/components/pwa/install-gate';
import { EmptyShop } from '@/components/app/empty-shop';
import { DEMO_EMAIL } from '@/lib/auth/demo';
import { withDatabase } from '@/lib/db';
import { database } from '@/lib/db';
import { loadShopPage } from '@/lib/account/dashboard';
import type { ClaimRow } from '@/lib/account/sweep-history';

/* The rebuilt run is in the tree: five bays read by the model, priced through
   the same functions the app uses, reconciled against the sample ledger. This
   flag is what puts it on the dashboard, and it goes false again only if the
   payload is withdrawn. */
const REGISTER_READY = true;

export const dynamic = 'force-dynamic';

/** The shop's own clock: every date on this screen is a date in Bhopal. */
const WHEN = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
const DAY = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const SHORT_DAY = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });

/** Where the claim is, in the merchant's terms, and what is waiting on them. */
function claimView(claim: ClaimRow | null): DashboardView['claim'] {
  if (!claim) {
    return { stage: 'Not filed', filed: false, waiting: 'No claim on this shop yet.', checks: 0, flagged: 0, evidence: 0 };
  }
  const filed = claim.status !== 'draft' || claim.sealedAt !== null || claim.routedAt !== null;
  const stage = claim.routedAt ? 'With the surveyor' : claim.sealedAt ? 'Sealed, ready to send' : 'Draft, not filed';
  const waiting =
    claim.flagged > 0
      ? `${claim.flagged} of ${claim.checks} checks need an answer from you.`
      : claim.routedAt
        ? 'Nothing. The surveyor is reading it.'
        : claim.sealedAt
          ? 'Send it when you are ready.'
          : 'Nothing yet. It has not been filed.';
  return { stage, filed, waiting, checks: claim.checks, flagged: claim.flagged, evidence: claim.evidence };
}

/**
 * The app, at /app, which is also the manifest start_url so an installed app
 * opens here. No name, no email, no waiting: the shop is already open.
 */
export default async function AppHome() {
  // A session with no shop behind it has nothing here to look at, so it goes to
  // the account screen to open one. The check is here rather than in the sign in
  // link, so every way into the app lands a new merchant in the right place.
  // The rebuilt run belongs to the sample shop. A real merchant whose own shelf
  // has not been scanned must never be shown these figures as if they were his,
  // so the dashboard below is drawn from the sample run only for the sample shop.
  const session = readAnySession(cookies());
  // No shop yet: the first screen is the two doors, not a dashboard with
  // nothing behind it and not a sign up form for someone who only wants to look.
  if (!session) redirect('/welcome');

  // One read for the whole screen. The shop, its money trail, its sweeps and its
  // claim are all independent of each other once the merchant is known, so they
  // travel together rather than as six round trips one after another.
  const db = database();
  const page = db ? await withDatabase((client) => loadShopPage(client, session.userId)) : null;
  const account = page?.account ?? null;
  if (!account) redirect('/welcome');
  const isSampleShop = account.email === DEMO_EMAIL;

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

  if (!REGISTER_READY || !isSampleShop) return <div className="g"><EmptyShop /></div>;

  // The shop's own rows, beside the run: the money trail with the API's totals,
  // the policy on file, the latest claim and the sweeps before this one.
  const shop = page?.dashboard ?? null;
  const history = page?.history ?? [];
  const claim = page?.claim ?? null;

  const money = shop
    ? {
        rows: shop.transactions.slice(0, 12).map((t) => ({
          id: t.id,
          at: SHORT_DAY(t.at),
          who: t.counterparty,
          ref: t.reference,
          amount: rupees(t.amountPaise),
          dir: t.direction,
          balance: rupees(t.balancePaise),
          seeded: t.seeded,
        })),
        totals: {
          paid: rupees(shop.totals.paidOutPaise),
          settled: rupees(shop.totals.settledInPaise),
          net: rupees(shop.totals.netPaise),
          closing: rupees(shop.totals.closingBalancePaise),
          payments: shop.totals.payments,
          settlements: shop.totals.settlements,
        },
        seededShop: shop.seededShop,
      }
    : null;

  const view: DashboardView = {
    shop: shop?.shop ? { name: shop.shop.name, city: shop.shop.city } : null,
    email: shop?.email ?? account?.email ?? '',
    sweptAt: shop?.sweep ? WHEN(shop.sweep.capturedAt) : null,
    register: rupees(register),
    cover: rupees(cover),
    gap: rupees(gap),
    sharePct,
    packets: run.sweep.lines,
    captures: run.sweep.captures,
    band,
    ledger,
    ledgerTotal: rows.length,
    ledgerAgree: agrees,
    // A trend is only drawn when the newest sweep on record is the sweep this
    // card is printing: two different registers on one screen would be two
    // answers to one question.
    trend:
      history.filter((p) => p.registerPaise === register).length >= 2
        ? {
            points: history
              .filter((p) => p.registerPaise === register)
              .map((p) => ({ at: SHORT_DAY(p.capturedAt), register: p.registerPaise, cover: p.coverPaise })),
          }
        : null,
    trendNote:
      history.filter((p) => p.registerPaise === register).length >= 2
        ? `${history.filter((p) => p.registerPaise === register).length} sweeps`
        : 'One sweep so far.',
    policy: shop?.policy
      ? {
          insurer: shop.policy.insurer,
          policyNo: shop.policy.policyNo,
          product: shop.policy.product,
          sumInsured: rupees(shop.policy.sumInsuredPaise),
          renews: DAY(shop.policy.endsOn),
        }
      : null,
    claim: claimView(claim),
    isSample: isSampleShop,
    money,
  };

  return (
    <div className="g">
      <InstallGate />
      <Dashboard view={view} />
      <InstallHint />
    </div>
  );
}
