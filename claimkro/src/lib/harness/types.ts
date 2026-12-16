/** The shapes the harness moves between its nodes and its trace. */

export type Photo = { path: string; shelf: string };

export type DetectedLine = {
  id: string;
  photoIndex: number;
  shelf: string;
  /** What the vision step says it saw, verbatim. Untrusted: it came off a package. */
  rawText: string;
  labelRgb: string;
  qty: number;
  confidence: number;
  sizeClass: 'S' | 'M' | 'L' | null;
  /** Printed text a text-reading model managed to read, if any. Untrusted. */
  printed: string;
};

export type Quarantine = { lineId: string; pattern: string; excerpt: string; action: string };

export type MatchRecord = {
  lineId: string;
  skuCode: string | null;
  skuName: string | null;
  method: string;
  score: number;
  ambiguousWith: string[];
  reason: string;
};

export type Judgment = { lineId: string; decision: 'accept' | 'ask' | 'reject'; reason: string };

export type Question = {
  lineId: string;
  question: string;
  about: string;
  answer: 'confirmed' | 'rejected' | null;
};

export type TraceRow = {
  step: number;
  node: string;
  actor: 'agent' | 'tool' | 'guardrail' | 'human';
  decision: string;
  tool: string | null;
  input: string;
  output: string;
  reason: string;
  ms: number;
  tokens: number;
  blocked: boolean;
};

export type Usage = { inputTokens: number; outputTokens: number };

export type Valuation = {
  registerValuePaise: number;
  bandLowPaise: number;
  bandHighPaise: number;
  statedSumInsuredPaise: number;
  shortfallPaise: number;
  shortfallPct: number;
  totalLossBornePaise: number;
  proposedSumInsuredPaise: number;
  basis: string;
};

export type Capture = {
  photoIndex: number;
  shelf: string;
  provider: string;
  lines: number;
  ms: number;
  error: string | null;
};
