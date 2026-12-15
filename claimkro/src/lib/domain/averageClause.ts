/**
 * Under-insurance maths, ported from the Python service so the Next build and
 * the live app agree to the paise.
 *
 * The policy states a sum insured. If the stock is worth more than that at the
 * time of loss, the insurer pays the insured fraction of the loss. The standard
 * shop product forgives a 15% band, so only the excess over the band comes out
 * of the merchant's pocket.
 */
export const FORGIVENESS = 0.15;

export type Underinsurance = {
  registerValuePaise: number;
  statedSumInsuredPaise: number;
  forgiveness: number;
  ratio: number;
  coveredShare: number;
  totalLossBornePaise: number;
  shortfallPaise: number;
  shortfallPct: number;
  verdict: string;
};

export function evaluate(
  registerValuePaise: number,
  statedSumInsuredPaise: number,
  forgiveness = FORGIVENESS,
): Underinsurance {
  if (registerValuePaise <= 0) throw new Error('register value must be positive');
  const ratio = statedSumInsuredPaise / registerValuePaise;
  let coveredShare = Math.min(1, ratio / (1 - forgiveness));
  coveredShare = Math.max(0, Math.min(1, coveredShare));
  const lossBorne = Math.round(registerValuePaise * (1 - coveredShare));
  const shortfall = Math.max(0, registerValuePaise - statedSumInsuredPaise);
  const pct = shortfall / registerValuePaise;
  let verdict: string;
  if (ratio >= 1 - forgiveness) verdict = 'inside the forgiveness band: a total loss is paid in full';
  else if (ratio >= 1) verdict = 'over-insured: no average-clause hit, premium wasted';
  else verdict = `under-insured by ${(pct * 100).toFixed(1)}% of stock value: the merchant carries the excess himself`;
  return {
    registerValuePaise,
    statedSumInsuredPaise,
    forgiveness,
    ratio: round4(ratio),
    coveredShare: round4(coveredShare),
    totalLossBornePaise: lossBorne,
    shortfallPaise: shortfall,
    shortfallPct: round4(pct),
    verdict,
  };
}

/** Raised cover basis: register high end plus 30% for price moves, up to the next Rs 10,000. */
export function proposeSumInsured(registerHighPaise: number, margin = 0.3): number {
  const target = Math.round(registerHighPaise * (1 + margin));
  const step = 1_000_000; // Rs 10,000 in paise
  return Math.ceil(target / step) * step;
}

function round4(x: number): number {
  return Math.round(x * 10000) / 10000;
}
