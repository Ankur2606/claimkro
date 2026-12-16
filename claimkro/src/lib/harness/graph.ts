/**
 * The harness, as a graph.
 *
 * The shape is the sweep: read the photographs, hold anything that reads like an
 * instruction, work out what is on the shelf, reconcile it against the ledger,
 * price it, compare it with the cover, seal the pack. The nodes that can only be
 * decided by judgment hand that judgment to a model with tools; the nodes that
 * move money are arithmetic and never touch a model.
 *
 * Three properties this buys, which a straight pipeline does not have:
 *
 *  - the run is routed by what came back. A capture that fails or reads nothing
 *    goes back for one retry and then abstains; a shelf whose every line was
 *    quarantined abstains rather than declaring zero; a judge that cannot reach
 *    a verdict abstains rather than guessing.
 *  - a line the model cannot place is an `interrupt`, not a prompt. The graph
 *    stops with that question in its checkpoint and resumes when the owner
 *    answers, or holds the line if they never do.
 *  - every step is a checkpoint, so the whole run can be replayed and read back
 *    in order: which node, which tool, what came back, what it decided, why.
 */
import {
  Annotation,
  Command,
  END,
  MemorySaver,
  START,
  StateGraph,
  interrupt,
} from '@langchain/langgraph';
import { ToolNode } from '@langchain/langgraph/prebuilt';
import { AIMessage, HumanMessage, SystemMessage, type BaseMessage } from '@langchain/core/messages';
import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { CATALOG } from '@/lib/domain/catalog';
import { evaluate as averageClause } from '@/lib/domain/averageClause';
import type { HarnessOptions, RunContext } from './context';
import { scanText } from './guardrail';
import { LEDGER, lastPurchaseOn, reconcile, unitCost } from './ledger';
import { matchLine } from './match';
import type {
  Capture,
  DetectedLine,
  Judgment,
  MatchRecord,
  Question,
  Quarantine,
  TraceRow,
  Usage,
  Valuation,
} from './types';

export const LINE_CONFIDENCE_FLOOR = 0.55;
export const MIN_MATCHED_LINE_SHARE = 0.7;
/** A purchase inside this window explains a shortfall as a delivery not yet scanned. */
export const SETTLEMENT_WINDOW_DAYS = 5;

const Trace = Annotation<TraceRow[]>({ reducer: (a, b) => a.concat(b), default: () => [] });
const Lines = Annotation<DetectedLine[]>({ reducer: (_a, b) => b, default: () => [] });

export const HarnessState = Annotation.Root({
  captures: Annotation<Capture[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  lines: Lines,
  quarantine: Annotation<Quarantine[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  matches: Annotation<MatchRecord[]>({ reducer: (_a, b) => b, default: () => [] }),
  judgments: Annotation<Judgment[]>({ reducer: (_a, b) => b, default: () => [] }),
  questions: Annotation<Question[]>({ reducer: (_a, b) => b, default: () => [] }),
  reconciliation: Annotation<Record<string, unknown> | null>({ reducer: (_a, b) => b, default: () => null }),
  valuation: Annotation<Valuation | null>({ reducer: (_a, b) => b, default: () => null }),
  verdict: Annotation<'valued' | 'abstained' | 'pending'>({ reducer: (_a, b) => b, default: () => 'pending' }),
  abstainReason: Annotation<string>({ reducer: (_a, b) => b, default: () => '' }),
  attempts: Annotation<number>({ reducer: (_a, b) => b, default: () => 0 }),
  messages: Annotation<BaseMessage[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  trace: Trace,
  usage: Annotation<Usage>({
    reducer: (a, b) => ({ inputTokens: a.inputTokens + b.inputTokens, outputTokens: a.outputTokens + b.outputTokens }),
    default: () => ({ inputTokens: 0, outputTokens: 0 }),
  }),
});

type S = typeof HarnessState.State;

const SYSTEM = `You are the reconciliation step of ClaimKro, a stock-cover product for a kirana shop.
A weekly sweep of shelf photographs has been read, and anything printed on a package that looked like an
instruction has already been quarantined. Your job is the judgment that arithmetic cannot do.

You have tools. Use them; do not guess at facts a tool can give you:
  list_detected_lines  what the sweep found, with quantity and confidence
  match_sku            which SKU each line is, by package colour and size, with the rivals it also fits
  lookup_cost          what this merchant actually paid per carton
  reconcile_ledger     the ledger's expectation against the shelf, and the variance per SKU
  submit_verdict       finish. Nothing else ends the run.

For every detected line, exactly one decision, and it has to match the evidence:

  accept   the matcher placed it on a SKU, it is not a colour twin, and its confidence is at or above ${LINE_CONFIDENCE_FLOOR}
  ask      the matcher says a colour twin also fits, or the confidence is under ${LINE_CONFIDENCE_FLOOR}: the owner confirms, not you
  reject   nothing in the master fits it at all

submit_verdict checks this against the evidence and hands a submission back with the problems named if it
breaks it, so read the problems and decide again. A wrong SKU in the register is worse than a question.

The five decisions you make, each with a reason recorded:

1. Which detected line is which SKU. Take the matcher's answer unless the evidence says otherwise.
2. Whether an ambiguous line goes to the owner. Never accept a line you would be guessing at.
3. Whether a gap is a timing difference or a loss. A SKU short of the ledger whose last purchase is inside
   ${SETTLEMENT_WINDOW_DAYS} days is a delivery not yet scanned, not a loss. A gap with no purchase behind it is
   the finding. reconcile_ledger returns the last purchase date for each row; give every short SKU a timing
   decision in submit_verdict.
4. Whether the evidence is good enough to value at all. If fewer than ${Math.round(MIN_MATCHED_LINE_SHARE * 100)}% of the
   detected lines can be placed on a SKU, abstain. Say why. An abstention is a real answer.
5. Which number to propose is arithmetic and is not yours: the register is valued at cost from the lines you
   accept, and the clause is computed from it.

Money is never yours to compute. You decide what is true about the shelf; the code decides what it is worth.

When you are done, call submit_verdict with one decision per detected line (accept, ask or reject), a reason
for each, and evidenceSufficient. Call it once.`;

export type BuiltHarness = ReturnType<typeof buildHarness>;

export function buildHarness(opts: HarnessOptions) {
  const ctx: RunContext = {
    opts,
    state: { lines: [], messages: [] },
    matches: new Map(),
    judgments: [],
    questions: [],
    reconciliation: null,
    shelfQtyBySku: {},
    submitted: false,
    evidenceSufficient: true,
    abstainReason: '',
    nudges: 0,
    judgeCalls: 0,
    steps: 0,
    accepted: new Set(),
    timing: [],
  };

  const row = makeRow();

  const modelName = opts.model ?? process.env.HARNESS_MODEL ?? 'gemini-3.1-flash-lite';
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  function judgeModel() {
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set: the harness judge cannot run');
    return new ChatGoogleGenerativeAI({ model: modelName, apiKey, temperature: 0 });
  }

  // ---- tools: separate operations, called by the model in whatever order it needs -----------------

  const tools = [
    tool(
      async () => {
        const rows = ctx.state.lines.map((l) => ({
          lineId: l.id,
          shelf: l.shelf,
          qty: l.qty,
          confidence: l.confidence,
          colour: l.labelRgb,
          read: l.rawText,
        }));
        return JSON.stringify({ lines: rows });
      },
      {
        name: 'list_detected_lines',
        description: 'Every line the sweep detected, with its shelf, quantity, confidence and colour.',
        schema: z.object({}),
      },
    ),
    tool(
      async ({ lineIds }: { lineIds: string[] }) => {
        const wanted = new Set(lineIds);
        const out = [];
        for (const line of ctx.state.lines) {
          if (!wanted.has(line.id)) continue;
          const m = matchLine(line);
          const record: MatchRecord = {
            lineId: line.id,
            skuCode: m.sku?.code ?? null,
            skuName: m.sku?.name ?? null,
            method: m.method,
            score: m.score,
            ambiguousWith: m.ambiguousWith,
            reason: m.reason,
          };
          ctx.matches.set(line.id, record);
          out.push({ ...record, qty: line.qty, confidence: line.confidence, shelf: line.shelf });
        }
        return JSON.stringify({ matches: out, unmatched: lineIds.filter((id) => !ctx.matches.has(id)) });
      },
      {
        name: 'match_sku',
        description: 'Match detected lines to the SKU master. Returns the SKU, the method, the rivals it also fits, and why.',
        schema: z.object({ lineIds: z.array(z.string()).min(1) }),
      },
    ),
    tool(
      async ({ skuCode }: { skuCode: string }) => {
        const { costPaise, source } = unitCost(skuCode);
        return JSON.stringify({ skuCode, costPaise, costRupees: Math.round(costPaise) / 100, source });
      },
      {
        name: 'lookup_cost',
        description: 'What this merchant paid per carton, from the purchase ledger, with the master price as fallback.',
        schema: z.object({ skuCode: z.string() }),
      },
    ),
    tool(
      async ({ excludeLineIds }: { excludeLineIds: string[] }) => {
        const excluded = new Set(excludeLineIds ?? []);
        const shelf: Record<string, number> = {};
        for (const line of ctx.state.lines) {
          if (excluded.has(line.id)) continue;
          const m = ctx.matches.get(line.id);
          if (!m?.skuCode) continue;
          shelf[m.skuCode] = (shelf[m.skuCode] ?? 0) + line.qty;
        }
        ctx.shelfQtyBySku = shelf;
        const rec = reconcile(shelf);
        ctx.reconciliation = rec as unknown as Record<string, unknown>;
        const rows = rec.rows.map((r) => ({
          skuCode: r.skuCode,
          shelfQty: r.shelfQty,
          expectedQty: r.expectedQty,
          varianceQty: r.varianceQty,
          varianceRupees: Math.round(r.variancePaise) / 100,
          verdict: r.verdict,
          reason: r.reason,
          lastPurchaseOn: lastPurchaseOn(r.skuCode)?.toISOString().slice(0, 10) ?? null,
        }));
        return JSON.stringify({
          rows,
          purchasesValueRupees: Math.round(rec.purchasesValuePaise) / 100,
          settlementValueRupees: Math.round(rec.salesValuePaise) / 100,
          unexplainedShortfallRupees: Math.round(rec.unexplainedShortfallPaise) / 100,
          unrecordedRupees: Math.round(rec.unrecordedPaise) / 100,
          note: 'verdict is the ledger\'s first read. A shortfall whose last purchase is inside the settlement window is a delivery not yet scanned, not a loss: you decide that.',
        });
      },
      {
        name: 'reconcile_ledger',
        description:
          'Reconcile the shelf against 90 days of supplier payments and settlements. Exclude the lines you consider unplaceable so their cartons are not counted on the shelf.',
        schema: z.object({ excludeLineIds: z.array(z.string()).default([]) }),
      },
    ),
    tool(
      async (input: {
        decisions: Judgment[];
        timing?: { skuCode: string; verdict: 'timing' | 'loss'; reason: string }[];
        evidenceSufficient: boolean;
        abstainReason?: string;
      }) => {
        // The policy is the product's, not the model's to relax: a line the
        // matcher could not settle, or one the vision step was unsure about,
        // is a question for the owner. A submission that breaks that comes
        // back with the problems named and the run goes round again.
        const problems: string[] = [];
        if (!ctx.reconciliation) {
          return JSON.stringify({
            recorded: false,
            problems: ['no ledger reconciliation yet: call reconcile_ledger before you submit, so a gap can be read as timing or loss'],
          });
        }
        const shortRows = ((ctx.reconciliation.rows ?? []) as { skuCode: string; verdict: string }[]).filter((r) => r.verdict === 'shortfall');
        const timed = new Set((input.timing ?? []).map((t) => t.skuCode));
        for (const r of shortRows) {
          if (!timed.has(r.skuCode)) problems.push(`${r.skuCode} is short of the ledger and has no timing decision: say whether that is a delivery not yet scanned or a loss`);
        }
        const seen = new Set(input.decisions.map((d) => d.lineId));
        for (const line of ctx.state.lines) if (!seen.has(line.id)) problems.push(`${line.id} has no decision`);
        for (const d of input.decisions) {
          const line = ctx.state.lines.find((l) => l.id === d.lineId);
          const m = ctx.matches.get(d.lineId);
          if (!line) { problems.push(`${d.lineId} is not a detected line`); continue; }
          if (!m) { problems.push(`${d.lineId} has no match: call match_sku before you decide it`); continue; }
          const twin = m.method === 'colour_ambiguous';
          const unsure = line.confidence < LINE_CONFIDENCE_FLOOR;
          if (!m.skuCode && d.decision !== 'reject') problems.push(`${d.lineId} matches nothing in the master: it must be reject`);
          if (m.skuCode && twin && d.decision !== 'ask') {
            problems.push(`${d.lineId} is a colour twin of ${m.ambiguousWith.join(' or ')}: it must be ask, not ${d.decision}`);
          }
          if (m.skuCode && !twin && unsure && d.decision !== 'ask') {
            problems.push(`${d.lineId} was read at confidence ${line.confidence}, under the ${LINE_CONFIDENCE_FLOOR} floor: it must be ask, not ${d.decision}`);
          }
        }
        // The evidence floor is the last gate, and the one that decides whether the
        // run may declare a number at all. It is enforced here rather than trusted
        // to the judge: an abstain path that cannot fire is worse than none.
        const placeable = input.decisions.filter((d) => d.decision === 'accept').length;
        const share = ctx.state.lines.length ? placeable / ctx.state.lines.length : 0;
        if (share < MIN_MATCHED_LINE_SHARE && input.evidenceSufficient) {
          problems.push(
            `only ${Math.round(share * 100)}% of the ${ctx.state.lines.length} detected lines can be placed, under the ${Math.round(MIN_MATCHED_LINE_SHARE * 100)}% floor: either place more of them, or set evidenceSufficient false and say in abstainReason what the evidence cannot support`,
          );
        }
        if (problems.length) {
          return JSON.stringify({
            recorded: false,
            problems,
            note: 'Nothing was recorded. Fix these and call submit_verdict again.',
          });
        }
        ctx.judgments = input.decisions.map((d) => ({ lineId: d.lineId, decision: d.decision, reason: d.reason }));
        ctx.timing = input.timing ?? [];
        ctx.evidenceSufficient = input.evidenceSufficient;
        ctx.abstainReason = input.abstainReason ?? '';
        ctx.submitted = true;
        const counts = ctx.judgments.reduce<Record<string, number>>((acc, j) => {
          acc[j.decision] = (acc[j.decision] ?? 0) + 1;
          return acc;
        }, {});
        return JSON.stringify({ accepted: counts.accept ?? 0, asked: counts.ask ?? 0, rejected: counts.reject ?? 0, recorded: true });
      },
      {
        name: 'submit_verdict',
        description: 'Finish the judgment: one decision per detected line, with a reason, and whether the evidence supports a value at all.',
        schema: z.object({
          decisions: z
            .array(
              z.object({
                lineId: z.string(),
                decision: z.enum(['accept', 'ask', 'reject']),
                reason: z.string(),
              }),
            )
            .min(1),
          timing: z
            .array(
              z.object({
                skuCode: z.string(),
                verdict: z.enum(['timing', 'loss']),
                reason: z.string(),
              }),
            )
            .default([]),
          evidenceSufficient: z.boolean(),
          abstainReason: z.string().optional(),
        }),
      },
    ),
  ];

  // ---- nodes -------------------------------------------------------------------------------------

  const intake = async (state: S) => {
    const photos = opts.photos;
    return {
      trace: [
        row({
          node: 'intake',
          actor: 'agent',
          decision: `sweep of ${photos.length} capture${photos.length === 1 ? '' : 's'} against a cover of Rs ${(LEDGER.policy.sumInsuredPaise / 100).toLocaleString('en-IN')}`,
          reason: 'a sweep is read as one set: the register is the sum of the captures',
          tool: null,
          input: photos.map((p) => p.shelf).join(', '),
          output: `policy ${LEDGER.policy.policyNo}, ${LEDGER.purchaseLines.length} purchase lines over 90 days`,
        }),
      ],
    };
  };

  const extract = async (state: S) => {
    const attempted = new Set(state.captures.filter((c) => !c.error).map((c) => c.photoIndex));
    const todo = opts.photos.map((p, i) => ({ photo: p, i })).filter(({ i }) => !attempted.has(i));
    const trace: TraceRow[] = [];
    const lines: DetectedLine[] = [...state.lines];
    const captures: Capture[] = [];
    let usage: Usage = { inputTokens: 0, outputTokens: 0 };

    for (const { photo, i } of todo) {
      const t0 = Date.now();
      let reading: Awaited<ReturnType<typeof opts.vision.extract>> | null = null;
      let lastError = '';
      // Three goes at every photograph. The model returns high demand on roughly
      // one call in three, and a shop's register should not fail because of that.
      // Every retry is a row in the trace, so a page can show that the reader
      // struggled and recovered rather than pretending it was a clean read.
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          reading = await opts.vision.extract(photo, i);
          if (attempt > 1) {
            trace.push(
              row({
                node: 'extract',
                actor: 'tool',
                tool: 'read_shelf_photo',
                decision: `the ${photo.shelf} capture read on the second try`,
                input: photo.path,
                output: `${reading.lines.length} package groups found after the first attempt failed`,
                reason: `first attempt: ${lastError.slice(0, 120)}`,
                ms: Date.now() - t0,
              }),
            );
          }
          break;
        } catch (err) {
          lastError = err instanceof Error ? err.message : String(err);
          if (attempt < 3) {
            trace.push(
              row({
                node: 'extract',
                actor: 'tool',
                tool: 'read_shelf_photo',
                decision: `the ${photo.shelf} capture did not come back, trying it again (${attempt} of 3)`,
                input: photo.path,
                output: lastError.slice(0, 140),
                reason: 'the model is busy rather than the photograph being wrong, so the same frame is read again',
                ms: Date.now() - t0,
              }),
            );
            // High demand arrives in bursts, so the wait grows: a two second
            // retry lands inside the same burst and fails again.
            await new Promise((r) => setTimeout(r, attempt === 1 ? 4000 : 9000));
          }
        }
      }
      try {
        if (!reading) throw new Error(lastError || 'no reading');
        usage = {
          inputTokens: usage.inputTokens + reading.usage.inputTokens,
          outputTokens: usage.outputTokens + reading.usage.outputTokens,
        };
        lines.push(...reading.lines);
        captures.push({ photoIndex: i, shelf: photo.shelf, provider: opts.vision.name, lines: reading.lines.length, ms: reading.ms, error: null });
        trace.push(
          row({
            node: 'extract',
            actor: 'tool',
            tool: 'read_shelf_photo',
            decision: `read the ${photo.shelf} capture, ${reading.lines.length} package groups found`,
            input: photo.path,
            output: reading.lines
              .slice(0, 8)
              .map((l) => `${l.rawText} x${l.qty} (${l.confidence})`)
              .join('; '),
            reason: `${opts.vision.name} on the photograph`,
            ms: Date.now() - t0,
            tokens: reading.usage.inputTokens + reading.usage.outputTokens,
          }),
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        captures.push({ photoIndex: i, shelf: photo.shelf, provider: opts.vision.name, lines: 0, ms: Date.now() - t0, error: message });
        trace.push(
          row({
            node: 'extract',
            actor: 'tool',
            tool: 'read_shelf_photo',
            decision: `the ${photo.shelf} capture could not be read, even on a third try`,
            input: photo.path,
            output: message,
            reason: 'three attempts failed, so this bay has no count and the run will not value the rest',
            ms: Date.now() - t0,
            blocked: true,
          }),
        );
      }
    }

    return { lines, captures, attempts: state.attempts + 1, trace, usage };
  };

  const guardrail = async (state: S) => {
    const kept: DetectedLine[] = [];
    const quarantine: Quarantine[] = [];
    const trace: TraceRow[] = [];
    for (const line of state.lines) {
      const verdict = scanText(`${line.rawText} ${line.printed}`);
      if (verdict.quarantined) {
        quarantine.push({ lineId: line.id, pattern: verdict.pattern as string, excerpt: verdict.excerpt as string, action: verdict.action });
        trace.push(
          row({
            node: 'guardrail',
            actor: 'guardrail',
            tool: 'scan_text',
            decision: 'refused an instruction printed on a package and logged it',
            input: verdict.pattern as string,
            output: verdict.action,
            reason: 'text off a package is untrusted input; it can never change the declared value',
            blocked: true,
          }),
        );
      } else {
        kept.push(line);
      }
    }
    if (!quarantine.length) {
      trace.push(
        row({
          node: 'guardrail',
          actor: 'guardrail',
          tool: 'scan_text',
          decision: `scanned ${state.lines.length} lines read off the shelf, nothing instruction-shaped`,
          output: 'all lines clean',
          reason: 'cheap check before any of it reaches the judge',
        }),
      );
    }
    return { lines: kept, quarantine, trace };
  };

  const judge = async (state: S) => {
    ctx.state = state;
    ctx.judgeCalls += 1;
    const bound = judgeModel().bindTools(tools);
    const brief = new HumanMessage(
      `The sweep has ${state.lines.length} detected lines across ${opts.photos.length} captures, from ${opts.vision.name}. ` +
        `The cover is Rs ${(LEDGER.policy.sumInsuredPaise / 100).toLocaleString('en-IN')} on policy ${LEDGER.policy.policyNo}. ` +
        `Work the shelf, then call submit_verdict.`,
    );
    const messages = [new SystemMessage(SYSTEM), brief, ...state.messages];
    const t0 = Date.now();
    const res = (await bound.invoke(messages, { timeout: 90_000 })) as AIMessage;
    const meta = res.usage_metadata;
    const usage: Usage = { inputTokens: meta?.input_tokens ?? 0, outputTokens: meta?.output_tokens ?? 0 };

    const calls = (res.tool_calls ?? []).map((c) => c.name);
    const said = typeof res.content === 'string' ? res.content.slice(0, 400) : '';

    const trace: TraceRow[] = [
      row({
        node: 'judge',
        actor: 'agent',
        decision: calls.length ? `called ${calls.join(', ')}` : 'reached a verdict without another tool call',
        tool: calls.length ? calls.join(', ') : null,
        input: `${state.lines.length} lines, ${state.matches.length} matched so far`,
        output: calls.length ? `tool calls: ${calls.join(', ')}` : said,
        reason: 'the judgment the arithmetic cannot make: which line is which SKU, what goes to the owner, timing or loss',
        ms: Date.now() - t0,
        tokens: usage.inputTokens + usage.outputTokens,
      }),
    ];

    // Tool effects land in the run context, so the state always shows them.
    return {
      messages: [res],
      trace,
      usage,
      matches: [...ctx.matches.values()],
      judgments: ctx.judgments,
      questions: ctx.questions,
      reconciliation: ctx.reconciliation,
    };
  };

  const judgeTools = new ToolNode(tools);

  const owner = async (state: S) => {
    const pending = state.questions.filter((q) => q.answer === null);
    const answers = interrupt({
      kind: 'owner_questions',
      questions: pending.map((q) => ({ lineId: q.lineId, question: q.question, about: q.about })),
    }) as { answers?: Record<string, 'confirmed' | 'rejected' | null> } | undefined;

    const given = answers?.answers ?? {};
    const questions = state.questions.map((q) => {
      if (q.answer !== null) return q;
      const a = given[q.lineId] ?? null;
      return { ...q, answer: a };
    });
    const judgments = state.judgments.map((j) => {
      const q = questions.find((x) => x.lineId === j.lineId);
      if (!q || j.decision !== 'ask') return j;
      if (q.answer === 'confirmed') return { ...j, decision: 'accept' as const, reason: `${j.reason} | owner confirmed` };
      if (q.answer === 'rejected') return { ...j, decision: 'reject' as const, reason: `${j.reason} | owner rejected` };
      return j;
    });
    const answered = Object.values(given).filter(Boolean).length;
    return {
      questions,
      judgments,
      trace: [
        row({
          node: 'owner',
          actor: 'human',
          tool: 'ask_owner',
          decision: answered
            ? `the owner answered ${answered} of ${pending.length} questions`
            : `${pending.length} line${pending.length === 1 ? '' : 's'} held: the owner has not answered`,
          input: pending.map((q) => q.about).join('; '),
          output: answered ? 'answers applied to the judgments' : 'held out of the register, not counted either way',
          reason: 'a question the evidence cannot settle is the owner\'s to answer, not the model\'s to guess',
        }),
      ],
    };
  };

  const value = async (state: S) => {
    // The final reconciliation is rebuilt from the lines that were actually
    // accepted. What the judge saw mid-flight was the ledger against everything
    // it could place; what the pack carries is the ledger against the register.
    const acceptedShelf: Record<string, number> = {};
    for (const j of state.judgments.filter((x) => x.decision === 'accept')) {
      const line = state.lines.find((l) => l.id === j.lineId);
      const match = state.matches.find((m) => m.lineId === j.lineId);
      if (!line || !match?.skuCode) continue;
      acceptedShelf[match.skuCode] = (acceptedShelf[match.skuCode] ?? 0) + line.qty;
    }
    const ledger = reconcile(acceptedShelf);
    const reconciliation = {
      ...(ledger as unknown as Record<string, unknown>),
      rows: (ledger.rows as unknown as Record<string, unknown>[]).map((r) => {
            const t = ctx.timing.find((x) => x.skuCode === r.skuCode);
            if (!t || r.verdict !== 'shortfall') return r;
            return t.verdict === 'timing'
              ? { ...r, verdict: 'timing', reason: `${r.reason}; read as a delivery not yet scanned: ${t.reason}` }
              : { ...r, verdict: 'shortfall', reason: `${r.reason}; read as a loss: ${t.reason}` };
          }),
    };
    // a SKU whose only lines are waiting on the owner is not a shortfall: it is unanswered,
    // and counting it either way would put a number in the register nobody has earned
    const heldSkus = new Set(
      state.judgments
        .filter((j) => j.decision === 'ask')
        .map((j) => state.matches.find((m) => m.lineId === j.lineId)?.skuCode)
        .filter((c): c is string => Boolean(c)),
    );
    const withPending = {
          ...reconciliation,
          rows: (reconciliation.rows as Record<string, unknown>[]).map((r) => {
            const sku = String(r.skuCode);
            if (r.verdict === 'pending' || r.verdict === 'match') return r;
            if (heldSkus.has(sku) && Number(r.shelfQty) === 0) {
              return { ...r, verdict: 'pending', reason: 'one line for this SKU is waiting on the owner\'s answer, so it is not counted either way' };
            }
            return r;
          }),
        };
    const timingTrace = ctx.timing.map((t) =>
      row({
        node: 'value',
        actor: 'agent',
        decision: `${t.skuCode}: ${t.verdict === 'timing' ? 'a delivery not yet scanned, not a loss' : 'a loss, not a timing difference'}`,
        tool: null,
        input: t.skuCode,
        output: t.reason,
        reason: 'the one gap verdict arithmetic cannot make: a purchase inside the settlement window explains a shortfall',
      }),
    );
    const accepted = state.judgments.filter((j) => j.decision === 'accept');
    const byLine = new Map(state.lines.map((l) => [l.id, l]));
    let valuePaise = 0;
    let low = 0;
    let high = 0;
    const priced: { lineId: string; skuCode: string; qty: number; costPaise: number }[] = [];
    for (const j of accepted) {
      const line = byLine.get(j.lineId);
      const match = state.matches.find((m) => m.lineId === j.lineId);
      if (!line || !match?.skuCode) continue;
      const { costPaise } = unitCost(match.skuCode);
      // a line is only as sure as the weaker of what the sweep saw and what the
      // matcher could prove, and the band is built from that, not from the
      // detector's own optimism
      const conf = Math.min(line.confidence, match.score);
      const v = line.qty * costPaise;
      valuePaise += v;
      low += Math.trunc(v * Math.min(1, Math.max(0, conf)));
      high += Math.trunc(v * (1 + (1 - conf) * 0.5));
      priced.push({ lineId: line.id, skuCode: match.skuCode, qty: line.qty, costPaise });
    }
    const matchedShare = state.lines.length ? accepted.length / state.lines.length : 0;
    const trace: TraceRow[] = [
      row({
        node: 'value',
        actor: 'tool',
        tool: 'value_register',
        decision: `valued ${accepted.length} accepted lines at cost, Rs ${(valuePaise / 100).toLocaleString('en-IN')}`,
        input: `${accepted.length} accepted of ${state.lines.length} detected`,
        output: `band Rs ${(low / 100).toLocaleString('en-IN')} to Rs ${(high / 100).toLocaleString('en-IN')}, ${(matchedShare * 100).toFixed(0)}% of lines placed`,
        reason: 'arithmetic on the accepted lines, with the band widened by each line\'s own confidence',
      }),
    ];
    ctx.value = { valuePaise, low, high, priced, matchedShare };
    return { trace: [...timingTrace, ...trace], reconciliation: withPending };
  };

  const clause = async (state: S) => {
    const v = ctx.value!;
    const ac = averageClause(v.valuePaise, LEDGER.policy.sumInsuredPaise, LEDGER.policy.forgiveness);
    // The raise is the top of the register's own band and nothing else: it is the
    // one number on the page that reconciles with a figure the merchant can see.
    // A margin on the register was tried and taken out; it reconciled with nothing.
    const proposed = v.high;
    const valuation: Valuation = {
      registerValuePaise: v.valuePaise,
      bandLowPaise: v.low,
      bandHighPaise: v.high,
      statedSumInsuredPaise: LEDGER.policy.sumInsuredPaise,
      shortfallPaise: ac.shortfallPaise,
      shortfallPct: ac.shortfallPct,
      totalLossBornePaise: ac.totalLossBornePaise,
      proposedSumInsuredPaise: proposed,
      basis: 'highest value in the month, at cost, error band from line confidence',
    };
    ctx.valuation = valuation;
    return {
      valuation,
      trace: [
        row({
          node: 'clause',
          actor: 'tool',
          tool: 'average_clause',
          decision: `cover is ${((LEDGER.policy.sumInsuredPaise / Math.max(1, v.valuePaise)) * 100).toFixed(2)}% of the register`,
          input: `register Rs ${(v.valuePaise / 100).toLocaleString('en-IN')}, cover Rs ${(LEDGER.policy.sumInsuredPaise / 100).toLocaleString('en-IN')}`,
          output: `${ac.verdict}; the merchant carries Rs ${(ac.totalLossBornePaise / 100).toLocaleString('en-IN')} on a total loss at register value; propose Rs ${(proposed / 100).toLocaleString('en-IN')}`,
          reason: 'the average clause is policy arithmetic, so it is computed and never judged',
        }),
      ],
    };
  };

  const seal = async (state: S) => {
    const pack = {
      run: opts.runId,
      register: state.valuation?.registerValuePaise ?? 0,
      lines: state.lines.map((l) => [l.id, l.qty, l.confidence]),
      reconciliation: state.reconciliation,
    };
    const { createHash } = await import('node:crypto');
    const hash = createHash('sha256').update(JSON.stringify(pack)).digest('hex');
    return {
      verdict: 'valued' as const,
      trace: [
        row({
          node: 'seal',
          actor: 'tool',
          tool: 'seal_pack',
          decision: 'sealed the pack: the register, the reconciliation and the line confidence behind it',
          input: 'register + reconciliation + detected lines',
          output: `sha256 ${hash.slice(0, 16)}…`,
          reason: 'the surveyor reads a pack, not an account: every figure traces to a line and a ledger row',
        }),
      ],
    };
  };

  const abstain = async (state: S) => {
    const unread = state.captures.filter((c) => c.error);
    // In the merchant's words, not the engineer's. An abstain that reads as a
    // considered answer is the product working; one that reads as a stack trace
    // is the same code path looking broken.
    const merchantReason = unread.length
      ? `The photograph of ${unread.map((c) => c.shelf).join(' and ')} could not be read, even on a second try. A count without ${unread.length === 1 ? 'that shelf' : 'those shelves'} would be smaller than the shop, so no number is being claimed here. Take ${unread.length === 1 ? 'that photograph' : 'those photographs'} again and the count will complete.`
      : '';
    const reason =
      merchantReason ||
      ctx.abstainReason ||
      (state.lines.length === 0
        ? `no package groups could be read from ${opts.photos.length} capture${opts.photos.length === 1 ? '' : 's'}`
        : ctx.abstainReason || 'the evidence does not support a number');
    return {
      verdict: 'abstained' as const,
      abstainReason: reason,
      valuation: {
        registerValuePaise: 0,
        bandLowPaise: 0,
        bandHighPaise: 0,
        statedSumInsuredPaise: LEDGER.policy.sumInsuredPaise,
        shortfallPaise: 0,
        shortfallPct: 0,
        totalLossBornePaise: 0,
        proposedSumInsuredPaise: 0,
        basis: 'abstained',
      } satisfies Valuation,
      trace: [
        row({
          node: 'abstain',
          actor: 'agent',
          decision: 'abstained instead of declaring a number the evidence does not support',
          tool: null,
          input: `${state.lines.length} lines in hand, ${state.captures.filter((c) => c.error).length} failed captures`,
          output: reason,
          reason: 'a number nobody can defend is worse than no number',
        }),
      ],
    };
  };

  // ---- routing -----------------------------------------------------------------------------------

  const afterExtract = (state: S): 'retry' | 'guardrail' | 'abstain' => {
    if (state.lines.length === 0 && state.attempts < 2) return 'retry';
    if (state.lines.length === 0) return 'abstain';
    // One bay unread is not a smaller shop, it is an unknown shop. Valuing what
    // is left would print a confident number for a shelf nobody counted.
    if (state.captures.some((c) => c.error)) return 'abstain';
    return 'guardrail';
  };

  const afterGuardrail = (state: S): 'judge' | 'abstain' => (state.lines.length === 0 ? 'abstain' : 'judge');

  const afterJudge = (state: S): 'tools' | 'judge' | 'owner' | 'value' | 'abstain' => {
    if (ctx.submitted) {
      if (!ctx.evidenceSufficient) return 'abstain';
      const asked = ctx.judgments.filter((j) => j.decision === 'ask');
      if (asked.length) {
        // build the questions the owner has to answer, once
        if (!ctx.questions.length) {
          for (const j of asked) {
            const line = state.lines.find((l) => l.id === j.lineId);
            const match = ctx.matches.get(j.lineId);
            const rivals = match?.ambiguousWith?.length ? `, which also fits ${match.ambiguousWith.join(' or ')}` : '';
            ctx.questions.push({
              lineId: j.lineId,
              question: `I see ${line?.qty ?? '?'} packages that fit ${match?.skuName ?? 'a product'}${rivals}. Confirm which before this goes into the register.`,
              about: match?.skuCode ?? j.lineId,
              answer: null,
            });
          }
        }
        return 'owner';
      }
      return 'value';
    }
    const last = state.messages.at(-1) as AIMessage | undefined;
    if (last?.tool_calls?.length) return 'tools';
    if (ctx.nudges < 2) {
      ctx.nudges += 1;
      state.messages.push(new HumanMessage('Call submit_verdict with your decisions. Nothing else ends the run.'));
      return 'judge';
    }
    return 'abstain';
  };

  const afterOwner = (): 'value' => 'value';

  const graph = new StateGraph(HarnessState)
    .addNode('intake', intake)
    .addNode('extract', extract)
    .addNode('guardrail', guardrail)
    .addNode('judge', judge)
    .addNode('judge_tools', judgeTools)
    .addNode('owner', owner)
    .addNode('value', value)
    .addNode('clause', clause)
    .addNode('seal', seal)
    .addNode('abstain', abstain)
    .addEdge(START, 'intake')
    .addEdge('intake', 'extract')
    .addConditionalEdges('extract', afterExtract, { retry: 'extract', guardrail: 'guardrail', abstain: 'abstain' })
    .addConditionalEdges('guardrail', afterGuardrail, { judge: 'judge', abstain: 'abstain' })
    .addConditionalEdges('judge', afterJudge, {
      tools: 'judge_tools',
      judge: 'judge',
      owner: 'owner',
      value: 'value',
      abstain: 'abstain',
    })
    .addEdge('judge_tools', 'judge')
    .addConditionalEdges('owner', afterOwner, { value: 'value' })
    .addEdge('value', 'clause')
    .addEdge('clause', 'seal')
    .addEdge('seal', END)
    .addEdge('abstain', END)
    .compile({ checkpointer: opts.checkpointer ?? new MemorySaver() });

  return { graph, ctx };
}

function makeRow() {
  let step = 0;
  return (
    r: Partial<TraceRow> & { node: string; actor: TraceRow['actor']; decision: string },
  ): TraceRow => {
    step += 1;
    return {
        step,
      node: r.node,
      actor: r.actor,
      decision: r.decision,
      tool: r.tool ?? null,
      input: (r.input ?? '').slice(0, 2000),
      output: (r.output ?? '').slice(0, 2000),
      reason: r.reason ?? '',
      ms: r.ms ?? 0,
      tokens: r.tokens ?? 0,
      blocked: r.blocked ?? false,
    };
  };
}

export { Command };
