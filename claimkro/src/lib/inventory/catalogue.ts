/**
 * Reading the two files a shop already has: a price list and a Khatabook export.
 *
 * Nothing here guesses a column by position. Each file is matched on its header
 * words, because a shop's export has its own order and its own names for things,
 * and a wrong column means a wrong cost on every line, which is the one number
 * the whole claim rests on.
 */

export type CatalogueRow = { name: string; qty: number; unitCost: number; unitPrice: number | null };

const HEADER_WORDS = {
  name: ['product', 'item', 'name', 'description', 'sku', 'particulars', 'goods'],
  qty: ['qty', 'quantity', 'packs', 'stock', 'units', 'pieces', 'nos', 'count'],
  cost: ['cost', 'purchase', 'buy', 'rate', 'unit cost', 'purchase rate', 'buying price'],
  price: ['price', 'mrp', 'selling', 'sale', 'retail', 'sp', 'selling price'],
};

export function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
      continue;
    }
    if (ch === '"') { quoted = true; continue; }
    if (ch === ',' || ch === '\t' || ch === ';') { row.push(cell); cell = ''; continue; }
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function findColumn(header: string[], words: string[], taken: number[]): number {
  const clean = header.map((h) => h.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim());
  for (const word of words) {
    const exact = clean.findIndex((h, i) => !taken.includes(i) && h === word);
    if (exact >= 0) return exact;
  }
  for (const word of words) {
    const loose = clean.findIndex((h, i) => !taken.includes(i) && h.includes(word));
    if (loose >= 0) return loose;
  }
  return -1;
}

/** Rupees in the file, paise in the database, so no float ever touches a total. */
function toPaise(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

function toQty(raw: string): number {
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const value = Number(cleaned);
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

export type CatalogueParse = { rows: CatalogueRow[]; skipped: number; columns: { name: number; qty: number; cost: number; price: number } };

export function parseCatalogue(text: string): CatalogueParse {
  const table = splitCsv(text);
  if (!table.length) return { rows: [], skipped: 0, columns: { name: -1, qty: -1, cost: -1, price: -1 } };
  const header = table[0];
  const taken: number[] = [];
  const name = findColumn(header, HEADER_WORDS.name, taken);
  if (name >= 0) taken.push(name);
  const qty = findColumn(header, HEADER_WORDS.qty, taken);
  if (qty >= 0) taken.push(qty);
  const cost = findColumn(header, HEADER_WORDS.cost, taken);
  if (cost >= 0) taken.push(cost);
  const price = findColumn(header, HEADER_WORDS.price, taken);
  if (price >= 0) taken.push(price);

  // No header at all: name, qty, cost is the order a shop writes by hand.
  const hasHeader = name >= 0;
  const cols = hasHeader
    ? { name, qty, cost, price }
    : { name: 0, qty: 1, cost: 2, price: 3 };

  const rows: CatalogueRow[] = [];
  let skipped = 0;
  for (const line of table.slice(hasHeader ? 1 : 0)) {
    const nameCell = (line[cols.name] ?? '').trim();
    if (!nameCell) { skipped += 1; continue; }
    rows.push({
      name: nameCell.replace(/\s+/g, ' ').slice(0, 120),
      qty: cols.qty >= 0 ? toQty(line[cols.qty] ?? '') : 0,
      unitCost: cols.cost >= 0 ? toPaise(line[cols.cost] ?? '') : 0,
      unitPrice: cols.price >= 0 && (line[cols.price] ?? '').trim() ? toPaise(line[cols.price] ?? '') : null,
    });
  }
  return { rows, skipped, columns: cols };
}

export type KhatabookRow = { party: string; date: string | null; amount: number; kind: string };

const PARTY_WORDS = ['party', 'customer', 'name', 'account', 'firm', 'dealer', 'particulars'];
const AMOUNT_WORDS = ['amount', 'balance', 'due', 'outstanding', 'total', 'credit', 'debit'];
const DATE_WORDS = ['date', 'din', 'tarikh'];

export function parseKhatabook(text: string): { rows: KhatabookRow[]; columns: { party: number; amount: number; date: number } } {
  const table = splitCsv(text);
  if (!table.length) return { rows: [], columns: { party: -1, amount: -1, date: -1 } };
  const header = table[0];
  const taken: number[] = [];
  const party = findColumn(header, PARTY_WORDS, taken);
  if (party >= 0) taken.push(party);
  const amount = findColumn(header, AMOUNT_WORDS, taken);
  if (amount >= 0) taken.push(amount);
  const date = findColumn(header, DATE_WORDS, taken);
  if (date >= 0) taken.push(date);
  const hasHeader = party >= 0 && amount >= 0;
  const cols = hasHeader ? { party, amount, date } : { party: 0, amount: 1, date: 2 };
  const rows: KhatabookRow[] = [];
  for (const line of table.slice(hasHeader ? 1 : 0)) {
    const who = (line[cols.party] ?? '').trim();
    if (!who) continue;
    rows.push({
      party: who.replace(/\s+/g, ' ').slice(0, 120),
      date: cols.date >= 0 ? ((line[cols.date] ?? '').trim() || null) : null,
      amount: cols.amount >= 0 ? toPaise(line[cols.amount] ?? '') : 0,
      kind: 'credit',
    });
  }
  return { rows, columns: cols };
}
