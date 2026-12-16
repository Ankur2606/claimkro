/**
 * The register value, computed in one place.
 *
 * The read route and the answer route both have to turn a set of accepted lines
 * into the number the merchant sees, so the band and the underinsurance maths
 * live here rather than in either route. A second copy would drift, and the two
 * screens would disagree about the same shelf.
 */
import { evaluate } from '@/lib/domain/averageClause';

export const BAND = 0.03;
export const FLOOR = 0.55;

export type Policy = { sumInsured: number; forgiveness: number } | null;

export type Valuation = {
  registerValuePaise: number;
  bandLowPaise: number;
  bandHighPaise: number;
  statedSumInsuredPaise: number;
  shortfallPct: number | null;
  totalLossBornePaise: number | null;
  proposedSumInsuredPaise: number;
  basis: string;
};

export const READ_BASIS = 'accepted lines only, at cost, from the offline detector on this frame';
export const ANSWER_BASIS = 'accepted lines only, at cost, recomputed from the catalog after the owner answered';

export function valueRegister(registerPaise: number, policy: Policy, basis = READ_BASIS): Valuation | null {
  if (!Number.isFinite(registerPaise) || registerPaise <= 0) return null;
  const stated = policy?.sumInsured ?? 0;
  const under = stated > 0 ? evaluate(registerPaise, stated, policy?.forgiveness ?? 0.15) : null;
  return {
    registerValuePaise: registerPaise,
    bandLowPaise: Math.round(registerPaise * (1 - BAND)),
    bandHighPaise: Math.round(registerPaise * (1 + BAND)),
    statedSumInsuredPaise: stated,
    shortfallPct: under ? Math.round(under.shortfallPct * 10000) / 100 : null,
    totalLossBornePaise: under ? under.totalLossBornePaise : null,
    proposedSumInsuredPaise: Math.round(registerPaise * (1 + BAND)),
    basis,
  };
}
