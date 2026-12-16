import { randomUUID } from 'node:crypto';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';
import { evaluate } from '@/lib/domain/averageClause';
import { readSession, SESSION_COOKIE } from '@/lib/auth/session';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

/**
 * Keeping a sweep on the shop.
 *
 * The frames are hashed on the phone and only their digests arrive here, which
 * is what the sweep screen promises. The lines arrive with the decision the
 * confidence floor made, so the stored sweep carries what was accepted and what
 * was asked, not just a total. The dashboard and the claim file both read this
 * row, so the three screens quote one run.
 */
const BAND = 0.03;
const MAX_LINES = 80;

type InLine = { skuCode?: unknown; qty?: unknown; unitCostPaise?: unknown; confidence?: unknown; decision?: unknown; shelf?: unknown };

export async function POST(request: Request) {
  const session = readSession(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return Response.json({ error: 'sign in to save a sweep' }, { status: 401 });

  const db = database();
  if (!db) return Response.json({ error: 'this deployment has no database' }, { status: 503 });

  const account = await getAccount();
  if (!account) return Response.json({ error: 'save your shop before your first sweep' }, { status: 409 });

  let body: { registerRupees?: unknown; photos?: unknown; frames?: unknown; lines?: unknown; label?: unknown };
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
  const photoHashes = frames
    .map((f) => (f && typeof (f as { hash?: unknown }).hash === 'string' ? ((f as { hash: string }).hash as string) : ''))
    .filter((h) => /^[a-f0-9]{64}$/.test(h));

  const lines = (Array.isArray(body.lines) ? body.lines.slice(0, MAX_LINES) : [])
    .map((raw: InLine) => {
      const skuCode = typeof raw.skuCode === 'string' ? raw.skuCode : '';
      const qty = Number(raw.qty);
      const unitCost = Number(raw.unitCostPaise);
      const confidence = Number(raw.confidence);
      const decision = raw.decision === 'accept' || raw.decision === 'ask' || raw.decision === 'reject' ? raw.decision : 'ask';
      const shelf = typeof raw.shelf === 'string' && raw.shelf ? raw.shelf : 'Storeroom';
      if (!skuCode || !Number.isFinite(qty) || qty <= 0) return null;
      return {
        skuCode,
        shelf,
        qty: Math.round(qty),
        unitCost: Number.isFinite(unitCost) && unitCost > 0 ? Math.round(unitCost) : 0,
        confidence: Number.isFinite(confidence) ? confidence : 0,
        decision,
      };
    })
    .filter((l): l is { skuCode: string; shelf: string; qty: number; unitCost: number; confidence: number; decision: string } => l !== null);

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
  const label = typeof body.label === 'string' && body.label.trim() ? body.label.trim().slice(0, 40) : null;

  const scan = await db.scan.create({
    data: {
      merchantId: account.merchantId,
      runId: randomUUID(),
      photos,
      label,
      photoHashes,
      status: 'captured',
      lines: {
        create: lines.map((l) => ({
          skuCode: l.skuCode,
          shelf: l.shelf,
          qty: l.qty,
          unitCost: l.unitCost,
          confidence: l.confidence,
          decision: l.decision,
        })),
      },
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
          abstainReason: photoHashes.length === 0 ? 'no frame digests arrived with this sweep' : null,
        },
      },
    },
    select: { id: true, capturedAt: true, photos: true, status: true, label: true },
  });

  return Response.json(
    {
      sweepId: scan.id,
      label: scan.label,
      capturedAt: scan.capturedAt.toISOString(),
      photos: scan.photos,
      photoHashes: photoHashes.length,
      lines: lines.length,
      accepted: lines.filter((l) => l.decision === 'accept').length,
      asked: lines.filter((l) => l.decision === 'ask').length,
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
