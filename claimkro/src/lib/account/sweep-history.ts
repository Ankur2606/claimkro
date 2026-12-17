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

/** The rows a sweep chart needs, oldest first, so a chart reads left to right. */
export function mapHistory(
  rows: { id: string; capturedAt: Date; valuation: { registerValue: number; statedCover: number } | null }[],
  keep = 12,
): SweepPoint[] {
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

/** One claim row in the shape the dashboard draws. */
export function mapClaim(claim: {
  status: string;
  lossType: string;
  sealedAt: Date | null;
  routedAt: Date | null;
  _count: { evidence: number; checks: number };
  checks: { result: string }[];
} | null): ClaimRow | null {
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

  return mapHistory(rows, keep);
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
  return mapClaim(claim);
}
