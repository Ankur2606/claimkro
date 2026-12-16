import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { loadDashboard } from '@/lib/account/dashboard';
import { DEMO_EMAIL } from '@/lib/auth/demo';
import { readAnySession } from '@/lib/auth/session';
import { cookies } from 'next/headers';
import { rupees } from '@/lib/money';
import s from './app.module.css';

export const dynamic = 'force-dynamic';

/**
 * The account's own dashboard. One screen, two layouts: a column on a phone and
 * a rail with panels on a desk. Every figure is read from this shop's rows and
 * computed from its own policy, so a new account sees its own numbers or an
 * empty state, never the demo shop's.
 */
export default async function AccountHome() {
  const session = readAnySession(cookies());
  // A stranger sees the working app, not a sign up. The demo shop opens itself
  // and the session it sets is a real one.
  if (!session) redirect('/api/auth/demo');

  const db = database();
  if (!db) redirect('/start/setup');

  const account = await getAccount();
  if (!account) redirect('/start/setup');

  const d = await loadDashboard(db, session.userId, account.merchantId);
  const policy = d.policy;
  const sweep = d.sweep;
  const v = sweep?.valuation ?? null;
  const short = v ? v.shortfallPct : 0;
  const inside = v ? v.statedCoverPaise >= v.registerPaise * 0.85 : false;

  return (
    <div className={s.page}>
      <aside className={s.rail}>
        <Link href="/" className={s.mark}>ClaimKro</Link>
        <p className={s.railShop}>{d.shop?.name}</p>
        <p className={s.railCity}>{d.shop?.city}</p>
        <nav className={s.nav} aria-label="Account">
          <Link className={s.navOn} href="/app">Overview</Link>
          <Link className={s.navLink} href="/sweep">Take a sweep</Link>
          <Link className={s.navLink} href="/demo/pack">Claim pack</Link>
          <Link className={s.navLink} href="/proof">The eval</Link>
        </nav>

      </aside>

      <main className={s.main}>
        <header className={s.head}>
          <p className={s.label}>Your shop</p>
          <h1 className={s.h1}>{d.shop?.name}</h1>
          <p className={s.sub}>
            {d.shop?.city}
            {d.shop?.paytmMid ? ` · MID ${d.shop.paytmMid}` : ''} · {d.email}
          </p>
        </header>

        {!policy ? (
          <section className={s.panel}>
            <p className={s.label}>Policy</p>
            <p className={s.empty}>No policy on this shop yet. The register needs the sum insured to compare against.</p>
            <Link className={s.action} href="/start/setup">Add your policy</Link>
          </section>
        ) : (
          <section className={s.grid}>
            <div className={s.panel}>
              <p className={s.label}>Sum insured</p>
              <p className={s.figure}>{rupees(policy.sumInsuredPaise)}</p>
              <p className={s.meta}>{policy.insurer} · {policy.policyNo}</p>
              <p className={s.meta}>Term {policy.startsOn.slice(0, 10)} to {policy.endsOn.slice(0, 10)}</p>
            </div>

            <div className={s.panel}>
              <p className={s.label}>Register at the last sweep</p>
              {v ? (
                <>
                  <p className={s.figure}>{rupees(v.registerPaise)}</p>
                  <p className={s.meta}>Band {rupees(v.bandLowPaise)} to {rupees(v.bandHighPaise)}</p>
                  <p className={inside ? s.inside : s.outside}>
                    {inside
                      ? 'Cover sits inside the forgiveness band, so a total loss is paid in full.'
                      : `Cover is ${short.toFixed(1)}% of stock value short. On a total loss you carry ${rupees(v.merchantBornePaise)}.`}
                  </p>
                </>
              ) : (
                <p className={s.empty}>No sweep yet. The register starts with the first one.</p>
              )}
            </div>

            <div className={s.panel}>
              <p className={s.label}>Last sweep</p>
              {sweep ? (
                <>
                  <p className={s.figure}>{sweep.photos}</p>
                  <p className={s.meta}>{sweep.photos === 1 ? 'frame' : 'frames'} captured {new Date(sweep.capturedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                  <p className={s.mono}>sweep {sweep.id.slice(0, 10)}</p>
                </>
              ) : (
                <>
                  <p className={s.empty}>Nothing swept yet.</p>
                  <Link className={s.action} href="/sweep">Take your first sweep</Link>
                </>
              )}
            </div>

            <div className={s.panel}>
              <p className={s.label}>What the cover should be</p>
              {v ? (
                <>
                  <p className={s.figure}>{rupees(v.proposedCoverPaise)}</p>
                  <p className={s.meta}>The top of the band, from this sweep&apos;s register</p>
                  <p className={s.meta}>{d.sweeps} {d.sweeps === 1 ? 'sweep' : 'sweeps'} on this shop</p>
                </>
              ) : (
                <p className={s.empty}>Waiting on the first sweep.</p>
              )}
            </div>
            <div className={s.panel}>
              <p className={s.label}>Money the register rests on</p>
              {d.email === DEMO_EMAIL && (
                <p className={s.meta}>
                  Demo data. These payments and settlements were written for the demo shop so the money trail has
                  something to reconcile against. They are not a merchant&apos;s Paytm history.
                </p>
              )}
              {d.transactions.length ? (
                <ul className={s.txns}>
                  {d.transactions.map((t) => (
                    <li key={t.id} className={s.txn} data-kind={t.kind}>
                      <span className={s.txnAt}>
                        {new Date(t.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                      <span className={s.txnWho}>
                        {t.counterparty}
                        <span className={s.txnRef}>{t.reference}</span>
                        {t.explains.length > 0 && (
                          <span className={s.txnExplains}>
                            {t.explains.map((e) => `${e.qty} x ${e.skuName}`).join(', ')}
                          </span>
                        )}
                      </span>
                      <span className={s.txnAmt} data-kind={t.kind}>
                        {t.kind === 'payment' ? '−' : '+'}
                        {rupees(t.amountPaise)}
                      </span>
                      <span className={s.txnBal}>{rupees(t.balancePaise)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={s.empty}>
                  No supplier payments or settlements on this shop yet. A claim filed today would say the same, and a
                  quantity no payment explains is the first thing a surveyor looks for.
                </p>
              )}
              <p className={s.meta}>
                The premium is paid through Paytm, on the merchant account the shop already has. The sheet here runs the
                real order and receipt shape with a simulated checkout, so nothing is charged.
              </p>
              <Link className={s.action} href="/pay">Pay the stock cover premium</Link>
            </div>
          </section>
        )}

        <section className={s.foot}>
          <p className={s.meta}>
            The register figure is the one you state at each sweep. This build has no settlements feed, so it does not read
            your Paytm history, and it says so rather than guessing.
          </p>
        </section>
      </main>
    </div>
  );
}
