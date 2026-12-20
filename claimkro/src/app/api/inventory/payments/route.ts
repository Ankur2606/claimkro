import { productAccess, productError, json, ProductError } from '@/lib/product/access';
import { splitCsv } from '@/lib/inventory/catalogue';

export const dynamic = 'force-dynamic';

/**
 * The payment import. One row per payment, with the party, the amount and,
 * where the export names it, the product the money is against. A row that names
 * a product is tied to that product's latest movement, so the trail reads
 * catalogue, movement, payment, stock.
 */
export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const text = await request.text();
    if (!text.trim()) throw new ProductError('The file was empty.', 400);
    const table = splitCsv(text);
    if (table.length < 2) throw new ProductError('No payment rows were found in that file.', 400);
    const header = table[0].map((h) => h.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim());
    const col = (words: string[]) => header.findIndex((h) => words.some((w) => h === w || h.includes(w)));
    const iAmount = col(['amount', 'paid', 'received', 'rupees', 'value']);
    const iPayer = col(['party', 'customer', 'payer', 'from', 'name', 'shop']);
    const iItem = col(['product', 'item', 'goods']);
    const iRef = col(['ref', 'utr', 'txn', 'reference']);
    if (iAmount < 0) throw new ProductError('The file needs a column for the amount.', 400);

    let saved = 0;
    let tied = 0;
    for (const line of table.slice(1)) {
      const amount = Math.round(Number((line[iAmount] ?? '').replace(/[^0-9.]/g, '')) * 100);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const itemName = iItem >= 0 ? (line[iItem] ?? '').trim() : '';
      let movementId: string | null = null;
      if (itemName) {
        const item = await db.stockItem.findFirst({ where: { merchantId: shop.id, name: { contains: itemName, mode: 'insensitive' } }, select: { id: true } });
        if (item) {
          const open = await db.stockMovement.findFirst({ where: { merchantId: shop.id, itemId: item.id, payment: { is: null } }, orderBy: { saidAt: 'desc' }, select: { id: true } });
          movementId = open?.id ?? null;
        }
      }
      if (!movementId) {
        const open = await db.stockMovement.findFirst({ where: { merchantId: shop.id, payment: { is: null } }, orderBy: { saidAt: 'desc' }, select: { id: true } });
        movementId = open?.id ?? null;
      }
      await db.shopPayment.create({
        data: {
          merchantId: shop.id,
          amount,
          payer: iPayer >= 0 ? ((line[iPayer] ?? '').trim().slice(0, 120) || null) : null,
          ref: iRef >= 0 ? ((line[iRef] ?? '').trim().slice(0, 80) || null) : null,
          method: 'import',
          movementId,
        },
      });
      saved += 1;
      if (movementId) tied += 1;
    }
    if (!saved) throw new ProductError('No payment rows had an amount in them.', 400);
    return json({ saved, tied }, 201);
  } catch (e) {
    return productError(e);
  }
}
