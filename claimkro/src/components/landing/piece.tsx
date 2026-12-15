'use client';
/**
 * The scroll piece. The register screen's own geometry, animated along one
 * progress value inside the paper card. No library: one rAF loop, transforms and
 * opacity only, every state an absolute function of progress so scrolling back
 * renders correctly.
 *
 * The handover is inside state 5: the page ground is one fixed layer whose
 * colour is a function of progress, and the card's margins close so the card
 * becomes the page. HANDOVER_ANCHOR moves the turn to the proof section if the
 * number should land on the dark ground instead.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { COPY } from '@/lib/copy';
import { rupees } from '@/lib/money';
import styles from './piece.module.css';

export const HANDOVER_ANCHOR: 'number' | 'proof' = 'number';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, from: number, to: number) => clamp((p - from) / (to - from));

type Props = {
  lines: { sku: string | null; qty: number; confidence: number; review: boolean; shelf: string; value_rupees: number }[];
  reconciliation: { sku: string; shelf: number; expected: number; variance: number; verdict: string }[];
  valuePaise: number;
  lowPaise: number;
  highPaise: number;
  statedPaise: number;
  carriedPaise: number;
  shortfallPct: number;
  checks: { name: string; result: string }[];
  proof: { recall_pct: number; sku_precision_pct: number; variance_median_pct: number; abstain_pct: number };
  trace: { seq: number; decision: string }[];
};

const NIGHT = [0x0c, 0x12, 0x0e];
const MID = [0x3a, 0x40, 0x38];
const PAPER = [0xfb, 0xfa, 0xf7];
const mix = (a: number[], b: number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

export function groundAt(p: number): string {
  const anchor = HANDOVER_ANCHOR === 'number' ? 0 : 0.16;
  const from = 0.58 + anchor;
  const mid = 0.62 + anchor;
  const to = 0.66 + anchor;
  if (p <= from) return mix(NIGHT, NIGHT, 0);
  if (p <= mid) return mix(NIGHT, MID, (p - from) / (mid - from));
  if (p <= to) return mix(MID, PAPER, (p - mid) / (to - mid));
  return mix(PAPER, PAPER, 0);
}

export function Piece(p: Props) {
  const section = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    let idle = 0;
    const read = () => {
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const p = total > 0 ? clamp(-rect.top / total) : 0;
      setProgress(p);
      document.documentElement.style.setProperty('--ground', groundAt(p));
    };
    const onScroll = () => {
      window.clearTimeout(idle);
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; read(); });
      idle = window.setTimeout(read, 200);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.clearTimeout(idle);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const stateIndex = useMemo(() => {
    const bounds = [0, 0.1, 0.22, 0.34, 0.46, 0.58, 0.72, 0.86, 1.01];
    for (let i = 0; i < 8; i += 1) if (progress >= bounds[i] && progress < bounds[i + 1]) return i;
    return 7;
  }, [progress]);

  // card margins close across the handover window
  const handover = seg(progress, HANDOVER_ANCHOR === 'number' ? 0.58 : 0.74, HANDOVER_ANCHOR === 'number' ? 0.66 : 0.82);
  const cardInset = reduced ? 0 : 48 * (1 - handover);

  const rows = p.reconciliation.slice(0, 12);
  const checks = p.checks;

  return (
    <section ref={section} className={styles.wrap} id="how" aria-label="How the register is built">
      <div className={styles.sticky}>
        <div className={styles.card} style={{ margin: `${cardInset}px`, borderRadius: 4 * (1 - handover), borderColor: `rgba(70,80,74,${1 - handover})` }}>
          <div className={styles.canvas}>
            {/* state 0 to 2: the sweep */}
            <div className={styles.frames} style={{ opacity: 1 - seg(progress, 0.42, 0.5) }}>
              {['Storeroom', 'Counter', 'Back shelf'].map((name, i) => {
                const landed = seg(progress, 0.1 + i * 0.12, 0.18 + i * 0.12);
                return (
                  <div key={name} className={styles.frame}>
                    <div className={styles.tick} style={{ background: landed > 0.9 ? 'var(--cover)' : 'transparent', borderColor: landed > 0.9 ? 'var(--cover)' : 'var(--rule-strong)' }} />
                    <div className={styles.frameBox} style={{ opacity: landed }}>
                      {Array.from({ length: 6 }).map((_, k) => (
                        <span key={k} className={styles.pack} style={{ opacity: seg(progress, 0.12 + i * 0.12 + k * 0.01, 0.18 + i * 0.12 + k * 0.01) }} />
                      ))}
                    </div>
                    <span className={styles.frameLabel}>{name}</span>
                  </div>
                );
              })}
            </div>

            {/* state 2 to 4: the table */}
            <div className={styles.table} style={{ opacity: seg(progress, 0.24, 0.3) * (1 - seg(progress, 0.44, 0.5)) }}>
              {rows.map((r, i) => {
                const enter = seg(progress, 0.24 + i * 0.006, 0.3 + i * 0.006);
                const chip = seg(progress, 0.36 + i * 0.004, 0.42 + i * 0.004);
                return (
                  <div key={r.sku} className={styles.row} style={{ opacity: enter, transform: `translateY(${(1 - enter) * 6}px)` }}>
                    <span className={styles.rowSku}>{r.sku}</span>
                    <span className={styles.rowBar}><span style={{ width: `${Math.min(100, (r.shelf / Math.max(1, r.expected)) * 100)}%` }} /></span>
                    <span className={styles.rowQty}>{r.shelf} / {r.expected}</span>
                    <span className={styles.chipCell} style={{ opacity: chip }}>
                      <em className={r.verdict === 'shortfall' ? styles.chipGap : r.verdict === 'unrecorded' ? styles.chipAsk : styles.chipPass}>
                        {r.verdict}
                      </em>
                    </span>
                  </div>
                );
              })}
            </div>

            {/* state 4 to 5: the number and the band */}
            <div className={styles.numberBlock} style={{ opacity: seg(progress, 0.46, 0.52) }}>
              <p className={styles.bigValue}>{rupees(p.valuePaise)}</p>
              <p className={styles.rangeLine}>range {rupees(p.lowPaise)} to {rupees(p.highPaise)}</p>
              <div className={styles.bandWrap}>
                <svg viewBox="0 0 600 140" width="100%" height="140" role="img" aria-label={`Register ${rupees(p.valuePaise)}, cover ${rupees(p.statedPaise)}`}>
                  <defs>
                    <pattern id="pieceHatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                      <line x1="0" y1="0" x2="0" y2="8" stroke="var(--gap)" strokeWidth="1" opacity="0.2" />
                    </pattern>
                  </defs>
                  {(() => {
                    const min = Math.min(p.lowPaise, p.statedPaise) * 0.96;
                    const max = Math.max(p.highPaise, p.valuePaise) * 1.02;
                    const x = (v: number) => 24 + ((v - min) / (max - min)) * 552;
                    const drawW = seg(progress, 0.46, 0.58);
                    const coverDrop = seg(progress, 0.58, 0.64);
                    const hatch = seg(progress, 0.58, 0.7);
                    return (
                      <>
                        <rect x={x(p.statedPaise)} y={64} width={Math.abs(x(p.valuePaise) - x(p.statedPaise)) * hatch} height={40} fill="url(#pieceHatch)" />
                        <line x1={24} y1={86} x2={576} y2={86} stroke="var(--rule-strong)" strokeWidth="1" />
                        <line x1={x(p.lowPaise)} y1={86} x2={x(p.lowPaise) + (x(p.highPaise) - x(p.lowPaise)) * drawW} y2={86} stroke="var(--ink-0)" strokeWidth="1" />
                        <line x1={x(p.lowPaise)} y1={79} x2={x(p.lowPaise)} y2={93} stroke="var(--ink-0)" strokeWidth="1" />
                        <line x1={x(p.lowPaise) + (x(p.highPaise) - x(p.lowPaise)) * drawW} y1={79} x2={x(p.lowPaise) + (x(p.highPaise) - x(p.lowPaise)) * drawW} y2={93} stroke="var(--ink-0)" strokeWidth="1" />
                        <line x1={x(p.valuePaise)} y1={52} x2={x(p.valuePaise)} y2={98} stroke="var(--ink-0)" strokeWidth="1.5" opacity={seg(progress, 0.48, 0.54)} />
                        <line x1={x(p.statedPaise)} y1={86 - 26 * coverDrop} x2={x(p.statedPaise)} y2={98} stroke="var(--cover)" strokeWidth="1.5" opacity={coverDrop} />
                      </>
                    );
                  })()}
                </svg>
              </div>
              <div className={styles.figures} style={{ opacity: seg(progress, 0.66, 0.72) }}>
                <span className={styles.figGap}>{p.shortfallPct}% short of the register</span>
                <span className={styles.figGap}>{rupees(p.carriedPaise)} carried on a total loss</span>
              </div>
              <p className={styles.seam} style={{ opacity: seg(progress, 0.7, 0.72) }}>{COPY.seam}</p>
            </div>

            {/* state 6: the claim */}
            <div className={styles.claim} style={{ opacity: seg(progress, 0.74, 0.8) }}>
              <div className={styles.lossTile} aria-hidden="true">
                <span>LOSS PHOTO</span>
              </div>
              <div className={styles.manifest}>
                {checks.map((c, i) => {
                  const on = seg(progress, 0.76 + i * 0.006, 0.8 + i * 0.006);
                  return (
                    <div key={c.name} className={styles.checkRow} style={{ opacity: on }}>
                      <span>{c.name.replace(/_/g, ' ')}</span>
                      <em className={c.result === 'FLAG' ? styles.chipGap : c.result === 'SAMPLE' ? styles.chipAsk : styles.chipPass}>{c.result}</em>
                    </div>
                  );
                })}
                <div className={styles.seal} style={{ opacity: seg(progress, 0.82, 0.86) }}>
                  <span>EVIDENCE PACK · SEALED</span>
                </div>
              </div>
            </div>

            {/* state 7: the proof */}
            <div className={styles.proofBlock} style={{ opacity: seg(progress, 0.88, 0.94) }}>
              <div className={styles.proof4}>
                <div><div className={styles.pk}>LINE ITEM RECALL</div><div className={styles.pv}>{p.proof.recall_pct}%</div></div>
                <div><div className={styles.pk}>SKU PRECISION</div><div className={styles.pv}>{p.proof.sku_precision_pct}%</div></div>
                <div><div className={styles.pk}>MEDIAN RUPEE VARIANCE</div><div className={styles.pv}>{p.proof.variance_median_pct}%</div></div>
                <div><div className={styles.pk}>ABSTAIN RATE</div><div className={styles.pv}>{p.proof.abstain_pct}%</div></div>
              </div>
              <div className={styles.trace}>
                {p.trace.slice(-6).map((t) => (
                  <div key={t.seq} className={styles.traceRow}>
                    <span>{String(t.seq).padStart(2, '0')}</span>
                    <span>{t.decision}</span>
                  </div>
                ))}
              </div>
            </div>

            <p className={styles.caption} aria-live="polite">{COPY.piece.captions[stateIndex]}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
