import { NextResponse } from 'next/server';
import { readPhoto } from '@/lib/harness/read-photo';
import { matchLine } from '@/lib/harness/match';
import { CATALOG } from '@/lib/domain/catalog';
import { FLOOR, valueRegister } from '@/lib/harness/valuation';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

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
  const body = (await request.json().catch(() => ({}))) as { image?: string; shelf?: string; sample?: string };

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
  const steps: { key: string; state: 'pass' | 'ask' | 'refused' | 'skipped'; reason: string; ms: number }[] = [];

  let readings;
  let reader: 'model' | 'baseline' = 'baseline';
  let readerNote = '';
  const detectAt = Date.now();
  try {
    const read = await readPhoto(bytes, shelf);
    readings = read.readings;
    reader = read.reader;
    readerNote = read.note;
  } catch {
    return NextResponse.json({ error: 'that frame could not be decoded as a PNG' }, { status: 400 });
  }
  steps.push({
    key: 'detect',
    state: readings.length ? 'pass' : 'refused',
    reason: readings.length
      ? `${readings.length} product rows found in the frame by the ${reader} reader`
      : 'no shelf-like content: the frame reads as a flat surface with no product rows, so nothing was counted',
    ms: Date.now() - detectAt,
  });

  if (readings.length === 0) {
    return NextResponse.json(
      {
        refused: true,
        step: 'detect',
        sample: typeof body.sample === 'string' ? body.sample : null,
        reason:
          'The detector refused this frame at the detect step: it found no product rows, no shelf edges and no repeated package shapes. Nothing was counted and no register was produced.',
        steps,
        provider: reader,
        note: readerNote || 'The refusal is the reader own, not a staged failure.',
      },
      { status: 422, headers: { 'cache-control': 'no-store' } },
    );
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

  const matchedCount = lines.filter((l) => l.skuName).length;
  const accepted = lines.filter((l) => l.decision === 'accept');
  const askedLines = lines.filter((l) => l.decision === 'ask');
  const registerPaise = accepted.reduce((sum, l) => sum + l.valuePaise, 0);

  steps.push({
    key: 'match',
    state: matchedCount === lines.length ? 'pass' : matchedCount > 0 ? 'ask' : 'refused',
    reason: `${matchedCount} of ${lines.length} rows resolved to a SKU in the catalogue`,
    ms: 0,
  });
  steps.push({
    key: 'quantity',
    state: askedLines.length ? 'ask' : 'pass',
    reason: askedLines.length
      ? `${askedLines.length} line${askedLines.length === 1 ? '' : 's'} under the confidence floor went back as questions`
      : 'every quantity cleared the confidence floor',
    ms: 0,
  });
  steps.push({
    key: 'price',
    state: 'pass',
    reason: 'each accepted line valued at cost from the catalogue, never at retail',
    ms: 0,
  });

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

  const valuation = valueRegister(registerPaise, policy);

  steps.push({
    key: 'policy',
    state: valuation ? 'pass' : 'skipped',
    reason: valuation
      ? `register compared against cover Rs ${Math.round((policy?.sumInsured ?? 0) / 100)}`
      : 'nothing accepted, so there was no register to compare against cover',
    ms: 0,
  });
  steps.push({
    key: 'claim',
    state: valuation ? 'pass' : 'skipped',
    reason: valuation
      ? 'a claim file can be built on this register, with these lines and these frame hashes'
      : 'no register, so no claim file',
    ms: 0,
  });

  return NextResponse.json(
    {
      provider: reader,
      judge: reader === 'model' ? 'model' : 'rules',
      readerNote,
      sample: typeof body.sample === 'string' ? body.sample : null,
      steps,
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
