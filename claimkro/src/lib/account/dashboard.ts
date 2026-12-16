/**
 * One shop's own rows, in the shape the dashboard draws.
 *
 * Every figure the screen prints comes from here, and everything here comes
 * from the database. There is no fixture fallback: an account with no policy
 * gets an empty state rather than the demo shop's numbers.
 */
import type { PrismaClient } from '@prisma/client';

export type DashboardSweep = {
  id: string;
  capturedAt: string;
  photos: number;
  status: string;
  lines: number;
  valuation: {
    registerPaise: number;
    bandLowPaise: number;
    bandHighPaise: number;
    statedCoverPaise: number;
    shortfallPct: number;
    merchantBornePaise: number;
    proposedCoverPaise: number;
  } | null;
};

export type Dashboard = {
  email: string;
  shop: { name: string; city: string; paytmMid: string | null } | null;
  policy: {
    insurer: string;
    policyNo: string;
    product: string;
    sumInsuredPaise: number;
    startsOn: string;
    endsOn: string;
  } | null;
  sweep: DashboardSweep | null;
  sweeps: number;
};

export async function loadDashboard(db: PrismaClient, userId: string, merchantId: string): Promise<Dashboard> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  const merchant = await db.merchant.findUnique({
    where: { id: merchantId },
    select: {
      name: true,
      city: true,
      paytmMid: true,
      policies: { orderBy: { createdAt: 'desc' }, take: 1 },
      scans: {
        orderBy: { capturedAt: 'desc' },
        take: 1,
        select: {
          id: true,
          capturedAt: true,
          photos: true,
          status: true,
          _count: { select: { lines: true } },
          valuation: true,
        },
      },
    },
  });
  const sweeps = await db.scan.count({ where: { merchantId } });
  const policy = merchant?.policies[0] ?? null;
  const scan = merchant?.scans[0] ?? null;

  return {
    email: user?.email ?? '',
    shop: merchant ? { name: merchant.name, city: merchant.city, paytmMid: merchant.paytmMid } : null,
    policy: policy
      ? {
          insurer: policy.insurer,
          policyNo: policy.policyNo,
          product: policy.product,
          sumInsuredPaise: policy.sumInsured,
          startsOn: policy.startsOn.toISOString(),
          endsOn: policy.endsOn.toISOString(),
        }
      : null,
    sweep: scan
      ? {
          id: scan.id,
          capturedAt: scan.capturedAt.toISOString(),
          photos: scan.photos,
          status: scan.status,
          lines: scan._count.lines,
          valuation: scan.valuation
            ? {
                registerPaise: scan.valuation.registerValue,
                bandLowPaise: scan.valuation.bandLow,
                bandHighPaise: scan.valuation.bandHigh,
                statedCoverPaise: scan.valuation.statedCover,
                shortfallPct: scan.valuation.shortfallPct,
                merchantBornePaise: scan.valuation.merchantBorne,
                proposedCoverPaise: scan.valuation.proposedCover,
              }
            : null,
        }
      : null,
    sweeps,
  };
}
