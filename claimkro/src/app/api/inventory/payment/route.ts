import { productAccess, productError, json, ProductError } from '@/lib/product/access';

export const dynamic = 'force-dynamic';

/** Money that came in, tied to the movement it pays for when there is one. */
export async function POST(request: Request) {
  try {
    const { db, shop } = await productAccess();
    const body = (await request.json().catch(() => null)) as { amount?: unknown; payer?: unknown; method?: unknown; ref?: unknown; movementId?: unknown } | null;
    if (!body) throw new ProductError('Send the payment details.', 400);
    const rupees = Number(body.amount);
    if (!Number.isFinite(rupees) || rupees <= 0) throw new ProductError('Enter the amount that came in.', 400);
    const amount = Math.round(rupees * 100);
    let movementId: string | null = typeof body.movementId === 'string' && body.movementId ? body.movementId : null;
    if (movementId) {
      const owns = await db.stockMovement.findFirst({ where: { id: movementId, merchantId: shop.id }, select: { id: true } });
      if (!owns) throw new ProductError('That movement is not on this shop.', 400);
      const taken = await db.shopPayment.findUnique({ where: { movementId }, select: { id: true } });
      if (taken) throw new ProductError('That movement already has a payment against it.', 409);
    } else {
      // No movement named: the most recent movement that has no payment yet is
      // the one this money is most likely against, and the row says which.
      const open = await db.stockMovement.findFirst({ where: { merchantId: shop.id, payment: { is: null } }, orderBy: { saidAt: 'desc' }, select: { id: true } });
      movementId = open?.id ?? null;
    }
    const payment = await db.shopPayment.create({
      data: {
        merchantId: shop.id,
        amount,
        payer: typeof body.payer === 'string' ? body.payer.slice(0, 120) : null,
        method: typeof body.method === 'string' ? body.method.slice(0, 40) : null,
        ref: typeof body.ref === 'string' ? body.ref.slice(0, 80) : null,
        movementId,
      },
      include: { movement: { select: { qty: true, direction: true, item: { select: { name: true } } } } },
    });
    return json({ id: payment.id, amount: payment.amount, movementId, movement: payment.movement }, 201);
  } catch (e) {
    return productError(e);
  }
}
