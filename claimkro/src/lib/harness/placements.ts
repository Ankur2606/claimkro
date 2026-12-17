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

export type PackFamily = 'bag' | 'bottle' | 'pouch' | 'carton' | 'bar' | 'jar' | 'tin' | 'strip';

export const PACK_FAMILIES: PackFamily[] = ['bag', 'bottle', 'pouch', 'carton', 'bar', 'jar', 'tin', 'strip'];

export function packOf(sku: Sku): PackFamily {
  return sku.form;
}

/** One thing the reader saw: a shape, a colour, and where it stands. */
export type Placement = {
  /** What the reader called it, in its own words. Empty when it could not say. */
  name?: string;
  brand?: string;
  pack: PackFamily | 'unknown';
  colour: string;
  row: number;
  pos: number;
  qty: number;
};

/** Identical packs standing together, counted once. */
export type PlacementGroup = {
  name: string;
  brand: string;
  pack: PackFamily | 'unknown';
  colour: string;
  qty: number;
  rows: number[];
  spots: number;
};

/** Colours this close are the same pack, not two products. */
export const GROUP_RGB = 6;

export function rgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16) || 0, parseInt(hex.slice(3, 5), 16) || 0, parseInt(hex.slice(5, 7), 16) || 0];
}

export function colourDistance(a: string, b: string): number {
  const [x, y, z] = rgb(a);
  const [p, q, r] = rgb(b);
  return Math.hypot(x - p, y - q, z - r);
}

export function groupPlacements(list: Placement[], tolerance = GROUP_RGB): PlacementGroup[] {
  const groups: PlacementGroup[] = [];
  for (const item of list) {
    if (!Number.isFinite(item.qty) || item.qty <= 0) continue;
    const same = groups.find(
      (g) =>
        g.pack === item.pack &&
        colourDistance(g.colour, item.colour) <= tolerance &&
        // A name the reader gave is part of what makes two packs the same thing,
        // so a red carton of tea never merges with a red carton of biscuits.
        (!item.name || !g.name || g.name.toLowerCase() === item.name.toLowerCase()),
    );
    if (same) {
      same.qty += item.qty;
      same.spots += 1;
      if (item.row && !same.rows.includes(item.row)) same.rows.push(item.row);
      continue;
    }
    groups.push({
      name: item.name ?? '',
      brand: item.brand ?? '',
      pack: item.pack,
      colour: item.colour,
      qty: item.qty,
      rows: item.row ? [item.row] : [],
      spots: 1,
    });
  }
  return groups;
}

/**
 * Two SKUs whose colours are this close, with the group sitting between them,
 * cannot be told apart from the pixels alone. Distinct packs in this shop are
 * usually further apart than this; the ones that are not (a bag of rice and a
 * bag of sugar are nine apart) are the ones worth asking about.
 */
export const AMBIGUITY_RGB = 14;
/**
 * How close the colour has to be before a line is accepted without asking.
 *
 * A line 142 away from the nearest item is not that item, it is just the only
 * thing in a sparse catalogue, and naming it at 0.73 is the failure that reads
 * as an answer. Under 70 is accepted, 70 to 150 goes back as a question, and
 * beyond 150 this shop does not stock it.
 */
export const ACCEPT_RGB = 70;
export const ASK_RGB = 150;


/**
 * The words that mean the reader is looking at bulk rather than a retail pack.
 *
 * A sack of rice and a one kilo bag of rice are the same colour and the same
 * shape, so colour and shape can never tell them apart. Only the reader's own
 * words can, which is why a bulk line is considered when those words say sack,
 * bora, gunny, tin or drum, and is left out of the catalogue entirely when they
 * do not. Six rice bags then become six questions instead of one accepted line
 * at forty five times the price.
 */
const BULK_WORDS = ['sack', 'bora', 'bori', 'gunny', 'bore', 'tin', 'drum', 'katta'];

export function saysBulk(said: string): boolean {
  const words = said.toLowerCase();
  return BULK_WORDS.some((w) => words.includes(w));
}

/** The catalogue a group may be priced against: bulk only when the words asked for it. */
export function eligible(said: string, catalog: Sku[] = CATALOG): Sku[] {
  const bulk = saysBulk(said);
  return bulk ? catalog : catalog.filter((sku) => !sku.bulk);
}

export type Band = 'accept' | 'ask' | 'reject';

export type PlacementMatch = {
  sku: Sku | null;
  candidates: Sku[];
  method: 'colour_pack' | 'colour' | 'ambiguous' | 'no_match' | 'pack_mismatch';
  band: Band;
  distance: number;
  score: number;
  reason: string;
  /** True when the reader's own words placed the line, false when shape and colour did. */
  named?: boolean;
};

/**
 * Place one group on the shop's catalogue.
 *
 * Shape first: a bottle is never a biscuit. Then colour. Where a second item
 * fits just as well the line is ambiguous on purpose, and the caller asks.
 */
export function matchPlacement(group: PlacementGroup, catalog: Sku[] = CATALOG): PlacementMatch {
  const allowed = eligible(`${group.name} ${group.brand}`, catalog);
  const sameShape = group.pack === 'unknown' ? allowed : allowed.filter((sku) => packOf(sku) === group.pack);
  if (!sameShape.length) {
    return {
      sku: null,
      candidates: [],
      method: 'pack_mismatch',
      band: 'reject',
      distance: Infinity,
      score: 0,
      reason: `the shop catalogue holds nothing in a ${group.pack}`,
    };
  }

  const scored = sameShape
    .map((sku) => ({ d: colourDistance(group.colour, sku.labelRgb), sku }))
    .sort((a, b) => a.d - b.d);
  const best = scored[0];
  // The confidence a line carries is how close the colour is, on a scale where
  // the ask boundary is half and a perfect match is one.
  const confidence = Math.round(Math.max(0.05, 1 - best.d / (ASK_RGB * 2)) * 100) / 100;

  if (best.d > ASK_RGB) {
    // Nothing in the catalogue is close enough to name this from the pixels. That
    // is not the same as "the shop does not stock it": a close-up of four jars,
    // read under a shop's own lights, sits further than 150 from every jar in a
    // short catalogue and still is a jar the shop bought. So the nearest items in
    // the same pack family go back to the owner as a question, and a frame the
    // reader could not place still gives them something to answer. Silently
    // excluding every group left a sweep with no lines and no way to correct it.
    const nearest = scored.slice(0, 3).map((s) => s.sku);
    return {
      sku: null,
      candidates: nearest,
      method: 'no_match',
      band: nearest.length ? 'ask' : 'reject',
      distance: Math.round(best.d),
      score: Math.min(confidence, 0.3),
      reason: `${group.colour} ${group.pack} is ${Math.round(best.d)} from the nearest item this shop stocks, past the ${ASK_RGB} cut off, so the owner is asked which product it is`,
    };
  }

  const rivals = scored.slice(1).filter((s) => s.d <= ACCEPT_RGB && s.d - best.d <= AMBIGUITY_RGB);
  if (rivals.length) {
    const pool = [best, ...rivals].slice(0, 3);
    return {
      sku: pool[0].sku,
      candidates: pool.map((p) => p.sku),
      method: 'ambiguous',
      band: 'ask',
      distance: Math.round(best.d),
      score: Math.round(Math.min(0.54, confidence) * 100) / 100,
      reason: `${group.colour} ${group.pack} fits ${pool.map((p) => p.sku.code).join(' and ')} equally well`,
    };
  }

  const exactShape = group.pack !== 'unknown' && packOf(best.sku) === group.pack;
  return {
    sku: best.sku,
    candidates: [best.sku],
    method: exactShape ? 'colour_pack' : 'colour',
    band: best.d <= ACCEPT_RGB ? 'accept' : 'ask',
    distance: Math.round(best.d),
    score: confidence,
    reason: `${group.pack} ${group.colour} is ${Math.round(best.d)} from ${best.sku.code}, the only ${group.pack} that close`,
  };
}

/**
 * Price a group the shop's catalogue can name.
 *
 * The reader's own words are tried first, because a name it could read beats
 * every colour measurement: "parle-g" settles a yellow packet in one step. Only
 * when the words do not land does shape and colour get a turn, and when neither
 * lands the line is unpriced, which is a question for the merchant rather than a
 * guess. A line the catalogue cannot price is never given a number.
 */
export function priceGroup(group: PlacementGroup, catalog: Sku[] = CATALOG): PlacementMatch & { named: boolean } {
  const said = `${group.name} ${group.brand}`.toLowerCase().trim();
  if (said.length > 2) {
    const hits = eligible(said, catalog)
      .map((sku) => ({ sku, key: sku.matchKeys.reduce((best, k) => (said.includes(k) && k.length > best ? k.length : best), 0) }))
      .filter((h) => h.key > 0)
      .sort((a, b) => b.key - a.key);
    if (hits.length) {
      const best = hits[0];
      const rivals = hits.filter((h) => h.key === best.key && h.sku.code !== best.sku.code).map((h) => h.sku);
      return {
        sku: best.sku,
        candidates: [best.sku, ...rivals],
        method: 'colour_pack',
        band: rivals.length ? 'ask' : 'accept',
        distance: 0,
        score: rivals.length ? 0.54 : 0.95,
        named: true,
        reason: rivals.length
          ? `"${said}" could be ${[best.sku, ...rivals].map((s) => s.code).join(' or ')}`
          : `"${said}" names ${best.sku.code}`,
      };
    }
  }
  return { ...matchPlacement(group, catalog), named: false };
}
