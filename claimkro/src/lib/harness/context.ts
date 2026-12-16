import type { BaseCheckpointSaver } from '@langchain/langgraph';
import type { DetectedLine, Judgment, MatchRecord, Photo, Question, Valuation } from './types';
import type { VisionProvider } from './vision';

export type HarnessOptions = {
  runId: string;
  photos: Photo[];
  vision: VisionProvider;
  /** The judgment model. Flash tier: this is a reading task, not a reasoning benchmark. */
  model?: string;
  checkpointer?: BaseCheckpointSaver;
};

export type ValueResult = {
  valuePaise: number;
  low: number;
  high: number;
  priced: { lineId: string; skuCode: string; qty: number; costPaise: number }[];
  matchedShare: number;
};

/**
 * Everything the nodes and the tools share inside one run. It is deliberately
 * separate from graph state: the state is what a checkpoint stores and a judge
 * replays, this is the working set the tools read and write while they run.
 */
export type RunContext = {
  opts: HarnessOptions;
  state: { lines: DetectedLine[]; messages: unknown[] };
  matches: Map<string, MatchRecord>;
  judgments: Judgment[];
  questions: Question[];
  reconciliation: Record<string, unknown> | null;
  shelfQtyBySku: Record<string, number>;
  submitted: boolean;
  evidenceSufficient: boolean;
  abstainReason: string;
  nudges: number;
  judgeCalls: number;
  steps: number;
  accepted: Set<string>;
  timing: { skuCode: string; verdict: 'timing' | 'loss'; reason: string }[];
  value?: ValueResult;
  valuation?: Valuation;
};
