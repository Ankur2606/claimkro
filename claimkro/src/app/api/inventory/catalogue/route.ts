import { productAccess, productError, json, ProductError } from '@/lib/product/access';
import { parseCatalogue } from '@/lib/inventory/catalogue';

export const dynamic = 'force-dynamic';

/**
 * The catalogue upload. The whole inventory is set from the file: a product in
 * the file is created or updated with its quantity and its cost, and a product
 * the file no longer mentions is left alone rather than deleted, because a shop
 * that leaves a line out of one export has not thrown the stock away.
 */
export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const text = await request.text();
    if (!text.trim()) throw new ProductError('The file was empty.', 400);
    if (text.length > 2_000_000) throw new ProductError('That file is too large. Keep it under 2 MB.', 400);
    const parsed = parseCatalogue(text);
    if (!parsed.rows.length) throw new ProductError('No rows with a product name were found in that file.', 400);

    let created = 0;
    let updated = 0;
    for (const row of parsed.rows) {
      const existing = await db.stockItem.findUnique({ where: { merchantId_name: { merchantId: shop.id, name: row.name } }, select: { id: true } });
      await db.stockItem.upsert({
        where: { merchantId_name: { merchantId: shop.id, name: row.name } },
        create: { merchantId: shop.id, name: row.name, qty: row.qty, unitCost: row.unitCost, unitPrice: row.unitPrice },
        update: { qty: row.qty, unitCost: row.unitCost, unitPrice: row.unitPrice ?? undefined },
      });
      if (existing) updated += 1; else created += 1;
    }
    const doc = await db.sourceDoc.create({
      data: {
        merchantId: shop.id,
        kind: 'catalogue',
        filename: (request.headers.get('x-filename') ?? 'catalogue.csv').slice(0, 120),
        mime: 'text/csv',
        bytes: text.length,
        rows: parsed.rows.length,
        summary: { created, updated, skipped: parsed.skipped },
      },
    });
    return json({ created, updated, skipped: parsed.skipped, rows: parsed.rows.length, docId: doc.id }, 201);
  } catch (e) {
    return productError(e);
  }
}
