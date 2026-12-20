import type { Access } from '@/lib/product/access';

export type InventorySnapshot = Awaited<ReturnType<typeof loadInventory>>;

/**
 * The four things the inventory page reads, in one round trip: what the shop
 * holds, what moved and why, what came in, and the files it was read from.
 */
export async function loadInventory(access: Access) {
  const merchantId = access.shop.id;
  const [items, movements, payments, docs] = await Promise.all([
    access.db.stockItem.findMany({ where: { merchantId }, orderBy: [{ name: 'asc' }], take: 400 }),
    access.db.stockMovement.findMany({ where: { merchantId }, orderBy: [{ saidAt: 'desc' }], take: 30, include: { item: { select: { name: true } }, payment: { select: { id: true, amount: true } } } }),
    access.db.shopPayment.findMany({ where: { merchantId }, orderBy: [{ receivedAt: 'desc' }], take: 20, include: { movement: { select: { id: true, qty: true, direction: true, item: { select: { name: true } } } } } }),
    access.db.sourceDoc.findMany({ where: { merchantId }, orderBy: [{ uploadedAt: 'desc' }], take: 10 }),
  ]);
  const stockValue = items.reduce((sum, item) => sum + item.qty * item.unitCost, 0);
  const packs = items.reduce((sum, item) => sum + item.qty, 0);
  return {
    items: items.map((item) => ({ id: item.id, name: item.name, unit: item.unit, qty: item.qty, unitCost: item.unitCost, unitPrice: item.unitPrice, value: item.qty * item.unitCost })),
    movements: movements.map((m) => ({
      id: m.id,
      direction: m.direction,
      qty: m.qty,
      itemName: m.item.name,
      transcript: m.transcript,
      saidAt: m.saidAt.toISOString(),
      hasClip: Boolean(m.clip),
      payment: m.payment ? { id: m.payment.id, amount: m.payment.amount } : null,
    })),
    payments: payments.map((p) => ({
      id: p.id,
      amount: p.amount,
      receivedAt: p.receivedAt.toISOString(),
      payer: p.payer,
      method: p.method,
      ref: p.ref,
      movement: p.movement ? { id: p.movement.id, qty: p.movement.qty, direction: p.movement.direction, itemName: p.movement.item.name } : null,
    })),
    docs: docs.map((d) => ({ id: d.id, kind: d.kind, filename: d.filename, rows: d.rows, uploadedAt: d.uploadedAt.toISOString(), summary: d.summary as Record<string, unknown> | null })),
    totals: { items: items.length, packs, stockValue, movements: movements.length },
  };
}
