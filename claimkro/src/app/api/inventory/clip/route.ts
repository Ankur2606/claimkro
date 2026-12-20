import { productAccess, productError, json, ProductError } from '@/lib/product/access';

export const dynamic = 'force-dynamic';

/** The clip a movement was made from, so it can be heard again later. */
export async function GET(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const id = new URL(request.url).searchParams.get('id') ?? '';
    const movement = await db.stockMovement.findFirst({ where: { id, merchantId: shop.id }, select: { clip: true, transcript: true } });
    if (!movement?.clip) throw new ProductError('There is no clip kept for that movement.', 404);
    return json({ clip: movement.clip, transcript: movement.transcript });
  } catch (e) {
    return productError(e);
  }
}
