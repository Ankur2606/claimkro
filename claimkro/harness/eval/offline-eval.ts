/**
 * The offline detector alone, on the 30 case set, with no model in the loop.
 *
 * This is the measure a judge can reproduce from a clone with nothing but Node:
 * the detector reads the pixels, the matcher places each line on a SKU, and the
 * arithmetic prices the accepted ones. No judge, no key, no network.
 *
 *   npx tsx harness/eval/offline-eval.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { readShelf } from '../../src/lib/harness/baseline';
import { groupPlacements, matchPlacement, type Placement } from '../../src/lib/harness/placements';
import { CATALOG } from '../../src/lib/domain/catalog';

type Case = { case_id: string; family: string; path: string; items: { code: string; qty: number }[] };

const dir = path.resolve('harness/eval/../../..', 'legacy/evals/cases');
const files = fs.readdirSync(dir).filter((f) => /^case-\d+.*\.json$/.test(f)).sort();
const cost = new Map(CATALOG.map((s) => [s.code, s.costPaise]));

let gt = 0;
let hit = 0;
let valued = 0;
let valuedGt = 0;
const variances: number[] = [];
const perCase: Record<string, unknown>[] = [];

for (const f of files) {
  const spec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Case;
  const img = fs.readFileSync(spec.path.replace('/downloads/stock-register/evals/cases', path.join(dir)));
  // The same path the deployment runs: blobs, grouped, placed on the catalogue,
  // with the accept and ask bands deciding what is a fact and what is a question.
  const placements: Placement[] = readShelf(img, CATALOG).map((r, i) => ({
    pack: 'unknown' as const, colour: r.labelRgb, row: 0, pos: i + 1, qty: r.qty,
  }));
  const lines = groupPlacements(placements).map((group) => {
    const m = matchPlacement(group);
    return { code: m.sku?.code ?? '', qty: group.qty, confidence: m.score, decision: m.band };
  });
  const found = new Set(lines.map((l) => l.code));
  const caseHits = spec.items.filter((i) => found.has(i.code)).length;
  gt += spec.items.length;
  hit += caseHits;

  const accepted = lines.filter((l) => l.decision === 'accept');
  const register = accepted.reduce((sum, l) => sum + l.qty * (cost.get(l.code) ?? 0), 0);
  const truth = spec.items.reduce((sum, i) => sum + i.qty * (cost.get(i.code) ?? 0), 0);
  const valuedCase = accepted.length > 0;
  if (valuedCase) {
    valued += 1;
    valuedGt += spec.items.length;
    variances.push(truth > 0 ? Math.abs(register - truth) / truth : 0);
  }
  perCase.push({ case: spec.case_id, gt: spec.items.length, hit: caseHits, lines: lines.length, accepted: accepted.length, register, truth });
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

console.log(
  JSON.stringify(
    {
      cases: files.length,
      lineItemRecall: Math.round((hit / Math.max(1, gt)) * 10000) / 10000,
      items: { found: hit, of: gt },
      casesValued: valued,
      medianValueVariance: variances.length ? Math.round(median(variances) * 10000) / 10000 : null,
      meanLinesPerCase:
        Math.round((perCase.reduce((sum: number, c) => sum + Number((c as { lines: number }).lines), 0) / files.length) * 100) / 100,
      provider: 'baseline (offline detector, no judge, no key)',
    },
    null,
    1,
  ),
);
fs.writeFileSync('/tmp/offline-eval-cases.json', JSON.stringify(perCase, null, 1));
