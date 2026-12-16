'use client';

/**
 * The claim, walked in one place.
 *
 * One stored sweep is the basis for three claims, so the difference between
 * them is the only thing that changes on screen: an honest flood claim, the
 * same claim with the shop's own control frame filed as loss evidence, and a
 * claim with a line no purchase explains. The sweep is read back from the
 * database, not handed over by the browser, so the register on this screen is
 * the register the shop kept. Every number comes from that row and the checks
 * are runChecks run on the server.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { rupees } from '@/lib/money';
import Link from 'next/link';
import styles from './claims.module.css';

type SweepLine = { skuCode: string; skuName: string; qty: number; valuePaise: number; decision?: string };

type Sweep = {
  id: string;
  label: string;
  capturedAt: string;
  registerPaise: number;
  coverPaise: number;
  hashes: number;
  lines: SweepLine[];
};

type ClaimLine = {
  skuCode: string;
  skuName: string;
  qtyRead: number;
  qtyClaimed: number;
  unitCostPaise: number;
  valuePaise: number;
  boughtSinceSweep: number;
  supported: boolean;
};

type Check = { name: string; label: string; result: 'PASS' | 'FLAG' | 'SAMPLE'; reason: string };

type ClaimFile = {
  claimNo: string;
  lossType: string;
  lossAt: string;
  sweep: { id: string; capturedAt: string; registerPaise: number; coverPaise: number };
  claimPaise: number;
  lines: ClaimLine[];
  evidence: { name: string; file: string; sha256: string; bytes: number }[];
  reuse: { found: boolean; reason: string; matched: { sweepId: string; capturedAt: string; photo: string; sha256: string } | null };
  unexplained: { found: boolean; reason: string };
  checks: Check[];
  headline: { flags: string[]; needsSurveyor: boolean; primaryAction: string };
  route: 'surveyor' | 'seal';
  reasons: string[];
};

type Preset = {
  key: 'honest' | 'reused' | 'unsupported';
  label: string;
  blurb: string;
  photos: { name: string; file: string }[];
  damaged: { skuCode: string; qty: number }[];
};

type State = 'loading' | 'anon' | 'nosweep' | 'nopolicy' | 'ready' | 'error';

const day = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** The finding keys, said the way a shopkeeper would say them. */
const FLAG_WORDS: Record<string, string> = {
  reused_photo: 'frame reused',
  unexplained_line: 'quantity not explained',
  over_cover: 'over the sum insured',
  no_policy: 'no policy on file',
};

const flagWords = (flag: string) => FLAG_WORDS[flag] ?? flag.replace(/_/g, ' ');

function presetsFor(sweep: Sweep): Preset[] {
  const accepted = sweep.lines.filter((l) => l.decision === 'accept');
  const pool = accepted.length ? accepted : sweep.lines;
  const top = [...pool].sort((a, b) => b.valuePaise - a.valuePaise).slice(0, 4);
  const honest = top.map((l) => ({ skuCode: l.skuCode, qty: l.qty }));
  const inflated = honest.map((l, i) => (i === 0 ? { ...l, qty: l.qty * 2 + 5 } : l));
  return [
    {
      key: 'honest',
      label: 'Honest claim',
      blurb: 'The flood, photographed, on the register this shop kept.',
      photos: [
        { name: 'Flooded aisle', file: 'flood.jpg' },
        { name: 'Storeroom after the fire', file: 'fire.jpg' },
      ],
      damaged: honest,
    },
    {
      key: 'reused',
      label: 'Reused frame',
      blurb: 'The same lines, but the undamaged control frame is filed as loss evidence.',
      photos: [
        { name: 'Flooded aisle', file: 'flood.jpg' },
        { name: 'The same aisle, undamaged', file: 'control.jpg' },
      ],
      damaged: honest,
    },
    {
      key: 'unsupported',
      label: 'Line nothing explains',
      blurb: 'The honest frames, but one line is claimed at more than twice what the shelf held.',
      photos: [
        { name: 'Flooded aisle', file: 'flood.jpg' },
        { name: 'Storeroom after the fire', file: 'fire.jpg' },
      ],
      damaged: inflated,
    },
  ];
}

export function ClaimsClient({ signedIn }: { signedIn: boolean }) {
  const [state, setState] = useState<State>(signedIn ? 'loading' : 'anon');
  const [sweep, setSweep] = useState<Sweep | null>(null);
  const [picked, setPicked] = useState<Preset['key']>('honest');
  const [claim, setClaim] = useState<ClaimFile | null>(null);
  const [ledger, setLedger] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    // A visitor with no session has no claim to read, so nothing is asked for.
    // The page used to fetch first and log the refusal second, which put a 401
    // in the console of every anonymous visitor.
    if (!signedIn) return;
    let alive = true;
    fetch('/api/claims/build', { cache: 'no-store' })
      .then(async (r) => ({ status: r.status, body: (await r.json()) as { sweep?: Sweep; needs?: string | null; error?: string } }))
      .then(({ status, body }) => {
        if (!alive) return;
        if (status === 401) return setState('anon');
        if (status === 404) return setState('nosweep');
        if (status !== 200 || !body.sweep) {
          setNote(body.error ?? 'The sweep did not load.');
          return setState('error');
        }
        setSweep(body.sweep);
        setState(body.needs === 'policy' ? 'nopolicy' : 'ready');
      })
      .catch(() => alive && setState('error'));
    return () => {
      alive = false;
    };
  }, [signedIn]);

  const presets = useMemo(() => (sweep ? presetsFor(sweep) : []), [sweep]);

  const build = useCallback(
    async (key: Preset['key']) => {
      if (!sweep) return;
      const preset = presets.find((p) => p.key === key);
      if (!preset) return;
      setPicked(key);
      setBusy(true);
      setNote(null);
      try {
        const response = await fetch('/api/claims/build', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            sweepId: sweep.id,
            lossType: 'Flood',
            lossAt: new Date().toISOString(),
            photos: preset.photos,
            damaged: preset.damaged,
          }),
        });
        const body = (await response.json()) as { claim?: ClaimFile; ledger?: { note: string }; error?: string; needs?: string };
        if (response.status === 409 && body.needs === 'policy') {
          setState('nopolicy');
          return;
        }
        if (!response.ok || !body.claim) {
          setNote(body.error ?? 'The claim file did not build.');
          return;
        }
        setClaim(body.claim);
        setLedger(body.ledger?.note ?? null);
      } catch {
        setNote('The claim file did not build.');
      } finally {
        setBusy(false);
      }
    },
    [presets, sweep],
  );

  useEffect(() => {
    if (state !== 'ready' || !sweep || claim || busy) return;
    // ?preset= opens one of the three claims directly, so a capture of the caught
    // claim is the same claim every time rather than whatever was tapped first.
    const want = new URLSearchParams(window.location.search).get('preset');
    const key: Preset['key'] = want === 'reused' || want === 'unsupported' ? want : 'honest';
    void build(key);
  }, [build, busy, claim, state, sweep]);

  if (state === 'anon') {
    return (
      <main className={styles.wrap}>
        <p className={styles.eyebrow}>Claim</p>
        <h1 className={styles.title}>Sign in to file a claim.</h1>
        <p className={styles.lede}>
          A claim hangs off the sweep your shop kept, so it needs the shop. Sign in and the claim will be built on your
          latest sweep.
        </p>
        <Link className={styles.primary} href="/start">
          Sign in
        </Link>
      </main>
    );
  }

  if (state === 'nosweep') {
    return (
      <main className={styles.wrap}>
        <p className={styles.eyebrow}>Claim</p>
        <h1 className={styles.title}>A claim is built on a sweep.</h1>
        <p className={styles.lede}>
          Nothing here will quote a number it did not read off a shelf and keep. Read a shelf first, then come back and
          the claim will be built from that register.
        </p>
        <Link className={styles.primary} href="/sweep">
          Read a shelf
        </Link>
      </main>
    );
  }

  if (state === 'nopolicy') {
    return (
      <main className={styles.wrap}>
        <p className={styles.eyebrow}>Claim</p>
        <h1 className={styles.title}>This shop has no policy.</h1>
        <p className={styles.lede}>
          A claim is filed against cover, so without a policy every check would be measured against zero and the cap
          check would flag for the wrong reason. Add the policy first, then the claim will be built on the sweep you
          already kept.
        </p>
        <Link className={styles.primary} href="/start/setup">
          Add the policy
        </Link>
      </main>
    );
  }

  return (
    <main className={styles.wrap}>
      <header className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Claim</p>
          <h1 className={styles.title}>File a loss on this sweep</h1>
        </div>
        <Link className={styles.quiet} href="/app">
          Account
        </Link>
      </header>

      {sweep && (
        <p className={styles.basis}>
          Built on {sweep.label}, captured {day(sweep.capturedAt)}. Register {rupees(sweep.registerPaise)}, cover{' '}
          {rupees(sweep.coverPaise)}. {sweep.lines.length} lines kept, {sweep.hashes} frame
          {sweep.hashes === 1 ? '' : 's'} on the sweep.
        </p>
      )}

      <div className={styles.picks}>
        {presets.map((p) => (
          <button
            key={p.key}
            type="button"
            className={styles.pick}
            data-on={picked === p.key ? 'yes' : 'no'}
            onClick={() => void build(p.key)}
            disabled={busy}
          >
            <span className={styles.pickLabel}>{p.label}</span>
            <span className={styles.pickBlurb}>{p.blurb}</span>
          </button>
        ))}
      </div>

      {note && <p className={styles.error}>{note}</p>}
      {state === 'loading' && <p className={styles.basis}>Reading the sweep this shop kept.</p>}

      {claim && (
        <section className={styles.file}>
          <div className={styles.fileHead}>
            <p className={styles.claimNo}>{claim.claimNo}</p>
            <p className={styles.fileMeta}>
              {claim.lossType} · loss on {day(claim.lossAt)} · built from {claim.sweep.id}
            </p>
          </div>

          <div className={styles.verdict} data-route={claim.route}>
            <span className={styles.verdictBadge}>
              {claim.route === 'surveyor' ? 'Caught' : 'Clean'}
            </span>
            <ul className={styles.chips}>
              {claim.headline.flags.length > 0 ? (
                claim.headline.flags.map((flag) => <li key={flag}>{flagWords(flag)}</li>)
              ) : (
                <li>nothing flagged</li>
              )}
            </ul>
          </div>

          {claim.reasons.length > 0 ? (
            <ul className={styles.reasons}>
              {claim.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : null}

          <div className={styles.money}>
            <p className={styles.moneyValue}>{rupees(claim.claimPaise)}</p>
            <p className={styles.moneyLabel}>claimed, at cost, on the lines below</p>
          </div>

          <ul className={styles.frames}>
            {claim.evidence.map((p) => (
              <li key={p.file} className={styles.frame}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/claims/${p.file}`} alt={p.name} className={styles.frameImg} />
                <span className={styles.frameName}>{p.name}</span>
                <span className={styles.frameHash}>{p.sha256.slice(0, 16)}…</span>
              </li>
            ))}
          </ul>

          <table className={styles.lines}>
            <thead>
              <tr>
                <th>Line</th>
                <th>Read</th>
                <th>Claimed</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {claim.lines.map((l) => (
                <tr key={l.skuCode} data-flag={l.supported ? 'no' : 'yes'}>
                  <td>{l.skuName}</td>
                  <td>{l.qtyRead}</td>
                  <td>{l.qtyClaimed}</td>
                  <td>{rupees(l.valuePaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className={styles.sectionLabel}>The ten checks</p>
          <ul className={styles.checks}>
            {claim.checks.map((c) => (
              <li key={c.name} className={styles.check} data-result={c.result}>
                <span className={styles.checkResult}>{c.result}</span>
                <span className={styles.checkBody}>
                  <span className={styles.checkLabel}>{c.label}</span>
                  <span className={styles.checkReason}>{c.reason}</span>
                </span>
              </li>
            ))}
          </ul>

          <p className={styles.sectionLabel}>What the file says</p>
          <div className={styles.findings}>
            <p className={styles.finding} data-found={claim.reuse.found ? 'yes' : 'no'}>
              <b>{claim.reuse.found ? 'Frame reused' : 'Frames are new'}</b> {claim.reuse.reason}
            </p>
            <p className={styles.finding} data-found={claim.unexplained.found ? 'yes' : 'no'}>
              <b>{claim.unexplained.found ? 'Quantity not explained' : 'Quantities trace to the shelf'}</b>{' '}
              {claim.unexplained.reason}
            </p>
            {ledger && <p className={styles.ledger}>{ledger}</p>}
          </div>

          <div className={styles.action}>
            <p className={styles.route}>
              {claim.route === 'surveyor'
                ? 'Routed to a surveyor, with these reasons attached.'
                : 'Nothing flagged, so this one can be sealed and paid on the pack.'}
            </p>
            <button type="button" className={styles.primary} disabled>
              {claim.route === 'surveyor' ? 'Route to surveyor' : 'Seal pack'}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
