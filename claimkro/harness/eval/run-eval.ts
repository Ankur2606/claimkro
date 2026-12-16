/**
 * The 30-case eval, run through the harness itself.
 *
 * Each case is a synthetic shelf photograph with exact ground truth, and the
 * graph runs on it end to end: the offline detector reads the pixels, the judge
 * decides, the arithmetic prices it. That matters: the numbers below measure the
 * loop the product ships, not a pipeline that used to sit beside it.
 *
 *   npx tsx harness/eval/run-eval.ts --cases ../evals/cases --limit 8
 *
 * The vision provider is the offline detector, which is what the published
 * numbers were measured with and what a run with no model key can reproduce.
 * Results are cached per case under harness/eval/results so a long run can be
 * taken in batches.
 */
import fs from 'node:fs';
import path from 'node:path';
import { runSweep } from '../../src/lib/harness/run';
import { baselineVision } from '../../src/lib/harness/vision';
import { CARTON_COSTS } from '../../src/lib/harness/ledger';

async function main() {
const args = process.argv.slice(2);
const flag = (name: string, fallback?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const casesDir = path.resolve(flag('cases', '../legacy/evals/cases') as string);
const limit = Number(flag('limit', '0'));
const outDir = path.resolve(flag('out', 'harness/eval/results') as string);
fs.mkdirSync(outDir, { recursive: true });

type CaseResult = {
  case: string;
  family: string;
  gtItems: number;
  hit: number;
  recall: number;
  precision: number;
  trueValueRupees: number;
  registerValueRupees: number;
  variance: number;
  abstained: boolean;
  questions: number;
  steps: number;
  verdict: string;
};

const index = JSON.parse(fs.readFileSync(path.join(casesDir, 'index.json'), 'utf8')) as {
  case_id: string;
  family: string;
  items: { code: string; qty: number }[];
}[];

// --fresh ignores the cache, so a change to the loop is actually re-measured
// rather than answered from the previous run's numbers
const fresh = args.includes('--fresh');
const pending = index.filter((c) => fresh || !fs.existsSync(path.join(outDir, `${c.case_id}.json`)));
const todo = limit > 0 ? pending.slice(0, limit) : pending;

for (const entry of todo) {
  const photo = path.join(casesDir, `${entry.case_id}.png`);
  const truth = JSON.parse(fs.readFileSync(path.join(casesDir, `${entry.case_id}.json`), 'utf8')) as {
    items: { code: string; qty: number }[];
  };
  let run;
  for (let attempt = 1; ; attempt++) {
    try {
      run = await runSweep({
        runId: `eval-${entry.case_id}-${attempt}`,
        photos: [{ path: photo, shelf: 'Shelf' }],
        vision: baselineVision(),
      });
      break;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const quota = /quota|rate/i.test(message);
      if (!quota || attempt >= 4) throw err;
      // the free tier is rate limited per minute; wait it out rather than lose the case
      await new Promise((r) => setTimeout(r, 25_000));
    }
  }

  const gt = new Map(truth.items.map((i) => [i.code, i.qty]));
  const accepted: Record<string, number> = {};
  for (const j of run.judgments.filter((x) => x.decision === 'accept')) {
    const match = run.matches.find((m) => m.lineId === j.lineId);
    const line = run.lines.find((l) => l.id === j.lineId);
    if (!match?.skuCode || !line) continue;
    accepted[match.skuCode] = (accepted[match.skuCode] ?? 0) + line.qty;
  }
  const hit = [...gt.keys()].filter((code) => (accepted[code] ?? 0) > 0).length;
  const correct = Object.keys(accepted).filter((code) => gt.has(code)).length;
  const trueValue = truth.items.reduce((n, i) => n + i.qty * (CARTON_COSTS[i.code]?.costPaise ?? 0), 0);
  const value = run.valuation?.registerValuePaise ?? 0;

  const result: CaseResult = {
    case: entry.case_id,
    family: entry.family,
    gtItems: gt.size,
    hit,
    recall: round(hit / Math.max(1, gt.size)),
    precision: round(correct / Math.max(1, Object.keys(accepted).length)),
    trueValueRupees: Math.round(trueValue) / 100,
    registerValueRupees: value / 100,
    variance: round(trueValue ? Math.abs(value - trueValue) / trueValue : 0),
    abstained: run.verdict === 'abstained',
    questions: run.questions.length,
    steps: run.trace.length,
    verdict: run.verdict,
  };
  fs.writeFileSync(path.join(outDir, `${entry.case_id}.json`), JSON.stringify(result, null, 1));
  console.log(
    `${entry.case_id.padEnd(18)} recall ${result.recall.toFixed(3)}  precision ${result.precision.toFixed(3)}  variance ${(result.variance * 100).toFixed(1)}%  ${result.verdict}  ${result.steps} steps`,
  );
}

// aggregate over everything cached so far
const all = fs
  .readdirSync(outDir)
  .filter((f) => f.endsWith('.json') && f !== 'summary.json')
  .map((f) => JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')) as CaseResult)
  .sort((a, b) => a.case.localeCompare(b.case));

if (all.length) {
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const sorted = [...all.map((r) => r.variance)].sort((a, b) => a - b);
  const summary = {
    cases: all.length,
    lineItemRecall: round(mean(all.map((r) => r.recall))),
    skuMatchPrecision: round(mean(all.map((r) => r.precision))),
    // the median of an even count is the mean of the two middle cases, the same
    // definition the Python eval used, so the two runs stay comparable
    rupeeVarianceMedian: round(
      sorted.length % 2
        ? sorted[(sorted.length - 1) / 2]
        : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2,
    ),
    rupeeVarianceMean: round(mean(all.map((r) => r.variance))),
    abstainRate: round(all.filter((r) => r.abstained).length / all.length),
    questionsAsked: all.reduce((n, r) => n + r.questions, 0),
    traceStepsMean: round(mean(all.map((r) => r.steps))),
    provider: 'baseline',
    measured: 'the harness loop end to end: offline detector, judge with tools, deterministic valuation',
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ aggregate: summary, cases: all }, null, 1));
  console.log('\n' + JSON.stringify(summary, null, 1));
  console.log(`${all.length} of ${index.length} cases measured`);
}

function round(x: number): number {
  return Math.round(x * 10000) / 10000;
}
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
