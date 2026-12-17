import { PrismaClient } from '@prisma/client';
import { claimSource } from '@/lib/product/claims';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
(async () => {
  const shopId = process.env.SHOP!;
  const shop = await db.merchant.findUnique({ where: { id: shopId }, select: { id:true, name:true } });
  const access = { db, shop, sample: true } as any;
  const latest = await claimSource(access, undefined);
  const scans = await db.scan.count({ where: { merchantId: shopId, status: 'captured', valuation: { isNot: null } } });
  const newest = await db.scan.findFirst({ where: { merchantId: shopId, status:'captured', valuation:{isNot:null} }, orderBy: { capturedAt: 'desc' }, select: { id:true, capturedAt:true, _count:{select:{lines:true}} } });
  console.log(JSON.stringify({shop: shop?.name, capturedScans: scans, newest: newest?.id, lines: newest?._count.lines, sourceWithNoId: latest ? {registerPaise: latest.registerPaise, lines: latest.lines.length, date: latest.date} : null}));
  await db.$disconnect();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
