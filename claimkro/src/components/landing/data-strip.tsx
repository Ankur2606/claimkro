'use client';
/**
 * The data strip. Every figure comes from /api/demo-run, which is the app's own
 * run. If the fetch fails the strip keeps the last known values and their time
 * and says STALE; it never shows zeros or dashes.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { COPY } from '@/lib/copy';
import { rupees } from '@/lib/money';
import type { DemoRun } from '@/lib/demo/run';

const CACHE_KEY = 'claimkro.demoRun.v1';

type Cell = { key: string; label: string; value: string; sub?: string; gap?: boolean; derivation: string[] };

export function DataStrip({ initial }: { initial: DemoRun }) {
  const [run, setRun] = useState<DemoRun>(initial);
  const [stale, setStale] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/demo-run', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((next: DemoRun) => {
        if (cancelled) return;
        setRun(next);
        setStale(false);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(next));
        } catch {
          /* storage blocked: the live payload still rendered */
        }
      })
      .catch(() => {
        if (cancelled) return;
        try {
          const cached = localStorage.getItem(CACHE_KEY);
          if (cached) {
            setRun(JSON.parse(cached) as DemoRun);
            setStale(true);
          }
        } catch {
          /* no cache: keep the server-rendered payload from the same run */
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cells: Cell[] = useMemo(() => [
    {
      key: 'value', label: COPY.strip.labels.value, value: rupees(run.register.value_paise),
      derivation: [
        `${run.sweep.lines} lines detected across ${run.sweep.captures} shelf photos`,
        `${run.sweep.priced} lines priced, ${run.sweep.held} held for the owner`,
        'each line at the unit cost the merchant actually paid',
      ],
    },
    {
      key: 'range', label: COPY.strip.labels.range,
      value: rupees(run.register.band_low_paise),
      sub: `to ${rupees(run.register.band_high_paise)}`,
      derivation: ['the low end assumes every unsure line was over-counted', 'the high end allows the same lines to be under-counted', 'built line by line from detection confidence'],
    },
    { key: 'stated', label: COPY.strip.labels.stated, value: rupees(run.cover.stated_paise), derivation: ['read from the policy schedule', 'never prefilled from the register'] },
    { key: 'shortfall', label: COPY.strip.labels.shortfall, value: `${run.cover.shortfall_pct}%`, gap: true, derivation: ['(register value − stated cover) ÷ register value', 'the share of the stock he carries on a total loss'] },
    {
      key: 'carried', label: COPY.strip.labels.carried, value: rupees(run.cover.carried_paise), gap: true,
      derivation: [
        'on a total loss the sum insured is the ceiling',
        'so the payout is the cover and he carries the rest',
        `average clause deduction on a full value claim: ${rupees(run.cover.average_clause_deduction_paise)}`,
      ],
    },
    { key: 'lines', label: COPY.strip.labels.lines, value: String(run.sweep.lines), derivation: ['one package drawn is one carton', 'three photos, one sweep'] },
    { key: 'checks', label: COPY.strip.labels.checks, value: `${run.checks.flagged} of ${run.checks.total}`, derivation: ['three of ten carry no third party source and say SAMPLE', 'a flag routes the claim to a surveyor'] },
  ], [run]);

  return (
    <div className="strip" ref={ref}>
      <div className="cells">
        {cells.map((c, i) => (
          <div key={c.key} className={`cell cell-${c.key}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ position: 'relative' }}>
            <div className="k" style={{ color: hover === i ? 'var(--night-ink-0)' : undefined }}>{c.label}</div>
            <div className={`v mono${c.gap ? ' gap' : ''}`}>
              {c.value}
              {c.sub && <span className="sub">{" "}{c.sub}</span>}
            </div>
            {hover === i && (
              <div
                role="tooltip"
                style={{
                  position: 'absolute', top: 'calc(100% - 8px)', left: 24, zIndex: 6, minWidth: 260, maxWidth: 340,
                  background: 'var(--night-1)', border: '1px solid var(--night-rule)', borderRadius: 3,
                  padding: '12px 14px', fontFamily: 'var(--mono)', fontSize: 11, lineHeight: '17px',
                  color: 'var(--night-ink-1)',
                }}
              >
                {c.derivation.map((line) => <div key={line}>{line}</div>)}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="asof">
        <span>
          As of {run.run_at.replace('T', ' ').slice(0, 16)} IST · {COPY.strip.asof}
          {stale && <span className="chip">{COPY.strip.stale}</span>}
        </span>
        <a href="/demo">{COPY.strip.link}</a>
      </div>
    </div>
  );
}
