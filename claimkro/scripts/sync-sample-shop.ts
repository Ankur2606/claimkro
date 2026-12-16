/**
 * Bring the sample shop's rows to the five bay register, in the live database.
 *
 * The dashboard reads the run in the tree; the policy card, /policy and /claims
 * read rows. Run this after a payload change so the rows follow the run instead
 * of the site holding two different shops.
 */
import { PrismaClient } from '@prisma/client';
import { syncSampleShop, DEMO_EMAIL } from '../src/lib/auth/demo';

const db = new PrismaClient();

(async () => {
  const user = await db.user.findUnique({ where: { email: DEMO_EMAIL }, select: { id: true } });
  if (!user) throw new Error('the sample shop does not exist yet: open a demo session first');
  const merchant = await db.merchant.findFirst({ where: { ownerId: user.id }, select: { id: true } });
  if (!merchant) throw new Error('the sample shop has no merchant row');

  const before = await db.policy.findFirst({ where: { merchantId: merchant.id }, select: { sumInsured: true } });
  const beforeScan = await db.scan.findFirst({ where: { merchantId: merchant.id }, orderBy: { capturedAt: 'desc' }, select: { valuation: { select: { registerValue: true } } } });

  const { changed } = await syncSampleShop(db, merchant.id);

  const after = await db.policy.findFirst({ where: { merchantId: merchant.id }, select: { sumInsured: true } });
  const afterScan = await db.scan.findFirst({ where: { merchantId: merchant.id }, orderBy: { capturedAt: 'desc' }, select: { valuation: { select: { registerValue: true } } } });
  console.log('policy before', (before?.sumInsured ?? 0) / 100, 'after', (after?.sumInsured ?? 0) / 100);
  console.log('register before', (beforeScan?.valuation?.registerValue ?? 0) / 100, 'after', (afterScan?.valuation?.registerValue ?? 0) / 100);
  console.log('changed:', changed.length ? changed.join('; ') : 'nothing, the rows already agree');
  await db.$disconnect();
})().catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
