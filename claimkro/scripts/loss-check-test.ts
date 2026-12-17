/**
 * Run the loss photo check over the labelled test set.
 *
 *   npx tsx scripts/loss-check-test.ts
 *
 * Prints expected against actual for every image, including the ones that must
 * NOT pass, and exits non-zero when any of them disagrees. It reads the same
 * module the claim uses, so a pass here is a pass in the product.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readLossPhoto } from '@/lib/product/loss-vision';

type Label = { file: string; lossType: string; expected: 'yes' | 'no' | 'cannot_tell'; why: string };

const dir = path.join(process.cwd(), 'assets', 'loss-check');
const labels: Label[] = JSON.parse(readFileSync(path.join(dir, 'labels.json'), 'utf8'));
const claimed = [
  { name: 'Aashirvaad Atta 5kg', qty: 2 },
  { name: 'Amul Pure Ghee 1L', qty: 1 },
  { name: 'Tata Salt 1kg', qty: 3 },
];

(async () => {
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY && !process.env.FALLBACK_API_KEY) {
    console.error('No reader key is set: set GEMINI_API_KEY to run this test.');
    process.exit(2);
  }
  const rows: string[][] = [];
  let failures = 0;
  for (const label of labels) {
    const bytes = readFileSync(path.join(dir, label.file));
    const started = Date.now();
    const result = await readLossPhoto(bytes, 'image/png', { lossType: label.lossType, claimed });
    const ok = result.verdict === label.expected;
    if (!ok) failures += 1;
    rows.push([
      label.file,
      label.lossType,
      label.expected,
      result.verdict,
      ok ? 'ok' : 'MISMATCH',
      String(Date.now() - started),
      result.items.map((i) => `${i.name}:${i.damaged}@${i.confidence.toFixed(2)}`).join(' ') || '-',
      result.reason.slice(0, 90),
    ]);
  }
  const head = ['image', 'loss', 'expected', 'actual', 'result', 'ms', 'items (damaged@confidence)', 'reason'];
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i])).join(' | ');
  console.log(line(head));
  console.log(widths.map((w) => '-'.repeat(w)).join('-+-'));
  for (const row of rows) console.log(line(row));
  console.log('');
  console.log(`${rows.length - failures} of ${rows.length} matched the expected outcome.`);
  process.exit(failures ? 1 : 0);
})();
