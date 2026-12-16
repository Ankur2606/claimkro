'use client';

/**
 * The dashboard at /app: what the stock is worth, what the cover pays, what the
 * shop carries itself, where the claim is, and the money trail the register
 * rests on.
 *
 * Every figure on this screen arrives in `view`, and every chart is drawn from
 * the same numbers the cards print, so a chart cannot disagree with the figure
 * beside it. A chart that would have one data point draws nothing and says so.
 */
import Link from 'next/link';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookOpen,
  Camera,
  FileText,
  FolderOpen,
  Shield,
  ShieldCheck,
  TrendingUp,
  User,
  Wallet,
} from 'lucide-react';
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
  byCategory: { totalPaise: number; slices: { category: string; valuePaise: number; lines: number }[] };
  ledgerSplit: { agreed: number; unexplained: number; total: number };
  trend: { points: { at: string; register: number; cover: number }[] } | null;
  trendNote: string;
  policy: { insurer: string; policyNo: string; product: string; sumInsured: string; renews: string } | null;
  claim: { stage: string; filed: boolean; waiting: string; checks: number; flagged: number; evidence: number };
  money: {
    rows: { id: string; at: string; who: string; ref: string; amount: string; dir: 'out' | 'in'; balance: string; seeded: boolean }[];
    totals: { paid: string; settled: string; net: string; closing: string; payments: number; settlements: number };
    seededShop: boolean;
  } | null;
};

const tooltipStyle = {
  background: '#121a1e',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: 12,
  color: '#f2f6f4',
  fontSize: 12,
  padding: '6px 10px',
};

/** Cover against exposure, in the chart library, so a touch shows the rupees. */
function CoverBar({ coverPaise, gapPaise }: { coverPaise: number; gapPaise: number }) {
  const data = [{ name: 'Stock', Cover: coverPaise, 'Not covered': gapPaise }];
  return (
    <div className={s.miniBar}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }} barCategoryGap={0}>
          <XAxis type="number" hide domain={[0, coverPaise + gapPaise]} />
          <YAxis type="category" dataKey="name" hide />
          <Tooltip
            cursor={false}
            contentStyle={tooltipStyle}
            itemStyle={{ color: '#f2f6f4' }}
            formatter={(value, name) => [rupees(Number(value)), String(name)]}
          />
          <Bar dataKey="Cover" stackId="a" fill="#42f58d" radius={[999, 0, 0, 999]} isAnimationActive={false} />
          <Bar dataKey="Not covered" stackId="a" fill="#b5716a" radius={[0, 999, 999, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** What the stock is, by category, from the same priced lines as the register. */
function CategoryChart({ slices }: { slices: { category: string; valuePaise: number }[] }) {
  const data = slices.map((slice) => ({ name: slice.category, value: slice.valuePaise }));
  return (
    <div className={s.chartWrap}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 4 }} barCategoryGap={8}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={72}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#a9b6b4', fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
            contentStyle={tooltipStyle}
            itemStyle={{ color: '#f2f6f4' }}
            formatter={(value) => [rupees(Number(value)), 'Stock']}
          />
          <Bar dataKey="value" radius={[999, 999, 999, 999]} isAnimationActive={false}>
            {data.map((entry, i) => (
              <Cell key={entry.name} fill={i === 0 ? '#42f58d' : 'rgba(66, 245, 141, 0.32)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Agreed against unexplained, as one bar, from the reconciliation's own rows. */
function LedgerBar({ agreed, unexplained }: { agreed: number; unexplained: number }) {
  const data = [{ name: 'Ledger', Agreed: agreed, Unexplained: unexplained }];
  return (
    <div className={s.miniBar}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }} barCategoryGap={0}>
          <XAxis type="number" hide domain={[0, agreed + unexplained]} />
          <YAxis type="category" dataKey="name" hide />
          <Tooltip
            cursor={false}
            contentStyle={tooltipStyle}
            itemStyle={{ color: '#f2f6f4' }}
            formatter={(value, name) => [`${String(value)} products`, String(name)]}
          />
          <Bar dataKey="Agreed" stackId="a" fill="#42f58d" radius={[999, 0, 0, 999]} isAnimationActive={false} />
          <Bar dataKey="Unexplained" stackId="a" fill="#b5716a" radius={[0, 999, 999, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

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
  const { band, claim, policy, money, trend } = view;
  const uncoveredShare = Math.round((1 - view.sharePct / 100) * 1000) / 10;
  const coverPaise = Math.round((view.byCategory.totalPaise * view.sharePct) / 100);
  const gapPaise = view.byCategory.totalPaise - coverPaise;

  async function signOut() {
    setLeaving(true);
    await fetch('/api/auth/leave', { method: 'POST' });
    window.location.assign('/');
  }

  const nav = [
    { href: '#cover', label: 'Cover and exposure', icon: ShieldCheck },
    { href: '#trend', label: 'Register against cover', icon: TrendingUp },
    { href: '#claim', label: 'Your claim', icon: FileText },
    { href: '#policy', label: 'Your policy', icon: Shield },
    { href: '#money', label: 'Money trail', icon: Wallet },
    { href: '#ledger', label: 'What the ledger says', icon: BookOpen },
    { href: '#documents', label: 'Documents', icon: FolderOpen },
    { href: '#profile', label: 'Your profile', icon: User },
  ];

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
          {nav.map(({ href, label, icon: Icon }) => (
            <a key={href} href={href}>
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
        <Link href="/sweep" className={s.action}>
          <Camera size={16} strokeWidth={2} aria-hidden="true" />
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
              <Camera size={14} strokeWidth={2} aria-hidden="true" />
              Add photos
            </Link>
          </div>
        </header>

        <main className={s.board}>
          <section className={s.card} id="cover" aria-label="Cover and exposure">
            <div className={s.cardHead}>
              <p className={s.kicker}>
                <ShieldCheck size={13} strokeWidth={1.75} aria-hidden="true" />
                Not covered
              </p>
              <span className={s.note}>{view.captures} photos</span>
            </div>
            <p className={`${s.big} ${s.loss}`}>{view.gap}</p>
            <p className={s.under}>What the shop carries itself if the stock is lost.</p>

            <CoverBar coverPaise={coverPaise} gapPaise={gapPaise} />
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

          <div className={s.columns}>
            <div className={s.colL}>
              <section className={s.card} id="category" aria-label="Stock by category">
                <div className={s.cardHead}>
                  <p className={s.kicker}>
                    <BookOpen size={13} strokeWidth={1.75} aria-hidden="true" />
                    What the stock is
                  </p>
                  <span className={s.note}>{view.byCategory.slices.length} kinds</span>
                </div>
                <CategoryChart slices={view.byCategory.slices} />
                <p className={s.footNote}>
                  The slices add up to {view.register}, the register above.
                </p>
              </section>

              <section className={s.card} id="trend" aria-label="Register against cover">
                <div className={s.cardHead}>
                  <p className={s.kicker}>
                    <TrendingUp size={13} strokeWidth={1.75} aria-hidden="true" />
                    Register against cover
                  </p>
                  <span className={s.note}>{view.trendNote}</span>
                </div>
                {trend ? (
                  <Trend points={trend.points} />
                ) : (
                  <p className={s.empty}>One sweep so far. A trend needs a second sweep, so there is nothing to draw yet.</p>
                )}
              </section>

              <section className={s.card} id="policy" aria-label="Your policy">
                <div className={s.cardHead}>
                  <p className={s.kicker}>
                    <Shield size={13} strokeWidth={1.75} aria-hidden="true" />
                    Your policy
                  </p>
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

              <section className={s.card} id="documents" aria-label="Documents">
                <div className={s.cardHead}>
                  <p className={s.kicker}>
                    <FolderOpen size={13} strokeWidth={1.75} aria-hidden="true" />
                    Documents
                  </p>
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
            </div>

            <div className={s.colR}>
              <section className={s.card} id="claim" aria-label="Your claim">
                <div className={s.cardHead}>
                  <p className={s.kicker}>
                    <FileText size={13} strokeWidth={1.75} aria-hidden="true" />
                    Your claim
                  </p>
                  <span className={claim.filed ? s.pillOn : s.pillOff}>{claim.stage}</span>
                </div>
                <p className={s.claimWait}>{claim.waiting}</p>
                {claim.checks + claim.evidence > 0 ? (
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
                ) : null}
                <Link href="/claims" className={s.link}>
                  Open the claim file
                </Link>
              </section>

              <section className={s.card} id="ledger" aria-label="What the ledger says">
                <div className={s.cardHead}>
                  <p className={s.kicker}>
                    <BookOpen size={13} strokeWidth={1.75} aria-hidden="true" />
                    What the ledger says
                  </p>
                  <span className={s.note}>
                    {view.ledgerSplit.agreed} of {view.ledgerSplit.total} agree
                  </span>
                </div>
                {view.ledgerSplit.total > 0 ? (
                  <>
                    <LedgerBar agreed={view.ledgerSplit.agreed} unexplained={view.ledgerSplit.unexplained} />
                    <div className={s.trackKeys}>
                      <span>
                        <i className={s.swatchCover} aria-hidden="true" />
                        Agreed {view.ledgerSplit.agreed}
                      </span>
                      <span>
                        <i className={s.swatchLoss} aria-hidden="true" />
                        Unexplained {view.ledgerSplit.unexplained}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className={s.empty}>Nothing reconciled yet.</p>
                )}
              </section>
            </div>
          </div>

          <section className={s.card} id="money" aria-label="Money trail">
            <div className={s.cardHead}>
              <p className={s.kicker}>
                <Wallet size={13} strokeWidth={1.75} aria-hidden="true" />
                Money trail
              </p>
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

          <section className={`${s.card} ${s.profile}`} id="profile" aria-label="Your profile">
            <div>
              <p className={s.kicker}>
                <User size={13} strokeWidth={1.75} aria-hidden="true" />
                Your profile
              </p>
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
