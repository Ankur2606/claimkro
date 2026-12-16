'use client';

/**
 * The dashboard at /app. What the stock is worth, what the cover pays, what is
 * not covered. The transaction plays on load because it is what makes the stock
 * figure true; the claim waits for a tap because filing is the thing they came
 * to do. Each ends on one plain sentence saying what changed.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import s from './dashboard.module.css';

export function Dashboard({
  register,
  cover,
  gap,
  sharePct,
  packets,
  captures,
  ledger,
  ledgerTotal,
  ledgerAgree,
  band,
  checks,
}: {
  register: string;
  cover: string;
  gap: string;
  sharePct: number;
  packets: number;
  captures: number;
  ledger: { sku: string; amount: string; state: string }[];
  ledgerTotal: number;
  ledgerAgree: number;
  band: { coverPct: number; lowPct: number; registerPct: number };
  checks: { total: number; flagged: number; sampled: number };
}) {
  const [beat, setBeat] = useState(0);
  const [claim, setClaim] = useState<number | null>(null);

  const txn = [
    `${captures} photos saved on the phone.`,
    `${packets} packets read on the shelf.`,
    'Checked against the policy on file.',
    `Stock is worth ${register}.`,
  ];

  const claimSteps = [
    `Pack built from the ${captures} photos.`,
    'Surveyor has it, with every photo.',
    'Insurer decides. You do nothing.',
  ];

  useEffect(() => {
    const t = window.setTimeout(() => setBeat((b) => (b <= txn.length ? b + 1 : b)), 900);
    return () => window.clearTimeout(t);
  }, [beat, txn.length]);

  return (
    <div className={s.wrap}>
      <header className={s.bar}>
        <Link href="/" className={s.mark}>
          Claim<span>Kro</span>
        </Link>
        <Link href="/sweep" className={s.ghost}>
          Add photos
        </Link>
      </header>

      <main className={s.main}>
        <section className={s.card} aria-label="Stock and cover">
          <div className={s.cardTop}>
            <span className={s.kicker}>Stock in the shop</span>
            <span className={s.live}>
              <i className={s.dot} aria-hidden="true" />
              Live
            </span>
          </div>
          <p className={s.figure}>{register}</p>
          <div className={s.track} role="img" aria-label={`${cover} covered, ${gap} not covered`}>
            <span className={s.covered} style={{ width: `${sharePct}%` }} />
            <span className={s.gap} style={{ width: `${100 - sharePct}%` }} />
          </div>
          <div className={s.pair}>
            <div>
              <span className={s.pairK}>Cover pays</span>
              <span className={s.pairV}>{cover}</span>
            </div>
            <div>
              <span className={s.pairK}>You pay</span>
              <span className={`${s.pairV} ${s.loss}`}>{gap}</span>
            </div>
          </div>
          <div className={s.band} aria-hidden="true">
            <div className={s.bandTrack}>
              <span className={s.bandCover} style={{ width: `${band.coverPct}%` }} />
              <span
                className={s.bandZone}
                style={{ left: `${band.lowPct}%`, width: `${band.registerPct - band.lowPct}%` }}
              />
              <span className={s.bandMark} style={{ left: `${band.registerPct}%` }} />
            </div>
            <div className={s.bandKeys}>
              <span>Cover ends here</span>
              <span>Stock is worth this</span>
            </div>
          </div>
        </section>

        <section className={`${s.panel} ${s.seq}`} aria-label="How the number was made">
          <p className={s.panelK}>How we got the number</p>
          <ol className={s.steps}>
            {txn.map((say, i) => (
              <li key={say} className={`${s.step} ${beat > i ? s.stepOn : ''}`}>
                <span className={s.tick} aria-hidden="true" />
                {say}
              </li>
            ))}
          </ol>
          <p className={s.closing} aria-live="polite">
            {beat > txn.length ? (
              <>
                That is the whole number. <em className={s.em}>No one typed it in.</em>
              </>
            ) : (
              'Working it out from the photos.'
            )}
          </p>
        </section>

        <section className={`${s.panel} ${s.claimPanel}`} aria-label="Your claim">
          <div className={s.stateTop}>
            <p className={s.panelK}>Your claim</p>
            <span className={claim === null ? s.pillWait : s.pillOk}>{claim === null ? 'Not filed' : 'Filed'}</span>
          </div>
          <dl className={s.facts}>
            <div>
              <dt>Checks in the file</dt>
              <dd>{checks.total}</dd>
            </div>
            <div>
              <dt>Need a surveyor</dt>
              <dd className={checks.flagged > 0 ? s.loss : undefined}>{checks.flagged}</dd>
            </div>
          </dl>
          {claim === null ? (
            <>
              <p className={s.stateLine}>Nothing claimed yet.</p>
              <button type="button" className={s.clay} onClick={() => setClaim(0)}>
                File a claim
              </button>
            </>
          ) : (
            <>
              <p className={s.stateLine}>
                With the surveyor. <em className={s.em}>You do nothing.</em>
              </p>
              <ol className={s.steps}>
                {claimSteps.map((say, i) => (
                  <li key={say} className={`${s.step} ${claim > i ? s.stepOn : ''}`}>
                    <span className={s.tick} aria-hidden="true" />
                    {say}
                  </li>
                ))}
              </ol>
              <p className={s.closing} aria-live="polite">
                {claim >= claimSteps.length ? (
                  <>
                    Filed. <em className={s.em}>We tell you when the insurer answers.</em>
                  </>
                ) : (
                  'Sending it now.'
                )}
              </p>
              {claim < claimSteps.length ? (
                <button type="button" className={s.ghostBtn} onClick={() => setClaim((c) => (c ?? 0) + 1)}>
                  Next
                </button>
              ) : null}
            </>
          )}
        </section>

        <section className={`${s.panel} ${s.ledger}`} aria-label="What the ledger says">
          <div className={s.ledgerTop}>
            <p className={s.panelK}>What the ledger says</p>
            <p className={s.ledgerSum}>
              {ledgerAgree} of {ledgerTotal} agree
            </p>
          </div>
          <ul className={s.rows}>
            {ledger.map((r) => (
              <li key={r.sku} className={s.row}>
                <span className={s.rowK}>{r.sku}</span>
                <span className={r.state === 'agrees' ? s.rowOk : r.state === 'short' ? s.rowLoss : s.rowWait}>
                  {r.state === 'agrees' ? 'agrees' : `${r.amount} ${r.state}`}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <nav className={s.inner} aria-label="Inside the app">
          <Link href="/demo">Your stock</Link>
          <Link href="/demo/clause">Your policy</Link>
          <Link href="/demo/pack">Your claim file</Link>
          <Link href="/proof">The evidence</Link>
        </nav>
      </main>
    </div>
  );
}
