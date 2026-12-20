import { createHash } from 'node:crypto';
import { productAccess, productError, json, ProductError } from '@/lib/product/access';

export const dynamic = 'force-dynamic';

/**
 * The confirm path: the words named no product, the shopkeeper picked one, and
 * the movement is written with the transcript and the clip that produced it.
 */
export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const body = (await request.json().catch(() => null)) as { itemId?: unknown; qty?: unknown; direction?: unknown; transcript?: unknown; clip?: unknown } | null;
    if (!body) throw new ProductError('Send the movement.', 400);
    const itemId = typeof body.itemId === 'string' ? body.itemId : '';
    const qty = Math.round(Number(body.qty));
    const direction = body.direction === 'out' ? 'out' : body.direction === 'in' ? 'in' : null;
    if (!itemId || !direction || !Number.isFinite(qty) || qty <= 0) throw new ProductError('Pick the product, the direction and how many.', 400);
    const item = await db.stockItem.findFirst({ where: { id: itemId, merchantId: shop.id }, select: { id: true, name: true, qty: true } });
    if (!item) throw new ProductError('That product is not on this shop.', 404);
    const transcript = typeof body.transcript === 'string' ? body.transcript.slice(0, 500) : null;
    const clip = typeof body.clip === 'string' && body.clip.length <= 600_000 && body.clip.startsWith('data:audio/') ? body.clip : null;
    const clipSha256 = clip ? createHash('sha256').update(clip).digest('hex') : null;
    const nextQty = direction === 'in' ? item.qty + qty : Math.max(0, item.qty - qty);
    const [movement] = await db.$transaction([
      db.stockMovement.create({ data: { merchantId: shop.id, itemId: item.id, direction, qty, source: 'voice', transcript, clip, clipSha256 }, select: { id: true } }),
      db.stockItem.update({ where: { id: item.id }, data: { qty: nextQty }, select: { id: true } }),
    ]);
    return json({ movementId: movement.id, item: { id: item.id, name: item.name, qtyAfter: nextQty } }, 201);
  } catch (e) {
    return productError(e);
  }
}
