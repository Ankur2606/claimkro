import { PrismaClient } from '@prisma/client';
const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL! } } });
(async () => {
  const s = await db.merchant.findFirst({ where: { paytmMid: 'sample:workspace' }, orderBy: { createdAt: 'desc' }, select: { id: true } });
  let scan = null;
  if (s) {
    scan = await db.scan.findFirst({ where: { merchantId: s.id, valuation: { isNot: null }, status: 'captured' }, orderBy: { capturedAt: 'desc' }, select: { id: true } });
  }
  console.log(JSON.stringify({ merchant: s ? s.id : null, scan: scan ? scan.id : null }));
  await db.$disconnect();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
