/**
 * The export and the delete, run against a real database rather than argued
 * about. Creates a throwaway SQLite file, pushes the schema into it, seeds one
 * shop, exports it, deletes it, and checks what is left.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { exportShop, deleteShop } from '../src/lib/shop/store';

const FILE = '/tmp/claimkro-account-check.db';
const URL = `file:${FILE}`;

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];

function check(name: string, fn: () => string | void) {
  try {
    results.push({ name, ok: true, detail: fn() ?? '' });
  } catch (e) {
    results.push({ name, ok: false, detail: (e as Error).message });
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

async function main() {
if (existsSync(FILE)) rmSync(FILE);
// The Netlify build generates the client from the Postgres schema, which would
// leave this check pointed at the wrong engine. Generate the SQLite one here.
execFileSync('npx', ['prisma', 'generate', '--schema', 'prisma/schema.prisma'], { stdio: 'pipe' });
execFileSync('npx', ['prisma', 'db', 'push', '--skip-generate'], {
  env: { ...process.env, DATABASE_URL: URL },
  stdio: 'pipe',
});

const db = new PrismaClient({ datasources: { db: { url: URL } } });

const user = await db.user.create({ data: { email: 'owner@example.invalid', name: 'Owner' } });
const shop = await db.merchant.create({ data: { ownerId: user.id, name: 'Sharma Kirana Store', city: 'Bhopal', paytmMid: 'MID123' } });
await db.policy.create({
  data: {
    merchantId: shop.id,
    insurer: 'Sample insurer',
    policyNo: 'SAMPLE-POLICY-0001',
    sumInsured: 80_000_000,
    startsOn: new Date('2026-04-01'),
    endsOn: new Date('2027-03-31'),
  },
});
const payment = await db.supplierPayment.create({
  data: { merchantId: shop.id, supplier: 'Amul', amount: 12_000_00, utr: 'UTR1', paidAt: new Date('2026-05-02') },
});
await db.purchaseLine.createMany({
  data: [
    { paymentId: payment.id, skuCode: 'AMUL-BTR', qty: 10, unitCost: 56_000 },
    { paymentId: payment.id, skuCode: 'SURF-1K', qty: 4, unitCost: 21_000 },
  ],
});
await db.settlement.create({ data: { merchantId: shop.id, settledAt: new Date('2026-05-03'), amount: 11_500_00, bankRef: 'BR1' } });
const scan = await db.scan.create({ data: { merchantId: shop.id, runId: 'RUN1', photos: 3, status: 'done' } });
await db.stockLine.createMany({
  data: [
    { scanId: scan.id, skuCode: 'AMUL-BTR', shelf: 'Counter', qty: 59, unitCost: 56_000, confidence: 0.93 },
    { scanId: scan.id, skuCode: 'SURF-1K', shelf: 'Storeroom', qty: 37, unitCost: 21_000, confidence: 0.71, held: true },
  ],
});
await db.valuation.create({
  data: {
    scanId: scan.id,
    registerValue: 109_153_900,
    bandLow: 86_971_910,
    bandHigh: 120_244_817,
    statedCover: 80_000_000,
    shortfallPct: 26.71,
    merchantBorne: 29_153_900,
    proposedCover: 142_000_000,
  },
});
const claim = await db.claim.create({ data: { merchantId: shop.id, lossType: 'fire', status: 'sealed', sealedAt: new Date('2026-12-16') } });
await db.evidenceItem.createMany({
  data: [
    { claimId: claim.id, kind: 'shelf_scan', file: 'shelf-11-1.png', sha256: 'a'.repeat(64) },
    { claimId: claim.id, kind: 'loss_photo', file: 'loss-1.jpg', sha256: 'b'.repeat(64) },
  ],
});
await db.checkResult.createMany({
  data: [
    { claimId: claim.id, name: 'money_trail', result: 'PASS', reason: 'all lines carry a ledger quantity' },
    { claimId: claim.id, name: 'price_sanity', result: 'SAMPLE', reason: 'no third party price' },
  ],
});

const exported = await exportShop(db, shop.id);
check('the export carries the shop and its policy', () => {
  assert(Boolean(exported), 'the export came back empty');
  assert(exported!.policies.length === 1, `the export carries ${exported!.policies.length} policies`);
  return `${exported!.name}, ${exported!.policies.length} policy`;
});

check('the export carries the payments and the lines under them', () => {
  const lines = exported!.payments.reduce((n, p) => n + p.lines.length, 0);
  assert(exported!.payments.length === 1, `the export carries ${exported!.payments.length} payments`);
  assert(lines === 2, `the export carries ${lines} purchase lines`);
  return `1 payment, ${lines} lines, ${exported!.settlements.length} settlement`;
});

check('the export carries the sweep, its lines and its valuation', () => {
  assert(exported!.scans.length === 1, `the export carries ${exported!.scans.length} sweeps`);
  assert(exported!.scans[0].lines.length === 2, `the sweep carries ${exported!.scans[0].lines.length} lines`);
  assert(exported!.scans[0].valuation?.registerValue === 109_153_900, 'the sweep carries no valuation');
  return 'one sweep, two lines, one valuation';
});

check('the export carries the claim with its evidence and checks', () => {
  assert(exported!.claims.length === 1, `the export carries ${exported!.claims.length} claims`);
  assert(exported!.claims[0].evidence.length === 2, `the claim carries ${exported!.claims[0].evidence.length} evidence files`);
  assert(exported!.claims[0].checks.length === 2, `the claim carries ${exported!.claims[0].checks.length} checks`);
  return 'one claim, two evidence files, two checks';
});

check('the export is a document a person can read', () => {
  const text = JSON.stringify(exported, null, 2);
  assert(text.includes('"AMUL-BTR"'), 'the export does not name a SKU');
  assert(text.length > 1_000, `the export is only ${text.length} bytes`);
  return `${text.length} bytes of JSON`;
});

const removal = await deleteShop(db, shop.id);
check('the delete reports what it removed', () => {
  assert(removal.removed.claims === 1, `the delete removed ${removal.removed.claims} claims`);
  assert(removal.removed.evidence === 2, `the delete removed ${removal.removed.evidence} evidence files`);
  assert(removal.removed.stock_lines === 2, `the delete removed ${removal.removed.stock_lines} stock lines`);
  assert(removal.removed.purchase_lines === 2, `the delete removed ${removal.removed.purchase_lines} purchase lines`);
  return Object.entries(removal.removed).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(', ');
});

const after = await exportShop(db, shop.id);
check('nothing about the shop is left behind', () => {
  assert(after === null, 'the shop still exports after the delete');
  return 'the shop, its sweeps and its pack are gone';
});

const still = await db.user.findUnique({ where: { id: user.id } });
check('the account survives, because it is not the shop', () => {
  assert(Boolean(still), 'the delete took the account with it');
  return 'the account is still there';
});

await db.$disconnect();
report();
}

function report() {
  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}${r.detail ? `\n        ${r.detail}` : ''}`);
  console.log(`\n${results.length - failed.length} of ${results.length} assertions pass`);
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
