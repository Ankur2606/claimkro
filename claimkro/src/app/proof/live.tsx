'use client';

import { useState } from 'react';

type Row = {
  step: number;
  node: string;
  actor: string;
  decision: string;
  tool: string | null;
  input: string;
  output: string;
  reason: string;
  ms: number;
  tokens: number;
  blocked: boolean;
};

type LiveRun = {
  run_id: string;
  ms: number;
  provider: string;
  verdict: string;
  valuation: { registerValuePaise: number; bandLowPaise: number; bandHighPaise: number } | null;
  lines: { id: string; qty: number; rawText: string }[];
  judgments: { lineId: string; decision: string; reason: string }[];
  questions: { lineId: string; question: string }[];
  trace: Row[];
  usage: { inputTokens: number; outputTokens: number };
  error?: string;
};

const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString('en-IN')}`;

/**
 * The live run: one photograph, the vision model, the whole graph, and the trace
 * it produced. This is the thing a judge should press, because it is the only
 * view that cannot be pre-recorded.
 */
export function LiveRunButton({ enabled }: { enabled: boolean }) {
  const [state, setState] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [run, setRun] = useState<LiveRun | null>(null);
  const [message, setMessage] = useState('');

  async function go() {
    // a run needs the model, and the model needs a connection; say so on the
    // screen rather than letting the fetch fail into a browser error
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setState('error');
      setMessage('You are offline. The photograph stays on this phone, and the run needs a connection.');
      return;
    }
    setState('running');
    setMessage('');
    try {
      const res = await fetch('/api/harness/run', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ photo: 'storeroom', provider: 'model' }),
      });
      const data = (await res.json()) as LiveRun;
      if (!res.ok) {
        setState('error');
        setMessage(data.error ?? `the run failed with ${res.status}`);
        return;
      }
      setRun(data);
      setState('done');
    } catch (err) {
      setState('error');
      setMessage(
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'You are offline. The photograph stays on this phone, and the run needs a connection.'
          : err instanceof Error
            ? err.message
            : String(err),
      );
    }
  }

  return (
    <section className="live">
      <div className="live-head">
        <div>
          <h2>Run it now</h2>
          <p>
            One shelf photograph, the vision model, the whole graph: read the shelf, hold anything that reads like an
            instruction, place the lines on SKUs with tools, ask the owner what it cannot place, price the register.
            About twenty seconds.
          </p>
        </div>
        <button onClick={go} disabled={!enabled || state === 'running'}>
          {state === 'running' ? 'running…' : 'Run the harness on the storeroom capture'}
        </button>
      </div>

      {!enabled && (
        <p className="live-error" style={{ color: 'var(--p-tangerine)' }}>
          The live run needs a model key on this deployment, and a public endpoint holding one is a door anyone
          can walk through, so the key is not here. The stored run above is the same graph on the same
          photographs, read once and kept.
        </p>
      )}

      {state === 'error' && <p className="live-error">{message}</p>}

      {run && (
        <div className="live-out">
          <p className="live-summary">
            <strong>{run.verdict}</strong> · {run.provider} · {run.trace.length} steps · {(run.ms / 1000).toFixed(1)}s ·{' '}
            {run.usage.inputTokens + run.usage.outputTokens} tokens
            {run.valuation ? ` · register ${rupees(run.valuation.registerValuePaise)}` : ''}
          </p>
          <ol className="live-trace">
            {run.trace.map((row) => (
              <li key={row.step} className={row.blocked ? 'blocked' : ''}>
                <span className="t-node">{row.node}</span>
                <span className="t-actor">{row.actor}</span>
                <span className="t-decision">{row.decision}</span>
                {row.reason && <span className="t-reason">{row.reason}</span>}
                {row.output && <span className="t-output">{row.output}</span>}
              </li>
            ))}
          </ol>
          {run.questions.length > 0 && (
            <p className="live-questions">
              {run.questions.length} line{run.questions.length === 1 ? '' : 's'} held for the owner:{' '}
              {run.questions.map((q) => q.question).join(' ')}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
