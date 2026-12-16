/**
 * The demo shop, opened for a stranger with nothing to fill in.
 *
 * He does not want a sign up or an email link before someone can see the
 * register, so /app opens a working session on the demo shop instead. The email
 * sign in still exists in the repo and still works, it is just off this path.
 *
 * Nothing here is a made up number. The demo shop's first sweep is the bundled
 * shelf photograph read by the same detector the sweep screen uses, stored the
 * same way, with the same frame hash. The policy is the demo shop's own. If a
 * demo session already exists it is reused rather than created again.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';
import { readShelf } from '@/lib/harness/baseline';
import { matchLine } from '@/lib/harness/match';
import { CATALOG } from '@/lib/domain/catalog';
import { FLOOR } from '@/lib/harness/valuation';
import { seedDemoLedger } from '@/lib/demo/ledger';
import { BY_CODE } from '@/lib/domain/catalog';
import fiveBays from '@/data/run-five-bays.json';

export const DEMO_EMAIL = 'demo@claimkro.app';

const BAND = 0.03;


/**
 * Make the sample shop's rows say what the five bay register says.
 *
 * One shop cannot hold two numbers. The dashboard reads the run in the tree, and
 * the policy card, /policy and /claims read the database, so the database is
 * brought to the run rather than the other way round: the declared cover becomes
 * the run's stated cover, and the latest sweep becomes the five bay register.
 * Nothing is deleted. A stale sweep stays where it is and a corrected one is
 * written beside it, because a shop's history is not something a seed may erase.
 */
export async function syncSampleShop(db: PrismaClient, merchantId: string): Promise<{ changed: string[] }> {
  const run = fiveBays as unknown as {
    valuation: { registerValuePaise: number; statedSumInsuredPaise: number; bandLowPaise: number; bandHighPaise: number; proposedSumInsuredPaise: number };
    lines: { id: string; shelf: string; qty: number; confidence: number; rawText: string }[];
    matches: { lineId: string; skuCode: string | null }[];
    judgments: { lineId: string; decision: string }[];
    captures: { shelf: string; lines: number }[];
  };
  const changed: string[] = [];
  const stated = run.valuation.statedSumInsuredPaise;
  const register = run.valuation.registerValuePaise;

  const policy = await db.policy.findFirst({ where: { merchantId }, select: { id: true, sumInsured: true } });
  if (policy && policy.sumInsured !== stated) {
    await db.policy.update({ where: { id: policy.id }, data: { sumInsured: stated } });
    changed.push(`policy sum insured ${policy.sumInsured / 100} to ${stated / 100}`);
  } else if (!policy) {
    await db.policy.create({
      data: {
        merchantId,
        insurer: 'Paytm General',
        policyNo: 'PG-2026-44821',
        product: 'Fire, shop and stock',
        sumInsured: stated,
        forgiveness: 0.15,
        startsOn: new Date('2026-04-01T00:00:00.000Z'),
        endsOn: new Date('2027-03-31T00:00:00.000Z'),
      },
    });
    changed.push(`policy created at ${stated / 100}`);
  }

  const latest = await db.scan.findFirst({
    where: { merchantId },
    orderBy: { capturedAt: 'desc' },
    select: { id: true, valuation: { select: { registerValue: true } } },
  });
  if (latest?.valuation?.registerValue === register) return { changed };

  const lines = run.lines.map((line, i) => {
    const match = run.matches[i];
    const judgment = run.judgments[i];
    const sku = match?.skuCode ? BY_CODE[match.skuCode] : null;
    return {
      skuCode: match?.skuCode || 'UNPLACED',
      shelf: line.shelf,
      qty: line.qty,
      unitCost: sku?.costPaise ?? 0,
      confidence: line.confidence,
      held: judgment?.decision !== 'accept',
    };
  });
  const acceptedPaise = lines.filter((l) => !l.held).reduce((sum, l) => sum + l.unitCost * l.qty, 0);

  await db.scan.create({
    data: {
      merchantId,
      runId: `five-bays-${new Date().toISOString().slice(0, 10)}`,
      photos: run.captures.length,
      label: 'five bay sweep',
      photoHashes: [],
      status: 'captured',
      lines: { create: lines },
      valuation: {
        create: {
          registerValue: acceptedPaise,
          bandLow: Math.round(acceptedPaise * (1 - BAND)),
          bandHigh: Math.round(acceptedPaise * (1 + BAND)),
          statedCover: stated,
          shortfallPct: Math.round(((acceptedPaise - stated) / acceptedPaise) * 10000) / 100,
          merchantBorne: Math.max(0, acceptedPaise - stated),
          proposedCover: Math.round(acceptedPaise * (1 + BAND)),
          abstained: false,
          abstainReason: null,
        },
      },
    },
  });
  changed.push(`sweep written at ${acceptedPaise / 100} across ${lines.length} lines`);
  return { changed };
}

export async function openDemoShop(db: PrismaClient): Promise<string> {
  const user = await db.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: { email: DEMO_EMAIL, name: 'Demo shop' },
    select: { id: true },
  });

  const owned = await db.merchant.findFirst({ where: { ownerId: user.id }, select: { id: true } });
  let merchantId = owned?.id;
  if (!merchantId) {
    const merchant = await db.merchant.create({
      data: { name: 'Sharma Kirana', city: 'Bhopal', paytmMid: 'CLM900123', ownerId: user.id },
      select: { id: true },
    });
    merchantId = merchant.id;
  }

  const policy = await db.policy.findFirst({
    where: { merchantId },
    select: { id: true, sumInsured: true, forgiveness: true },
  });
  const cover = policy
    ? policy
    : await db.policy.create({
        data: {
          merchantId,
          insurer: 'Paytm General',
          policyNo: 'PG-2026-44821',
          product: 'Fire, shop and stock',
          sumInsured: 20_000_000,
          forgiveness: 0.15,
          startsOn: new Date('2026-04-01T00:00:00.000Z'),
          endsOn: new Date('2027-03-31T00:00:00.000Z'),
        },
        select: { id: true, sumInsured: true, forgiveness: true },
      });

  const existing = await db.scan.count({ where: { merchantId } });
  if (existing === 0) {
    const file = path.join(process.cwd(), 'harness', 'photos', 'shelf-11-1.png');
    const bytes = await readFile(file);
    const hash = createHash('sha256').update(bytes).digest('hex');
    // The shop swept three frames that morning, and one of them is the aisle
    // that later flooded, so its hash is on the sweep. That is what makes a
    // control frame filed later as loss evidence detectable.
    const otherFrames = await Promise.all(
      [
        path.join(process.cwd(), 'harness', 'photos', 'shelf-11-2.png'),
        path.join(process.cwd(), 'public', 'claims', 'control.jpg'),
      ].map(async (f) => {
        try {
          const b = await readFile(f);
          return createHash('sha256').update(b).digest('hex');
        } catch {
          return '';
        }
      }),
    );
    const hashes = [hash, ...otherFrames].filter(Boolean);
    const readings = readShelf(bytes, CATALOG);

    const lines = readings.map((reading) => {
      const match = matchLine({ labelRgb: reading.labelRgb, sizeClass: reading.sizeClass });
      const confidence = Math.min(reading.confidence, match.score);
      const decision = !match.sku ? 'reject' : match.ambiguousWith.length > 0 || confidence < FLOOR ? 'ask' : 'accept';
      return {
        skuCode: match.sku?.code ?? reading.code,
        shelf: 'Storeroom',
        qty: reading.qty,
        unitCost: match.sku?.costPaise ?? 0,
        confidence: Math.round(confidence * 100) / 100,
        decision,
      };
    });

    const accepted = lines.filter((l) => l.decision === 'accept');
    const registerPaise = accepted.reduce((sum, l) => sum + l.unitCost * l.qty, 0);

    if (registerPaise > 0) {
      await db.scan.create({
        data: {
          merchantId,
          runId: `demo-${hash.slice(0, 12)}`,
          photos: hashes.length,
          label: `sweep-${hash.slice(0, 8)}`,
          photoHashes: hashes,
          status: 'captured',
          lines: { create: lines },
          valuation: {
            create: {
              registerValue: registerPaise,
              bandLow: Math.round(registerPaise * (1 - BAND)),
              bandHigh: Math.round(registerPaise * (1 + BAND)),
              statedCover: cover.sumInsured,
              shortfallPct:
                registerPaise > 0
                  ? Math.round(((registerPaise - cover.sumInsured) / registerPaise) * 10000) / 100
                  : 0,
              merchantBorne: Math.max(0, registerPaise - cover.sumInsured),
              proposedCover: Math.round(registerPaise * (1 + BAND)),
              abstained: false,
              abstainReason: null,
            },
          },
        },
      });
    }
  }

  // A demo sweep written before this change carries one frame hash; bring it up
  // to the three frames the shop actually swept, so the control frame is on file.
  const demoScan = await db.scan.findFirst({
    where: { merchantId },
    orderBy: { capturedAt: 'desc' },
    select: { id: true, photoHashes: true },
  });
  if (demoScan && demoScan.photoHashes.length < 3) {
    const extra = await Promise.all(
      [
        path.join(process.cwd(), 'harness', 'photos', 'shelf-11-2.png'),
        path.join(process.cwd(), 'public', 'claims', 'control.jpg'),
      ].map(async (f) => {
        try {
          const b = await readFile(f);
          return createHash('sha256').update(b).digest('hex');
        } catch {
          return '';
        }
      }),
    );
    const merged = Array.from(new Set([...demoScan.photoHashes, ...extra.filter(Boolean)]));
    await db.scan.update({ where: { id: demoScan.id }, data: { photoHashes: merged, photos: merged.length } });
  }

  // The ledger the money trail check reconciles against. Demo data, seeded once,
  // dated before the sweep so a payment can explain what the shelf held.
  const sweep = await db.scan.findFirst({ where: { merchantId }, orderBy: { capturedAt: 'asc' }, select: { capturedAt: true } });
  await seedDemoLedger(db, merchantId, sweep?.capturedAt ?? new Date());

  // The shop's rows are brought to the five bay register, so the dashboard, the
  // policy card, /policy and /claims cannot disagree about what the shop holds.
  await syncSampleShop(db, merchantId);

  return user.id;
}
