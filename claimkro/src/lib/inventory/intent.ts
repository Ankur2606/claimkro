/**
 * What the shopkeeper said, read as one movement.
 *
 * The transcript arrives romanised, so the words for in and out and the numbers
 * are the ones a shop actually uses in Hindi and English mixed together. A line
 * that names no product is not guessed at: the caller gets the candidates and
 * the person picks, because a movement on the wrong product is worse than none.
 */

export type Intent = {
  direction: 'in' | 'out' | null;
  qty: number | null;
  itemId: string | null;
  candidates: { id: string; name: string }[];
  matched: string | null;
};

const COUNTS: Record<string, number> = {
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4,
  panch: 5, paanch: 5, five: 5, che: 6, chhe: 6, six: 6, cheh: 7, saat: 7, seven: 7,
  aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10, bees: 20, twenty: 20,
};

// Stems, not spellings. A transliterated take writes the same word three ways
// (kharida, khareeda, kharid), so the stem decides and the ending is ignored.
const IN_WORDS = /\b(kharid\w*|khareed\w*|aaya|aaye|aayaa|mila|mile|received|bought|buy|purchase\w*|stock in|add\w*|in)\b/;
const OUT_WORDS = /\b(bech\w*|bik\w*|sold|sell|sale|nikal\w*|nikla|nikle|gaya|gaye|diya|issued|stock out|remove\w*|out)\b/;

function readQty(text: string): number | null {
  const digits = text.match(/\d{1,5}/);
  if (digits) {
    const n = Number(digits[0]);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  for (const word of text.toLowerCase().split(/[^a-z]+/)) {
    if (COUNTS[word]) return COUNTS[word];
  }
  return null;
}

export function readIntent(transcript: string, items: { id: string; name: string }[]): Intent {
  const text = transcript.toLowerCase();
  const out = OUT_WORDS.test(text);
  const into = IN_WORDS.test(text);
  const direction = out && !into ? 'out' : into && !out ? 'in' : out && into ? (text.search(OUT_WORDS) < text.search(IN_WORDS) ? 'out' : 'in') : null;
  const qty = readQty(text);
  const words = text.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  const scored = items
    .map((item) => {
      const tokens = item.name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length > 2 && !/^\d+$/.test(t));
      const hits = tokens.filter((t) => words.includes(t)).length;
      return { item, score: tokens.length ? hits / tokens.length : 0, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  const matched = best && best.score >= 0.5 ? best.item : null;
  return {
    direction,
    qty,
    itemId: matched ? matched.id : null,
    matched: matched ? matched.name : null,
    candidates: scored.slice(0, 4).map((x) => ({ id: x.item.id, name: x.item.name })),
  };
}
