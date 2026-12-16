/**
 * The band's own scale, kept here because the fold draws its hatch from the same
 * two percentages rather than approximating them. The band itself is drawn in
 * band-small.tsx.
 */
import { rupees } from '@/lib/money';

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

