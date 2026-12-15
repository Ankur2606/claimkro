/**
 * Hinglish quantity parsing for ClaimKro.
 *
 * The number, multiplier, fraction, prefix and unit tables and the quantity
 * expression reader are ported from piyush-mk/Awaaz (backend/services/quantity.py,
 * commit 09c04ea9). They are hard won and tested, so we took them rather than
 * rewrite them. See /NOTICE for the full provenance. The public API here, the
 * confirm gate and the read-back wording are ours.
 *
 * A wrong quantity on a stock register becomes a wrong claim, so this parser
 * returns null rather than guessing.
 */

export type QtyKind = 'weight' | 'volume' | 'count' | 'amount' | 'bare';
export type Parsed = { qty: number; kind: QtyKind; unit: string | null; raw: string } | null;

// ---- vocabulary (ported) -------------------------------------------------
const NUM_ROMAN = `
ek 1|do 2|teen 3|tin 3|chaar 4|char 4|paanch 5|panch 5|paach 5|chhe 6|chhah 6|chah 6|chhey 6|
saat 7|sat 7|aath 8|aat 8|nau 9|das 10|gyarah 11|barah 12|terah 13|chaudah 14|pandrah 15|
solah 16|satrah 17|atharah 18|unnis 19|bees 20|ikkis 21|baais 22|baees 22|teis 23|chaubis 24|
pachchis 25|pachis 25|pacchis 25|chhabbis 26|sattais 27|atthais 28|unatis 29|tees 30|ikatis 31|
battis 32|taintis 33|chautis 34|paintis 35|chhattis 36|saintis 37|adtis 38|untalis 39|chalis 40|
iktalis 41|bayalis 42|taintalis 43|chavalis 44|paintalis 45|chhiyalis 46|saintalis 47|
adtalis 48|unchas 49|pachas 50|pachaas 50|ikyavan 51|bavan 52|tirpan 53|chauvan 54|
pachpan 55|chhappan 56|sattavan 57|atthavan 58|unsath 59|iksath 61|baasath 62|tirsath 63|
chaunsath 64|painsath 65|chhiyasath 66|sadsath 67|adsath 68|unhattar 69|sattar 70|
ikhattar 71|bahattar 72|tihattar 73|chauhattar 74|pachhattar 75|chhihattar 76|satattar 77|
athattar 78|unasi 79|assi 80|ikyasi 81|bayasi 82|tirasi 83|chaurasi 84|pachasi 85|
chhiyasi 86|sattasi 87|atthasi 88|navasi 89|nabbe 90|ikyanve 91|banve 92|tiranve 93|
chauranve 94|pachanve 95|chhiyanve 96|sattanve 97|atthanve 98|ninyanve 99|
dus 10|daas 10|taas 10|gyaarah 11|gyara 11|baarah 12|baara 12|tera 13|pandra 15|sola 16|satra 17|athara 18|
athaarah 18|unnees 19|ikkees 21|chaubees 24|chovis 24|pachees 25|pachchees 25|chaalees 40|
one 1|two 2|three 3|four 4|five 5|six 6|seven 7|eight 8|nine 9|ten 10|eleven 11|twelve 12|
fifteen 15|twenty 20|thirty 30|forty 40|fifty 50|sixty 60|seventy 70|eighty 80|ninety 90
`;

const NUM_DEVA = `
वन 1|टू 2|थ्री 3|फोर 4|फाइव 5|सिक्स 6|सेवन 7|एट 8|नाइन 9|टेन 10|
दास 10|टास 10|तेरा 13|सोला 16|
एक 1|दो 2|डू 2|दू 2|तीन 3|चार 4|पांच 5|पाँच 5|छह 6|छः 6|छे 6|सात 7|आठ 8|नौ 9|दस 10|ग्यारह 11|बारह 12|
तेरह 13|चौदह 14|पंद्रह 15|पन्द्रह 15|सोलह 16|सत्रह 17|अठारह 18|उन्नीस 19|बीस 20|इक्कीस 21|
बाईस 22|तेईस 23|चौबीस 24|पच्चीस 25|छब्बीस 26|सत्ताईस 27|अट्ठाईस 28|उनतीस 29|तीस 30|
इकतीस 31|बत्तीस 32|तैंतीस 33|चौंतीस 34|पैंतीस 35|छत्तीस 36|सैंतीस 37|अड़तीस 38|उनतालीस 39|
चालीस 40|इकतालीस 41|बयालीस 42|तैंतालीस 43|चौवालीस 44|पैंतालीस 45|छियालीस 46|सैंतालीस 47|
अड़तालीस 48|उनचास 49|पचास 50|इक्यावन 51|बावन 52|तिरपन 53|चौवन 54|पचपन 55|छप्पन 56|
सत्तावन 57|अट्ठावन 58|उनसठ 59|साठ 60|इकसठ 61|बासठ 62|तिरसठ 63|चौंसठ 64|पैंसठ 65|
छियासठ 66|सड़सठ 67|अड़सठ 68|उनहत्तर 69|सत्तर 70|इकहत्तर 71|बहत्तर 72|तिहत्तर 73|चौहत्तर 74|
पचहत्तर 75|छिहत्तर 76|सतहत्तर 77|अठहत्तर 78|उनासी 79|अस्सी 80|इक्यासी 81|बयासी 82|तिरासी 83|
चौरासी 84|पचासी 85|छियासी 86|सत्तासी 87|अट्ठासी 88|नवासी 89|नब्बे 90|इक्यानवे 91|बानवे 92|
तिरानवे 93|चौरानवे 94|पंचानवे 95|छियानवे 96|सत्तानवे 97|अट्ठानवे 98|निन्यानवे 99
`;

function table(raw: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of raw.replace(/\n/g, '').split('|')) {
    const p = part.trim();
    if (!p) continue;
    const idx = p.lastIndexOf(' ');
    if (idx < 0) continue;
    out[p.slice(0, idx).trim()] = Number(p.slice(idx + 1));
  }
  return out;
}

export const NUMBER_WORDS: Record<string, number> = { ...table(NUM_ROMAN), ...table(NUM_DEVA) };
export const MULTIPLIERS: Record<string, number> = {
  sau: 100, सौ: 100, सो: 100, hazaar: 1000, hazar: 1000, हज़ार: 1000, हजार: 1000,
  hundred: 100, thousand: 1000,
};
export const FRACTIONS: Record<string, number> = {
  aadha: 0.5, adha: 0.5, aadhi: 0.5, aadhaa: 0.5, half: 0.5, आधा: 0.5, आधी: 0.5,
  paav: 0.25, pav: 0.25, पाव: 0.25, quarter: 0.25,
  dedh: 1.5, 'डेढ़': 1.5, 'डेढ': 1.5, dhai: 2.5, dhaai: 2.5, 'ढाई': 2.5,
  paun: 0.75, pauna: 0.75, पौन: 0.75, पौना: 0.75,
};
export const PREFIXES: Record<string, number> = {
  sava: 0.25, savaa: 0.25, सवा: 0.25, paune: -0.25, पौने: -0.25, saadhe: 0.5, sadhe: 0.5, 'साढ़े': 0.5, 'साढे': 0.5,
};

export const UNITS: Record<string, [QtyKind, number]> = {};
function units(kind: QtyKind, factor: number, words: string) {
  for (const w of words.split(/\s+/).filter(Boolean)) UNITS[w] = [kind, factor];
}
units('weight', 0.001, 'gram grams gm gms g gramm ग्राम');
units('weight', 1, 'kilo kilos kg kgs kilogram kilograms किलो किलोग्राम');
units('volume', 1, 'litre liter litres liters ltr lt l लीटर');
units('volume', 0.001, 'ml millilitre milliliter मिली');
units('count', 12, 'dozen darjan dozan दर्जन');
units('count', 1,
  'packet packets pack packs pkt pkts pc pcs piece pieces nag bag bags bottle bottles botal ' +
  'dabba dabbe box tin jar sachet carton cartons bori boriyan peti पैकेट बैग बोतल डब्बा नग पीस');

const RUPEE_WORDS = new Set(['rupaye', 'rupay', 'rupee', 'rupees', 'rupiya', 'rupiye', 'rupya', 'rs',
  'रुपये', 'रुपए', 'रुपया', 'रूपये', 'रुपय']);
const CONNECTORS = new Set(['ka', 'ki', 'ke', 'ko', 'का', 'की', 'के', 'को']);
const VERB_DE = new Set(['de', 'dena', 'dijiye', 'दे', 'देना', 'दीजिए']);
const STOP_WORDS = new Set([
  'aur', 'and', 'or', 'bhi', 'bhaiya', 'bhai', 'bhaiyya', 'uncle', 'aunty', 'sir', 'didi',
  'mujhe', 'humko', 'hume', 'hamko', 'chahiye', 'chahie', 'chahiyen', 'dena', 'dijiye',
  'dijie', 'diji', 'karo', 'kijiye', 'please', 'plz', 'wala', 'wali', 'wale', 'sirf', 'bas',
  'total', 'kitna', 'hua', 'hai', 'of', 'the', 'a', 'an', 'also', 'mein', 'me', 'se', 'wo',
  'woh', 'ye', 'yeh', 'jara', 'zara', 'thoda', 'aap', 'dukan', 'ji', 'jee', 'lena', 'lo',
  'de', 'dedo', 'denge', 'hoga', 'chaiye', 'भैया', 'भाई', 'और', 'भी', 'चाहिए', 'दीजिए', 'दे', 'देना',
  'मुझे', 'में', 'से', 'जी', 'बस', 'है',
]);

type Tok =
  | { kind: 'num'; val: number; raw: string }
  | { kind: 'mult'; val: number; raw: string }
  | { kind: 'frac'; val: number; raw: string }
  | { kind: 'pre'; val: number; raw: string }
  | { kind: 'unit'; val: [QtyKind, number]; raw: string }
  | { kind: 'numunit'; val: [number, [QtyKind, number]]; raw: string }
  | { kind: 'numrupee'; val: number; raw: string }
  | { kind: 'rupee'; raw: string }
  | { kind: 'stop'; raw: string }
  | { kind: 'unk'; raw: string };

const DIGIT = /^(\d+(?:\.\d+)?)([a-z\u0900-\u097F]+)?$/;

function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s.]/gu, ' ').split(/\s+/).filter(Boolean);
}

function classify(word: string): Tok {
  if (word in NUMBER_WORDS) return { kind: 'num', val: NUMBER_WORDS[word], raw: word };
  if (word in MULTIPLIERS) return { kind: 'mult', val: MULTIPLIERS[word], raw: word };
  if (word in FRACTIONS) return { kind: 'frac', val: FRACTIONS[word], raw: word };
  if (word in PREFIXES) return { kind: 'pre', val: PREFIXES[word], raw: word };
  if (word in UNITS) return { kind: 'unit', val: UNITS[word], raw: word };
  if (RUPEE_WORDS.has(word)) return { kind: 'rupee', raw: word };
  if (STOP_WORDS.has(word) || CONNECTORS.has(word)) return { kind: 'stop', raw: word };
  const m = DIGIT.exec(word);
  if (m) {
    const unit = m[2];
    if (!unit) return { kind: 'num', val: Number(m[1]), raw: word };
    if (unit in UNITS) return { kind: 'numunit', val: [Number(m[1]), UNITS[unit]], raw: word };
    if (RUPEE_WORDS.has(unit)) return { kind: 'numrupee', val: Number(m[1]), raw: word };
  }
  return { kind: 'unk', raw: word };
}

function toks(text: string): Tok[] {
  const words = tokenize(text);
  return words.map((w, i) => {
    // "de do" is give, not two
    if ((w === 'do' || w === 'दो') && i > 0 && VERB_DE.has(words[i - 1])) return { kind: 'stop', raw: w };
    return classify(w);
  });
}

/** Read one quantity expression starting at i. Returns base units (kg / l / pieces). */
function readQty(t: Tok[], i: number): { qty: number; kind: QtyKind; unit: string | null; raw: string; next: number } | null {
  const n = t.length;
  const first = t[i];
  let j = i;
  let value: number | null = null;
  let unitFromToken: [QtyKind, number] | null = null;

  if (first.kind === 'numunit') {
    value = first.val[0];
    unitFromToken = first.val[1];
    j += 1;
  } else if (first.kind === 'numrupee') {
    return { qty: first.val, kind: 'amount', unit: null, raw: first.raw, next: i + 1 };
  } else if (first.kind === 'pre') {
    j += 1;
    if (j < n && t[j].kind === 'num') { value = (t[j] as { val: number }).val + first.val; j += 1; }
    else value = 1 + first.val;
  } else if (first.kind === 'num' || first.kind === 'frac') {
    value = first.val;
    j += 1;
  } else if (first.kind === 'mult') {
    value = first.val;
    j += 1;
  } else {
    return null;
  }

  if (first.kind !== 'mult' && unitFromToken === null) {
    let multiplied = false;
    while (j < n && t[j].kind === 'mult') { value *= (t[j] as { val: number }).val; j += 1; multiplied = true; }
    // "do sau pachaas gram": hundreds followed by a tens number and a unit
    if (multiplied && j + 1 < n && t[j].kind === 'num' && (t[j] as { val: number }).val < 100
        && (t[j + 1].kind === 'unit' || t[j + 1].kind === 'rupee')) {
      value += (t[j] as { val: number }).val;
      j += 1;
    }
  }

  let raw = t.slice(i, j).map((x) => x.raw).join(' ');
  if (unitFromToken) return { qty: value * unitFromToken[1], kind: unitFromToken[0], unit: null, raw, next: j };
  if (j < n && t[j].kind === 'unit') {
    const u = (t[j] as { val: [QtyKind, number] }).val;
    raw += ' ' + t[j].raw;
    return { qty: value * u[1], kind: u[0], unit: t[j].raw, raw, next: j + 1 };
  }
  if (j < n && t[j].kind === 'rupee') {
    return { qty: value, kind: 'amount', unit: null, raw: raw + ' ' + t[j].raw, next: j + 1 };
  }
  return { qty: value, kind: 'bare', unit: null, raw, next: j };
}

/** Parse the first quantity expression in an utterance. Null when it cannot be sure. */
export function parseQuantity(input: string): Parsed {
  const t = toks(input);
  for (let i = 0; i < t.length; i += 1) {
    const k = t[i].kind;
    if (k === 'num' || k === 'frac' || k === 'pre' || k === 'mult' || k === 'numunit' || k === 'numrupee') {
      const q = readQty(t, i);
      if (q && Number.isFinite(q.qty) && q.qty > 0) {
        return { qty: Math.round(q.qty * 1000) / 1000, kind: q.kind, unit: q.unit, raw: q.raw };
      }
    }
  }
  return null;
}

/** Every quantity expression in an utterance, in order. */
export function parseAllQuantities(input: string): NonNullable<Parsed>[] {
  const t = toks(input);
  const out: NonNullable<Parsed>[] = [];
  let i = 0;
  while (i < t.length) {
    const k = t[i].kind;
    if (k === 'num' || k === 'frac' || k === 'pre' || k === 'mult' || k === 'numunit' || k === 'numrupee') {
      const q = readQty(t, i);
      if (q && Number.isFinite(q.qty) && q.qty > 0) {
        out.push({ qty: Math.round(q.qty * 1000) / 1000, kind: q.kind, unit: q.unit, raw: q.raw });
        i = q.next;
        continue;
      }
    }
    i += 1;
  }
  return out;
}

/** Rs amount buys this much at that price, rounded DOWN to 10 g / 10 ml (ported). */
export function amountToQuantity(amountRupees: number, pricePerBase: number): number {
  if (pricePerBase <= 0) return 0;
  return Math.floor((amountRupees * 100) / pricePerBase + 1e-6) / 100;
}

/** The confirm gate: a spoken number never commits on its own. */
export function isConfirmation(utterance: string): boolean {
  const t = tokenize(utterance);
  const no = ['nahi', 'nahin', 'no', 'galat', 'wrong', 'cancel', 'ruko', 'ruk', 'नहीं', 'नही'];
  const yes = ['haan', 'han', 'ha', 'yes', 'yah', 'theek', 'thik', 'sahi', 'ok', 'okay', 'bilkul', 'confirm', 'हाँ', 'हां', 'ठीक'];
  if (t.some((w) => no.includes(w))) return false;
  return t.some((w) => yes.includes(w));
}

export function readBack(p: Parsed, label: string): string | null {
  if (!p) return null;
  return `${label}: ${p.qty} ${p.unit ?? p.kind}. Haan bolne par hi save hoga.`;
}
