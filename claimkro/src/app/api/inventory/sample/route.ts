import { productAccess, productError, json } from '@/lib/product/access';

export const dynamic = 'force-dynamic';

/**
 * One control that fills the page for a demo: a catalogue, a few movements and a
 * payment already tied to one of them. Everything it writes is marked as sample
 * data, so nothing on the screen can be mistaken for the shop's own record.
 */
const SAMPLE = [
  { name: 'Sample · Masoor Dal 1kg', qty: 24, unitCost: 9500, unitPrice: 12000 },
  { name: 'Sample · Toor Dal 1kg', qty: 18, unitCost: 13000, unitPrice: 16500 },
  { name: 'Sample · Sarson Tel 1L', qty: 12, unitCost: 18000, unitPrice: 22000 },
  { name: 'Sample · Sabut Moong 1kg', qty: 15, unitCost: 14000, unitPrice: 17500 },
  { name: 'Sample · Chana Dal 1kg', qty: 20, unitCost: 9000, unitPrice: 11500 },
  { name: 'Sample · Basmati Rice 5kg', qty: 8, unitCost: 42000, unitPrice: 52000 },
  { name: 'Sample · Refined Oil 5L', qty: 6, unitCost: 95000, unitPrice: 112000 },
  { name: 'Sample · Sugar 1kg', qty: 30, unitCost: 4400, unitPrice: 5500 },
];

export async function POST() {
  try {
    const { db, shop } = await productAccess();
    let items = 0;
    const byName = new Map<string, string>();
    for (const row of SAMPLE) {
      const item = await db.stockItem.upsert({
        where: { merchantId_name: { merchantId: shop.id, name: row.name } },
        create: { merchantId: shop.id, name: row.name, qty: row.qty, unitCost: row.unitCost, unitPrice: row.unitPrice },
        update: { unitCost: row.unitCost, unitPrice: row.unitPrice },
        select: { id: true, qty: true },
      });
      byName.set(row.name, item.id);
      items += 1;
    }
    const movements: { name: string; direction: 'in' | 'out'; qty: number; transcript: string }[] = [
      { name: 'Sample · Masoor Dal 1kg', direction: 'in', qty: 12, transcript: 'sample: masoor dal barah pack kharida' },
      { name: 'Sample · Toor Dal 1kg', direction: 'out', qty: 4, transcript: 'sample: toor dal char pack becha' },
      { name: 'Sample · Sarson Tel 1L', direction: 'in', qty: 6, transcript: 'sample: sarson tel chhe pack kharida' },
      { name: 'Sample · Sugar 1kg', direction: 'out', qty: 10, transcript: 'sample: sugar das pack becha' },
    ];
    let written = 0;
    let firstPaymentMovement: string | null = null;
    for (const m of movements) {
      const itemId = byName.get(m.name);
      if (!itemId) continue;
      const item = await db.stockItem.findUnique({ where: { id: itemId }, select: { qty: true } });
      const next = m.direction === 'in' ? (item?.qty ?? 0) + m.qty : Math.max(0, (item?.qty ?? 0) - m.qty);
      const movement = await db.stockMovement.create({
        data: { merchantId: shop.id, itemId, direction: m.direction, qty: m.qty, source: 'sample', transcript: m.transcript, note: 'Sample data' },
        select: { id: true },
      });
      await db.stockItem.update({ where: { id: itemId }, data: { qty: next } });
      written += 1;
      if (!firstPaymentMovement && m.direction === 'in') firstPaymentMovement = movement.id;
    }
    let payment = 0;
    if (firstPaymentMovement) {
      const existing = await db.shopPayment.findUnique({ where: { movementId: firstPaymentMovement }, select: { id: true } });
      if (!existing) {
        await db.shopPayment.create({ data: { merchantId: shop.id, amount: 114000, payer: 'Sample · Sharma Kirana', method: 'UPI', ref: 'SAMPLE-001', movementId: firstPaymentMovement } });
        payment = 1;
      }
    }
    return json({ items, movements: written, payment, sample: true }, 201);
  } catch (e) {
    return productError(e);
  }
}
