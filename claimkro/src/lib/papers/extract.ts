/**
 * Reading a paper.
 *
 * Three readers, in order of certainty. A text file or a CSV is read as itself.
 * A PDF is read by pulling the strings out of its text operators, which works
 * for any PDF written with a text layer and returns nothing for a scan. A
 * photograph is not read for fields at all: it is a photograph, and pretending
 * a reader found a sum insured in it is how a demo starts lying.
 *
 * Nothing here guesses. A field that is not in the paper stays out, and the
 * screen says which paper a value came from.
 */

import { BY_ID } from './spec';

export type Row = { item: string; qty: number | null; amount: number | null; date: string | null };

export type Read = 'text' | 'table' | 'pdf' | 'image' | 'none';

export type Extraction = {
  read: Read;
  fields: Record<string, string>;
  rows: Row[];
  note: string | null;
};

const IMAGE = /\.(png|jpe?g|heic|webp|gif|bmp|tiff?)$/i;

/** Latin-1 decode is enough for PDF operators and safe for text. */
function latin1(bytes: Uint8Array): string {
  let out = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)) as unknown as number[]);
  }
  return out;
}

function unescapePdf(s: string): string {
  return s
    .replace(/\\([nrtbf])/g, (_, c: string) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[c] ?? c))
    .replace(/\\([0-7]{1,3})/g, (_, o: string) => String.fromCharCode(parseInt(o, 8)))
    .replace(/\\([()\\])/g, '$1');
}

/**
 * Pull the strings out of a PDF's text operators, in page order.
 *
 * Both operators matter: `(text) Tj` is one string, `[(a) -20 (b)] TJ` is a run
 * with kerning between the pieces, and a writer that uses the second would come
 * back empty if only the first were read.
 */
export function pdfText(bytes: Uint8Array): string {
  const raw = latin1(bytes);
  const lines: string[] = [];
  const tjs = /\((?:\\.|[^\\()])*\)\s*Tj/g;
  const tjsArray = /\[((?:[^\][])*)\]\s*TJ/g;
  const ordered: { at: number; text: string }[] = [];
  for (const m of raw.matchAll(tjs)) {
    ordered.push({ at: m.index ?? 0, text: unescapePdf(m[0].slice(1, m[0].lastIndexOf(')')) ) });
  }
  for (const m of raw.matchAll(tjsArray)) {
    const inner = m[1];
    let text = '';
    for (const s of inner.matchAll(/\((?:\\.|[^\\()])*\)/g)) text += unescapePdf(s[0].slice(1, -1));
    ordered.push({ at: m.index ?? 0, text });
  }
  ordered.sort((a, b) => a.at - b.at);
  for (const o of ordered) if (o.text.trim()) lines.push(o.text);
  return lines.join('\n');
}

/** 8,00,000 and Rs 8,00,000.00 and 800000 all read as 800000. */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[₹]/g, '').replace(/\b(rs|inr)\.?\b/gi, '').replace(/[,\s]/g, '');
  const m = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** 2026-04-01, 01/04/2026, 1 Apr 2026 all come back as 2026-04-01. */
export function parseDate(input: string): string | null {
  const s = input.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) {
    const d = m[1].padStart(2, '0');
    const mo = m[2].padStart(2, '0');
    return `${m[3]}-${mo}-${d}`;
  }
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})/);
  if (m) {
    const idx = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
    if (idx >= 0) return `${m[3]}-${String(idx + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return null;
}

/** The label on the left of a colon, matched to the slot it fills. */
const ALIASES: Record<string, string> = {
  insurer: 'insurer',
  'insurance company': 'insurer',
  'policy number': 'policy_no',
  'policy no': 'policy_no',
  'policy no.': 'policy_no',
  'sum insured': 'sum_insured',
  'sum insured (rs)': 'sum_insured',
  'sum insured rs': 'sum_insured',
  'perils covered': 'perils',
  perils: 'perils',
  'policy period': 'period',
  'period from': 'period_from',
  'cover from': 'period_from',
  'period to': 'period_to',
  'cover to': 'period_to',
  deductible: 'deductible',
  'declared stock value': 'proposal_stock',
  'stock declared': 'proposal_stock',
  'risk location': 'proposal_location',
  location: 'proposal_location',
  'intimation date': 'intimation_date',
  'intimated on': 'intimation_date',
  'intimation reference': 'intimation_ref',
  reference: 'intimation_ref',
  'signed by': 'claim_form_signed',
  'owner signature': 'claim_form_signed',
  'fir number': 'fir_number',
  'fir no': 'fir_number',
  'fir date': 'fir_date',
  'police station': 'fir_station',
  'fire brigade report': 'fire_report_number',
  'fire report number': 'fire_report_number',
  'stock register value': 'stock_register_value',
  'register value': 'stock_register_value',
  'register date': 'stock_register_date',
  'statement value': 'stock_statement_value',
  'stock statement value': 'stock_statement_value',
  'statement date': 'stock_statement_date',
  surveyor: 'surveyor_name',
  'surveyor name': 'surveyor_name',
  'assessed loss': 'surveyor_assessed',
  name: 'kyc_name',
  'id': 'kyc_id',
  'id number': 'kyc_id',
  'id proof': 'kyc_id',
  'account number': 'bank_account',
  'account no': 'bank_account',
  ifsc: 'bank_ifsc',
  'consent given': 'paytm_consent_at',
  'consent date': 'paytm_consent_at',
  'shop address': 'shop_address',
  address: 'shop_address',
  gstin: 'gstin',
  'gst number': 'gstin',
  'loss date': 'loss_date',
  'date of loss': 'loss_date',
  'loss type': 'loss_type',
};

/** Money and date slots are normalised so the engine compares values, not strings. */
const MONEY_FIELDS = new Set([
  'sum_insured',
  'proposal_stock',
  'stock_register_value',
  'stock_statement_value',
  'surveyor_assessed',
  'purchase_bills_total',
  'sales_total',
  'cash_bills_total',
  'udhaar_total',
]);

const DATE_FIELDS = new Set([
  'period_from',
  'period_to',
  'intimation_date',
  'fir_date',
  'stock_register_date',
  'stock_statement_date',
  'paytm_consent_at',
  'loss_date',
]);

function normalise(slot: string, value: string): string {
  if (MONEY_FIELDS.has(slot)) {
    const n = parseMoney(value);
    return n === null ? value.trim() : String(n);
  }
  if (DATE_FIELDS.has(slot)) {
    const d = parseDate(value);
    return d ?? value.trim();
  }
  return value.trim();
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (c === ',' && !quoted) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** A table with a header row: item, qty, amount. */
export function parseTable(text: string): Row[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const head = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const iItem = head.findIndex((h) => /item|product|sku|particular|name/.test(h));
  const iQty = head.findIndex((h) => /qty|quantity|units/.test(h));
  const iAmt = head.findIndex((h) => /amount|value|total|price/.test(h));
  const iDate = head.findIndex((h) => /date/.test(h));
  if (iItem < 0 || (iAmt < 0 && iQty < 0)) return [];
  const rows: Row[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    if (!cells[iItem]) continue;
    rows.push({
      item: cells[iItem],
      qty: iQty >= 0 && cells[iQty] !== undefined ? parseMoney(cells[iQty]) : null,
      amount: iAmt >= 0 && cells[iAmt] !== undefined ? parseMoney(cells[iAmt]) : null,
      date: iDate >= 0 && cells[iDate] !== undefined ? parseDate(cells[iDate]) : null,
    });
  }
  return rows;
}

/**
 * Read one paper. `paperId` picks the slot map; the file's own bytes decide the
 * reader, so a renamed file cannot change how it is read.
 */
export function extractPaper(paperId: string, fileName: string, bytes: Uint8Array): Extraction {
  const paper = BY_ID[paperId];
  const isPdf = bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;

  if (!isPdf && IMAGE.test(fileName)) {
    return {
      read: 'image',
      fields: {},
      rows: [],
      note: 'A photograph. It is evidence, not a table: the loss check reads it and no field is taken from it.',
    };
  }

  const text = isPdf ? pdfText(bytes) : latin1(bytes);
  if (!text.trim()) {
    return {
      read: 'none',
      fields: {},
      rows: [],
      note: isPdf ? 'No text layer in this PDF: it is a scan, and nothing can be read from it here.' : 'Empty file.',
    };
  }

  const fields: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z][A-Za-z0-9 ()/.'-]{1,40})\s*:\s*(.+?)\s*$/);
    if (!m) continue;
    const key = m[1].trim().toLowerCase().replace(/\s+/g, ' ');
    const slot = ALIASES[key];
    if (!slot) continue;
    fields[slot] = normalise(slot, m[2]);
  }

  // A period written as one range on one line, "2026-04-01 to 2027-03-31".
  if (fields.period) {
    const m = fields.period.match(/(.+?)\s+(?:to|till|until|-)\s+(.+)/i);
    if (m) {
      const from = parseDate(m[1]);
      const to = parseDate(m[2]);
      if (from) fields.period_from = from;
      if (to) fields.period_to = to;
      delete fields.period;
    }
  }

  const rows = parseTable(text);
  const total = rows.reduce((sum, r) => sum + (r.amount ?? 0), 0);

  // The paper's own kind decides which total the rows stand for.
  if (rows.length) {
    if (paperId === 'stock_register') fields.stock_register_value = String(total);
    if (paperId === 'purchase_bills') fields.purchase_bills_total = String(total);
    if (paperId === 'cash_purchase_bills') fields.cash_bills_total = String(total);
    if (paperId === 'sales_records') fields.sales_total = String(total);
    if (paperId === 'udhaar_ledger') fields.udhaar_total = String(total);
    if (paperId === 'voice_stock') fields.voice_movements = String(rows.length);
  }

  // A photograph of a shelf or of the damage is evidence even with no fields.
  if (paperId === 'loss_photos' || paperId === 'post_loss_photo') fields[paperId] = '1';

  const read: Read = rows.length ? 'table' : isPdf ? 'pdf' : 'text';
  const wanted = paper?.slots ?? [];
  const missing = wanted.filter((s) => fields[s] === undefined && !(s === 'sum_insured' && fields.sum_insured));
  return {
    read,
    fields,
    rows,
    note: missing.length && wanted.length ? `Read ${Object.keys(fields).length} of ${wanted.length} fields.` : null,
  };
}
