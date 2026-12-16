/**
 * Line to SKU matching, ported from the Python service so the eval measures the
 * same decision.
 *
 * Two signals: the package colour the detector reported and the size class it
 * estimated from blob area. Colour decides; size only breaks a tie. Ambiguity is
 * judged on colour distance alone, so a near-twin pair is always flagged and
 * never silently picked. A text-reading provider can pass the printed brand and
 * settle it, which is the whole reason the model path exists.
 */
import { CATALOG, type Sku } from '@/lib/domain/catalog';

/** RGB distance inside which two SKUs are indistinguishable by colour. */
export const AMBIGUITY_RGB = 45;
/** A pixel group this far from every SKU is not a package we know. */
export const MAX_MATCH_RGB = 150;
const SIZE_BONUS = 0.03;

export type Match = {
  sku: Sku | null;
  method: 'text' | 'colour' | 'colour_ambiguous' | 'no_match';
  score: number;
  ambiguousWith: string[];
  reason: string;
};

function rgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function dist(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function matchLine(
  line: { labelRgb: string; sizeClass: 'S' | 'M' | 'L' | null; printed?: string },
  catalog: Sku[] = CATALOG,
): Match {
  const hint = line.printed?.trim().toLowerCase();
  if (hint && hint.length > 3) {
    const hit = catalog.find((sku) =>
      `${sku.brand} ${sku.name} ${sku.pack}`.toLowerCase().includes(hint) || hint.includes(sku.brand.toLowerCase()),
    );
    if (hit) return { sku: hit, method: 'text', score: 0.99, ambiguousWith: [], reason: `printed label names ${hit.brand}` };
  }

  const target = rgb(line.labelRgb);
  const scored = catalog
    .map((sku) => ({ d: dist(target, rgb(sku.labelRgb)), sku }))
    .sort((a, b) => a.d - b.d);
  const best = scored[0];
  if (best.d > MAX_MATCH_RGB) {
    return { sku: null, method: 'no_match', score: 0, ambiguousWith: [], reason: `colour ${line.labelRgb} is ${Math.round(best.d)} from every SKU` };
  }

  const rivals = scored.slice(1).filter((s) => s.d - best.d <= AMBIGUITY_RGB);
  if (rivals.length) {
    const pool = [best, ...rivals];
    // prefer the rival whose size class agrees with the blob area, then the closer colour
    pool.sort((a, b) => {
      if (line.sizeClass) {
        const sa = a.sku.sizeClass === line.sizeClass ? 0 : 1;
        const sb = b.sku.sizeClass === line.sizeClass ? 0 : 1;
        if (sa !== sb) return sa - sb;
      }
      return a.d - b.d;
    });
    const pick = pool[0];
    const others = pool.filter((p) => p.sku.code !== pick.sku.code).map((p) => p.sku.code);
    return {
      sku: pick.sku,
      method: 'colour_ambiguous',
      score: Math.round(Math.min(0.62, 1 - pick.d / 441) * 1000) / 1000,
      ambiguousWith: others,
      reason: `colour ${line.labelRgb} also fits ${others.join(', ')}`,
    };
  }

  let score = 1 - best.d / 441;
  if (line.sizeClass && best.sku.sizeClass === line.sizeClass) score += SIZE_BONUS;
  return {
    sku: best.sku,
    method: 'colour',
    score: Math.round(Math.min(score, 0.95) * 1000) / 1000,
    ambiguousWith: [],
    reason: `colour distance ${Math.round(best.d)}`,
  };
}
