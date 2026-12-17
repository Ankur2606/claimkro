import { deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';

/**
 * A small PDF writer, because a claim record has to be printable and the app
 * ships no PDF library.
 *
 * It writes the parts of PDF 1.4 a printed record needs: Helvetica text with
 * real widths so lines wrap where they should, rules, right-aligned figures,
 * and one embedded photograph. Everything is measured in points on A4.
 */

const A4 = { w: 595.28, h: 841.89 };
const INK: [number, number, number] = [0.09, 0.12, 0.19];
const MUTED: [number, number, number] = [0.36, 0.42, 0.5];
const HAIR: [number, number, number] = [0.78, 0.81, 0.86];

// Helvetica and Helvetica-Bold advance widths, in 1/1000 of the font size, for
// printable ASCII. These are the standard metrics; a character outside the
// table is measured at 556, which is the width of a digit.
const REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

export type Font = 'regular' | 'bold';
export type Align = 'left' | 'right';

/** Rupees as a printed figure. The rupee mark is not in the standard fonts. */
export function money(paise: number): string {
  const abs = Math.abs(paise);
  const frac = Math.round(abs % 100);
  const showPaise = frac !== 0;
  const whole = showPaise ? Math.floor(abs / 100) : Math.round(abs / 100);
  const digits = String(whole);
  const grouped = digits.length <= 3 ? digits : `${digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${digits.slice(-3)}`;
  const body = showPaise ? `${grouped}.${String(frac).padStart(2, '0')}` : grouped;
  const sign = paise < 0 && (whole !== 0 || frac !== 0) ? '-' : '';
  return `Rs ${sign}${body}`;
}

/** A date in the shop's own timezone, which is the only one a merchant reads. */
export function istDate(iso: string | null): string {
  if (!iso) return 'Not sealed';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function istDateTime(iso: string | null): string {
  if (!iso) return 'Not sealed';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
}

/** Anything the standard fonts cannot carry is spelled out or dropped. */
function winAnsi(text: string): string {
  return text
    .replace(/\u20B9/g, 'Rs')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\u2026/g, '...')
    // the middle dot and the multiplication sign are in WinAnsi, so a printed
    // line keeps them instead of losing the separator between two facts
    .replace(/[^\x20-\x7E\xB7\xD7]/g, '');
}

function escape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function measure(text: string, size: number, font: Font): number {
  const table = font === 'bold' ? BOLD : REG;
  let width = 0;
  for (const ch of winAnsi(text)) {
    const code = ch.charCodeAt(0);
    if (code === 0xb7) width += 278;
    else if (code === 0xd7) width += 584;
    else width += code >= 32 && code <= 126 ? table[code - 32] : 556;
  }
  return (width * size) / 1000;
}

/** Greedy wrap against measured widths, so a line never crosses the margin. */
export function wrap(text: string, size: number, font: Font, maxWidth: number): string[] {
  const words = winAnsi(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next, size, font) <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    // An identifier is one long token with no space to break at, so a word wider
    // than the box is cut where it fits. A clipped id is worse than a wrapped one.
    let rest = word;
    while (measure(rest, size, font) > maxWidth) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(rest.slice(0, cut), size, font) > maxWidth) cut -= 1;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

type Image = { width: number; height: number; rgb: Buffer };

/** A canvas PNG, flattened onto white, as an image the PDF can draw. */
export function readPng(bytes: Buffer): Image | null {
  try {
    const png = PNG.sync.read(bytes);
    const rgb = Buffer.alloc(png.width * png.height * 3);
    for (let i = 0, j = 0; i < png.data.length; i += 4, j += 3) {
      const alpha = png.data[i + 3] / 255;
      rgb[j] = Math.round(png.data[i] * alpha + 255 * (1 - alpha));
      rgb[j + 1] = Math.round(png.data[i + 1] * alpha + 255 * (1 - alpha));
      rgb[j + 2] = Math.round(png.data[i + 2] * alpha + 255 * (1 - alpha));
    }
    return { width: png.width, height: png.height, rgb };
  } catch {
    return null;
  }
}

export class Pdf {
  private pages: string[][] = [];
  private current: string[] = [];
  private cursor = 0;
  private lastBaseline = 0;
  private footerText = '';
  private images: Image[] = [];
  readonly margin = 52;
  readonly width = A4.w - 104;
  readonly bottom = A4.h - 64;

  constructor() {
    this.addPage();
  }

  private addPage() {
    if (this.current.length) this.pages.push(this.current);
    this.current = [];
    this.cursor = this.margin;
  }

  /** Start a new page when the next block would cross the bottom margin. */
  need(height: number) {
    if (this.cursor + height > this.bottom) this.addPage();
  }

  gap(height: number) {
    this.cursor += height;
  }

  private put(text: string, x: number, size: number, font: Font, color: [number, number, number]) {
    const y = A4.h - this.cursor - size;
    this.lastBaseline = y;
    this.current.push(`BT ${color[0]} ${color[1]} ${color[2]} rg /${font === 'bold' ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escape(winAnsi(text))}) Tj ET`);
  }

  text(text: string, opts: { size?: number; font?: Font; color?: [number, number, number]; align?: Align; indent?: number; leading?: number } = {}) {
    const size = opts.size ?? 10;
    const font = opts.font ?? 'regular';
    const color = opts.color ?? INK;
    const leading = opts.leading ?? size * 1.35;
    const indent = opts.indent ?? 0;
    const maxWidth = this.width - indent;
    const lines = wrap(text, size, font, maxWidth);
    this.need(lines.length * leading);
    for (const line of lines) {
      const x = opts.align === 'right' ? this.margin + indent + (maxWidth - measure(line, size, font)) : this.margin + indent;
      this.put(line, x, size, font, color);
      this.cursor += leading;
    }
  }

  /**
   * Text on the baseline the last text() call used, right-aligned. This is how a
   * badge sits level with the heading beside it instead of a guessed few points
   * above or below.
   */
  aside(text: string, opts: { size?: number; font?: Font; color?: [number, number, number] } = {}) {
    const size = opts.size ?? 9;
    const font = opts.font ?? 'regular';
    const line = winAnsi(text);
    const x = this.margin + this.width - measure(line, size, font);
    this.current.push(`BT ${(opts.color ?? INK)[0]} ${(opts.color ?? INK)[1]} ${(opts.color ?? INK)[2]} rg /${font === 'bold' ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${this.lastBaseline.toFixed(2)} Tm (${escape(line)}) Tj ET`);
  }

  /** The line every page carries at the foot, with its page number. */
  footer(text: string) {
    this.footerText = text;
  }

  /** A label on the left and a figure on the right, on one baseline. */
  row(label: string, value: string, opts: { size?: number; bold?: boolean; color?: [number, number, number]; strong?: boolean; valueShare?: number } = {}) {
    const size = opts.size ?? 10;
    const font: Font = opts.bold || opts.strong ? 'bold' : 'regular';
    const leading = size * 1.5;
    const share = opts.valueShare ?? 0.38;
    const labelLines = wrap(label, size, 'regular', this.width * (1 - share));
    const valueLines = wrap(value, size, font, this.width * share);
    const lines = Math.max(labelLines.length, valueLines.length);
    this.need(lines * leading);
    for (let i = 0; i < lines; i += 1) {
      if (labelLines[i]) this.put(labelLines[i], this.margin, size, 'regular', opts.color ?? INK);
      if (valueLines[i]) {
        const line = valueLines[i];
        this.put(line, this.margin + this.width - measure(line, size, font), size, font, opts.color ?? INK);
      }
      this.cursor += leading;
    }
  }

  rule(color: [number, number, number] = HAIR, thickness = 0.6, gap = 8) {
    this.need(gap * 2);
    this.cursor += gap;
    const y = A4.h - this.cursor;
    this.current.push(`${color[0]} ${color[1]} ${color[2]} RG ${thickness} w ${this.margin} ${y.toFixed(2)} m ${(this.margin + this.width).toFixed(2)} ${y.toFixed(2)} l S`);
    this.cursor += gap;
  }

  /** A photograph, fitted inside a box and centred on the page width. */
  image(bytes: Buffer, opts: { maxWidth?: number; maxHeight?: number; caption?: string } = {}) {
    const image = readPng(bytes);
    if (!image) return false;
    const maxWidth = opts.maxWidth ?? 240;
    const maxHeight = opts.maxHeight ?? 220;
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    this.need(h + (opts.caption ? 26 : 12));
    const x = this.margin + (this.width - w) / 2;
    const y = A4.h - this.cursor - h;
    this.images.push(image);
    const name = `Im${this.images.length}`;
    this.current.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /${name} Do Q`);
    this.cursor += h + 8;
    if (opts.caption) this.text(opts.caption, { size: 8.5, color: MUTED, align: 'left' });
    return true;
  }

  finish(): Buffer {
    if (this.current.length) this.pages.push(this.current);
    this.current = [];
    if (this.footerText) {
      const total = this.pages.length;
      this.pages.forEach((page, index) => {
        const line = `${this.footerText} · Page ${index + 1} of ${total}`;
        page.push(`BT 0.36 0.42 0.5 rg /F1 8 Tf 1 0 0 1 ${this.margin.toFixed(2)} 34 Tm (${escape(winAnsi(line))}) Tj ET`);
        page.push(`0.78 0.81 0.86 RG 0.5 w ${this.margin} 44 m ${(this.margin + this.width).toFixed(2)} 44 l S`);
      });
    }
    // 1 catalog, 2 pages, 3 F1, 4 F2 are reserved so every other object keeps a
    // stable number from the first push onwards.
    const objects: (string | null)[] = [null, null, null, null];
    const push = (body: string) => {
      objects.push(body);
      return objects.length;
    };
    // 1 catalog, 2 pages, 3 F1, 4 F2, then one per image, then page + content pairs
    const imageIds: number[] = [];
    const catalog = 1;
    const pagesId = 2;
    const f1 = 3;
    const f2 = 4;
    for (const image of this.images) {
      const data = deflateSync(image.rgb);
      const id = push(`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>\nstream\n${data.toString('latin1')}\nendstream`);
      imageIds.push(id);
    }
    const pageIds: number[] = [];
    for (const content of this.pages) {
      const stream = deflateSync(Buffer.from(content.join('\n'), 'latin1'));
      const contentId = push(`<< /Filter /FlateDecode /Length ${stream.length} >>\nstream\n${stream.toString('latin1')}\nendstream`);
      const xobjects = imageIds.map((id, i) => `/Im${i + 1} ${id} 0 R`).join(' ');
      const pageId = push(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${xobjects} >> >> /Contents ${contentId} 0 R >>`);
      pageIds.push(pageId);
    }
    objects[0] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
    objects[2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

    const header = Buffer.from('%PDF-1.4\n', 'latin1');
    const chunks: Buffer[] = [header];
    let offset = header.length;
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(offset);
      const chunk = Buffer.from(`${i + 1} 0 obj\n${body ?? '<< >>'}\nendobj\n`, 'latin1');
      chunks.push(chunk);
      offset += chunk.length;
    });
    const xrefStart = offset;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const at of offsets) xref += `${String(at).padStart(10, '0')} 00000 n \n`;
    xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
    chunks.push(Buffer.from(xref, 'latin1'));
    return Buffer.concat(chunks);
  }
}
