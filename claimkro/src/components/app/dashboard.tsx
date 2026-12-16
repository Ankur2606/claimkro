'use client';

/**
 * The dashboard at /app: what the stock is worth, what the cover pays, what the
 * shop carries itself, where the claim is, and the money trail the register
 * rests on.
 *
 * Every figure on this screen arrives in `view`. The only arithmetic here is
 * drawing: the width of the bar and the two lines of the trend, both from the
 * same numbers printed beside them.
 */
import Link from 'next/link';
import { useState } from 'react';
import s from './dashboard.module.css';
import { rupees } from '@/lib/money';

export type DashboardView = {
  shop: { name: string; city: string } | null;
  email: string;
  sweptAt: string | null;
  register: string;
  cover: string;
  gap: string;
  sharePct: number;
  packets: number;
  captures: number;
  band: { coverPct: number; lowPct: number; registerPct: number };
  ledger: { sku: string; amount: string; state: string }[];
  ledgerTotal: number;
  ledgerAgree: number;
  trend: { points: { at: string; register: number; cover: number }[] } | null;
  trendNote: string;
  policy: { insurer: string; policyNo: string; product: string; sumInsured: string; renews: string } | null;
  claim: { stage: string; filed: boolean; waiting: string; checks: number; flagged: number; evidence: number };
  /** True when this is the sample shop rather than the visitor's own. */
  isSample: boolean;
  money: {
    rows: { id: string; at: string; who: string; ref: string; amount: string; dir: 'out' | 'in'; balance: string; seeded: boolean }[];
    totals: { paid: string; settled: string; net: string; closing: string; payments: number; settlements: number };
    seededShop: boolean;
  } | null;
};

/** Two lines on one scale, drawn only when there is more than one sweep. */
function Trend({ points }: { points: { at: string; register: number; cover: number }[] }) {
  const values = points.flatMap((p) => [p.register, p.cover]);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const floor = min - (max - min || max * 0.1) * 0.2;
  const span = max - floor || 1;

  const x = (i: number) => (points.length < 2 ? 50 : (i / (points.length - 1)) * 100);
  const y = (v: number) => 100 - ((v - floor) / span) * 100;
  const line = (key: 'register' | 'cover') =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)} ${y(p[key]).toFixed(2)}`).join(' ');

  return (
    <>
      <svg className={s.chart} viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Register against cover, sweep by sweep">
        <path className={s.lineRegister} d={line('register')} vectorEffect="non-scaling-stroke" />
        <path className={s.lineCover} d={line('cover')} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className={s.legend}>
        <span className={s.legendKey}>
          <i className={s.swatchRegister} aria-hidden="true" />
          Register {rupees(points[points.length - 1].register)}
        </span>
        <span className={s.legendKey}>
          <i className={s.swatchCover} aria-hidden="true" />
          Cover {rupees(points[points.length - 1].cover)}
        </span>
      </div>
      <div className={s.axis}>
        <span>{points[0].at}</span>
        <span>{points[points.length - 1].at}</span>
      </div>
    </>
  );
}

export function Dashboard({ view }: { view: DashboardView }) {
  const [leaving, setLeaving] = useState(false);
  const [tab, setTab] = useState<'cover' | 'claim' | 'money'>('cover');
  const { band, claim, policy, money, trend } = view;
  const uncoveredShare = Math.round((1 - view.sharePct / 100) * 1000) / 10;

  async function signOut() {
    setLeaving(true);
    await fetch('/api/auth/leave', { method: 'POST' });
    window.location.assign('/');
  }

  return (
    <div className={s.shell}>
      <aside className={s.rail} aria-label="Inside the app">
        <Link href="/" className={s.mark}>
          Claim<span>Kro</span>
        </Link>
        {view.shop ? (
          <div className={s.shop}>
            <span className={s.shopName}>{view.shop.name}</span>
            <span className={s.shopCity}>{view.shop.city}</span>
          </div>
        ) : null}
        <nav className={s.railNav}>
          <a href="#cover">Cover and exposure</a>
          <a href="#trend">Register against cover</a>
          <a href="#claim">Your claim</a>
          <a href="#policy">Your policy</a>
          <a href="#money">Money trail</a>
          <a href="#ledger">What the ledger says</a>
          <a href="#documents">Documents</a>
          <a href="#profile">Your profile</a>
        </nav>
        <Link href="/sweep" className={s.action}>
          Add photos
        </Link>
      </aside>

      <div className={s.page}>
        <header className={s.top}>
          <Link href="/" className={s.markTop}>
            Claim<span>Kro</span>
          </Link>
          <div className={s.topRight}>
            {view.sweptAt ? <span className={s.swept}>Swept {view.sweptAt}</span> : null}
            <Link href="/sweep" className={s.actionTop}>
              Add photos
            </Link>
          </div>
        </header>

        {view.isSample ? (
          <div className={s.sampleBar}>
            <span>You are looking at the sample shop.</span>
            <Link href="/welcome" className={s.sampleLink}>
              Set up my own
            </Link>
          </div>
        ) : null}

        <nav className={s.tabs} aria-label="Views of this shop">
          {(
            [
              ['cover', 'Cover'],
              ['claim', 'Claim'],
              ['money', 'Money'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={s.tab}
              aria-current={tab === key ? 'page' : undefined}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </nav>

        <main className={s.board}>
          <section className={`${s.card} ${s.cover}${tab === 'cover' ? '' : ' ' + s.hidden}`} id="cover" aria-label="Cover and exposure">
            <div className={s.cardHead}>
              <p className={s.kicker}>Not covered</p>
              <span className={s.note}>{view.captures} photos</span>
            </div>
            <p className={`${s.big} ${s.loss}`}>{view.gap}</p>
            <p className={s.under}>What the shop carries itself if the stock is lost.</p>

            <div className={s.track} role="img" aria-label={`${view.cover} covered, ${view.gap} not covered`}>
              <span className={s.coveredBar} style={{ width: `${view.sharePct}%` }} />
              <span className={s.gapBar} style={{ width: `${100 - view.sharePct}%` }} />
            </div>
            <div className={s.trackKeys}>
              <span>
                <i className={s.swatchCover} aria-hidden="true" />
                Cover pays {view.cover}
              </span>
              <span>
                <i className={s.swatchLoss} aria-hidden="true" />
                You carry {view.gap}
              </span>
            </div>

            <div className={s.bandWrap}>
              <div className={s.band} aria-hidden="true">
                <span className={s.bandCover} style={{ width: `${band.coverPct}%` }} />
                <span className={s.bandRegister} style={{ left: `${band.registerPct}%` }} />
              </div>
              <div className={s.bandKeys}>
                <span>Cover ends here</span>
                <span>Stock is worth this</span>
              </div>
            </div>

            <dl className={s.facts}>
              <div>
                <dt>Stock is worth</dt>
                <dd>{view.register}</dd>
              </div>
              <div>
                <dt>Not covered</dt>
                <dd className={s.loss}>{uncoveredShare}%</dd>
              </div>
              <div>
                <dt>Packets read</dt>
                <dd>{view.packets}</dd>
              </div>
            </dl>
          </section>

          <section className={`${s.card}${tab === 'cover' ? '' : ' ' + s.hidden}`} id="trend" aria-label="Register against cover">
            <div className={s.cardHead}>
              <p className={s.kicker}>Register against cover</p>
              <span className={s.note}>{view.trendNote}</span>
            </div>
            {trend ? (
              <Trend points={trend.points} />
            ) : (
              <p className={s.empty}>A trend needs a second sweep on the same register, so there is nothing to draw yet.</p>
            )}
          </section>

          <section className={`${s.card}${tab === 'claim' ? '' : ' ' + s.hidden}`} id="claim" aria-label="Your claim">
            <div className={s.cardHead}>
              <p className={s.kicker}>Your claim</p>
              <span className={claim.filed ? s.pillOn : s.pillOff}>{claim.stage}</span>
            </div>
            <p className={s.claimWait}>{claim.waiting}</p>
            <dl className={s.facts}>
              <div>
                <dt>Checks in the file</dt>
                <dd>{claim.checks}</dd>
              </div>
              <div>
                <dt>Need your answer</dt>
                <dd className={claim.flagged > 0 ? s.loss : undefined}>{claim.flagged}</dd>
              </div>
              <div>
                <dt>Evidence held</dt>
                <dd>{claim.evidence}</dd>
              </div>
            </dl>
            <Link href="/claims" className={s.link}>
              Open the claim file
            </Link>
          </section>

          <section className={`${s.card}${tab === 'cover' ? '' : ' ' + s.hidden}`} id="policy" aria-label="Your policy">
            <div className={s.cardHead}>
              <p className={s.kicker}>Your policy</p>
            </div>
            {policy ? (
              <>
                <p className={s.mid}>{policy.sumInsured}</p>
                <p className={s.under}>Sum insured</p>
                <dl className={s.facts}>
                  <div>
                    <dt>Insurer</dt>
                    <dd>{policy.insurer}</dd>
                  </div>
                  <div>
                    <dt>Policy number</dt>
                    <dd>{policy.policyNo}</dd>
                  </div>
                  <div>
                    <dt>Renews on</dt>
                    <dd>{policy.renews}</dd>
                  </div>
                </dl>
                <Link href="/policy" className={s.link}>
                  Read the policy
                </Link>
              </>
            ) : (
              <p className={s.empty}>No policy on file yet.</p>
            )}
          </section>

          <section className={`${s.card}${tab === 'money' ? '' : ' ' + s.hidden}`} id="ledger" aria-label="What the ledger says about the stock">
            <div className={s.cardHead}>
              <p className={s.kicker}>What the ledger says</p>
              <span className={s.note}>
                {view.ledgerAgree} of {view.ledgerTotal} agree
              </span>
            </div>
            <ul className={s.rows}>
              {view.ledger.map((r) => (
                <li key={r.sku} className={s.rowSimple}>
                  <span className={s.rowWho}>{r.sku}</span>
                  <span className={r.state === 'agrees' ? s.rowOk : r.state === 'short' ? s.rowLoss : s.rowWait}>
                    {r.state === 'agrees' ? 'agrees' : `${r.amount} ${r.state}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${s.card} ${s.wide}${tab === 'money' ? '' : ' ' + s.hidden}`} id="money" aria-label="Money trail">
            <div className={s.cardHead}>
              <p className={s.kicker}>Money trail</p>
              {money ? (
                <span className={s.note}>
                  {money.totals.payments} paid, {money.totals.settlements} settled
                </span>
              ) : null}
            </div>
            {money ? (
              <>
                <dl className={s.totals}>
                  <div>
                    <dt>Paid to suppliers</dt>
                    <dd>{money.totals.paid}</dd>
                  </div>
                  <div>
                    <dt>Settled in</dt>
                    <dd>{money.totals.settled}</dd>
                  </div>
                  <div>
                    <dt>Net</dt>
                    <dd>{money.totals.net}</dd>
                  </div>
                  <div>
                    <dt>Closing balance</dt>
                    <dd>{money.totals.closing}</dd>
                  </div>
                </dl>
                {money.seededShop ? (
                  <p className={s.footNote}>Rows marked seed were written for the sample shop, not paid by it.</p>
                ) : null}
                <ul className={s.rows}>
                  {money.rows.map((r) => (
                    <li key={r.id} className={s.row}>
                      <span className={s.rowAt}>{r.at}</span>
                      <span className={s.rowWho}>
                        {r.who}
                        {r.seeded ? <span className={s.seed}>seed</span> : null}
                      </span>
                      <span className={s.rowRef}>{r.ref}</span>
                      <span className={r.dir === 'in' ? s.rowIn : s.rowOut}>{r.amount}</span>
                      <span className={s.rowBal}>{r.balance}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/transactions" className={s.link}>
                  Every row
                </Link>
              </>
            ) : (
              <p className={s.empty}>This shop has no rows to trail yet.</p>
            )}
          </section>

          <section className={`${s.card}${tab === 'claim' ? '' : ' ' + s.hidden}`} id="documents" aria-label="Documents">
            <div className={s.cardHead}>
              <p className={s.kicker}>Documents</p>
            </div>
            <ul className={s.docs}>
              <li>
                <a href="/api/shop/export" className={s.docLink}>
                  The evidence pack
                </a>
                <span className={s.docNote}>Every row about this shop, as one file.</span>
              </li>
              <li>
                <Link href="/policy" className={s.docLink}>
                  The policy read
                </Link>
                <span className={s.docNote}>What the policy pays and what it does not.</span>
              </li>
              <li>
                <Link href="/claims" className={s.docLink}>
                  The claim file
                </Link>
                <span className={s.docNote}>The frames and the checks on them.</span>
              </li>
            </ul>
          </section>

          <section className={`${s.card} ${s.profile}`} id="profile" aria-label="Your profile">
            <div>
              <p className={s.kicker}>Your profile</p>
              <p className={s.mid}>{view.shop?.name ?? 'This shop'}</p>
              <p className={s.under}>{view.email}</p>
            </div>
            <button type="button" className={s.quiet} onClick={signOut} disabled={leaving}>
              {leaving ? 'Signing out' : 'Sign out'}
            </button>
          </section>
        </main>
      </div>
    </div>
  );
}
