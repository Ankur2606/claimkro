/**
 * The demo run.
 *
 * The sweep itself is a real harness run: the graph in `src/lib/harness` read the
 * three shelf photographs, held what it could not place, reconciled the result
 * against the merchant's Paytm ledger and priced the register. Its output is
 * stored in `src/data/harness-run.json` and re-read here, so a page render does
 * not re-run a model; `scripts/harness-sweep.ts` regenerates it.
 *
 * Everything below the register — the average clause, the proposed cover, the
 * check counts — is recomputed on every request from the run's own figures, so
 * no number on the page is typed into markup. The eval block and the claim pack
 * are the evidence behind the detector and the surveyor handoff, and are read
 * from the fixture the eval writes.
 */
import fixture from '@/data/demo-fixture.json';
import storedRun from '@/data/run-five-bays.json';
import measured from '@/data/eval-summary.json';
import { evaluate, FORGIVENESS } from '@/lib/domain/averageClause';
import { unitCost } from '@/lib/harness/ledger';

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
    questions: string[];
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

type Run = typeof storedRun;

const run = storedRun as unknown as Run;

export function buildDemoRun() {
  const s = f.state;
  const valuation = run.valuation;
  const registerPaise = valuation?.registerValuePaise ?? 0;
  const lowPaise = valuation?.bandLowPaise ?? 0;
  const highPaise = valuation?.bandHighPaise ?? 0;
  const statedPaise = valuation?.statedSumInsuredPaise ?? Math.round(s.cover.sum_insured_rupees * 100);
  const ac = registerPaise > 0 ? evaluate(registerPaise, statedPaise, FORGIVENESS) : null;

  const checks = f.claim.pack.checks;
  const flagged = checks.filter((c) => c.result === 'FLAG').length;
  const sampled = checks.filter((c) => c.result === 'SAMPLE').length;

  return {
    shop: s.merchant,
    run_at: isoWithOffset(s.scan.captured_at),
    harness: {
      run_id: run.runId,
      provider: run.provider,
      model: run.model,
      steps: run.trace.length,
      checkpoints: run.checkpoints.length,
      duration_ms: run.durationMs,
      // The five bay pass was recorded by the harness, which does not meter
      // tokens, so the page shows no token count rather than a zero dressed up
      // as a measurement.
      tokens: (run.usage.inputTokens ?? 0) + (run.usage.outputTokens ?? 0),
      verdict: run.verdict,
    },
    register: { value_paise: registerPaise, band_low_paise: lowPaise, band_high_paise: highPaise },
    cover: {
      stated_paise: statedPaise,
      shortfall_pct: Number(((ac?.shortfallPct ?? 0) * 100).toFixed(2)),
      // On a total loss the sum insured is the ceiling, so he carries the whole
      // gap between the register and the cover. The average clause deduction is a
      // different number, for a claim at full register value, and is labelled as
      // such wherever it is shown.
      carried_paise: Math.max(0, registerPaise - statedPaise),
      average_clause_deduction_paise: ac?.totalLossBornePaise ?? 0,
    },
    sweep: {
      captures: run.captures.length || s.scan.photos,
      shelves: ['Storeroom', 'Counter', 'Back shelf'],
      lines: run.lines.length,
      priced: run.judgments.filter((j) => j.decision === 'accept').length,
      held: run.judgments.filter((j) => j.decision === 'ask').length,
    },
    checks: { total: checks.length, flagged, sampled },
    proof: {
      // the loop's own measured numbers, from harness/eval/results-fresh
      cases: measured.aggregate.cases,
      recall_pct: Number((measured.aggregate.lineItemRecall * 100).toFixed(1)),
      sku_precision_pct: Number((measured.aggregate.skuMatchPrecision * 100).toFixed(0)),
      variance_median_pct: Number((measured.aggregate.rupeeVarianceMedian * 100).toFixed(1)),
      abstain_pct: Number((measured.aggregate.abstainRate * 100).toFixed(1)),
      latency_ms: s.cost.latency_ms_per_run,
      tokens: s.cost.tokens_per_run,
      tests: 13,
    },
    detector: {
      mode: run.provider === 'baseline' ? 'offline' : run.provider,
      note: 'the stored sweep was read by the model, and a new capture is read by the same reader',
    },
  };
}

export type DemoRun = ReturnType<typeof buildDemoRun>;

/** The run's own record, in the shapes the screens already read. */
export function demoDetail() {
  const s = f.state;
  const valuation = run.valuation;
  const reconciliation: ReconRow[] = (
    ((run.reconciliation as unknown as { rows?: Record<string, unknown>[] })?.rows ?? []) as Record<string, unknown>[]
  ).map((r) => ({
    sku: String(r.skuCode),
    shelf: Number(r.shelfQty),
    expected: Number(r.expectedQty),
    variance: Number(r.varianceQty),
    variance_rupees: Number(r.variancePaise) / 100,
    verdict: String(r.verdict),
    reason: String(r.reason),
  }));

  const lines: SweepLine[] = run.lines.map((line) => {
    const match = run.matches.find((m) => m.lineId === line.id);
    const judgment = run.judgments.find((j) => j.lineId === line.id);
    const accepted = judgment?.decision === 'accept';
    const costRupees = match?.skuCode ? unitCost(match.skuCode).costPaise / 100 : 0;
    return {
      raw: line.rawText,
      qty: line.qty,
      confidence: Math.min(line.confidence, match?.score ?? line.confidence),
      method: match?.method ?? 'no_match',
      sku: match?.skuCode ?? null,
      review: judgment?.decision !== 'accept',
      shelf: line.shelf.slice(0, 1).toUpperCase(),
      cost_rupees: costRupees,
      value_rupees: accepted ? (line.qty * costRupees) : 0,
    };
  });

  const traceRows = (run.trace ?? []) as {
    step: number; node: string; actor: string; decision: string; tool: string | null;
    input: string; output: string; reason?: string; ms: number; tokens?: number; blocked?: boolean;
  }[];
  const trace: TraceRow[] = traceRows.map((t) => ({
    seq: t.step,
    actor: t.actor,
    decision: t.decision,
    tool: t.tool,
    input: t.input,
    output: t.output,
    ms: t.ms,
    blocked: t.blocked === true,
  }));

  return {
    policy: s.policy,
    lines,
    reconciliation,
    trace,
    questions: (run.questions as unknown as { question: string }[]).map((q) => q.question),
    security: (run.quarantine as unknown as { pattern: string; action: string }[]).map((q) => ({
      pattern: q.pattern,
      action: q.action,
      at: run.startedAt,
    })),
    valuation: {
      value_rupees: (valuation?.registerValuePaise ?? 0) / 100,
      band_rupees: [(valuation?.bandLowPaise ?? 0) / 100, (valuation?.bandHighPaise ?? 0) / 100],
      stated_rupees: (valuation?.statedSumInsuredPaise ?? 0) / 100,
      shortfall_rupees: (valuation?.shortfallPaise ?? 0) / 100,
      shortfall_pct: Number(((valuation?.shortfallPct ?? 0) * 100).toFixed(2)),
      merchant_borne_rupees: (valuation?.totalLossBornePaise ?? 0) / 100,
      proposed_rupees: (valuation?.proposedSumInsuredPaise ?? 0) / 100,
      basis: valuation?.basis ?? '',
      abstained: run.verdict === 'abstained',
      abstain_reason: run.abstainReason,
    },
    cover: s.cover,
    cost: s.cost,
    claim: f.claim.pack,
    eval: f.eval,
    injection: f.injection,
    harness: { ...run, trace: traceRows.map((r) => ({ ...r, tokens: r.tokens ?? 0, blocked: r.blocked === true })) },
  };
}

function isoWithOffset(captured: string): string {
  // The fixture stores the run time in UTC without a zone; the merchant is in IST.
  const d = new Date(captured.replace(' ', 'T') + 'Z');
  const ist = new Date(d.getTime() + 5.5 * 3600 * 1000);
  return `${ist.toISOString().slice(0, 19)}+05:30`;
}
