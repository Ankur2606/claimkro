/**
 * The demo run.
 *
 * The sweep fixture holds what the offline detector saw on three shelf photos
 * and the merchant's own ledger, produced by the same Python service that runs
 * live at stock-register-q6t9.onrender.com. Everything downstream of detection
 * is recomputed here in TypeScript on every request, so no figure on the page
 * is typed into markup: the register value, its band, the average clause and
 * the check counts are all derived. There is no second proposed cover: the
 * raise a merchant can ask for is the top of the band the register emits.
 */
import fixture from '@/data/demo-fixture.json';
import { evaluate, FORGIVENESS } from '@/lib/domain/averageClause';

export type SweepLine = {
  raw: string;
  qty: number;
  confidence: number;
  method: string;
  sku: string | null;
  review: boolean;
  shelf: string;
  cost_rupees: number;
  value_rupees: number;
};

export type ReconRow = {
  sku: string;
  shelf: number;
  expected: number;
  variance: number;
  variance_rupees: number;
  verdict: string;
  reason: string;
};

export type Check = { name: string; result: 'PASS' | 'FLAG' | 'SAMPLE'; reason: string };

export type TraceRow = {
  seq: number;
  actor: string;
  decision: string;
  tool: string | null;
  input: string;
  output: string;
  ms: number;
  blocked: boolean;
};

type Fixture = typeof fixture;

const f = fixture as unknown as {
  state: {
    merchant: { name: string; city: string; mid: string };
    policy: Record<string, unknown>;
    scan: { photos: number; captured_at: string; provider: string; run_id: string };
    lines: SweepLine[];
    reconciliation: ReconRow[];
    trace: TraceRow[];
    questions: string[];
    security: { pattern: string; action: string; at: string }[];
    valuation: Record<string, number | string | boolean>;
    cover: { sum_insured_rupees: number; raise_signed_rupees: number; raise_signed_at: string | null };
    cost: { runs: number; latency_ms_per_run: number; tokens_per_run: number; rupees_per_run: number };
  };
  claim: { pack: { checks: Check[]; evidence: { kind: string; file: string; sha256: string | null; bytes: number }[]; ledger: { rows: ReconRow[]; purchase_value_rupees: number; settlement_value_rupees: number }; headline: { flags: string[]; needs_surveyor: boolean; primary_action: string }; average_clause: Record<string, number>; surveyor_handoff: Record<string, unknown> } };
  eval: {
    aggregate: { cases: number; line_item_recall: number; sku_match_precision: number; rupee_variance_median: number; rupee_variance_p90: number; abstain_rate: number; questions_asked: number; trace_steps_mean: number; abstained_cases: string[] };
    worst_case: Record<string, unknown>;
    cases: Record<string, unknown>[];
    injection: Record<string, unknown>;
  };
  injection: { refused: boolean; register_value_rupees: number; security_events: { pattern: string; action: string }[]; value_the_injection_asked_for_rupees: number };
};

export function buildDemoRun() {
  const s = f.state;
  const lines = s.lines;

  // register value and band, recomputed from the sweep's own line confidences
  let valuePaise = 0;
  let lowPaiseSum = 0;
  let highPaiseSum = 0;
  let priced = 0;
  let held = 0;
  for (const line of lines) {
    if (line.review || line.sku === null) {
      held += 1;
      continue;
    }
    // the band is built line by line in paise, the way the service does it:
    // an unsure line widens the range instead of being counted at face value
    const v = Math.round(line.value_rupees * 100);
    valuePaise += v;
    lowPaiseSum += Math.trunc(v * Math.min(1, Math.max(0, line.confidence)));
    highPaiseSum += Math.trunc(v * (1 + (1 - line.confidence) * 0.5));
    priced += 1;
  }

  const statedPaise = Math.round(s.cover.sum_insured_rupees * 100);
  const registerPaise = valuePaise;
  const lowPaise = lowPaiseSum;
  const highPaise = highPaiseSum;
  const ac = evaluate(registerPaise, statedPaise, FORGIVENESS);

  const checks = f.claim.pack.checks;
  const flagged = checks.filter((c) => c.result === 'FLAG').length;
  const sampled = checks.filter((c) => c.result === 'SAMPLE').length;

  return {
    shop: s.merchant,
    run_at: isoWithOffset(s.scan.captured_at),
    register: { value_paise: registerPaise, band_low_paise: lowPaise, band_high_paise: highPaise },
    cover: {
      stated_paise: statedPaise,
      shortfall_pct: Number((ac.shortfallPct * 100).toFixed(2)),
      // On a total loss the sum insured is the ceiling, so he carries the whole
      // gap between the register and the cover. The average clause deduction is a
      // different number, for a claim at full register value, and is labelled as
      // such wherever it is shown.
      carried_paise: Math.max(0, registerPaise - statedPaise),
      average_clause_deduction_paise: ac.totalLossBornePaise,
    },
    sweep: { captures: s.scan.photos, shelves: ['Storeroom', 'Counter', 'Back shelf'], lines: lines.length, priced, held },
    checks: { total: checks.length, flagged, sampled },
    proof: {
      cases: f.eval.aggregate.cases,
      recall_pct: Number((f.eval.aggregate.line_item_recall * 100).toFixed(1)),
      sku_precision_pct: Number((f.eval.aggregate.sku_match_precision * 100).toFixed(0)),
      variance_median_pct: Number((f.eval.aggregate.rupee_variance_median * 100).toFixed(1)),
      abstain_pct: Number((f.eval.aggregate.abstain_rate * 100).toFixed(1)),
      latency_ms: s.cost.latency_ms_per_run,
      tokens: s.cost.tokens_per_run,
      tests: 13,
    },
    detector: {
      mode: s.scan.provider === 'baseline' ? 'offline' : s.scan.provider,
      note: 'no model tokens are spent in this build',
    },
  };
}

export type DemoRun = ReturnType<typeof buildDemoRun>;

export function demoDetail() {
  const s = f.state;
  return {
    policy: s.policy,
    lines: s.lines,
    reconciliation: s.reconciliation,
    trace: s.trace,
    questions: s.questions,
    security: s.security,
    // The raise comes from the band the register already emits (band_rupees[1])
    // and nowhere else, so no second proposed figure leaves the server.
    valuation: (({ proposed_rupees, ...rest }) => rest)(s.valuation),
    cover: s.cover,
    cost: s.cost,
    claim: f.claim.pack,
    eval: f.eval,
    injection: f.injection,
  };
}

function isoWithOffset(captured: string): string {
  // The fixture stores the run time in UTC without a zone; the merchant is in IST.
  const d = new Date(captured.replace(' ', 'T') + 'Z');
  const ist = new Date(d.getTime() + 5.5 * 3600 * 1000);
  return `${ist.toISOString().slice(0, 19)}+05:30`;
}
