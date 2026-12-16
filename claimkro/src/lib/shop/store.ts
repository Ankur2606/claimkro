/**
 * The two things a merchant can ask for about his own data: a copy of it, and
 * its deletion. Both run on the rows the product holds, not on a summary.
 */
import type { PrismaClient } from '@prisma/client';

export type ShopExport = NonNullable<Awaited<ReturnType<typeof exportShop>>>;

/** Every row the product holds about one shop, in one object. */
export async function exportShop(db: PrismaClient, merchantId: string) {
  return db.merchant.findUnique({
    where: { id: merchantId },
    include: {
      policies: true,
      payments: { include: { lines: true } },
      settlements: true,
      scans: { include: { lines: true, valuation: true } },
      claims: { include: { evidence: true, checks: true } },
    },
  });
}

/**
 * The shop and everything hanging off it, children first, in one transaction,
 * so a failed delete leaves the shop as it was rather than half gone.
 */
export async function deleteShop(db: PrismaClient, merchantId: string) {
  return db.$transaction(async (tx) => {
    const claimIds = (await tx.claim.findMany({ where: { merchantId }, select: { id: true } })).map((c) => c.id);
    const scanIds = (await tx.scan.findMany({ where: { merchantId }, select: { id: true } })).map((s) => s.id);
    const paymentIds = (await tx.supplierPayment.findMany({ where: { merchantId }, select: { id: true } })).map((p) => p.id);

    const evidence = await tx.evidenceItem.deleteMany({ where: { claimId: { in: claimIds } } });
    const checks = await tx.checkResult.deleteMany({ where: { claimId: { in: claimIds } } });
    const claims = await tx.claim.deleteMany({ where: { merchantId } });
    const lines = await tx.stockLine.deleteMany({ where: { scanId: { in: scanIds } } });
    const valuations = await tx.valuation.deleteMany({ where: { scanId: { in: scanIds } } });
    const scans = await tx.scan.deleteMany({ where: { merchantId } });
    const purchaseLines = await tx.purchaseLine.deleteMany({ where: { paymentId: { in: paymentIds } } });
    const payments = await tx.supplierPayment.deleteMany({ where: { merchantId } });
    const settlements = await tx.settlement.deleteMany({ where: { merchantId } });
    const policies = await tx.policy.deleteMany({ where: { merchantId } });
    const shop = await tx.merchant.delete({ where: { id: merchantId } });

    return {
      shop: shop.id,
      removed: {
        policies: policies.count,
        payments: payments.count,
        purchase_lines: purchaseLines.count,
        settlements: settlements.count,
        scans: scans.count,
        stock_lines: lines.count,
        valuations: valuations.count,
        claims: claims.count,
        evidence: evidence.count,
        checks: checks.count,
      },
    };
  });
}

export type ShopInput = { name: string; city: string; paytmMid: string | null };

/**
 * The shop the owner just described. One shop per owner in this build, so a
 * second save updates the first rather than making a second one.
 */
export async function saveShop(db: PrismaClient, userId: string, input: ShopInput) {
  const existing = await db.merchant.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  if (existing) {
    return db.merchant.update({
      where: { id: existing.id },
      data: { name: input.name, city: input.city, paytmMid: input.paytmMid },
    });
  }
  return db.merchant.create({
    data: { ownerId: userId, name: input.name, city: input.city, paytmMid: input.paytmMid },
  });
}

export type PolicyInput = {
  insurer: string;
  policyNo: string;
  sumInsuredPaise: number;
  startsOn: Date;
  endsOn: Date;
};

/**
 * The policy the owner already holds. One per shop in this build, so a second
 * save corrects the first rather than stacking a second cover on the register.
 */
export async function savePolicy(db: PrismaClient, merchantId: string, input: PolicyInput) {
  const existing = await db.policy.findFirst({
    where: { merchantId },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  const data = {
    insurer: input.insurer,
    policyNo: input.policyNo,
    sumInsured: input.sumInsuredPaise,
    startsOn: input.startsOn,
    endsOn: input.endsOn,
  };
  if (existing) return db.policy.update({ where: { id: existing.id }, data });
  return db.policy.create({ data: { merchantId, ...data } });
}
