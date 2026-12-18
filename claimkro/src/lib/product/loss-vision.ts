/**
 * The loss photo check: does this photograph support the claim.
 *
 * One question, answered from the image the owner attached, with structured
 * output so nothing downstream has to read prose: does the photo show damaged
 * stock consistent with the loss type he declared, which of the claimed items
 * can be seen and how many of them look damaged, and one line saying why.
 *
 * What it may not do, and the code enforces it rather than the prompt:
 * - it never prices anything. The register and the supplier cost decide money.
 * - it never rules on the event. "Consistent with the declared loss type" is the
 *   most it says; the loss type itself stays declared by the owner and is
 *   labelled as declared everywhere it appears.
 * - it never blocks a claim. No key, a timeout, a provider that refuses, a body
 *   that does not parse: every one of those comes back as cannot_tell, and a
 *   cannot_tell photo caps nothing and is reported as not measured. A photo the
 *   model cannot read must never quietly price a claim at zero.
 */
import { fallbackConfig, placeWithFallback } from '@/lib/harness/critic';

export type LossVisionItem = { name: string; damaged: number; confidence: number };

export type LossVision = {
  verdict: 'yes' | 'no' | 'cannot_tell';
  items: LossVisionItem[];
  reason: string;
  model: string;
  provider: string;
  ms: number;
  at: string;
};

export const LOSS_MODEL = process.env.PRODUCT_LOSS_MODEL || process.env.PRODUCT_VISION_MODEL || 'gemini-2.5-flash';

/**
 * Whether the reader counts the claimed items.
 *
 * Off unless PRODUCT_LOSS_COUNTING is 1, true, on or yes. Off is the behaviour
 * this deployment wants: the reader answers one question about the condition of
 * the goods and never sees the claimed items, so the photograph cannot lower a
 * quantity or an amount. On keeps the counting reader and the cap that goes with
 * it, so the old behaviour can be brought back without a revert.
 */
export const LOSS_COUNTING = /^(1|true|on|yes)$/i.test((process.env.PRODUCT_LOSS_COUNTING ?? '').trim());

/** The prompt with no claimed items in it, used when counting is off. */
export function lossPromptVerdictOnly(lossType: string): string {
  return `You are looking at one photograph attached to an insurance claim from a kirana (grocery) shop in India.

The owner has declared the loss as: ${lossType}.

Answer two things and nothing else:
1. Does this photograph show shop stock that looks damaged, in a way consistent with the declared loss type? Answer "yes", "no", or "cannot_tell". Judge the condition of the goods you can see: a wall of water stained sacks is "yes" even if you cannot tell what is in them. Answer "no" when the goods you can see look sound. Use "cannot_tell" only when the photograph is too dark, blurred, cropped, or shows no shop stock at all, so that no condition can be judged. "cannot_tell" is a real answer and is better than a guess.
2. One short line, at most 25 words, saying what in the image led to your answer. Describe what you see, not what happened.

Rules you must hold to:
- Do not decide whether a flood, fire or any other event happened. You are not asked and you cannot know.
- Do not state, estimate or imply any price, value, cost or payout. Money is not your job.
- Do not identify a brand you cannot read. Describe the goods plainly if you cannot read the label.

Return JSON only, in exactly this shape:
{"verdict":"yes|no|cannot_tell","reason":"one line"}

- reason: one line, no price, no cause.`;
}

/** The prompt is code, so the rules cannot drift from the parser below. */
export function lossPrompt(lossType: string, claimed: { name: string; qty: number }[], counting = LOSS_COUNTING): string {
  if (!counting) return lossPromptVerdictOnly(lossType);
  const list = claimed.map((c, i) => `${i + 1}. ${c.name} · claimed ${c.qty}`).join('\n');
  return `You are looking at one photograph attached to an insurance claim from a kirana (grocery) shop in India.

The owner has declared the loss as: ${lossType}. He has claimed the items listed below.

Answer three things and nothing else:
1. Does this photograph show shop stock that looks damaged, in a way consistent with the declared loss type? Answer "yes", "no", or "cannot_tell". Judge the condition of the goods you can see, whether or not you can identify the specific claimed items: a wall of water stained sacks is "yes" even if you cannot tell which brand of atta it is. Answer "no" when the goods you can see look sound. Use "cannot_tell" only when the photograph is too dark, blurred, cropped, or shows no shop stock at all, so that no condition can be judged. "cannot_tell" is a real answer and is better than a guess.
2. For each claimed item, how many of that item can you see in the photograph that look damaged. If the item is not visible, say 0 and set confidence 0. Never count an item you cannot see.
3. One short line, at most 25 words, saying what in the image led to your answer. Describe what you see, not what happened.

Rules you must hold to:
- Do not decide whether a flood, fire or any other event happened. You are not asked and you cannot know.
- Do not state, estimate or imply any price, value, cost or payout. Money is not your job.
- Do not identify a brand you cannot read. Describe the goods plainly if you cannot read the label.
- Count only visible damage: staining, charring, soot, burst or crushed packaging, water lines, sodden sacks.

The claimed items:
${list}

Return JSON only, in exactly this shape:
{"verdict":"yes|no|cannot_tell","items":[{"name":"the claimed item name as given above","damaged":0,"confidence":0}],"reason":"one line"}

- items: one entry for every claimed item above, using its name exactly as written.
- damaged: a whole number, 0 when it is not visible or looks undamaged.
- confidence: 0 to 1 for that count.
- reason: one line, no price, no cause.`;
}

const whole = (value: unknown, min: number, max: number): number => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

/** Every provider's answer lands here, so a backup cannot skip a rule. */
export function parseLossVision(text: string, model: string, provider: string, ms: number, counting = LOSS_COUNTING): LossVision {
  const open = text.indexOf('{');
  const close = text.lastIndexOf('}');
  if (open < 0 || close <= open) throw new Error('the reader returned no JSON body');
  const raw = JSON.parse(text.slice(open, close + 1)) as { verdict?: unknown; items?: unknown; reason?: unknown };
  const verdict = String(raw.verdict ?? '').toLowerCase().trim();
  const parsed = Array.isArray(raw.items)
    ? (raw.items as { name?: unknown; damaged?: unknown; confidence?: unknown }[]).slice(0, 40).map((item) => ({
        name: String(item.name ?? '').trim().slice(0, 80),
        damaged: whole(item.damaged, 0, 10_000),
        confidence: Math.min(1, Math.max(0, Number(item.confidence) || 0)),
      })).filter((item) => item.name)
    : [];
  const reason = String(raw.reason ?? '').trim().slice(0, 220);
  return {
    verdict: verdict === 'yes' || verdict === 'no' ? verdict : 'cannot_tell',
    // Items only exist when the reader was asked to count them. With counting off
    // the model is never shown the claimed items, so anything it volunteered is
    // discarded rather than kept as if it had been asked for.
    items: counting ? parsed : [],
    reason: reason || 'The reader gave no reason.',
    model,
    provider,
    ms,
    at: new Date().toISOString(),
  };
}

const cannotTell = (reason: string, model: string, ms: number): LossVision => ({
  verdict: 'cannot_tell', items: [], reason, model, provider: 'none', ms, at: new Date().toISOString(),
});

/**
 * Read one loss photo. Never throws: every failure is a cannot_tell that says
 * what went wrong, because a claim must still be buildable when a provider is
 * down.
 */
export async function readLossPhoto(
  bytes: Buffer,
  mime: string,
  input: { lossType: string; claimed: { name: string; qty: number }[]; model?: string; timeoutMs?: number; counting?: boolean },
): Promise<LossVision> {
  const started = Date.now();
  const counting = input.counting ?? LOSS_COUNTING;
  const prompt = lossPrompt(input.lossType, input.claimed, counting);
  const model = input.model || LOSS_MODEL;
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (key) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(input.timeoutMs ?? 20_000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: bytes.toString('base64') } }] }],
          generationConfig: {
            temperature: 0, topK: 1, topP: 1, seed: 42, candidateCount: 1, maxOutputTokens: 1024,
            responseMimeType: 'application/json',
            ...(/^gemini-2\.5-flash(?:-lite)?(?:$|-)/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw new Error(`the photo reader answered ${response.status}${detail ? `: ${detail.slice(0, 120)}` : ''}`);
      }
      const payload = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      return parseLossVision(text, model, 'Google Gemini', Date.now() - started, counting);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'the photo reader failed';
      const cfg = fallbackConfig();
      if (!cfg) return cannotTell(`The photo could not be read: ${message}.`, model, Date.now() - started);
      try {
        const text = await placeWithFallback(bytes, mime, prompt, cfg, { timeoutMs: input.timeoutMs ?? 20_000 });
        return parseLossVision(text, cfg.model, cfg.name, Date.now() - started, counting);
      } catch (second) {
        const detail = second instanceof Error ? second.message : 'the second reader failed';
        return cannotTell(`The photo could not be read: ${message}; the backup reader also failed: ${detail}.`, model, Date.now() - started);
      }
    }
  }

  const cfg = fallbackConfig();
  if (cfg) {
    try {
      const text = await placeWithFallback(bytes, mime, prompt, cfg, { timeoutMs: input.timeoutMs ?? 20_000 });
      return parseLossVision(text, cfg.model, cfg.name, Date.now() - started, counting);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'the reader failed';
      return cannotTell(`The photo could not be read: ${detail}.`, cfg.model, Date.now() - started);
    }
  }
  return cannotTell('No photo reader is configured on this deployment, so the photo was not measured.', model, 0);
}

/**
 * What the photo supports for one claimed line, matched by name.
 *
 * The reader is asked for the claimed names verbatim, but a name it echoes with
 * different words still has to match, so the comparison falls back to the
 * distinctive words of the name. A line the photo does not cover at all is zero
 * damaged, not unknown: the reader was shown every claimed name.
 */
export function photoDamagedFor(line: { name: string }, vision: LossVision): { damaged: number; confidence: number; matched: string | null } {
  const norm = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const target = norm(line.name);
  const words = target.split(' ').filter((w) => w.length > 3);
  let best: { item: LossVisionItem; score: number } | null = null;
  for (const item of vision.items) {
    const other = norm(item.name);
    if (other === target) return { damaged: item.damaged, confidence: item.confidence, matched: item.name };
    const hits = words.filter((w) => other.includes(w)).length;
    const score = words.length ? hits / words.length : 0;
    if (score >= 0.5 && (!best || score > best.score)) best = { item, score };
  }
  return best ? { damaged: best.item.damaged, confidence: best.item.confidence, matched: best.item.name } : { damaged: 0, confidence: 0, matched: null };
}
