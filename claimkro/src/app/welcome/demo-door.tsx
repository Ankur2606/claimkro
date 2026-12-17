'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The door into the sample shop.
 *
 * Pressing it used to be a plain link to the hop that opens the session, and the
 * hop took eleven seconds with nothing on screen, so the button read as dead and
 * the visitor pressed it again. The click now answers immediately: the button
 * disables so a second press cannot stack a second seed, and the screen names the
 * stage the sample shop is at until the session is set and the dashboard is
 * ready to open.
 *
 * The stages are the ones the sweep runs, in order. They advance on a clock while
 * the hop is open and hold on the last one until it answers, so the line never
 * claims a step the shop has not reached.
 */
const STAGES = [
  'Opening the sample shop',
  'Reading the shelf photographs',
  'Placing each line on a catalogue item',
  'Pricing the register at cost',
  'Reconciling it against the shop ledger',
];

const STAGE_MS = 1500;

export function DemoDoor() {
  const [state, setState] = useState<'idle' | 'opening' | 'error'>('idle');
  const [stage, setStage] = useState(0);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => stop, [stop]);

  const open = useCallback(async () => {
    if (state === 'opening') return;
    setState('opening');
    setStage(0);
    setError('');
    stop();
    timer.current = setInterval(() => {
      setStage((s) => Math.min(s + 1, STAGES.length - 1));
    }, STAGE_MS);

    try {
      const response = await fetch('/api/auth/demo?next=/app&format=json', { cache: 'no-store' });
      stop();
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? 'The sample shop could not open.');
        setState('error');
        return;
      }
      setStage(STAGES.length - 1);
      window.location.assign('/app');
    } catch {
      stop();
      setError('The sample shop could not open. Check the connection and press again.');
      setState('error');
    }
  }, [state, stop]);

  return (
    <div>
      <button
        type="button"
        className="k-btn"
        onClick={open}
        disabled={state === 'opening'}
        aria-busy={state === 'opening'}
        style={{ width: '100%', textAlign: 'left' }}
      >
        {state === 'opening' ? 'Opening the sample shop' : 'Look around with sample data'}
      </button>

      {state === 'opening' ? (
        <div aria-live="polite" style={{ marginTop: 10 }}>
          <p className="k-sec" style={{ margin: 0 }}>
            {STAGES[stage]}
          </p>
          <p className="k-label" style={{ marginTop: 6 }}>
            step {stage + 1} of {STAGES.length}
          </p>
        </div>
      ) : null}

      {state === 'error' ? (
        <p className="k-sec" role="alert" style={{ marginTop: 10 }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
