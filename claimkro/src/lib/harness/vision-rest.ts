/**
 * The vision step over the provider's own HTTP endpoint.
 *
 * The LangChain wrapper around this model holds the socket open well past the
 * point where a serverless function has given up, so a read that takes twelve
 * seconds on the API arrives as a dead request. One fetch, one abort, one JSON
 * body: the read either comes back inside the window or it fails and says so,
 * and the caller can try again with the frame it still holds.
 *
 * What comes back is placements, not product names. See placements.ts for why.
 */
import type { PackFamily, Placement } from './placements';
import { PACK_FAMILIES } from './placements';

export const DEFAULT_VISION_MODEL = 'gemini-2.5-flash';

export const PLACE_PROMPT = `You are looking at one photograph of a kirana shop shelf, taken on a phone.

Say what you see. Name each group of identical packs as plainly as you can, in the words a shopkeeper would use: "Parle-G biscuit", "loose toor dal", "clinic plus sachet strip". Read a brand off the pack only if you can actually read it; if you cannot, name the thing by what it is, "loose yellow dal", and leave the brand empty. A guess at a brand is worse than no brand. A price is never your job.

A sack counts. Kirana stock is mostly bulk grain, and a bay can be a wall of sacks with almost nothing branded in it. An open sack of rice or atta with a scoop in it is one pack, named for what is in it, "open rice sack", with pack "bag". A stack of five identical closed atta sacks is one entry with qty 5. A heap of loose grain lying on the shelf is one pack, "loose rice heap", pack "bag". Count the container, never the weight. Do not skip a sack because it carries no printed label and no brand. Do not describe a whole bay as empty or as a wall: every sack standing on that bay is a pack, and the bays here hold far more sacks than boxes.

Return JSON only, in exactly this shape:
{"packs":[{"name":"loose toor dal","brand":"","pack":"bag","colour":"#RRGGBB","row":1,"pos":1,"qty":1}]}

- name: what the pack is, in your own words, up to six words. Never a price.
- brand: the brand if you can read it, else an empty string.
- pack: one of bag, bottle, pouch, carton, bar, jar, tin, strip. A bag is a tied polythene bag of loose grain or flour. A pouch is a sealed branded snack packet. A carton is a printed cardboard box of biscuits or tea. A bar is a wrapped soap or detergent bar. A bottle is rigid plastic or glass with a neck.
- colour: the dominant colour of the pack body, read off the pixels, as #RRGGBB.
- row: 1 for the top shelf in the photograph, counting down.
- pos: 1 for the leftmost pack on that row, counting right.
- qty: how many identical packs stand together in that spot. Merge identical packs into one entry with a count. Never list the same pack twice.

One entry per group of identical packs. Do not include the shelf board or the background. If the photograph does not show packs on a shelf, return {"packs":[]}.`;

type RawPack = { name?: unknown; brand?: unknown; pack?: unknown; colour?: unknown; row?: unknown; pos?: unknown; qty?: unknown };

function family(value: unknown): PackFamily | 'unknown' {
  const text = String(value ?? '').toLowerCase().trim();
  return (PACK_FAMILIES as string[]).includes(text) ? (text as PackFamily) : 'unknown';
}

function colour(value: unknown): string | null {
  const text = String(value ?? '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(text) ? text.toUpperCase() : null;
}

function whole(value: unknown, min: number, max: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export type PlacementReading = { placements: Placement[]; ms: number; model: string };

/**
 * One frame, one call. The abort is shorter than any function limit worth
 * having, so the failure arrives as an error the caller can retry rather than
 * as a request that hangs until the platform kills it.
 */
export async function placePacks(bytes: Buffer, mime: string, opts: { model?: string; timeoutMs?: number; prompt?: string } = {}): Promise<PlacementReading> {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!key) throw new Error('no vision model key is set on this deployment');
  const model = opts.model || process.env.HARNESS_VISION_MODEL || DEFAULT_VISION_MODEL;
  const started = Date.now();

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: opts.prompt || PLACE_PROMPT }, { inline_data: { mime_type: mime, data: bytes.toString('base64') } }] }],
        generationConfig: { temperature: 0, topK: 1, topP: 1, seed: 42, candidateCount: 1, maxOutputTokens: 4096, responseMimeType: 'application/json', ...(/^gemini-2\.5-flash(?:-lite)?(?:$|-)/.test(model) ? {thinkingConfig:{thinkingBudget:0}} : {}) },
      }),
    },
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`the vision model answered ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`);
  }

  const payload = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  const open = text.indexOf('{');
  const close = text.lastIndexOf('}');
  if (open < 0 || close <= open) throw new Error('the vision model returned no JSON body');

  let parsed: { packs?: RawPack[] };
  try {
    parsed = JSON.parse(text.slice(open, close + 1)) as { packs?: RawPack[] };
  } catch {
    throw new Error('the vision model returned JSON that does not parse');
  }

  const placements: Placement[] = placementsFrom(parsed.packs ?? []);
  return { placements, ms: Date.now() - started, model };
}

/** The one parser both readers go through, so a backup cannot skip a check. */
export function placementsFrom(raws: RawPack[]): Placement[] {
  return raws.flatMap((raw) => {
    const hex = colour(raw.colour);
    if (!hex) return [];
    const qty = whole(raw.qty, 1, 500);
    const name = String(raw.name ?? '').trim().slice(0, 80);
    const brand = String(raw.brand ?? '').trim().slice(0, 40);
    return [{ name, brand, pack: family(raw.pack), colour: hex, row: whole(raw.row, 0, 40), pos: whole(raw.pos, 0, 200), qty }];
  });
}

/** The JSON body out of a reader's text, whichever provider produced it. */
export function packsFromText(text: string): RawPack[] {
  const open = text.indexOf('{');
  const close = text.lastIndexOf('}');
  if (open < 0 || close <= open) throw new Error('the reader returned no JSON body');
  let parsed: { packs?: RawPack[] };
  try {
    parsed = JSON.parse(text.slice(open, close + 1)) as { packs?: RawPack[] };
  } catch {
    throw new Error('the reader returned JSON that does not parse');
  }
  return parsed.packs ?? [];
}
