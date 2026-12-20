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

    // A product already on the shelf is the same product when the owner uploads
    // their own file, even if the line was put there by the sample load and still
    // carries its Sample prefix. Matching ignoring that prefix updates the line
    // and renames it, instead of leaving two rows for one product.
    const norm = (text: string) => text.toLowerCase().replace(/^sample\s*[·.]?\s*/i, '').trim();
    const existingItems = await db.stockItem.findMany({ where: { merchantId: shop.id }, select: { id: true, name: true } });
    let created = 0;
    let updated = 0;
    for (const row of parsed.rows) {
      const wanted = norm(row.name);
      const existing = existingItems.find((i) => norm(i.name) === wanted) ?? existingItems.find((i) => norm(i.name).includes(wanted) || wanted.includes(norm(i.name)));
      if (existing) {
        await db.stockItem.update({ where: { id: existing.id }, data: { name: row.name, qty: row.qty, unitCost: row.unitCost, unitPrice: row.unitPrice ?? undefined } });
        existing.name = row.name;
        updated += 1;
      } else {
        const made = await db.stockItem.create({ data: { merchantId: shop.id, name: row.name, qty: row.qty, unitCost: row.unitCost, unitPrice: row.unitPrice }, select: { id: true, name: true } });
        existingItems.push(made);
        created += 1;
      }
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
