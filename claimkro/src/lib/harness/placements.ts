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
import type { SemanticHint } from './semantic';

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
 * How much of a shortlist comes from meaning and how much from colour.
 *
 * Colour is the only signal that comes off the pixels, so it keeps a real share
 * even when the words are available. These weights order the candidates a line
 * is offered; they never move a line out of the band its colour put it in, with
 * one exception below.
 */
const MEANING_WEIGHT = 0.65;
const COLOUR_WEIGHT = 0.35;
/**
 * How far ahead the words have to put one item before they settle a colour tie.
 *
 * Measured on the cosine score the embedding returns, not on the fused number,
 * so the threshold means the same thing whatever the weights are set to. Two
 * items the pixels cannot separate stay a question unless the words are this
 * clearly on one side.
 */
export const MEANING_MARGIN = 0.05;

/** Colour fit and meaning, on one scale, for ordering candidates. */
function fused(distance: number, meaning: number): number {
  const colour = Math.max(0, 1 - distance / ASK_RGB);
  const said = Math.max(0, Math.min(1, (meaning + 1) / 2));
  return MEANING_WEIGHT * said + COLOUR_WEIGHT * colour;
}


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
  method: 'colour_pack' | 'colour' | 'ambiguous' | 'semantic' | 'no_match' | 'pack_mismatch';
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
 *
 * A semantic hint, when one is available, ranks the candidates a line is offered
 * and can settle a tie the pixels cannot. It never widens the bands: a line
 * further than the ask cut off from every item is still a question, and one
 * inside the accept cut off is still accepted on colour.
 */
export function matchPlacement(group: PlacementGroup, catalog: Sku[] = CATALOG, hint?: SemanticHint): PlacementMatch {
  const said = `${group.name} ${group.brand}`.trim().toLowerCase();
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
  // The reader's words, folded in as an order over the same catalogue the colour
  // was measured on. Nothing outside this set can be offered: a code the
  // catalogue does not hold has no colour to fuse and no cost to price it.
  const meaning = new Map<string, number>();
  if (hint) hint.codes.forEach((code, at) => meaning.set(code, hint.scores[at] ?? 0));
  const ordered = sameShape
    .map((sku) => ({ sku, d: colourDistance(group.colour, sku.labelRgb), sem: meaning.get(sku.code) ?? -1 }))
    .sort((a, b) => fused(b.d, b.sem) - fused(a.d, a.sem));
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
    // Which three are offered depends on what is known. With the reader's words
    // ranked against the catalogue the shortlist is the nearest by meaning, which
    // for "chai patti" is the four teas this shop stocks rather than whichever
    // pack happens to share the closest shade of red. Without them it stays the
    // nearest by colour, exactly as before.
    const nearest = (meaning.size ? ordered : scored.map((s) => ({ ...s, sem: 0 }))).slice(0, 3).map((s) => s.sku);
    return {
      sku: null,
      candidates: nearest,
      method: 'no_match',
      band: nearest.length ? 'ask' : 'reject',
      distance: Math.round(best.d),
      score: Math.min(confidence, 0.3),
      reason: meaning.size
        ? `${group.colour} ${group.pack} is ${Math.round(best.d)} from the nearest item this shop stocks, past the ${ASK_RGB} cut off, so the owner is asked which of the nearest items by meaning it is: ${nearest.map((s) => s.code).join(', ')}`
        : `${group.colour} ${group.pack} is ${Math.round(best.d)} from the nearest item this shop stocks, past the ${ASK_RGB} cut off, so the owner is asked which product it is`,
    };
  }

  const rivals = scored.slice(1).filter((s) => s.d <= ACCEPT_RGB && s.d - best.d <= AMBIGUITY_RGB);
  if (rivals.length) {
    const pool = [best, ...rivals].slice(0, 3);
    if (meaning.size && pool.length > 1) {
      // Colour cannot separate these two, and the reader's words can. This is the
      // one place meaning is allowed to settle a line rather than ask, and only
      // between items the pixels already cannot tell apart.
      const ranked = [...pool].sort((a, b) => (meaning.get(b.sku.code) ?? -1) - (meaning.get(a.sku.code) ?? -1));
      const lead = (meaning.get(ranked[0].sku.code) ?? -1) - (meaning.get(ranked[1].sku.code) ?? -1);
      const codes = ranked.map((p) => p.sku.code).join(' and ');
      if ((meaning.get(ranked[0].sku.code) ?? -1) >= 0 && lead >= MEANING_MARGIN) {
        return {
          sku: ranked[0].sku,
          candidates: ranked.map((p) => p.sku),
          method: 'semantic',
          band: 'accept',
          distance: Math.round(ranked[0].d),
          score: Math.round(Math.min(0.62, Math.max(confidence, 0.5)) * 100) / 100,
          reason: `colour fits ${codes} equally well, and "${said}" puts ${ranked[0].sku.code} ${lead.toFixed(2)} ahead of ${ranked[1].sku.code} on meaning`,
        };
      }
      return {
        sku: ranked[0].sku,
        candidates: ranked.map((p) => p.sku),
        method: 'ambiguous',
        band: 'ask',
        distance: Math.round(best.d),
        score: Math.round(Math.min(0.54, confidence) * 100) / 100,
        reason: `colour fits ${codes} equally well and the words do not separate them`,
      };
    }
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
  const band: Band = best.d <= ACCEPT_RGB ? 'accept' : 'ask';
  // A line in the ask band is offered the nearest by meaning beside the item the
  // colour picked, so the owner can answer with another product instead of only
  // confirming or dismissing this one. An accepted line is offered nothing: it is
  // already named.
  const candidates = band === 'accept' || !meaning.size
    ? [best.sku]
    : [...new Map([best.sku, ...ordered.slice(0, 3).map((o) => o.sku)].map((sku) => [sku.code, sku])).values()];
  return {
    sku: best.sku,
    candidates,
    method: exactShape ? 'colour_pack' : 'colour',
    band,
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
export function priceGroup(group: PlacementGroup, catalog: Sku[] = CATALOG, hint?: SemanticHint): PlacementMatch & { named: boolean } {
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
  return { ...matchPlacement(group, catalog, hint), named: false };
}
