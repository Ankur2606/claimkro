import { productAccess, productError, json, ProductError } from '@/lib/product/access';
import { parseKhatabook } from '@/lib/inventory/catalogue';

export const dynamic = 'force-dynamic';

/**
 * A Khatabook or udhaar export lands as a source document. Its rows are kept as
 * they were read, and the totals it carries are what the page shows, so credit
 * sales stop being invisible without the shop having to retype anything.
 */
export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const text = await request.text();
    if (!text.trim()) throw new ProductError('The file was empty.', 400);
    if (text.length > 2_000_000) throw new ProductError('That file is too large. Keep it under 2 MB.', 400);
    const parsed = parseKhatabook(text);
    if (!parsed.rows.length) throw new ProductError('No rows with a party name were found in that file.', 400);
    const total = parsed.rows.reduce((sum, r) => sum + r.amount, 0);
    const doc = await db.sourceDoc.create({
      data: {
        merchantId: shop.id,
        kind: 'khatabook',
        filename: (request.headers.get('x-filename') ?? 'khatabook.csv').slice(0, 120),
        mime: 'text/csv',
        bytes: text.length,
        rows: parsed.rows.length,
        summary: { total, parties: new Set(parsed.rows.map((r) => r.party)).size, sample: parsed.rows.slice(0, 20) },
      },
    });
    return json({ docId: doc.id, rows: parsed.rows.length, total, parties: new Set(parsed.rows.map((r) => r.party)).size }, 201);
  } catch (e) {
    return productError(e);
  }
}
