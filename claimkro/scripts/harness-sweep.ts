/**
 * Run the harness over a sweep and write the run to src/data/harness-run.json.
 *
 * This is how the stored sweep on the site is produced: the same graph the app
 * runs, on the same three photographs, with the same ledger. Re-run it and the
 * demo run on the page is replaced by this one, trace and all.
 *
 *   npx tsx scripts/harness-sweep.ts --provider baseline
 *   npx tsx scripts/harness-sweep.ts --provider model --photos harness/photos
 */
import fs from 'node:fs';
import path from 'node:path';
import { runSweep } from '../src/lib/harness/run';
import { visionProvider } from '../src/lib/harness/vision';
import type { Photo } from '../src/lib/harness/types';

async function main() {
const args = process.argv.slice(2);
const flag = (name: string, fallback?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const provider = (flag('provider', 'baseline') as 'baseline' | 'model') ?? 'baseline';
const dir = path.resolve(flag('photos', 'harness/photos') as string);
const out = path.resolve(flag('out', 'src/data/harness-run.json') as string);

const shelfArg = flag('shelves');
const SHELVES = shelfArg ? String(shelfArg).split(',').map((s) => s.trim()) : ['Storeroom', 'Counter', 'Back shelf'];
const photos: Photo[] = fs
  .readdirSync(dir)
  .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  .sort()
  .map((f, i) => ({ path: path.join(dir, f), shelf: SHELVES[i] ?? `Shelf ${i + 1}` }));

const runId = `sweep-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;

const run = await runSweep({
  runId,
  photos,
  vision: visionProvider(provider),
  model: flag('model'),
});

fs.writeFileSync(out, JSON.stringify(run, null, 1));

const rupees = (paise: number) => `Rs ${(paise / 100).toLocaleString('en-IN')}`;
console.log(`${run.verdict}  ${run.durationMs}ms  ${run.provider}  ${run.trace.length} steps`);
if (run.valuation) {
  console.log(`register ${rupees(run.valuation.registerValuePaise)}  band ${rupees(run.valuation.bandLowPaise)} to ${rupees(run.valuation.bandHighPaise)}`);
  console.log(`cover ${rupees(run.valuation.statedSumInsuredPaise)}  shortfall ${rupees(run.valuation.shortfallPaise)}  carried ${rupees(run.valuation.totalLossBornePaise)}  propose ${rupees(run.valuation.proposedSumInsuredPaise)}`);
}
console.log(`lines ${run.lines.length}  matched ${run.matches.length}  questions ${run.questions.length}  quarantined ${run.quarantine.length}`);
console.log(`usage in ${run.usage.inputTokens} out ${run.usage.outputTokens}`);
console.log('--- trace');
for (const row of run.trace) {
  console.log(`${String(row.step).padStart(2)} ${row.node.padEnd(10)} ${row.actor.padEnd(9)} ${row.decision}`);
}
console.log('--- judgments');
for (const j of run.judgments) console.log(`${j.lineId.padEnd(8)} ${j.decision.padEnd(7)} ${j.reason}`);
console.log(`wrote ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
