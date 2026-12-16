import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { buildClaim, type ClaimPhoto, type Payment, type SweepSummary } from '@/lib/claims/build';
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
 * Build a claim file on a sweep that is already stored against the shop.
 *
 * The sweep is read from the database by its id and the shop on the session,
 * never from the request, so the register, the cover and the lines on the claim
 * are the ones the merchant actually kept. The frames are hashed here, from the
 * bytes the server serves, so a hash is of the photograph and not of a claim
 * about it.
 *
 * No policy, no claim: a cap check against zero cover is a false flag, and a
 * false flag teaches a judge that the checks are broken.
 */
export async function GET(request: Request) {
  const db = database();
  if (!db) return NextResponse.json({ error: 'this deployment has no database' }, { status: 503 });

  const account = await getAccount();
  if (!account) {
    return NextResponse.json({ error: 'sign in to file a claim on your shop' }, { status: 401 });
  }

  const scan = await db.scan.findFirst({
    where: { merchantId: account.merchantId },
    orderBy: { capturedAt: 'desc' },
    select: {
      id: true,
      label: true,
      capturedAt: true,
      photoHashes: true,
      lines: { select: { skuCode: true, qty: true, unitCost: true, held: true } },
      valuation: { select: { registerValue: true, statedCover: true } },
    },
  });
  if (!scan) return NextResponse.json({ error: 'no sweep on this shop yet' }, { status: 404 });

  const byCode = new Map(CATALOG.map((s) => [s.code, s]));

  // Two claims a visitor can open side by side, both built by the same function
  // from the same sweep: one the shop would file honestly, and one that reuses a
  // frame the shop already submitted and claims more than the shelf and the
  // ledger explain. Neither is a label: the duplicate is a sha256 comparison
  // against this shop's own frames and the excess is arithmetic on the sweep.
  const sample = new URL(request.url).searchParams.get('sample');
  if (sample === 'clean' || sample === 'flagged') {
    const accepted = scan.lines.filter((l) => !l.held);
    const first = accepted[0];
    if (!first) return NextResponse.json({ error: 'this sweep has nothing accepted to claim on' }, { status: 409 });
    const payments = await db.supplierPayment.findMany({
      where: { merchantId: account.merchantId },
      orderBy: { paidAt: 'desc' },
      take: 40,
      select: { supplier: true, utr: true, paidAt: true, note: true, lines: { select: { skuCode: true, qty: true } } },
    });
    const perCarton = new Map(CATALOG.map((s) => [s.code, s.unitsPerCarton]));
    const ledger: Payment[] = payments.map((r) => ({
      supplier: r.supplier,
      utr: r.utr,
      paidAt: r.paidAt.toISOString(),
      note: r.note,
      lines: r.lines.map((l) => ({ skuCode: l.skuCode, qty: l.qty * (perCarton.get(l.skuCode) ?? 1) })),
    }));
    const file = sample === 'clean' ? 'flood.jpg' : 'control.jpg';
    const bytes = await readFile(path.join(process.cwd(), 'public', 'claims', file));
    const claim = buildClaim({
      sweep: {
        id: scan.label ?? `sweep-${scan.id.slice(-8)}`,
        capturedAt: scan.capturedAt.toISOString(),
        registerPaise: scan.valuation?.registerValue ?? 0,
        coverPaise: scan.valuation?.statedCover ?? 0,
        lines: scan.lines.map((l) => ({
          skuCode: l.skuCode,
          skuName: byCode.get(l.skuCode)?.name ?? l.skuCode,
          qty: l.qty,
          valuePaise: l.unitCost * l.qty,
          decision: l.held ? 'ask' : 'accept',
        })),
        photoHashes: scan.photoHashes,
      },
      lossType: 'Flood',
      // A loss is filed after the sweep it rests on, never in the same minute:
      // the wait check is real and a claim filed at the same instant fails it.
      lossAt: new Date(scan.capturedAt.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      photos: [{ name: KNOWN[file], file, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length }],
      damaged: [{ skuCode: first.skuCode, qty: sample === 'clean' ? Math.max(1, Math.floor(first.qty / 2)) : first.qty + 40 }],
      payments: ledger,
    });
    return NextResponse.json({ sample, claim }, { headers: { 'cache-control': 'no-store' } });
  }

  return NextResponse.json(
    {
      sweep: {
        id: scan.id,
        label: scan.label ?? `sweep-${scan.id.slice(-8)}`,
        capturedAt: scan.capturedAt.toISOString(),
        registerPaise: scan.valuation?.registerValue ?? 0,
        coverPaise: scan.valuation?.statedCover ?? 0,
        hashes: scan.photoHashes.length,
        lines: scan.lines.map((l) => ({
          skuCode: l.skuCode,
          skuName: byCode.get(l.skuCode)?.name ?? l.skuCode,
          qty: l.qty,
          valuePaise: l.unitCost * l.qty,
          decision: l.held ? 'ask' : 'accept',
        })),
      },
      needs: scan.valuation && scan.valuation.statedCover > 0 ? null : 'policy',
      known: KNOWN,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}

export async function POST(request: Request) {
  const db = database();
  if (!db) return NextResponse.json({ error: 'this deployment has no database' }, { status: 503 });

  const account = await getAccount();
  if (!account) {
    return NextResponse.json({ error: 'sign in to file a claim on your shop' }, { status: 401 });
  }
  const byCode = new Map(CATALOG.map((s) => [s.code, s]));

  const body = (await request.json().catch(() => ({}))) as {
    sweepId?: string;
    lossType?: string;
    lossAt?: string;
    photos?: { name?: string; file?: string }[];
    damaged?: { skuCode?: string; qty?: number }[];
  };

  const sweepId = typeof body.sweepId === 'string' ? body.sweepId : '';
  if (!sweepId) {
    return NextResponse.json({ error: 'a claim is built on a stored sweep, and none was named' }, { status: 400 });
  }

  const scan = await db.scan.findFirst({
    where: { id: sweepId, merchantId: account.merchantId },
    select: {
      id: true,
      label: true,
      capturedAt: true,
      photoHashes: true,
      lines: { select: { skuCode: true, qty: true, unitCost: true, held: true } },
      valuation: { select: { registerValue: true, statedCover: true } },
    },
  });
  if (!scan) {
    return NextResponse.json({ error: 'that sweep is not on this shop' }, { status: 404 });
  }
  if (!scan.valuation) {
    return NextResponse.json({ error: 'that sweep has no register, so nothing can be claimed on it' }, { status: 409 });
  }
  if (scan.valuation.statedCover <= 0) {
    return NextResponse.json(
      { error: 'this shop has no policy, so there is nothing to claim against', needs: 'policy' },
      { status: 409 },
    );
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

  const payments = await db.supplierPayment.findMany({
    where: { merchantId: account.merchantId },
    orderBy: { paidAt: 'desc' },
    take: 40,
    select: { supplier: true, utr: true, paidAt: true, note: true, lines: { select: { skuCode: true, qty: true } } },
  });
  const perCarton = new Map(CATALOG.map((s) => [s.code, s.unitsPerCarton]));
  const ledger: Payment[] = payments.map((r) => ({
    supplier: r.supplier,
    utr: r.utr,
    paidAt: r.paidAt.toISOString(),
    note: r.note,
    lines: r.lines.map((l) => ({ skuCode: l.skuCode, qty: l.qty * (perCarton.get(l.skuCode) ?? 1) })),
  }));

  const sweep: SweepSummary = {
    id: scan.label ?? `sweep-${scan.id.slice(-8)}`,
    capturedAt: scan.capturedAt.toISOString(),
    registerPaise: scan.valuation.registerValue,
    coverPaise: scan.valuation.statedCover,
    lines: scan.lines.map((l) => ({
      skuCode: l.skuCode,
      skuName: byCode.get(l.skuCode)?.name ?? l.skuCode,
      qty: l.qty,
      valuePaise: l.unitCost * l.qty,
      decision: l.held ? 'ask' : 'accept',
    })),
    photoHashes: scan.photoHashes,
  };

  const claim = buildClaim({
    sweep,
    lossType: typeof body.lossType === 'string' && body.lossType.trim() ? body.lossType : 'Flood',
    lossAt: typeof body.lossAt === 'string' && body.lossAt ? body.lossAt : new Date().toISOString(),
    photos,
    damaged,
    payments: ledger,
  });

  return NextResponse.json(
    {
      claim,
      stored: { sweepId: scan.id, label: scan.label, lines: scan.lines.length, hashes: scan.photoHashes.length },
      ledger: {
        payments: ledger.length,
        note: ledger.length ? 'payments read from this shop ledger' : 'no supplier payments on file for this shop',
      },
      known: KNOWN,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
