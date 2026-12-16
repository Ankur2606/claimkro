/**
 * The band below 600px: the same cover against the same register, drawn in real
 * pixels rather than in an SVG that gets squashed to fit. Every size here is a
 * number a phone can render, and the fill is the payload's own ratio.
 */
import { rupees } from '@/lib/money';

type Props = {
  valuePaise: number;
  lowPaise: number;
  highPaise: number;
  statedPaise: number;
  carriedPaise: number;
  deductionPaise: number;
};

export function BandSmall({ valuePaise, lowPaise, highPaise, statedPaise, carriedPaise, deductionPaise }: Props) {
  const coverPct = (statedPaise / valuePaise) * 100;
  const gapPct = 100 - coverPct;

  return (
    <section className="bandwrap">
      <div className="bv-head">
        <div className="bv-a">
          <span className="bv-lab">Cover you bought</span>
          <span className="bv-val">{rupees(statedPaise)}</span>
        </div>
        <div className="bv-b">
          <span className="bv-stamp">Under insured</span>
          <span className="bv-lab">Stock you hold</span>
          <span className="bv-val">{rupees(valuePaise)}</span>
        </div>
      </div>

      <div
        className="bv-bar"
        role="img"
        aria-label={`Cover ${rupees(statedPaise)} of a register of ${rupees(valuePaise)}, ${gapPct.toFixed(2)} percent not covered`}
        style={{ gridTemplateColumns: `${coverPct.toFixed(2)}% 1fr` }}
      >
        <span className="bv-fill" />
        <span className="bv-gap" />
      </div>

      <div className="bv-foot">
        <span className="bv-gapval">
          {rupees(carriedPaise)} not covered &middot; {gapPct.toFixed(2)}%
        </span>
      </div>
      <div className="bv-range">
        range {rupees(lowPaise)} to {rupees(highPaise)}
      </div>

      <p className="bandline">
        On a total loss he carries {rupees(carriedPaise)} himself. On a claim for the full register value,
        the average clause deduction is {rupees(deductionPaise)}.
      </p>
    </section>
  );
}
