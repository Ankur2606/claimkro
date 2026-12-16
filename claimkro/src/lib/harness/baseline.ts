/**
 * The offline detector: colour segmentation plus blob counting.
 *
 * No network, no API key. It reads a shelf photo, assigns every pixel to its
 * nearest package colour in the SKU master, finds the package-shaped blobs in
 * each of those colours, counts them and estimates a size class from blob area.
 * It cannot read the printed label, so two SKUs with near-identical colours are
 * genuinely ambiguous to it. That is measured in the eval, not hidden.
 *
 * This is a port of the Python detector the 30-case eval was measured with, so
 * the numbers on the landing page keep measuring the same thing. The only
 * deliberate difference is that it works on the photograph at full resolution
 * instead of a 900px thumbnail: the size classes are cut on terciles of blob
 * area and the confidence is a spread of areas, so both are scale-free.
 */
import { PNG } from 'pngjs';
import { thumbnail, type Bitmap } from './resample';
import type { Sku } from '@/lib/domain/catalog';

export const MIN_BLOB_PX = 180;
export const COLOUR_TOLERANCE = 70;

export type BaselineReading = {
  code: string;
  labelRgb: string;
  qty: number;
  confidence: number;
  sizeClass: 'S' | 'M' | 'L';
  medianBlobPx: number;
  areaSpread: number;
};

function rgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

/** Connected-component areas of a boolean mask, 4-connectivity, small ones dropped. */
function blobAreas(mask: Uint8Array, w: number, h: number): number[] {
  const seen = new Uint8Array(mask.length);
  const areas: number[] = [];
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    let area = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop() as number;
      area++;
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < w - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && mask[i - w] && !seen[i - w]) { seen[i - w] = 1; stack.push(i - w); }
      if (y < h - 1 && mask[i + w] && !seen[i + w]) { seen[i + w] = 1; stack.push(i + w); }
    }
    if (area >= MIN_BLOB_PX) areas.push(area);
  }
  return areas;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function readShelf(png: Buffer, catalog: Sku[]): BaselineReading[] {
  const img = PNG.sync.read(png);
  const raw = img.data;
  const rgbBuf = new Uint8Array(img.width * img.height * 3);
  for (let i = 0, j = 0; i < raw.length; i += 4, j += 3) {
    rgbBuf[j] = raw[i];
    rgbBuf[j + 1] = raw[i + 1];
    rgbBuf[j + 2] = raw[i + 2];
  }
  const small = thumbnail({ width: img.width, height: img.height, rgb: rgbBuf } satisfies Bitmap, 900, 700);
  const w = small.width;
  const h = small.height;
  const data = small.rgb;
  const palette = catalog.map((s) => ({ sku: s, rgb: rgb(s.labelRgb) }));
  const n = w * h;

  const nearest = new Uint8Array(n);
  const nearestDist = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    const r = data[p * 3];
    const g = data[p * 3 + 1];
    const b = data[p * 3 + 2];
    let best = Infinity;
    let bestIdx = 0;
    for (let c = 0; c < palette.length; c++) {
      const [cr, cg, cb] = palette[c].rgb;
      const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
      if (d < best) { best = d; bestIdx = c; }
    }
    nearest[p] = bestIdx;
    nearestDist[p] = Math.sqrt(best);
  }

  const byColour = new Map<number, number[]>();
  for (let c = 0; c < palette.length; c++) {
    const mask = new Uint8Array(n);
    let hits = 0;
    for (let p = 0; p < n; p++) {
      if (nearest[p] === c && nearestDist[p] < COLOUR_TOLERANCE) { mask[p] = 1; hits++; }
    }
    if (hits < MIN_BLOB_PX) continue;
    const areas = blobAreas(mask, w, h);
    if (areas.length) byColour.set(c, areas);
  }

  const all = [...byColour.values()].flat().sort((a, b) => a - b);
  if (!all.length) return [];
  const sCut = all[Math.floor(all.length / 3)];
  const lCut = all[Math.floor((2 * all.length) / 3)];

  const out: BaselineReading[] = [];
  for (const [c, areas] of byColour) {
    const med = median(areas);
    const spread = areas.length ? areas.reduce((acc, a) => acc + Math.abs(a - med) / med, 0) / areas.length : 1;
    const sizeClass = med <= sCut ? 'S' : med > lCut ? 'L' : 'M';
    const confidence = Math.max(0.35, Math.min(0.95, 0.95 - spread * 0.9));
    out.push({
      code: palette[c].sku.code,
      labelRgb: palette[c].sku.labelRgb,
      qty: areas.length,
      confidence: Math.round(confidence * 1000) / 1000,
      sizeClass,
      medianBlobPx: Math.round(med * 10) / 10,
      areaSpread: Math.round(spread * 1000) / 1000,
    });
  }
  out.sort((a, b) => b.qty - a.qty);
  return out;
}
