import { randomUUID } from 'node:crypto';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { evaluate } from '@/lib/domain/averageClause';
import { readSession, SESSION_COOKIE } from '@/lib/auth/session';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

/**
 * The first sweep on a real account.
 *
 * The frames are hashed on the phone and only their digests arrive here, which
 * is what the sweep screen promises. The register value is the one figure the
 * merchant states himself, because this build has no settlements feed to read
 * it from; the screen says so in words. Everything below it, the band, the
 * covered share, the rupees he would carry, is computed here from his own
 * policy and nothing else.
 */
const BAND = 0.03;

export async function POST(request: Request) {
  const session = readSession(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return Response.json({ error: 'sign in to save a sweep' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment has no database' }, { status: 503 });

  const account = await getAccount();
  if (!account) return Response.json({ error: 'save your shop before your first sweep' }, { status: 409 });

  let body: { registerRupees?: unknown; photos?: unknown; frames?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: 'send the sweep as JSON' }, { status: 400 });
  }

  const registerRupees = Number(body.registerRupees);
  if (!Number.isFinite(registerRupees) || registerRupees <= 0) {
    return Response.json({ error: 'the stock value is a positive figure in rupees' }, { status: 400 });
  }
  const photos = Number(body.photos);
  if (!Number.isInteger(photos) || photos < 1 || photos > 12) {
    return Response.json({ error: 'a sweep carries between one and twelve frames' }, { status: 400 });
  }
  const frames = Array.isArray(body.frames) ? body.frames.slice(0, 12) : [];

  const policy = await db.policy.findFirst({
    where: { merchantId: account.merchantId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, sumInsured: true, forgiveness: true },
  });
  if (!policy) return Response.json({ error: 'add your policy before the first sweep' }, { status: 409 });

  const registerPaise = Math.round(registerRupees * 100);
  const under = evaluate(registerPaise, policy.sumInsured, policy.forgiveness);
  const bandLow = Math.round(registerPaise * (1 - BAND));
  const bandHigh = Math.round(registerPaise * (1 + BAND));

  const scan = await db.scan.create({
    data: {
      merchantId: account.merchantId,
      runId: randomUUID(),
      photos,
      status: 'captured',
      valuation: {
        create: {
          registerValue: registerPaise,
          bandLow,
          bandHigh,
          statedCover: policy.sumInsured,
          shortfallPct: Math.round(under.shortfallPct * 10000) / 100,
          merchantBorne: under.totalLossBornePaise,
          proposedCover: bandHigh,
          abstained: false,
          abstainReason: frames.length === 0 ? 'no frame digests arrived with this sweep' : null,
        },
      },
    },
    select: { id: true, capturedAt: true, photos: true, status: true },
  });

  return Response.json(
    {
      sweepId: scan.id,
      capturedAt: scan.capturedAt.toISOString(),
      photos: scan.photos,
      registerPaise,
      bandLowPaise: bandLow,
      bandHighPaise: bandHigh,
      statedCoverPaise: policy.sumInsured,
      shortfallPct: Math.round(under.shortfallPct * 10000) / 100,
      merchantBornePaise: under.totalLossBornePaise,
      proposedCoverPaise: bandHigh,
      verdict: under.verdict,
      frames: frames.length,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
