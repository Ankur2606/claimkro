/**
 * The papers harness.
 *
 * Reads the shipped sample pack with the same reader the API route uses,
 * correlates it, and prints what every slot got and what every check said. Run
 * it after touching the reader, the spec or the samples:
 *
 *   npx tsx scripts/papers-check.ts
 *
 * It exits non zero when a paper the demo depends on cannot be read, so a
 * broken reader fails here rather than in front of a judge.
 */
import { readSamplePack } from '../src/lib/papers/sample-pack';
import { correlate } from '../src/lib/papers/correlate';
import { PAPERS } from '../src/lib/papers/spec';
import { buildDemoRun } from '../src/lib/demo/run';
import { FORGIVENESS } from '../src/lib/domain/averageClause';
import { rupees } from '../src/lib/money';

const run = buildDemoRun();
const papers = readSamplePack(new Date().toISOString());

let failures = 0;

console.log(`\n== sample pack, read at ${new Date().toISOString()}\n`);
for (const p of PAPERS) {
  const stored = papers[p.id];
  if (!stored) {
    console.log(`  --   ${p.set.padEnd(7)} ${p.id.padEnd(22)} not in the pack`);
    continue;
  }
  const filled = Object.keys(stored.fields);
  console.log(`  ${stored.read.padEnd(5)} ${p.set.padEnd(7)} ${p.id.padEnd(22)} ${filled.length} fields${stored.filledBy === 'sample' ? ' (sample fallback)' : ''}`);
  if (stored.read === 'none') {
    console.log(`        FAIL: nothing readable in ${stored.file}`);
    failures += 1;
  }
}

const c = correlate({
  papers,
  loss: { type: 'Fire', date: '2026-12-18' },
  appRegisterPaise: run.register.value_paise,
  appCoverPaise: run.cover.stated_paise,
  forgiveness: FORGIVENESS,
});

console.log(`\n== papers ${c.present} in hand, ${c.missing} missing, ${c.required} required\n`);
console.log('== checks');
for (const k of c.checks) console.log(`  ${k.result.padEnd(5)} ${k.label}: ${k.reason}`);

console.log('\n== claim');
console.log(`  claimed        ${rupees(c.claim.claimedPaise)}`);
console.log(`  ceiling        ${rupees(c.claim.ceilingPaise)}`);
console.log(`  cover ratio    ${(c.claim.ratio * 100).toFixed(2)} percent`);
console.log(`  average clause ${rupees(c.claim.averageDeductionPaise)}`);
console.log(`  deductible     ${rupees(c.claim.deductiblePaise)}`);
console.log(`  insurer pays   ${rupees(c.claim.netPaise)}`);
console.log(`  ${c.claim.verdict}`);

// the pack must read its schedule, its register and its bills, or the demo's
// first screen is empty and nothing downstream means anything
const mustRead: { id: string; slot: string }[] = [
  { id: 'policy_schedule', slot: 'sum_insured' },
  { id: 'policy_schedule', slot: 'perils' },
  { id: 'stock_statement', slot: 'stock_statement_value' },
  { id: 'surveyor_report', slot: 'net_payable' },
  { id: 'claim_form', slot: 'claimed_total' },
  { id: 'purchase_bills', slot: 'purchase_bills_total' },
  { id: 'claim_form', slot: 'claim_form_signed' },
  { id: 'kyc', slot: 'kyc_name' },
  { id: 'bank_details', slot: 'bank_account' },
];
for (const m of mustRead) {
  if (!papers[m.id]?.fields[m.slot]) {
    console.log(`\n  FAIL: ${m.id} did not give ${m.slot}`);
    failures += 1;
  }
}

// and the demo must show the gap it is meant to show
if (c.claim.netPaise !== 316400) {
  console.log(`\n  FAIL: the pack should close to Rs 3,164, not ${c.claim.netPaise / 100}`);
  failures += 1;
}
if (c.claim.agrees !== true) {
  console.log('\n  FAIL: the arithmetic does not agree with the surveyor report');
  failures += 1;
}

console.log(failures ? `\n${failures} failure(s)\n` : '\nall good\n');
process.exit(failures ? 1 : 0);
