/**
 * Running the harness, and reading a run back.
 *
 * A run is one sweep. It is invoked, and if it stops on an owner question it is
 * resumed: with the owner's answers when there are any, and with nothing when
 * there are not, in which case the held lines stay out of the register instead
 * of being guessed into it. Every step it took is a checkpoint, so the record
 * returned here is the run's own history rather than a log written alongside it.
 */
import { Command, MemorySaver } from '@langchain/langgraph';
import { buildHarness } from './graph';
import type { HarnessOptions } from './context';
import type { Capture, DetectedLine, Judgment, MatchRecord, Question, Quarantine, TraceRow, Usage, Valuation } from './types';

export type Checkpoint = { seq: number; node: string; at: string; steps: number; verdict: string };

export type HarnessRun = {
  runId: string;
  startedAt: string;
  durationMs: number;
  provider: string;
  model: string;
  photos: { shelf: string; path: string }[];
  captures: Capture[];
  lines: DetectedLine[];
  quarantine: Quarantine[];
  matches: MatchRecord[];
  judgments: Judgment[];
  questions: Question[];
  reconciliation: Record<string, unknown> | null;
  valuation: Valuation | null;
  verdict: string;
  abstainReason: string;
  usage: Usage;
  trace: TraceRow[];
  checkpoints: Checkpoint[];
  interrupts: { questions: { lineId: string; question: string; about: string }[]; answered: number }[];
};

export type RunOptions = HarnessOptions & {
  /** What the owner does when the run stops on a question. Default: they have not answered. */
  answers?: Record<string, 'confirmed' | 'rejected' | null>;
  /** A saver to keep the run's checkpoints, if the caller wants them after the process ends. */
  saver?: MemorySaver;
};

export async function runSweep(options: RunOptions): Promise<HarnessRun> {
  const startedAt = new Date();
  const t0 = Date.now();
  const checkpointer = options.saver ?? options.checkpointer ?? new MemorySaver();
  const { graph } = buildHarness({ ...options, checkpointer });
  const config = { configurable: { thread_id: options.runId }, recursionLimit: 40 };

  const interrupts: HarnessRun['interrupts'] = [];
  let values = (await graph.invoke({}, config)) as Record<string, unknown>;

  for (let round = 0; round < 10; round++) {
    const state = await graph.getState(config);
    if (!state.next?.length) break;
    const pending = ((state.tasks?.[0]?.interrupts?.[0]?.value ?? {}) as { questions?: { lineId: string; question: string; about: string }[] }).questions ?? [];
    const answers = options.answers ?? {};
    const given = Object.fromEntries(pending.filter((q) => answers[q.lineId]).map((q) => [q.lineId, answers[q.lineId]]));
    interrupts.push({ questions: pending, answered: Object.keys(given).length });
    values = (await graph.invoke(new Command({ resume: { answers: given } }), config)) as Record<string, unknown>;
  }

  const finalState = await graph.getState(config);
  const final = (finalState.values ?? values) as Record<string, unknown>;
  const checkpoints: Checkpoint[] = [];
  let seq = 0;
  for await (const snapshot of graph.getStateHistory(config)) {
    seq += 1;
    const trace = (snapshot.values as { trace?: TraceRow[] })?.trace ?? [];
    checkpoints.push({
      seq,
      node: (snapshot.next?.[0] as string) ?? 'end',
      at: snapshot.createdAt ?? '',
      steps: trace.length,
      verdict: String((snapshot.values as { verdict?: string })?.verdict ?? 'pending'),
    });
  }

  return {
    runId: options.runId,
    startedAt: startedAt.toISOString(),
    durationMs: Date.now() - t0,
    provider: options.vision.name,
    model: options.model ?? process.env.HARNESS_MODEL ?? 'gemini-3.1-flash-lite',
    photos: options.photos.map((p) => ({ shelf: p.shelf, path: p.path })),
    captures: (final.captures as Capture[]) ?? [],
    lines: (final.lines as DetectedLine[]) ?? [],
    quarantine: (final.quarantine as Quarantine[]) ?? [],
    matches: (final.matches as MatchRecord[]) ?? [],
    judgments: (final.judgments as Judgment[]) ?? [],
    questions: (final.questions as Question[]) ?? [],
    reconciliation: (final.reconciliation as Record<string, unknown>) ?? null,
    valuation: (final.valuation as Valuation) ?? null,
    verdict: String(final.verdict ?? 'pending'),
    abstainReason: String(final.abstainReason ?? ''),
    usage: (final.usage as Usage) ?? { inputTokens: 0, outputTokens: 0 },
    trace: (final.trace as TraceRow[]) ?? [],
    checkpoints: checkpoints.reverse(),
    interrupts,
  };
}
