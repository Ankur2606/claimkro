/**
 * Downscaling that matches the offline detector's operating point.
 *
 * The detector was measured on a 900px-wide photograph, not on the camera's
 * full frame, and at that size the thin colour corridors between a carton's
 * label band and its edge start to break, which splits some cartons into two
 * blobs. That behaviour is part of what the 30-case eval measured, so the port
 * has to run at the same size to keep measuring the same thing. This is a
 * scaled bicubic resample (the same filter family the Python detector's
 * thumbnail used), not a nearest-neighbour shortcut, because the split only
 * happens when the resample is a real low-pass.
 */

const A = -0.5;

function cubic(x: number): number {
  const ax = Math.abs(x);
  if (ax <= 1) return (A + 2) * ax ** 3 - (A + 3) * ax ** 2 + 1;
  if (ax < 2) return A * ax ** 3 - 5 * A * ax ** 2 + 8 * A * ax - 4 * A;
  return 0;
}

function weights(srcLen: number, dstLen: number): { start: number[]; w: number[][] } {
  const scale = srcLen / dstLen;
  const support = 2 * Math.max(scale, 1);
  const start: number[] = [];
  const w: number[][] = [];
  for (let i = 0; i < dstLen; i++) {
    const center = (i + 0.5) * scale;
    const lo = Math.max(0, Math.floor(center - support));
    const hi = Math.min(srcLen - 1, Math.ceil(center + support));
    const row: number[] = [];
    let total = 0;
    for (let s = lo; s <= hi; s++) {
      const wt = cubic((s + 0.5 - center) / Math.max(scale, 1));
      row.push(wt);
      total += wt;
    }
    for (let k = 0; k < row.length; k++) row[k] /= total || 1;
    start.push(lo);
    w.push(row);
  }
  return { start, w };
}

export type Bitmap = { width: number; height: number; rgb: Uint8Array };

/** Fit inside maxW × maxH the way a thumbnail does: width first, then height. */
export function thumbnail(src: Bitmap, maxW: number, maxH: number): Bitmap {
  let w = src.width;
  let h = src.height;
  if (w > maxW) {
    h = Math.max(Math.round((h * maxW) / w), 1);
    w = maxW;
  }
  if (h > maxH) {
    w = Math.max(Math.round((w * maxH) / h), 1);
    h = maxH;
  }
  if (w === src.width && h === src.height) return src;

  const wx = weights(src.width, w);
  const wy = weights(src.height, h);

  // horizontal pass into a float buffer, then vertical
  const tmp = new Float32Array(w * src.height * 3);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      const row = wx.w[x];
      const off = wx.start[x];
      for (let k = 0; k < row.length; k++) {
        const p = ((y * src.width) + off + k) * 3;
        r += src.rgb[p] * row[k];
        g += src.rgb[p + 1] * row[k];
        b += src.rgb[p + 2] * row[k];
      }
      const q = (y * w + x) * 3;
      tmp[q] = r; tmp[q + 1] = g; tmp[q + 2] = b;
    }
  }

  const out = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const row = wy.w[y];
    const off = wy.start[y];
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < row.length; k++) {
        const p = ((off + k) * w + x) * 3;
        r += tmp[p] * row[k];
        g += tmp[p + 1] * row[k];
        b += tmp[p + 2] * row[k];
      }
      const q = (y * w + x) * 3;
      out[q] = Math.max(0, Math.min(255, Math.round(r)));
      out[q + 1] = Math.max(0, Math.min(255, Math.round(g)));
      out[q + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }
  return { width: w, height: h, rgb: out };
}
