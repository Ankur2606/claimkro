import { PrismaClient } from '@prisma/client';
import { BY_CODE, CATALOG } from '@/lib/domain/catalog';
import { inventoryCosts } from '@/lib/inventory/pricing';

const db = new PrismaClient();
(async () => {
  const merchant = await db.merchant.findFirst({ where: { name: 'INV test shop' }, select: { id: true, name: true } });
  if (!merchant) { console.log('no test shop'); process.exit(0); }
  const items = await db.stockItem.findMany({ where: { merchantId: merchant.id }, select: { name: true, unitCost: true } });
  console.log('shop', merchant.name, 'items', JSON.stringify(items));
  // The codes a shelf of dal and oil would produce.
  const codes = ['MASOOR-1K', 'TOOR-1K', 'MOONG-1K'].filter((c) => BY_CODE[c]);
  const sample = codes.length ? codes : CATALOG.slice(0, 3).map((s) => s.code);
  const found = await inventoryCosts(db, merchant.id, sample);
  console.log('codes tried', JSON.stringify(sample));
  console.log('priced from catalogue', JSON.stringify([...found]));
  const all = await inventoryCosts(db, merchant.id, CATALOG.map((s) => s.code));
  console.log('of', CATALOG.length, 'catalogue products,', all.size, 'now have a cost from this shop');
  await db.$disconnect();
})();
