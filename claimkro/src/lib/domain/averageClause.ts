/**
 * Under-insurance maths, in one sentence a merchant can check.
 *
 * "If your cover is at least 85 percent of what is on the shelf, a total loss is
 * paid in full. Below that, the insurer pays the same fraction of the loss as
 * your cover is of your stock, and you carry the rest yourself."
 *
 * So a shop holding twelve thousand with eight thousand of cover is paid two
 * thirds of a total loss and carries the four thousand shortfall, which is the
 * gap the app prints on the same screen. The two numbers have to agree: an app
 * that says you are short by four thousand and then says you carry less than
 * that is telling two stories about one shelf.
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
  // At or above the band the policy pays in full, because the product waives the
  // average clause there. Below it the clause applies as it is written: the
  // insurer pays the covered fraction of the loss, never more than the cover.
  const coveredShare = ratio >= 1 - forgiveness ? 1 : Math.max(0, Math.min(1, ratio));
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

function round4(x: number): number {
  return Math.round(x * 10000) / 10000;
}
