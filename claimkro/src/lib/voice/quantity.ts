/**
 * Hinglish quantity and unit parser.
 *
 * Written from scratch for ClaimKro. It turns what a shopkeeper actually says
 * into a number and a unit: "do kilo", "aadha kilo", "dedh sau packet",
 * "sava bori". It returns null rather than guessing, because a wrong quantity
 * on a stock register is a wrong claim later.
 */

export type Parsed = { qty: number; unit: string; raw: string } | null;

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, one: 1, do: 2, two: 2, dau: 2, teen: 3, three: 3, tin: 3,
  char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5,
  chhe: 6, che: 6, chah: 6, six: 6, saat: 7, sat: 7, seven: 7,
  aath: 8, ath: 8, eight: 8, nau: 9, no: 9, nine: 9, das: 10, dus: 10, ten: 10,
  bees: 20, bis: 20, twenty: 20, pachas: 50, pachaas: 50, fifty: 50,
  sau: 100, hundred: 100, so: 100,
};

const FRACTIONS: Record<string, number> = {
  aadha: 0.5, adha: 0.5, ardha: 0.5, half: 0.5, paav: 0.25, pao: 0.25,
  quarter: 0.25, sawa: 1.25, sava: 1.25, savaa: 1.25,
  dedh: 1.5, dedha: 1.5, dhai: 2.5, dhaai: 2.5, pauna: 0.75, teenchauthai: 0.75,
};

const UNITS: Record<string, string> = {
  kilo: 'kg', kilos: 'kg', kg: 'kg', kilogram: 'kg',
  gram: 'g', grams: 'g', gm: 'g',
  packet: 'packet', packets: 'packet', pkt: 'packet', pack: 'packet',
  bori: 'bag', boriyan: 'bag', bora: 'bag', bag: 'bag', bags: 'bag',
  carton: 'carton', cartons: 'carton', case: 'carton', peti: 'carton',
  bottle: 'bottle', bottles: 'bottle', botal: 'bottle',
  piece: 'pcs', pieces: 'pcs', pcs: 'pcs', nag: 'pcs', adad: 'pcs',
  dozen: 'dozen', darjan: 'dozen', darzan: 'dozen',
  litre: 'l', liter: 'l', litr: 'l',
};

const UNIT_MULTIPLIER: Record<string, number> = { dozen: 12 };

function tokens(text: string): string[] {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s.]/gu, ' ').split(/\s+/).filter(Boolean);
}

export function parseQuantity(input: string): Parsed {
  const t = tokens(input);
  if (t.length === 0) return null;

  let unit: string | null = null;
  let unitIdx = -1;
  for (let i = 0; i < t.length; i += 1) {
    const u = UNITS[t[i]];
    if (u) { unit = u; unitIdx = i; break; }
  }
  if (!unit) return null;

  let value: number | null = null;
  for (let i = 0; i < t.length; i += 1) {
    if (i === unitIdx) continue;
    const w = t[i];
    if (FRACTIONS[w] !== undefined) { value = FRACTIONS[w]; break; }
    if (NUMBER_WORDS[w] !== undefined) { value = NUMBER_WORDS[w]; break; }
    const n = Number(w.replace(',', '.'));
    if (Number.isFinite(n) && /\d/.test(w)) { value = n; break; }
  }
  if (value === null) return null;

  const after = t[unitIdx + 1];
  if (value < 10 && after && NUMBER_WORDS[after] === 100) value *= 100;

  const qty = value * (UNIT_MULTIPLIER[unit] ?? 1);
  if (!Number.isFinite(qty) || qty <= 0) return null;
  return { qty: Math.round(qty * 100) / 100, unit, raw: input.trim() };
}

/** The confirm gate: a spoken number never commits on its own. */
export function isConfirmation(utterance: string): boolean {
  const t = tokens(utterance);
  const no = ['nahi', 'nahin', 'no', 'galat', 'wrong', 'cancel', 'ruko', 'ruk'];
  const yes = ['haan', 'han', 'ha', 'yes', 'yah', 'theek', 'thik', 'sahi', 'ok', 'okay', 'bilkul', 'confirm'];
  if (t.some((w) => no.includes(w))) return false;
  return t.some((w) => yes.includes(w));
}

export function readBack(p: Parsed, label: string): string | null {
  if (!p) return null;
  return `${label}: ${p.qty} ${p.unit}. Haan bolne par hi save hoga.`;
}
