'use client';
/**
 * The register band: one hairline baseline, a whisker with end caps for the
 * range, the register marker, the stated cover marker, and the hatch across the
 * gap between them. The hatch spans the whole gap, so the graphic and the
 * sentence about what he carries on a total loss agree.
 */
import { rupees } from '@/lib/money';

type Props = {
  gapLabel?: string;
  lowPaise: number;
  highPaise: number;
  valuePaise: number;
  statedPaise: number;
  height?: number;
  labels?: boolean;
  variant?: 'paper' | 'night';
  progress?: number;
};

export function Band({ gapLabel, lowPaise, highPaise, valuePaise, statedPaise, height = 160, labels = true, variant = 'paper', progress = 1 }: Props) {
  const pad = 24;
  const width = 560;
  const min = Math.min(lowPaise, statedPaise) * 0.96;
  const max = Math.max(highPaise, valuePaise, statedPaise) * 1.02;
  const x = (v: number) => pad + ((v - min) / (max - min)) * (width - pad * 2);
  const baseY = height * 0.62;
  const ink = variant === 'paper' ? 'var(--ink-0)' : 'var(--night-ink-0)';
  const rule = variant === 'paper' ? 'var(--rule-strong)' : 'var(--night-rule-strong)';
  const cover = variant === 'paper' ? 'var(--cover)' : 'var(--cover-lit)';
  const gap = variant === 'paper' ? 'var(--gap)' : 'var(--gap-lit)';
  const labelInk = variant === 'paper' ? 'var(--ink-2)' : 'var(--night-ink-2)';

  const xLow = x(lowPaise);
  const xHigh = x(highPaise);
  const xValue = x(valuePaise);
  const xStated = x(statedPaise);
  const draw = Math.max(0, Math.min(1, progress));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-labelledby="bandTitle bandDesc">
      <title id="bandTitle">Register band</title>
      <desc id="bandDesc">
        {`Register value ${rupees(valuePaise)}, range ${rupees(lowPaise)} to ${rupees(highPaise)}, stated cover ${rupees(statedPaise)}.`}
      </desc>
      <defs>
        <pattern id="hatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="8" stroke={gap} strokeWidth="1.4" opacity="0.42" />
        </pattern>
      </defs>

      {/* the gap between the cover he bought and what the stock is worth */}
      <rect x={Math.min(xStated, xValue)} y={baseY - 26} width={Math.abs(xValue - xStated) * draw} height={52} fill="url(#hatch)" />
      {gapLabel && (
        <text x={(xStated + xValue) / 2} y={baseY - 34} textAnchor="middle" fontFamily="var(--mono)" fontSize="13" fill={gap}>
          {gapLabel}
        </text>
      )}

      {/* baseline */}
      <line x1={pad} y1={baseY} x2={width - pad} y2={baseY} stroke={rule} strokeWidth="1" />

      {/* whisker with end caps */}
      <line x1={xLow} y1={baseY} x2={xLow + (xHigh - xLow) * draw} y2={baseY} stroke={ink} strokeWidth="1" />
      <line x1={xLow} y1={baseY - 7} x2={xLow} y2={baseY + 7} stroke={ink} strokeWidth="1" />
      <line x1={xLow + (xHigh - xLow) * draw} y1={baseY - 7} x2={xLow + (xHigh - xLow) * draw} y2={baseY + 7} stroke={ink} strokeWidth="1" />

      {/* register marker */}
      <g opacity={draw}>
        <line x1={xValue} y1={baseY - 26} x2={xValue} y2={baseY + 14} stroke={ink} strokeWidth="2" />
        {labels && (
          <text x={xValue} y={baseY - 34} textAnchor="middle" fontFamily="var(--mono)" fontSize="13" letterSpacing=".06em" fill={labelInk}>
            REGISTER
          </text>
        )}
      </g>

      {/* cover marker */}
      <g opacity={draw}>
        <line x1={xStated} y1={baseY - 18} x2={xStated} y2={baseY + 14} stroke={cover} strokeWidth="2" />
        {labels && (
          <text x={xStated} y={baseY + 30} textAnchor="middle" fontFamily="var(--mono)" fontSize="13" letterSpacing=".06em" fill={cover}>
            STATED COVER
          </text>
        )}
      </g>
    </svg>
  );
}
