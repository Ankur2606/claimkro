'use client';
import { useState } from 'react';
import s from './product.module.css';

/**
 * The sweep trace as a timeline a person can read.
 *
 * Each server event becomes one row: what happened, in which round, by which
 * provider and model, and what it decided. A critic row is not a paragraph: the
 * items it disagreed with become a list, and any item where the two readers
 * still disagree opens a sheet with both readings side by side, because the
 * machine does not pick one of two readings on the owner's behalf.
 *
 * The status colour lives in the dot only. As small text the same colours fail
 * contrast on the dark ground, so the words stay in the body ink.
 */
export type TraceEvent = { id: string; frameId: string | null; stage: string; outcome: string; detail: string; createdAt: string };
export type FrameName = { id: string; name: string };

type Disagreement = { item: string; reason: string };

type Step = {
  id: string;
  stage: string;
  outcome: string;
  frame: string | null;
  frameId: string | null;
  round: number | null;
  provider: string | null;
  model: string | null;
  detail: string;
  disagreements: Disagreement[];
  checked: number | null;
  total: number | null;
  cached: boolean;
};

const STAGE_STATUS: Record<string, 'success' | 'warning' | 'failure' | 'skipped' | 'cached'> = {
  failed: 'failure',
  skipped: 'skipped',
};

function parse(event: TraceEvent, frameName: (id: string | null) => string | null): Step {
  const detail = event.detail || '';
  const roundMatch = detail.match(/round (\d+)/i);
  // "round 2 · Google Gemini gemini-2.5-flash · ..." - provider then model id.
  const head = detail.match(/round \d+ · ([^·]+?) ([A-Za-z0-9._\/-]+) · /);
  const checked = detail.match(/checked (\d+) uncertain of (\d+)/i);
  const disagreed = detail.match(/Disagreed: (.*)$/i);
  const disagreements: Disagreement[] = disagreed
    ? disagreed[1].split(' · ').map((chunk) => {
        const m = chunk.match(/^(\d+)\.\s*([^:]+):\s*(.+)$/);
        return m ? { item: `${m[1]}. ${m[2].trim()}`, reason: m[3].trim() } : { item: '', reason: chunk.trim() };
      }).filter((d) => d.reason)
    : [];
  // The row's own pill names the round and the line below names the provider and
  // model, so the copy of both at the front of the sentence is a leak of the
  // server's internal label. Keep the sentence after it.
  const shown = detail
    .replace(/^sha:[a-f0-9]{64} · /i, '')
    .replace(head ? /^round \d+ · [^·]+ · /i : /^round \d+ · /i, '');
  const status = event.outcome === 'failed' ? 'failure' : event.outcome === 'active' ? 'warning' : detail.includes('cached answer stands') ? 'cached' : 'success';
  return {
    id: event.id,
    stage: event.stage,
    outcome: status,
    frame: frameName(event.frameId),
    frameId: event.frameId,
    round: roundMatch ? Number(roundMatch[1]) : null,
    provider: head ? head[1].trim() : null,
    model: head ? head[2].trim() : null,
    detail: shown,
    disagreements,
    checked: checked ? Number(checked[1]) : null,
    total: checked ? Number(checked[2]) : null,
    cached: detail.includes('cached answer stands'),
  };
}

export function stepsFromEvents(events: TraceEvent[], frames: FrameName[]): Step[] {
  const byId = new Map(frames.map((f) => [f.id, f.name]));
  return events
    .filter((e) => e.outcome !== 'active')
    .map((e) => parse(e, (id) => (id ? byId.get(id) ?? null : null)));
}

export function TraceTimeline({ events, frames, sweepId, emptyAction }: { events: TraceEvent[]; frames: FrameName[]; sweepId: string; emptyAction?: React.ReactNode }) {
  const steps = stepsFromEvents(events, frames);
  const [sheet, setSheet] = useState<{ step: Step; reading: Disagreement } | null>(null);
  const [decided, setDecided] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  async function decide(choice: 'reader' | 'critic') {
    if (!sheet) return;
    const key = `${sheet.step.id}:${sheet.reading.item}`;
    setError('');
    try {
      const res = await fetch(`/api/product/sweeps/${sweepId}/decide`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ frameId: sheet.step.frameId, item: sheet.reading.item, choice, note: sheet.reading.reason }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message || 'The decision could not be recorded.');
      }
      setDecided((d) => ({ ...d, [key]: choice }));
      setSheet(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!steps.length) return <>{emptyAction}</>;

  return <>
    <ol className={s.traceList} aria-live="polite">
      {steps.map((step) => <li key={step.id} className={s.traceRow} data-status={step.outcome}>
        <span className={s.traceDot} aria-hidden="true" />
        <div className={s.traceBody}>
          <div className={s.traceHead}>
            <b>{step.stage}</b>
            {step.frame && <span className={s.traceMeta}>· {step.frame}</span>}
            {step.round !== null && <span className={s.roundTag}>{step.round === 1 ? 'First read' : 'Second opinion'}</span>}
            {step.cached && <span className={s.roundTag} data-tone="cached">Cached</span>}
          </div>
          {step.provider && <p className={s.traceMeta}>{step.provider} · {step.model}</p>}
          {step.checked !== null
            ? <p className={s.traceMeta}>Checked {step.checked} of {step.total} items it judged uncertain.</p>
            : !step.disagreements.length && <p className={s.traceDetail}>{step.detail}</p>}
          {!!step.disagreements.length && <ul className={s.disagreeList}>
            {step.disagreements.map((d, i) => {
              const key = `${step.id}:${d.item}`;
              return <li key={`${d.item}-${i}`}>
                <span className={s.disagreeItem}>{d.item}</span>
                <span className={s.disagreeReason}>{d.reason}</span>
                {decided[key]
                  ? <span className={s.decidedTag}>{decided[key] === 'reader' ? 'Kept the reader' : 'Took the critic'}</span>
                  : <button type="button" className={s.checkBtn} onClick={() => setSheet({ step, reading: d })}>Check this item</button>}
              </li>;
            })}
          </ul>}
        </div>
      </li>)}
    </ol>
    {sheet && <div className={s.sheetScrim} role="dialog" aria-modal="true" aria-label="Two readings">
      <div className={s.sheet}>
        <div className={s.sheetHead}>
          <div><p className={s.eyebrow}>Two readings</p><h3>{sheet.reading.item || sheet.step.stage}</h3></div>
          <button type="button" className={s.sheetClose} onClick={() => setSheet(null)} aria-label="Close">×</button>
        </div>
        <div className={s.sheetGrid}>
          <section className={s.sheetCard}>
            <p className={s.sheetLabel}>The reader said</p>
            <p className={s.sheetValue}>{sheet.reading.item || 'see the frame'}</p>
            <p className={s.sheetMeta}>{sheet.step.provider} · {sheet.step.model}</p>
          </section>
          <section className={s.sheetCard}>
            <p className={s.sheetLabel}>The critic said</p>
            <p className={s.sheetValue}>{sheet.reading.reason}</p>
            <p className={s.sheetMeta}>Gemini critic · round {sheet.step.round ?? 2}</p>
          </section>
        </div>
        <p className={s.sheetNote}>Both readings are kept. Choosing one records the decision on the trace; nothing is rewritten silently.</p>
        {error && <p className={s.notice}>{error}</p>}
        <div className={s.sheetActions}>
          <button type="button" className={s.primary} onClick={() => void decide('reader')}>Keep the reader&rsquo;s reading</button>
          <button type="button" className={s.outline} onClick={() => void decide('critic')}>Take the critic&rsquo;s reading</button>
        </div>
      </div>
    </div>}
  </>;
}
