import { NextResponse } from 'next/server';
import { readShelf } from '@/lib/harness/baseline';
import { matchLine } from '@/lib/harness/match';
import { CATALOG } from '@/lib/domain/catalog';
import { evaluate } from '@/lib/domain/averageClause';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BAND = 0.03;
const FLOOR = 0.55;
const SHELF_NAME: Record<string, string> = {
  storeroom: 'Storeroom',
  counter: 'Counter',
  'back shelf': 'Back shelf',
  backshelf: 'Back shelf',
};

/**
 * Read one photograph the phone just took, with no model and no key.
 *
 * This is the deterministic half of the harness: the offline colour and blob
 * detector reads the pixels, the matcher places each line on a SKU, and the
 * same confidence floor the model judge is held to decides what is accepted and
 * what goes back to the owner as a question. What it does not do is narrate: no
 * judge ran, the response says so, and the screen must not imply otherwise.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { image?: string; shelf?: string };

  const dataUrl = typeof body.image === 'string' ? body.image : '';
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  if (!base64 || !/^[A-Za-z0-9+/=\s]+$/.test(base64)) {
    return NextResponse.json({ error: 'send the frame as a PNG data URL' }, { status: 400 });
  }
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length < 1024 || bytes.length > 12 * 1024 * 1024) {
    return NextResponse.json({ error: 'that frame is not a usable size' }, { status: 400 });
  }

  const shelf = SHELF_NAME[(body.shelf ?? 'storeroom').toLowerCase()] ?? 'Storeroom';
  const started = Date.now();

  let readings;
  try {
    readings = readShelf(bytes, CATALOG);
  } catch {
    return NextResponse.json({ error: 'that frame could not be decoded as a PNG' }, { status: 400 });
  }

  const lines = readings.map((reading, index) => {
    const match = matchLine({ labelRgb: reading.labelRgb, sizeClass: reading.sizeClass });
    const confidence = Math.min(reading.confidence, match.score);
    const ambiguous = match.ambiguousWith.length > 0;
    const decision = !match.sku ? 'reject' : ambiguous || confidence < FLOOR ? 'ask' : 'accept';
    const valuePaise = match.sku ? match.sku.costPaise * reading.qty : 0;
    return {
      lineId: `L${index + 1}`,
      shelf,
      skuCode: match.sku?.code ?? reading.code,
      skuName: match.sku?.name ?? null,
      qty: reading.qty,
      unitCostPaise: match.sku?.costPaise ?? 0,
      valuePaise,
      confidence: Math.round(confidence * 100) / 100,
      readConfidence: Math.round(reading.confidence * 100) / 100,
      matchScore: Math.round(match.score * 100) / 100,
      decision,
      reason: match.reason,
      question:
        decision === 'ask' && match.sku
          ? `${reading.qty} ${match.sku.brand} ${match.sku.pack} pada hai? Confidence ${confidence.toFixed(2)} hai, ek baar confirm kar dijiye.`
          : null,
    };
  });

  const accepted = lines.filter((l) => l.decision === 'accept');
  const registerPaise = accepted.reduce((sum, l) => sum + l.valuePaise, 0);

  const db = database();
  const account = db ? await getAccount() : null;
  const policy =
    db && account
      ? await db.policy.findFirst({
          where: { merchantId: account.merchantId },
          orderBy: { createdAt: 'desc' },
          select: { sumInsured: true, forgiveness: true },
        })
      : null;

  const valuation =
    registerPaise > 0
      ? (() => {
          const stated = policy?.sumInsured ?? 0;
          const under = stated > 0 ? evaluate(registerPaise, stated, policy?.forgiveness ?? 0.15) : null;
          return {
            registerValuePaise: registerPaise,
            bandLowPaise: Math.round(registerPaise * (1 - BAND)),
            bandHighPaise: Math.round(registerPaise * (1 + BAND)),
            statedSumInsuredPaise: stated,
            shortfallPct: under ? Math.round(under.shortfallPct * 10000) / 100 : null,
            totalLossBornePaise: under ? under.totalLossBornePaise : null,
            proposedSumInsuredPaise: Math.round(registerPaise * (1 + BAND)),
            basis: 'accepted lines only, at cost, from the offline detector on this frame',
          };
        })()
      : null;

  return NextResponse.json(
    {
      provider: 'baseline',
      judge: 'rules',
      note: 'No vision model and no judge ran on this frame. The detector read the pixels, the confidence floor decided what to accept, and lines under it came back as questions.',
      shelf,
      ms: Date.now() - started,
      floor: FLOOR,
      lines,
      accepted: accepted.length,
      asked: lines.filter((l) => l.decision === 'ask').length,
      valuation,
      frame: { bytes: bytes.length },
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
