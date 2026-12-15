/**
 * The band: the cover he bought against the stock he holds, on a scale that
 * starts at zero so the hatched gap is a real share of the register.
 *
 * Monochrome. The two markers are told apart by weight, 2px against 1px, not by
 * hue, because this band ends up on paper in greyscale. The hatch is the deficit
 * and is the only colour in it.
 */
import { rupees } from '@/lib/money';
import styles from './band.module.css';

/** The band's own scale, so anything else that marks the gap can use the same
 *  two percentages instead of approximating them. */
export function bandScale(valuePaise: number, lowPaise: number, highPaise: number, statedPaise: number) {
  const max = Math.max(highPaise, valuePaise, statedPaise) * 1.06;
  return {
    cover: (statedPaise / max) * 100,
    stock: (valuePaise / max) * 100,
    low: (lowPaise / max) * 100,
    high: (highPaise / max) * 100,
  };
}

type Props = {
  valuePaise: number;
  lowPaise: number;
  highPaise: number;
  statedPaise: number;
  tone?: 'ink' | 'paper';
  compact?: boolean;
};

export function Band({ valuePaise, lowPaise, highPaise, statedPaise, tone = 'ink', compact = false }: Props) {
  const W = 1000;
  const axis = 40;
  const max = Math.max(highPaise, valuePaise, statedPaise) * 1.06;
  const x = (v: number) => (v / max) * W;
  const xCover = x(statedPaise);
  const xStock = x(valuePaise);
  const xLow = x(lowPaise);
  const xHigh = x(highPaise);

  const ink = tone === 'ink' ? 'var(--ink-text)' : 'var(--ink-0)';
  const rule = tone === 'ink' ? 'var(--ink-rule-strong)' : 'var(--rule-strong)';
  const deficit = tone === 'ink' ? 'var(--deficit)' : 'var(--deficit-paper)';

  return (
    <div className={`${styles.wrap} ${compact ? styles.compact : ''} ${tone === 'paper' ? styles.onPaper : ''}`}>
      <div className={styles.labels}>
        <div className={styles.label} style={{ left: `${(xCover / W) * 100}%` }} data-side="left">
          <span className={styles.k}>Cover you bought</span>
          <span className={styles.v}>{rupees(statedPaise)}</span>
        </div>
        <div className={styles.label} style={{ left: `${(xStock / W) * 100}%` }} data-side="right">
          <span className={styles.k}>Stock you hold</span>
          <span className={styles.v}>{rupees(valuePaise)}</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${compact ? 96 : 112}`} width="100%" height={compact ? 96 : 112} preserveAspectRatio="none" role="img" aria-label={`Cover ${rupees(statedPaise)} against a register value of ${rupees(valuePaise)}, a range of ${rupees(lowPaise)} to ${rupees(highPaise)}`}>
        <defs>
          <pattern id={`hatch-${tone}`} width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke={deficit} strokeWidth="1.4" opacity="0.55" />
          </pattern>
        </defs>

        {/* the gap, hatched, hanging under the axis */}
        <rect x={xCover} y={axis + 2} width={xStock - xCover} height={compact ? 18 : 30} fill={`url(#hatch-${tone})`} />

        {/* the axis, from zero */}
        <line x1={0} y1={axis} x2={W} y2={axis} stroke={rule} strokeWidth="1" vectorEffect="non-scaling-stroke" />

        {/* the range: a whisker with end caps */}
        <line x1={xLow} y1={axis} x2={xHigh} y2={axis} stroke={ink} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1={xLow} y1={axis - 6} x2={xLow} y2={axis + 6} stroke={ink} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1={xHigh} y1={axis - 6} x2={xHigh} y2={axis + 6} stroke={ink} strokeWidth="1" vectorEffect="non-scaling-stroke" />

        {/* the two markers: 1px cover, 2px stock, so weight carries the meaning */}
        <line x1={xCover} y1={axis - 18} x2={xCover} y2={axis} stroke={ink} strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <line x1={xStock} y1={axis - 22} x2={xStock} y2={axis} stroke={ink} strokeWidth="2" vectorEffect="non-scaling-stroke" />

        {/* the range, drawn as the bracket the app screen uses, so every tick on
            this axis belongs to something named */}
        <line x1={xLow} y1={axis + 46} x2={xHigh} y2={axis + 46} stroke={ink} strokeWidth="1" opacity="0.45" vectorEffect="non-scaling-stroke" />
        <line x1={xLow} y1={axis + 46} x2={xLow} y2={axis + 38} stroke={ink} strokeWidth="1" opacity="0.45" vectorEffect="non-scaling-stroke" />
        <line x1={xHigh} y1={axis + 46} x2={xHigh} y2={axis + 38} stroke={ink} strokeWidth="1" opacity="0.45" vectorEffect="non-scaling-stroke" />
      </svg>

      {/* the whisker's own ends, named, so no tick on this axis is unlabelled */}
      <p className={styles.rangeRow}>
        <span className={styles.rangeZero}>Rs 0</span>
        <span className={styles.rangeDot} aria-hidden="true">·</span>
        <span className={styles.rangeK}>Register range</span>
        <span className={styles.rangeV}>{rupees(lowPaise)}</span>
        <span className={styles.rangeDash} aria-hidden="true" />
        <span className={styles.rangeV}>{rupees(highPaise)}</span>
      </p>
    </div>
  );
}
