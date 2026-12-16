/**
 * The critic pass, and the second reader behind the first.
 *
 * Round one reads the shelf. Round two asks a second model, given the same
 * photograph and round one's list, to name only the items it disagrees with and
 * say why. An item that is disagreed with is read once more with the criticism
 * in the prompt. That is the whole loop, and it stops at two rounds: anything
 * still disagreed goes to the owner as a question with both readings, because a
 * machine that picks one of two readings is guessing in public.
 *
 * The critic runs on the uncertain items only. This app already pays about four
 * and a half seconds for a database round trip, and a full second pass over
 * every item on every frame turns the demo into a progress bar. The trade is
 * written into the trace so a reader can see what was skipped and why.
 */
import type { Placement } from './placements';

export type Disagreement = { index: number; issue: string; reason: string };
export type Critique = { disagreements: Disagreement[]; model: string; provider: string; ms: number; note: string };

export const CRITIC_MODEL = process.env.HARNESS_CRITIC_MODEL || 'gemini-2.5-flash';

export const CRITIC_PROMPT = `You are the second reader on a photograph of a kirana shop shelf. Another reader has already listed what it saw. Your job is to disagree, item by item, and nothing else.

You are given the photograph and the list. For each listed item, compare the list against the photograph and the supplier catalogue names you know. Return an entry only where you think the list is wrong: a wrong name, a wrong pack type, a wrong count, two entries that are the same pack, or a pack that is in the photograph and missing from the list.

Return JSON only:
{"disagreements":[{"index":1,"issue":"name","reason":"the pack reads Parle-G, not Marie Gold"}]}

- index: the item's position in the list you were given, counting from 1.
- issue: one of name, brand, pack, qty, duplicate, missing.
- reason: one short sentence, in the words a shopkeeper would use. No prices.

If you agree with every item, return {"disagreements":[]}. Do not restate the items you agree with.`;

const KEY = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

function listOf(placements: Placement[]): string {
  return placements
    .map((p, i) => `${i + 1}. ${p.brand ? p.brand + ' ' : ''}${p.name} · ${p.pack} · qty ${p.qty} · colour ${p.colour} · row ${p.row} pos ${p.pos}`)
    .join('\n');
}

function parseJson(text: string): unknown {
  const open = text.indexOf('{');
  const close = text.lastIndexOf('}');
  if (open < 0 || close <= open) throw new Error('the critic returned no JSON body');
  return JSON.parse(text.slice(open, close + 1));
}

/** One critic call over one frame. Throws if the critic cannot answer at all. */
export async function critique(bytes: Buffer, mime: string, placements: Placement[], opts: { model?: string; timeoutMs?: number } = {}): Promise<Critique> {
  const key = KEY();
  if (!key) throw new Error('no critic key is set on this deployment');
  const model = opts.model || CRITIC_MODEL;
  const started = Date.now();
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${CRITIC_PROMPT}\n\nThe list:\n${listOf(placements)}` }, { inline_data: { mime_type: mime, data: bytes.toString('base64') } }] }],
      generationConfig: { temperature: 0, topK: 1, topP: 1, seed: 7, candidateCount: 1, maxOutputTokens: 2048, responseMimeType: 'application/json' },
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`the critic answered ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`);
  }
  const payload = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  const parsed = parseJson(text) as { disagreements?: { index?: unknown; issue?: unknown; reason?: unknown }[] };
  const disagreements = (parsed.disagreements ?? [])
    .map((d) => ({ index: Math.round(Number(d.index)), issue: String(d.issue ?? '').slice(0, 20), reason: String(d.reason ?? '').slice(0, 200) }))
    .filter((d) => Number.isFinite(d.index) && d.index >= 1 && d.index <= placements.length && d.reason);
  return { disagreements, model, provider: 'Google Gemini', ms: Date.now() - started, note: `Critic disagreed on ${disagreements.length} of ${placements.length} items.` };
}

/**
 * The second reader, used only when the first one fails outright. It speaks the
 * OpenAI chat shape, so any provider that does (Groq, OpenAI, Together, a local
 * gateway) is one pair of environment variables away. It is one backup, not a
 * zoo: the answer goes through exactly the same parsing and validation as the
 * primary, so a backup can never bypass a check.
 */
export type FallbackConfig = { name: string; baseUrl: string; model: string; key: string };

export function fallbackConfig(): FallbackConfig | null {
  const key = process.env.FALLBACK_API_KEY;
  const model = process.env.FALLBACK_MODEL;
  if (!key || !model) return null;
  return {
    name: process.env.FALLBACK_PROVIDER || 'openai-compatible',
    baseUrl: (process.env.FALLBACK_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, ''),
    model,
    key,
  };
}

export async function placeWithFallback(bytes: Buffer, mime: string, prompt: string, cfg: FallbackConfig, opts: { timeoutMs?: number } = {}): Promise<string> {
  const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 25_000),
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0,
      max_tokens: 4096,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: `data:${mime};base64,${bytes.toString('base64')}` } }] }],
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`${cfg.name} answered ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`);
  }
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = payload.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) throw new Error(`${cfg.name} returned an empty body`);
  return text;
}
