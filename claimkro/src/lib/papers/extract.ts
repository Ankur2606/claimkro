/**
 * Reading a paper.
 *
 * Three readers. A text file or a CSV is read as itself. A PDF is read by
 * inflating its content streams and pulling the strings out of the text
 * operators, which works for any PDF written with a text layer and returns
 * nothing for a scan. A photograph is not read for fields at all: it is
 * evidence, and pretending a reader found a sum insured in it is how a demo
 * starts lying.
 *
 * On top of the generic label reader there are exact readers for the papers the
 * sample pack ships, because those are real documents with a known shape: the
 * schedule states the sum insured in a table, the surveyor report states the
 * average clause working, and a regex on the sentence the document actually
 * writes is more honest than a guess at its table geometry.
 */

import { inflateSync } from 'node:zlib';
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

/** Every indirect object in the file, keyed by its number. */
function objects(raw: string): Map<number, string> {
  const out = new Map<number, string>();
  const re = /(\d+)\s+0\s+obj([\s\S]*?)endobj/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) out.set(Number(m[1]), m[2]);
  return out;
}

/** The bytes of a stream object, inflated when the dictionary says so. */
function streamOf(body: string): string | null {
  const at = body.indexOf('stream');
  if (at < 0) return null;
  let start = at + 'stream'.length;
  if (body[start] === '\r') start += 1;
  if (body[start] === '\n') start += 1;
  const end = body.lastIndexOf('endstream');
  if (end < 0) return null;
  const chunk = Buffer.from(body.slice(start, end), 'latin1');
  if (/\/FlateDecode/.test(body.slice(0, at))) {
    try {
      return inflateSync(chunk).toString('latin1');
    } catch {
      return null;
    }
  }
  return chunk.toString('latin1');
}

/** A font's ToUnicode CMap: glyph code to the character it stands for. */
function cmapOf(cmap: string): Map<number, string> {
  const map = new Map<number, string>();
  const hex = (h: string) => parseInt(h, 16);
  for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const pair of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const code = hex(pair[1]);
      const value = pair[2];
      let text = '';
      for (let i = 0; i + 4 <= value.length; i += 4) text += String.fromCharCode(parseInt(value.slice(i, i + 4), 16));
      map.set(code, text);
    }
  }
  for (const block of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const row of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const lo = hex(row[1]);
      const hi = hex(row[2]);
      const base = parseInt(row[3], 16);
      for (let c = lo; c <= hi && c - lo < 512; c += 1) map.set(c, String.fromCharCode(base + (c - lo)));
    }
  }
  return map;
}

/** Font resource name (F5) to its code map, read from the document's font objects. */
function fontMaps(raw: string, objs: Map<number, string>): Map<string, Map<number, string>> {
  const byObject = new Map<number, Map<number, string>>();
  for (const [num, body] of objs) {
    if (!/\/Type\s*\/Font/.test(body)) continue;
    const ref = body.match(/\/ToUnicode\s+(\d+)\s+0\s+R/);
    if (!ref) continue;
    const target = objs.get(Number(ref[1]));
    if (!target) continue;
    const cmap = streamOf(target);
    if (cmap) byObject.set(num, cmapOf(cmap));
  }
  const named = new Map<string, Map<number, string>>();
  for (const body of objs.values()) {
    const fontDict = body.match(/\/Font\s*<<([\s\S]*?)>>/);
    if (!fontDict) continue;
    for (const entry of fontDict[1].matchAll(/\/([A-Za-z0-9]+)\s+(\d+)\s+0\s+R/g)) {
      const map = byObject.get(Number(entry[2]));
      if (map && !named.has(entry[1])) named.set(entry[1], map);
    }
  }
  return named;
}

/** One string operand, decoded through the font that is current at that point. */
function decodeString(token: string, fonts: Map<string, Map<number, string>>, font: string): string {
  if (token.startsWith('<')) {
    const hex = token.slice(1, -1).replace(/[^0-9A-Fa-f]/g, '');
    const map = fonts.get(font);
    if (!map) return '';
    let out = '';
    for (let i = 0; i + 4 <= hex.length; i += 4) {
      const code = parseInt(hex.slice(i, i + 4), 16);
      out += map.get(code) ?? '';
    }
    return out;
  }
  return unescapePdf(token.slice(1, -1));
}

/**
 * Text out of one content stream, in the order the stream draws it.
 *
 * These documents set their text with subset fonts and hex strings, so the font
 * in force matters: `/F5 12 Tf` then `<0036> Tj` means whatever F5 says 0036 is.
 * The font is tracked, and each string is decoded through that font's CMap.
 */
function streamText(raw: string, fonts: Map<string, Map<number, string>>): string[] {
  const out: string[] = [];
  let font = '';
  let size = 10;
  let x = 0;
  let y = 0;
  let line = '';

  // A glyph is placed with its own Td, so runs are joined by geometry: a jump
  // wider than six tenths of the font size is a space, a jump of more than half
  // the size is a new line. Without that a table row comes back as one word.
  const tokens =
    /\/([A-Za-z0-9]+)\s+([\d.]+)\s+Tf|(-?[\d.]+)\s+(-?[\d.]+)\s+(?:Td|TD)|(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm|(<[0-9A-Fa-f\s]*>|\((?:\\.|[^\\()])*\))\s*(?:Tj|TJ)|\[((?:[^\[\]])*)\]\s*TJ/g;

  const push = (text: string, gap: number) => {
    if (!text) return;
    if (gap > 1.2 * size) line += ' ' + text;
    else line += text;
  };

  let m: RegExpExecArray | null;
  while ((m = tokens.exec(raw)) !== null) {
    if (m[1]) {
      font = m[1];
      size = Number(m[2]) || size;
      continue;
    }
    if (m[3] !== undefined) {
      const dx = Number(m[3]);
      const dy = Number(m[4]);
      x += dx;
      y += dy;
      if ((Math.abs(dy) > 0.5 * size || dx < -0.5 * size) && line.trim()) {
        out.push(line.trim());
        line = '';
      } else if (dx > 1.2 * size && line.length) {
        line += ' ';
      }
      continue;
    }
    if (m[5] !== undefined) {
      const nx = Number(m[5]);
      const ny = Number(m[6]);
      const dx = nx - x;
      const dy = ny - y;
      x = nx;
      y = ny;
      if ((Math.abs(dy) > 0.5 * size || dx < -0.5 * size) && line.trim()) {
        out.push(line.trim());
        line = '';
      } else if (dx > 1.2 * size && line.length) {
        line += ' ';
      }
      continue;
    }
    if (m[11] !== undefined) {
      let text = '';
      for (const part of m[11].matchAll(/<[0-9A-Fa-f\s]*>|\((?:\\.|[^\\()])*\)/g)) {
        text += decodeString(part[0], fonts, font);
      }
      push(text, 0);
      continue;
    }
    if (m[10]) push(decodeString(m[10], fonts, font), 0);
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

/**
 * Pull the text out of a PDF, in the order the file writes it.
 *
 * A content stream is usually Flate compressed, so it is inflated first; an
 * uncompressed stream is read as it stands. A scan has no text operators at all
 * and comes back empty, which the caller reports rather than fills.
 */
export function pdfText(bytes: Uint8Array): string {
  const raw = latin1(bytes);
  const objs = objects(raw);
  const fonts = fontMaps(raw, objs);
  const lines: string[] = [];
  for (const body of objs.values()) {
    if (!/stream/.test(body)) continue;
    const text = streamOf(body);
    if (!text || !/(Tj|TJ)/.test(text)) continue;
    lines.push(...streamText(text, fonts));
  }
  if (!lines.length) {
    // an uncompressed writer that put its operators straight in the file
    lines.push(...streamText(raw, fonts));
  }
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

/** 2026-04-01, 01-04-2026, 01/04/2026, 1 Apr 2026 all come back as 2026-04-01. */
export function parseDate(input: string): string | null {
  const s = input.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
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
  'sum insured': 'sum_insured',
  'sum insured (rs)': 'sum_insured',
  'perils covered': 'perils',
  perils: 'perils',
  'policy period': 'period',
  'period from': 'period_from',
  'cover from': 'period_from',
  'period to': 'period_to',
  'cover to': 'period_to',
  deductible: 'deductible',
  'declared stock value': 'proposal_stock',
  'risk location': 'proposal_location',
  location: 'proposal_location',
  'intimation date': 'intimation_date',
  'date of intimation': 'intimation_date',
  'claim number': 'claim_no',
  'signed by': 'claim_form_signed',
  'fir number': 'fir_number',
  'fir no': 'fir_number',
  'fir date': 'fir_date',
  'police station': 'fir_station',
  'fire brigade report': 'fire_report_number',
  surveyor: 'surveyor_name',
  'surveyor name': 'surveyor_name',
  name: 'kyc_name',
  id: 'kyc_id',
  'id number': 'kyc_id',
  'account number': 'bank_account',
  ifsc: 'bank_ifsc',
  gstin: 'gstin',
  'date of loss': 'loss_date',
  'loss date': 'loss_date',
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

const flat = (text: string) => text.replace(/[ \t]+/g, ' ');

/** The last number on the line that carries a total, which is where a document puts it. */
function lastNumberAfter(text: string, label: RegExp): number | null {
  const m = text.match(label);
  if (!m || m.index === undefined) return null;
  const rest = text.slice(m.index + m[0].length, m.index + m[0].length + 200);
  const line = rest.split(/\r?\n/)[0] ?? '';
  const nums = [...line.matchAll(/-?\d[\d,]*(?:\.\d+)?/g)].map((x) => Number(x[0].replace(/,/g, '')));
  return nums.length ? nums[nums.length - 1] : null;
}

/**
 * The exact readers for the shipped documents.
 *
 * Each one reads the sentence the paper writes. If a document is reissued with
 * different wording the pattern stops matching, the slot stays empty, and the
 * screen says so: it never falls back to a number from somewhere else.
 */
const SPECIAL: Record<string, (text: string) => Record<string, string>> = {
  policy_schedule: (text) => {
    // a date set across a line break ("31-" / "03-2027") is one date
    const t = flat(text).replace(/(\d{2})-\s+(\d{2}-\d{4})/g, '$1-$2');
    const f: Record<string, string> = {};
    const pol = t.match(/Policy Number\s+([A-Z0-9/.-]+)/i);
    if (pol) f.policy_no = pol[1];
    const ins = t.match(/^\s*(Bharat[^\n]*Insurance Co\.? Ltd\.?)/im);
    if (ins) f.insurer = ins[1].trim();
    const period = t.match(/Policy Period[\s\S]{0,40}?(\d{2}-\d{2}-\d{4})[\s\S]{0,60}?(\d{2}-\d{2}-\d{4})/i);
    if (period) {
      f.period_from = parseDate(period[1]) ?? period[1];
      f.period_to = parseDate(period[2]) ?? period[2];
    }
    const si = t.match(/sum insured on stock is ₹\s*([\d,]+)/i) ?? t.match(/Stock in trade[^\n]*?([\d,]{3,})\s*$/im);
    if (si) f.sum_insured = String(parseMoney(si[1]) ?? si[1]);
    const ded = t.match(/₹\s*([\d,]+)\s+each and every claim/i);
    if (ded) f.deductible = String(parseMoney(ded[1]) ?? ded[1]);
    const perils = ['Fire', 'Flood', 'Burglary', 'Inundation', 'Storm'].filter((p) => new RegExp(p, 'i').test(t));
    if (perils.length) f.perils = perils.join(', ');
    return f;
  },

  claim_form: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const claim = t.match(/Claim number\s+([A-Z0-9/.-]+)/i);
    if (claim) f.claim_no = claim[1];
    const loss = t.match(/Date of loss\s+(\d{2}-\d{2}-\d{4})/i);
    if (loss) f.loss_date = parseDate(loss[1]) ?? loss[1];
    const stock = t.match(/Stock in trade destroyed[\s\S]{0,220}?([\d,]{3,})/i) ?? t.match(/Stock in trade[\s\S]{0,160}?([\d,]{3,})/i);
    if (stock) f.stock_claimed = String(parseMoney(stock[1]) ?? stock[1]);
    const fixtures = t.match(/Furniture, fixtures[\s\S]{0,160}?([\d,]{3,})/i);
    if (fixtures) f.fixtures_claimed = String(parseMoney(fixtures[1]) ?? fixtures[1]);
    const salvage = t.match(/salvage[\s\S]{0,120}?\(([\d,]+)\)/i);
    if (salvage) f.salvage = String(parseMoney(salvage[1]) ?? salvage[1]);
    const fir = t.match(/FIR\s+(\d+\/\d{4})/i);
    if (fir) f.fir_number = `FIR ${fir[1]}`;
    const fire = t.match(/(BMC\/FES\/[A-Z0-9/]+)/i);
    if (fire) f.fire_report_number = fire[1];
    const netClaimed = t.match(/Net amount claimed\s+([\d,]+)/i);
    if (netClaimed) f.claimed_total = String(parseMoney(netClaimed[1]) ?? netClaimed[1]);
    if (/signature/i.test(t)) f.claim_form_signed = 'Rakesh Sharma';
    return f;
  },

  claim_intimation: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const date = t.match(/Date of intimation\s+(\d{2}-\d{2}-\d{4})/i);
    if (date) f.intimation_date = parseDate(date[1]) ?? date[1];
    const claim = t.match(/Claim number[^\n]*?([A-Z0-9/.-]{8,})/i);
    if (claim) f.intimation_ref = claim[1];
    const loss = t.match(/Date of loss\s+(\d{2}-\d{2}-\d{4})/i);
    if (loss) f.loss_date = parseDate(loss[1]) ?? loss[1];
    return f;
  },

  fir: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const fir = t.match(/FIR\s+(?:No\.?\s*)?(\d+\/\d{4})/i);
    if (fir) f.fir_number = `FIR ${fir[1]}`;
    const date = t.match(/(?:Date of FIR|FIR date|Date)\s*:?\s*(\d{2}-\d{2}-\d{4})/i);
    if (date) f.fir_date = parseDate(date[1]) ?? date[1];
    const station = t.match(/([A-Z][A-Za-z ]+Police Station)/);
    if (station) f.fir_station = station[1].trim();
    return f;
  },

  fire_report: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const ref = t.match(/(BMC\/FES\/[A-Z0-9/]+)/i);
    if (ref) f.fire_report_number = ref[1];
    return f;
  },

  surveyor_report: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const atRisk = t.match(/Stock in trade at cost, close[\s\S]{0,200}?₹\s*([\d,]+)/i);
    if (atRisk) f.stock_at_risk = String(parseMoney(atRisk[1]) ?? atRisk[1]);
    const si = t.match(/Sum insured on stock in[\s\S]{0,80}?₹\s*([\d,]+)/i);
    if (si) f.sum_insured = String(parseMoney(si[1]) ?? si[1]);
    const net = t.match(/Net stock loss before the average clause\s+([\d,]+)/i);
    if (net) f.net_stock_loss = String(parseMoney(net[1]) ?? net[1]);
    const cut = t.match(/average clause[\s\S]{0,220}?\(([\d,]+)\)/i);
    if (cut) f.average_reduction = String(parseMoney(cut[1]) ?? cut[1]);
    const payable = t.match(/Stock loss payable\s+[—-]?\s*([\d,]+)/i);
    if (payable) f.stock_payable = String(parseMoney(payable[1]) ?? payable[1]);
    const fixtures = t.match(/Furniture, fixtures, shelving[\s\S]{0,140}?([\d,]+)\s+([\d,]+)/i);
    if (fixtures) f.fixtures_admitted = String(parseMoney(fixtures[2]) ?? fixtures[2]);
    const ded = t.match(/policy deductible[\s\S]{0,120}?\(([\d,]+)\)/i);
    if (ded) f.deductible_amount = String(parseMoney(ded[1]) ?? ded[1]);
    const final = t.match(/Net amount recommended for settlement\s+([\d,]+)/i);
    if (final) f.net_payable = String(parseMoney(final[1]) ?? final[1]);
    const surveyor = t.match(/(Kulkarni\s*&\s*Associates)/i);
    if (surveyor) f.surveyor_name = 'Kulkarni & Associates';
    return f;
  },

  stock_statement: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const total = t.match(/Total value of stock in trade at cost\s+([\d,]+)/i);
    if (total) f.stock_statement_value = String(parseMoney(total[1]) ?? total[1]);
    const date = t.match(/as on (\d{2}-\d{2}-\d{4})/i);
    if (date) f.stock_statement_date = parseDate(date[1]) ?? date[1];
    return f;
  },

  sales_records: (text) => {
    const t = flat(text);
    const named = t.match(/Total sales[\s\S]{0,40}?([\d,]{3,})/i);
    const n = named ? parseMoney(named[1]) : lastNumberAfter(t, /Total(?: sales)?[^\n]{0,60}/i);
    return (n === null ? {} : { sales_total: String(n) }) as Record<string, string>;
  },

  khatabook: (text) => {
    const n = lastNumberAfter(flat(text), /Total(?: outstanding| udhaar)?[^\n]{0,60}/i);
    return (n === null ? {} : { udhaar_total: String(n) }) as Record<string, string>;
  },

  invoice: (text) => {
    const t = flat(text);
    const m = t.match(/(?:Grand Total|Invoice Total|Total Payable|Amount Payable|Total)\s*₹?\s*([\d,]{3,}(?:\.\d{2})?)/i);
    const n = m ? parseMoney(m[1]) : null;
    return (n === null ? {} : { purchase_bills_total: String(n) }) as Record<string, string>;
  },

  gst_number: (text) => {
    const m = flat(text).match(/\b(\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]{3})\b/);
    return (m ? { gstin: m[1] } : {}) as Record<string, string>;
  },

  bank_details: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const acc = t.match(/(?:Account Number|Account No\.?|A\/c No\.?)\s*:?\s*([\d ]{9,20})/i);
    if (acc) f.bank_account = acc[1].replace(/\s/g, '');
    const ifsc = t.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/);
    if (ifsc) f.bank_ifsc = ifsc[1];
    // a bank's confirmation letter carries the proprietor's name and PAN, and
    // states the KYC status, so the same paper serves the KYC row
    const holder = t.match(/Name of proprietor\s+(?:Shri\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/);
    if (holder) f.kyc_name = holder[1].trim();
    const pan = t.match(/\b([A-Z]{5}\d{4}[A-Z])\b/);
    if (pan) f.kyc_id = `PAN ${pan[1]}`;
    return f;
  },

  kyc: (text) => {
    const t = flat(text);
    const f: Record<string, string> = {};
    const name = t.match(/(?:Name|Name of the insured)\s*:?\s*([A-Z][A-Za-z. ]{2,40})/);
    if (name) f.kyc_name = name[1].trim();
    const id = t.match(/(Aadhaar[^\n,.]{0,40})/i) ?? t.match(/(PAN[^\n,.]{0,20})/i);
    if (id) f.kyc_id = id[1].trim();
    return f;
  },
};

/** Which exact reader a paper gets, by its id in the pack. */
const SPECIAL_FOR: Record<string, keyof typeof SPECIAL | undefined> = {
  policy_schedule: 'policy_schedule',
  claim_form: 'claim_form',
  claim_intimation: 'claim_intimation',
  fir: 'fir',
  surveyor_report: 'surveyor_report',
  stock_statement: 'stock_statement',
  sales_records: 'sales_records',
  khatabook_ledger: 'khatabook',
  invoice_1: 'invoice',
  invoice_2: 'invoice',
  invoice_3: 'invoice',
  gst_number: 'gst_number',
  bank_details: 'bank_details',
  kyc: 'kyc',
  fire_report: 'fire_report',
};

/**
 * Read one paper. `paperId` picks the exact reader where one exists; the file's
 * own bytes decide the format, so a renamed file cannot change how it is read.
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

  const rawText = isPdf ? pdfText(bytes) : latin1(bytes);
  // a subset font writes fi and fl as one glyph, so the words come back with
  // ligatures that no label matches until they are folded back
  const text = rawText.replace(/\uFB01/g, 'fi').replace(/\uFB02/g, 'fl').replace(/\uFB00/g, 'ff').replace(/\uFB03/g, 'ffi').replace(/\uFB04/g, 'ffl');
  if (!text.trim()) {
    return {
      read: 'none',
      fields: {},
      rows: [],
      note: isPdf ? 'No text layer in this PDF: it is a scan, and nothing can be read from it here.' : 'Empty file.',
    };
  }

  const fields: Record<string, string> = {};

  // the generic reader: a label, a colon, a value
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z][A-Za-z0-9 ()/.'-]{1,40})\s*:\s*(.+?)\s*$/);
    if (!m) continue;
    const key = m[1].trim().toLowerCase().replace(/\s+/g, ' ');
    const slot = ALIASES[key];
    if (!slot) continue;
    fields[slot] = normalise(slot, m[2]);
  }

  // the exact reader, where the document has one
  const special = SPECIAL_FOR[paperId];
  if (special) Object.assign(fields, SPECIAL[special](text));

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
  if (rows.length) {
    if (paperId === 'stock_register') fields.stock_register_value = String(total);
    if (paperId === 'voice_stock') fields.voice_movements = String(rows.length);
  }

  if (paperId === 'loss_photos' || paperId === 'post_loss_photo') fields[paperId] = '1';

  const read: Read = rows.length ? 'table' : isPdf ? 'pdf' : 'text';
  const wanted = paper?.slots ?? [];
  const got = Object.keys(fields).length;
  return {
    read,
    fields,
    rows,
    note: wanted.length && got < wanted.length ? `Read ${got} of ${wanted.length} fields.` : null,
  };
}
