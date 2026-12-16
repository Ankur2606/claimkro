/**
 * The reader places a pack. The catalogue names it.
 *
 * A label on a shop shelf is about sixty pixels wide at the size a phone frame
 * arrives in, so asking a model to read the brand is asking it to invent one. It
 * does not have to: the shop's own catalogue already says what this shop stocks,
 * in what pack and in what colour. So the reader reports what it can actually
 * see, a shape and a colour and where it stands, and the match against the
 * catalogue is what turns that into a product line.
 *
 * Two consequences of doing it this way, both of them the point:
 *
 * - Packs are grouped before they are matched, so six identical oil bottles on
 *   one shelf come back as one line of six, which is what a register says.
 * - Where two catalogue items could both be the thing in front of the reader,
 *   the line goes back to the owner as a question instead of being guessed. The
 *   confidence on a line is the match, never the model's opinion of itself.
 */
import { CATALOG, type Sku } from '@/lib/domain/catalog';

export type PackFamily = 'bag' | 'bottle' | 'pouch' | 'carton' | 'bar' | 'jar' | 'tin';

export const PACK_FAMILIES: PackFamily[] = ['bag', 'bottle', 'pouch', 'carton', 'bar', 'jar', 'tin'];

/** What each catalogue SKU actually is on a shelf. */
const PACK_BY_CODE: Record<string, PackFamily> = {
  'PARLEG-80': 'carton',
  'BRIT-GD': 'carton',
  'LAYS-52': 'pouch',
  'KURK-90': 'pouch',
  'MAGGI-70': 'pouch',
  'COKE-750': 'bottle',
  'THUMS-750': 'bottle',
  'PEPSI-750': 'bottle',
  'SPRITE-750': 'bottle',
  'AMUL-BTR': 'carton',
  'TATA-SLT': 'pouch',
  'AASH-ATTA': 'bag',
  'FORT-OIL': 'bottle',
  'TOOR-DAL': 'bag',
  'SUGAR-1K': 'bag',
  'REDLBL-500': 'carton',
  'COLG-200': 'carton',
  'LIFE-125': 'bar',
  'SURF-1K': 'pouch',
  'VIM-BAR': 'bar',
};

export function packOf(sku: Sku): PackFamily {
  const known = PACK_BY_CODE[sku.code];
  if (known) return known;
  if (sku.category === 'beverages') return 'bottle';
  if (sku.category === 'snacks') return 'pouch';
  if (sku.category === 'staples') return 'bag';
  if (sku.category === 'personal' || sku.category === 'home') return 'bar';
  return 'carton';
}

/** One thing the reader saw: a shape, a colour, and where it stands. */
export type Placement = { pack: PackFamily | 'unknown'; colour: string; row: number; pos: number; qty: number };

/** Identical packs standing together, counted once. */
export type PlacementGroup = { pack: PackFamily | 'unknown'; colour: string; qty: number; rows: number[]; spots: number };

/** Colours this close are the same pack, not two products. */
export const GROUP_RGB = 34;

export function rgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16) || 0, parseInt(hex.slice(3, 5), 16) || 0, parseInt(hex.slice(5, 7), 16) || 0];
}

export function colourDistance(a: string, b: string): number {
  const [x, y, z] = rgb(a);
  const [p, q, r] = rgb(b);
  return Math.hypot(x - p, y - q, z - r);
}

export function groupPlacements(list: Placement[]): PlacementGroup[] {
  const groups: PlacementGroup[] = [];
  for (const item of list) {
    if (!Number.isFinite(item.qty) || item.qty <= 0) continue;
    const same = groups.find(
      (g) => g.pack === item.pack && colourDistance(g.colour, item.colour) <= GROUP_RGB,
    );
    if (same) {
      same.qty += item.qty;
      same.spots += 1;
      if (item.row && !same.rows.includes(item.row)) same.rows.push(item.row);
      continue;
    }
    groups.push({ pack: item.pack, colour: item.colour, qty: item.qty, rows: item.row ? [item.row] : [], spots: 1 });
  }
  return groups;
}

/** Two SKUs this close in colour cannot be told apart from the pixels alone. */
export const AMBIGUITY_RGB = 45;
/** A group this far from every SKU is not something this shop stocks. */
export const MAX_MATCH_RGB = 150;
const PACK_BONUS = 0.05;

export type PlacementMatch = {
  sku: Sku | null;
  candidates: Sku[];
  method: 'colour_pack' | 'colour' | 'ambiguous' | 'no_match' | 'pack_mismatch';
  score: number;
  reason: string;
};

/**
 * Place one group on the shop's catalogue.
 *
 * Shape first: a bottle is never a biscuit. Then colour. Where a second item
 * fits just as well the line is ambiguous on purpose, and the caller asks.
 */
export function matchPlacement(group: PlacementGroup, catalog: Sku[] = CATALOG): PlacementMatch {
  const sameShape = group.pack === 'unknown' ? catalog : catalog.filter((sku) => packOf(sku) === group.pack);
  if (!sameShape.length) {
    return {
      sku: null,
      candidates: [],
      method: 'pack_mismatch',
      score: 0,
      reason: `the shop catalogue holds nothing in a ${group.pack}`,
    };
  }

  const scored = sameShape
    .map((sku) => ({ d: colourDistance(group.colour, sku.labelRgb), sku }))
    .sort((a, b) => a.d - b.d);
  const best = scored[0];
  if (best.d > MAX_MATCH_RGB) {
    return {
      sku: null,
      candidates: [],
      method: 'no_match',
      score: 0,
      reason: `${group.colour} ${group.pack} is ${Math.round(best.d)} from the nearest item this shop stocks`,
    };
  }

  const rivals = scored.slice(1).filter((s) => s.d - best.d <= AMBIGUITY_RGB);
  if (rivals.length) {
    const pool = [best, ...rivals].slice(0, 3);
    return {
      sku: pool[0].sku,
      candidates: pool.map((p) => p.sku),
      method: 'ambiguous',
      score: Math.round(Math.min(0.54, 1 - best.d / 441) * 100) / 100,
      reason: `${group.colour} ${group.pack} fits ${pool.map((p) => p.sku.code).join(' and ')} equally well`,
    };
  }

  const exactShape = group.pack !== 'unknown' && packOf(best.sku) === group.pack;
  const score = 1 - best.d / 441 + (exactShape ? PACK_BONUS : 0);
  return {
    sku: best.sku,
    candidates: [best.sku],
    method: exactShape ? 'colour_pack' : 'colour',
    score: Math.round(Math.min(score, 0.95) * 100) / 100,
    reason: `${group.pack} ${group.colour} is ${Math.round(best.d)} from ${best.sku.code}, the only ${group.pack} that close`,
  };
}
