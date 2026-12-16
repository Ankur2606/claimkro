import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { buildClaim, type ClaimDraft, type ClaimPhoto, type Payment, type SweepSummary } from '@/lib/claims/build';
import { CATALOG } from '@/lib/domain/catalog';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const KNOWN: Record<string, string> = {
  'flood.jpg': 'Flooded aisle',
  'fire.jpg': 'Storeroom after the fire',
  'control.jpg': 'The same aisle, undamaged',
};

/**
 * Build a claim file from the sweep the merchant took and the frames he filed.
 *
 * The frames are hashed here, from the bytes the server will hand back, so the
 * hash is of the photograph and not of a claim about the photograph. The
 * payments come from the shop's own ledger. Nothing about the money is taken
 * from the phone.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    sweep?: SweepSummary;
    lossType?: string;
    lossAt?: string;
    photos?: { name?: string; file?: string }[];
    damaged?: { skuCode?: string; qty?: number }[];
  };

  const sweep = body.sweep;
  if (!sweep || !Array.isArray(sweep.lines) || !sweep.lines.length || !sweep.id) {
    return NextResponse.json({ error: 'a claim is built on a sweep, and no sweep was sent' }, { status: 400 });
  }

  const wanted = Array.isArray(body.photos) ? body.photos.slice(0, 6) : [];
  const photos: ClaimPhoto[] = [];
  for (const p of wanted) {
    const file = typeof p.file === 'string' ? p.file : '';
    if (!Object.prototype.hasOwnProperty.call(KNOWN, file)) {
      return NextResponse.json({ error: `that frame is not one this shop filed: ${file || 'unnamed'}` }, { status: 400 });
    }
    let bytes: Buffer;
    try {
      bytes = await readFile(path.join(process.cwd(), 'public', 'claims', file));
    } catch {
      return NextResponse.json({ error: `the frame ${file} is not on the server` }, { status: 400 });
    }
    photos.push({
      name: typeof p.name === 'string' && p.name.trim() ? p.name : KNOWN[file],
      file,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes.length,
    });
  }
  if (!photos.length) {
    return NextResponse.json({ error: 'a claim needs at least one frame' }, { status: 400 });
  }

  const damaged = (Array.isArray(body.damaged) ? body.damaged : [])
    .filter((d) => typeof d.skuCode === 'string' && typeof d.qty === 'number' && d.qty > 0 && d.qty < 100000)
    .map((d) => ({ skuCode: d.skuCode as string, qty: Math.round(d.qty as number) }));
  if (!damaged.length) {
    return NextResponse.json({ error: 'nothing is claimed as damaged' }, { status: 400 });
  }

  const db = database();
  const account = db ? await getAccount() : null;
  let payments: Payment[] = [];
  if (db && account) {
    const rows = await db.supplierPayment.findMany({
      where: { merchantId: account.merchantId },
      orderBy: { paidAt: 'desc' },
      take: 40,
      select: { supplier: true, utr: true, paidAt: true, note: true, lines: { select: { skuCode: true, qty: true } } },
    });
    const perCarton = new Map(CATALOG.map((s) => [s.code, s.unitsPerCarton]));
    payments = rows.map((r) => ({
      supplier: r.supplier,
      utr: r.utr,
      paidAt: r.paidAt.toISOString(),
      note: r.note,
      lines: r.lines.map((l) => ({ skuCode: l.skuCode, qty: l.qty * (perCarton.get(l.skuCode) ?? 1) })),
    }));
  }

  const draft: ClaimDraft = {
    sweep,
    lossType: typeof body.lossType === 'string' && body.lossType.trim() ? body.lossType : 'Flood',
    lossAt: typeof body.lossAt === 'string' && body.lossAt ? body.lossAt : new Date().toISOString(),
    photos,
    damaged,
    payments,
  };

  const claim = buildClaim(draft);
  return NextResponse.json(
    {
      claim,
      ledger: { payments: payments.length, note: payments.length ? 'payments read from this shop ledger' : 'no supplier payments on file for this shop' },
      known: KNOWN,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
