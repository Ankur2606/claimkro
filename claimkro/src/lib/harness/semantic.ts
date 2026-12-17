/**
 * The semantic layer: the shop's own catalogue, ranked by meaning.
 *
 * The name path matches literal keys and the colour path matches one hex per
 * item, so a reader's free words ("chai patti", "tel", "namkeen") can fall
 * between the two and the line ends up as a question or a reject. This step puts
 * the catalogue in front of a small embedding model and ranks it against what
 * the reader said, which turns those misses into an ordered shortlist the owner
 * can answer.
 *
 * Three rules hold it in place.
 *
 * - It never decides a price. It returns catalogue codes in ranked order and
 *   nothing else: no code the catalogue does not already hold, no name, no cost.
 *   The catalogue still names the line; this only says which of its items are
 *   worth offering.
 * - It never gates a sweep. One batched request per sweep, 1.5 s for a request,
 *   3 s for the whole step, and every failure (no key, a 503 while a model
 *   loads, a 429, a timeout, a body that is not the shape promised) comes back
 *   as ok:false with name and colour matching exactly as they were.
 * - It says which model answered. Every outcome carries the trace row, success
 *   or fallback, so the routing is on the record instead of taken on faith.
 *
 * The catalogue's own vectors are computed once per instance and kept in memory.
 * They are not baked into the repository at build time: that would put the key
 * in the build environment and a megabyte of floats in the tree, and the cache
 * gives the same one-call behaviour with the key only where it belongs, in the
 * runtime environment.
 */
import { CATALOG, type Sku } from '@/lib/domain/catalog';
import type { TraceRow } from './types';

export const SIE_BASE = (process.env.SIE_BASE_URL || 'https://api.superlinked.com').replace(/\/+$/, '');
export const SIE_MODEL = process.env.SIE_EMBED_MODEL || 'Qwen/Qwen3-Embedding-4B';
/** One request, and never longer than this: a sweep must not wait on a model. */
export const REQUEST_MS = 1_500;
/** The whole step, including the catalogue's vectors if this instance has none yet. */
export const STEP_MS = 3_000;
/** How many ranked items come back per group. */
export const TOP_K = 8;

/** Ranked catalogue codes for one group, best first. Never anything but codes. */
export type SemanticHint = { codes: string[]; scores: number[] };

export type SemanticOutcome = {
  ok: boolean;
  model: string;
  ms: number;
  groups: number;
  candidates: number;
  /** Why the step was skipped, in words a trace can print. Empty when ok. */
  reason: string;
  /** Keyed by the group's position in the array handed to rankGroups. */
  hints: Map<number, SemanticHint>;
  /** The same outcome as a trace row, in the shape the harness already records. */
  row: (node: string, step?: number) => TraceRow;
};

/** A group as the reader reported it. Only what it could actually see. */
export type RankedGroup = { name?: string; brand?: string; pack: string; colour: string };

const NAMED_COLOURS: { word: string; rgb: [number, number, number] }[] = [
  { word: 'black', rgb: [20, 20, 20] },
  { word: 'grey', rgb: [128, 128, 128] },
  { word: 'white', rgb: [245, 245, 240] },
  { word: 'red', rgb: [200, 30, 40] },
  { word: 'deep red', rgb: [140, 25, 25] },
  { word: 'orange', rgb: [230, 120, 30] },
  { word: 'yellow', rgb: [235, 200, 60] },
  { word: 'green', rgb: [60, 140, 60] },
  { word: 'blue', rgb: [40, 80, 180] },
  { word: 'purple', rgb: [130, 60, 150] },
  { word: 'pink', rgb: [220, 100, 150] },
  { word: 'brown', rgb: [110, 70, 40] },
  { word: 'cream', rgb: [240, 230, 200] },
];

/** The colour the pack looked like, in a word a text model can use. */
export function colourWord(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
  let best = NAMED_COLOURS[0];
  let bestDistance = Infinity;
  for (const colour of NAMED_COLOURS) {
    const distance = Math.hypot(r - colour.rgb[0], g - colour.rgb[1], b - colour.rgb[2]);
    if (distance < bestDistance) {
      best = colour;
      bestDistance = distance;
    }
  }
  return best.word;
}

/** How a catalogue item reads to an embedding model: what it is, in what pack. */
function skuText(sku: Sku): string {
  return `${sku.brand} ${sku.name}, ${sku.pack}, ${sku.form}, ${sku.colourFamily}`;
}

/** How a group reads: the reader's own words, the pack shape, the colour. */
function groupText(group: RankedGroup): string {
  const said = `${group.name ?? ''} ${group.brand ?? ''}`.replace(/\s+/g, ' ').trim();
  const pack = group.pack && group.pack !== 'unknown' ? group.pack : 'pack';
  const colour = colourWord(group.colour || '#808080');
  return said ? `${said}, a ${colour} ${pack} on a shop shelf` : `a ${colour} ${pack} on a shop shelf`;
}

async function encode(texts: string[], isQuery: boolean, timeoutMs: number): Promise<number[][]> {
  const key = process.env.SIE_API_KEY;
  if (!key) throw new Error('SIE_API_KEY is not set');
  const model = SIE_MODEL.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(`${SIE_BASE}/v1/encode/${model}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      items: texts.map((text) => ({ text })),
      params: { output_types: ['dense'], options: { is_query: isQuery } },
    }),
    signal: AbortSignal.timeout(Math.max(200, timeoutMs)),
    cache: 'no-store',
  });
  if (!response.ok) {
    const retry = response.headers.get('retry-after');
    // A 503 here is a model scaling back up, not a broken request: the sweep
    // does not wait for it, the pre-warm does.
    throw new Error(`SIE ${response.status}${retry ? ` (retry after ${retry}s)` : ''}`);
  }
  const body = (await response.json()) as { items?: { dense?: number[] | { values?: number[] } }[] };
  const rows = (body.items ?? []).map((item) => (Array.isArray(item.dense) ? item.dense : item.dense?.values ?? []));
  if (rows.length !== texts.length || rows.some((row) => !row.length)) {
    throw new Error('SIE answered without one vector per item');
  }
  return rows;
}

type CatalogueVectors = { model: string; codes: string[]; vectors: number[][] };

let cached: CatalogueVectors | null = null;
let inFlight: Promise<CatalogueVectors> | null = null;

/** The catalogue embedded once per instance, then reused by every sweep. */
async function catalogueVectors(timeoutMs: number): Promise<CatalogueVectors> {
  if (cached && cached.model === SIE_MODEL) return cached;
  if (!inFlight) {
    inFlight = (async () => {
      const vectors = await encode(CATALOG.map(skuText), false, timeoutMs);
      const built: CatalogueVectors = { model: SIE_MODEL, codes: CATALOG.map((sku) => sku.code), vectors };
      cached = built;
      return built;
    })().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let left = 0;
  let right = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    left += a[i] * a[i];
    right += b[i] * b[i];
  }
  return dot / (Math.sqrt(left) * Math.sqrt(right) || 1);
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** What a trace row needs to know about an outcome. */
type OutcomeSummary = { ok: boolean; model: string; ms: number; groups: number; candidates: number; reason: string };

function rowOf(outcome: OutcomeSummary, node: string, step = 0): TraceRow {
  return {
    step,
    node,
    actor: 'tool',
    decision: outcome.ok ? 'ranked the catalogue by meaning' : 'skipped semantic ranking',
    tool: 'sie_encode',
    input: `${outcome.groups} group${outcome.groups === 1 ? '' : 's'} of packs`,
    output: outcome.ok ? `${outcome.candidates} catalogue items ranked, top ${TOP_K} kept` : outcome.reason,
    reason: outcome.ok
      ? `${outcome.model} placed the reader's words against the shop's own catalogue in ${outcome.ms} ms`
      : `${outcome.reason}, so name and colour matching ran unchanged`,
    ms: outcome.ms,
    tokens: 0,
    blocked: false,
  };
}

/**
 * Rank the shop's catalogue against what the reader said, in one request.
 *
 * Never throws, never returns a code the catalogue does not hold, and never
 * takes longer than the step budget: an empty hint map with ok:false is the
 * answer when anything at all goes wrong.
 */
export async function rankGroups(groups: RankedGroup[]): Promise<SemanticOutcome> {
  const started = Date.now();
  const model = SIE_MODEL;
  const skip = (reason: string): SemanticOutcome => {
    const base = { ok: false, model, ms: Date.now() - started, groups: groups.length, candidates: 0, reason };
    return { ...base, hints: new Map(), row: (node: string, step = 0) => rowOf(base, node, step) };
  };

  if (!process.env.SIE_API_KEY) return skip('SIE_API_KEY is not set');
  if (!groups.length) return skip('no groups to rank');

  const deadline = started + STEP_MS;
  let catalogue: CatalogueVectors;
  try {
    catalogue = await catalogueVectors(Math.min(REQUEST_MS, deadline - Date.now()));
  } catch (error) {
    return skip(`the catalogue could not be embedded (${message(error)})`);
  }

  const budget = Math.min(REQUEST_MS, deadline - Date.now());
  if (budget < 200) return skip('no time left in the step budget');

  let vectors: number[][];
  try {
    vectors = await encode(groups.map(groupText), true, budget);
  } catch (error) {
    return skip(`the reader's words could not be embedded (${message(error)})`);
  }

  const hints = new Map<number, SemanticHint>();
  groups.forEach((_group, index) => {
    const ranked = catalogue.codes
      .map((code, at) => ({ code, score: cosine(vectors[index], catalogue.vectors[at]) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, TOP_K);
    hints.set(index, { codes: ranked.map((item) => item.code), scores: ranked.map((item) => Math.round(item.score * 1000) / 1000) });
  });

  const base = {
    ok: true,
    model,
    ms: Date.now() - started,
    groups: groups.length,
    candidates: catalogue.codes.length,
    reason: '',
  };
  return { ...base, hints, row: (node: string, step = 0) => rowOf(base, node, step) };
}

/**
 * Load the model before a frame needs it.
 *
 * Called when the sweep screen opens and when a frame is stored, so the cold
 * start of a scaled-to-zero model happens while the reader is still working
 * rather than inside the match step. It is allowed to take far longer than a
 * sweep is: nothing waits on it.
 */
export async function warmSemantic(): Promise<{ ok: boolean; model: string; items: number; ms: number; reason: string }> {
  const started = Date.now();
  const model = SIE_MODEL;
  if (!process.env.SIE_API_KEY) return { ok: false, model, items: 0, ms: 0, reason: 'SIE_API_KEY is not set' };
  try {
    const catalogue = await catalogueVectors(20_000);
    return { ok: true, model, items: catalogue.codes.length, ms: Date.now() - started, reason: `${catalogue.codes.length} catalogue items embedded` };
  } catch (error) {
    return { ok: false, model, items: 0, ms: Date.now() - started, reason: message(error) };
  }
}
