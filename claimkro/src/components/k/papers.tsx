'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { rupees } from '@/lib/money';
import { correlate, dayLabel, type Loss, type LossType, type PapersState } from '@/lib/papers/correlate';
import { SETS } from '@/lib/papers/spec';
import { SAMPLE_LOSS } from '@/lib/papers/sample';

type Props = {
  initial: PapersState;
  registerPaise: number;
  coverPaise: number;
  forgiveness: number;
  shop: string;
  loadedAt: string;
};

const LOSSES: LossType[] = ['Fire', 'Flood', 'Burglary'];
const LOSS_DATE = SAMPLE_LOSS.date;

const CHIP: Record<string, string> = {
  present: 'In hand',
  missing: 'Missing',
  not_required: 'Not needed',
};

const READ_LABEL: Record<string, string> = {
  pdf: 'read as a PDF',
  table: 'read as a table',
  text: 'read as text',
  image: 'a photograph, no fields taken',
  none: 'nothing readable',
};

export function PapersBoard({ initial, registerPaise, coverPaise, forgiveness, shop }: Props) {
  const [papers, setPapers] = useState<PapersState>(initial);
  const [loss, setLoss] = useState<Loss>({ type: SAMPLE_LOSS.type, date: LOSS_DATE });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const c = useMemo(
    () => correlate({ papers, loss, appRegisterPaise: registerPaise, appCoverPaise: coverPaise, forgiveness }),
    [papers, loss, registerPaise, coverPaise, forgiveness],
  );

  async function send(paperId: string, file: File) {
    setBusy(paperId);
    setError(null);
    try {
      const body = new FormData();
      body.append('paper', paperId);
      body.append('file', file);
      const res = await fetch('/api/papers/extract', { method: 'POST', body });
      const json = (await res.json()) as {
        error?: string;
        file: string;
        at: string;
        read: PapersState[string]['read'];
        fields: Record<string, string>;
        rows: PapersState[string]['rows'];
        filledBy: 'reader' | 'sample';
      };
      if (!res.ok) throw new Error(json.error ?? 'Could not read that paper.');
      setPapers((prev) => ({
        ...prev,
        [paperId]: { id: paperId, file: json.file, at: json.at, read: json.read, fields: json.fields, rows: json.rows, filledBy: json.filledBy },
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that paper.');
    } finally {
      setBusy(null);
    }
  }

  async function addSampleFir() {
    setError(null);
    try {
      const res = await fetch('/papers/fir.pdf');
      const blob = await res.blob();
      await send('fir', new File([blob], 'fir.pdf', { type: 'application/pdf' }));
    } catch {
      setError('Could not load the sample FIR.');
    }
  }

  const proofMissing = loss.type !== 'Flood' && !papers.fir && !papers.fir_shop;

  return (
    <div className="pp-shell">
      <header className="pp-bar">
        <Link href="/demo" className="pp-word">ClaimKro</Link>
        <Link href="/demo" className="pp-link">The register</Link>
      </header>

      <p className="pp-label">The papers</p>
      <h1 className="pp-title">A claim is only as good as the papers behind it.</h1>
      <p className="pp-body">
        {c.present} of {c.required} papers in hand for {shop}.{' '}
        {c.missing === 0 ? 'Every paper a claim needs is here.' : `${c.missing} still missing.`}
      </p>

      <p className="pp-note">
        <b>Sample pack.</b> These papers were written for the demo, not taken from a real shop&rsquo;s claim. The
        agreement with the survey report is a check that our arithmetic closes to the same figure, not insurer validation.
      </p>

      <div className="pp-grid">
        <div className="pp-col">
      <section className="pp-card">
        <p className="pp-label">What the papers support</p>
        <p className="pp-big">{rupees(c.claim.netPaise)}</p>
        <p className="pp-body">{c.claim.verdict}</p>

        <ul className="pp-lines">
          <li>
            <span>Claimed, stock and fixtures less salvage</span>
            <b>{rupees(c.claim.claimedPaise)}</b>
          </li>
          <li>
            <span>Stock at risk {(c.claim.ratio * 100).toFixed(2)} percent covered</span>
            <b>{rupees(c.claim.atRiskPaise)}</b>
          </li>
          <li>
            <span>Average clause on the stock loss</span>
            <b className="gap">− {rupees(c.claim.averageDeductionPaise)}</b>
          </li>
          <li>
            <span>Fixtures, outside the clause</span>
            <b>+ {rupees(c.claim.fixturesPaise)}</b>
          </li>
          <li>
            <span>Policy deductible</span>
            <b className="gap">− {rupees(c.claim.deductiblePaise)}</b>
          </li>
          <li>
            <span>{c.claim.fromSurveyor ? 'Payable, as the surveyor recommends' : 'Payable'}</span>
            <b>{rupees(c.claim.netPaise)}</b>
          </li>
        </ul>
        <p className="pp-fine">
          Every figure is read out of the pack: the claim form states what was claimed, the stock statement states the stock at
          risk, the schedule states the cover and the deductible, and the surveyor&rsquo;s report states the clause working this
          screen has to agree with. <Link href="/demo/clause">How the average clause works</Link>
        </p>
      </section>

      {c.blockers.length > 0 && (
        <section className="pp-stop">
          <p className="pp-label">The claim cannot be filed yet</p>
          <ul className="pp-stops">
            {c.blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          {proofMissing && (
            <button type="button" className="pp-btn" onClick={addSampleFir} disabled={busy !== null}>
              {busy === 'fir' ? 'Reading the FIR' : `Add the ${loss.type === 'Fire' ? 'fire brigade report' : 'FIR'} and watch it clear`}
            </button>
          )}
        </section>
      )}

      <section className="pp-loss">
        <p className="pp-label">The loss this pack is for</p>
        <div className="pp-lossrow">
          {LOSSES.map((t) => (
            <button
              key={t}
              type="button"
              className={`pp-tab${loss.type === t ? ' on' : ''}`}
              aria-pressed={loss.type === t}
              onClick={() => setLoss({ type: t, date: LOSS_DATE })}
            >
              {t}
            </button>
          ))}
          <span className="pp-meta">{dayLabel(loss.date)}</span>
        </div>
        <p className="pp-fine">
          The official proof changes with the peril: a theft needs the police FIR, a fire needs the fire brigade report, and
          a flood needs neither.
        </p>
      </section>
        </div>

        <div className="pp-col">
      <p className="pp-label pp-gap-top">The checks</p>
      <ul className="pp-checks">
        {c.checks.map((k) => (
          <li key={k.key} className="pp-check">
            <span className={`pp-dot ${k.result.toLowerCase()}`} aria-hidden="true" />
            <div>
              <p className="pp-checkname">
                <span>{k.label}</span>
                <span className={`pp-tag ${k.result.toLowerCase()}`}>{k.result}</span>
              </p>
              <p className="pp-reason">{k.reason}</p>
            </div>
          </li>
        ))}
      </ul>
        </div>
      </div>

      {error && <p className="pp-error">{error}</p>}

      {SETS.map((set) => (
        <section key={set.key} className="pp-set">
          <p className="pp-label">{set.title}</p>
          <p className="pp-setline">{set.line}</p>
          <ul className="pp-rows">
            {c.bySet[set.key].map((line) => (
              <li key={line.id} className={`pp-row ${line.state}`}>
                <div className="pp-head">
                  <span className="pp-name">{line.name}</span>
                  <span className={`pp-chip ${line.state}`}>{CHIP[line.state]}</span>
                </div>
                <p className="pp-gloss">{line.gloss}</p>

                {line.detail.length > 0 && (
                  <p className="pp-detail">
                    {line.detail.map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </p>
                )}

                {line.state === 'missing' && <p className="pp-blocks">Missing this: {line.blocks}</p>}
                {line.state === 'not_required' && <p className="pp-why">{line.why}</p>}

                <div className="pp-actions">
                  <label className={`pp-add${busy === line.id ? ' busy' : ''}`}>
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv,.png,.jpg,.jpeg"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void send(line.id, f);
                        e.target.value = '';
                      }}
                      disabled={busy !== null}
                    />
                    {busy === line.id ? 'Reading' : line.state === 'present' ? 'Replace' : 'Add paper'}
                  </label>
                  {line.from && !line.from.includes('the app') && !line.from.includes(',') && (
                    <a className="pp-file" href={`/papers/${line.from}`} target="_blank" rel="noreferrer">
                      {line.from}
                    </a>
                  )}
                  {line.read && line.state === 'present' && <span className="pp-read">{READ_LABEL[line.read]}</span>}
                  {line.filledBy === 'sample' && <span className="pp-sample">sample value</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <details className="pp-open">
        <summary>
          <span>Every value the papers give</span>
          <span className="pp-count">{c.slots.length} fields</span>
        </summary>
        <ul className="pp-lines inside">
          {c.slots.map((s) => (
            <li key={s.key}>
              <span>
                {s.label}
                <em className="pp-from">{s.paper}</em>
              </span>
              <b>{s.value}</b>
            </li>
          ))}
        </ul>
      </details>

      <p className="pp-fine pp-foot">
        This screen opens on a sample pack for a Bhopal kirana shop: eighteen papers, written once and shipped with the demo.
        They are read at page load by the same reader an upload goes through, and the FIR is deliberately not loaded, so the
        gap is real until it is added. Any paper you drop in is read the same way; a photograph is kept as evidence and no
        field is invented from it.
      </p>
    </div>
  );
}
