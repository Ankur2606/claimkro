/**
 * The two reads the dashboard needs beside the shop payload: the sweeps before
 * this one, so the trend is drawn from real rows, and the latest claim, so the
 * screen can say where the claim is and what is waiting on the merchant.
 *
 * Nothing here invents a figure. A shop with one sweep gets one point, and the
 * screen says so rather than drawing a line through a single dot.
 */
import type { PrismaClient } from '@prisma/client';

export type SweepPoint = {
  id: string;
  capturedAt: string;
  registerPaise: number;
  coverPaise: number;
};

export type ClaimRow = {
  status: string;
  lossType: string;
  sealedAt: string | null;
  routedAt: string | null;
  evidence: number;
  checks: number;
  flagged: number;
};

/** Oldest first, so a chart reads left to right. */
export async function loadSweepHistory(db: PrismaClient, merchantId: string, keep = 12): Promise<SweepPoint[]> {
  const rows = await db.scan.findMany({
    where: { merchantId },
    orderBy: { capturedAt: 'desc' },
    take: keep * 2,
    select: {
      id: true,
      capturedAt: true,
      valuation: { select: { registerValue: true, statedCover: true } },
    },
  });

  const points: SweepPoint[] = [];
  for (const row of rows) {
    if (!row.valuation) continue;
    points.push({
      id: row.id,
      capturedAt: row.capturedAt.toISOString(),
      registerPaise: row.valuation.registerValue,
      coverPaise: row.valuation.statedCover,
    });
    if (points.length >= keep) break;
  }
  return points.reverse();
}

export async function loadLatestClaim(db: PrismaClient, merchantId: string): Promise<ClaimRow | null> {
  const claim = await db.claim.findFirst({
    where: { merchantId },
    orderBy: { lossAt: 'desc' },
    select: {
      status: true,
      lossType: true,
      sealedAt: true,
      routedAt: true,
      _count: { select: { evidence: true, checks: true } },
      checks: { select: { result: true } },
    },
  });
  if (!claim) return null;

  return {
    status: claim.status,
    lossType: claim.lossType,
    sealedAt: claim.sealedAt ? claim.sealedAt.toISOString() : null,
    routedAt: claim.routedAt ? claim.routedAt.toISOString() : null,
    evidence: claim._count.evidence,
    checks: claim._count.checks,
    flagged: claim.checks.filter((c) => c.result === 'FLAG').length,
  };
}
