import { CATALOG } from '@/lib/domain/catalog';
import { readShelf } from '@/lib/harness/baseline';
import { groupPlacements, type PackFamily, type Placement, type PlacementGroup } from '@/lib/harness/placements';
import { PLACE_PROMPT, packsFromText, placePacks, placementsFrom } from '@/lib/harness/vision-rest';
import { CRITIC_MODEL, critique, fallbackConfig, placeWithFallback } from '@/lib/harness/critic';

/**
 * One photograph in, the groups of packs on the shelf out.
 *
 * With a key on the deployment the frame goes to the vision model, which places
 * each group of identical packs: shape, colour, row, how many stand together.
 * With no key the offline colour and blob detector reads the pixels instead, and
 * its blobs are grouped the same way, so a clone still runs and still refuses a
 * frame that is not a shelf. The response always says which one ran, because a
 * number from one reader and a demo from the other is how two systems and two
 * numbers happen.
 *
 * Neither reader names a product. Naming happens in the match against the
 * catalogue, in register.ts, and that is the only place a confidence comes from.
 */
export type ReadGroup = {
  name: string;
  brand: string;
  pack: PackFamily | 'unknown';
  colour: string;
  qty: number;
  rows: number[];
  spots: number;
};

/** One line of the argument: who read, who criticised, what changed. */
export type Round = {
  round: number;
  step: 'read' | 'fallback' | 'critic' | 're-read' | 'skip';
  provider: string;
  model: string;
  ms: number;
  detail: string;
};

/** An item the two readers still disagree about: the owner decides, not us. */
export type CheckItem = { name: string; reader: string; critic: string; reason: string };

export type ReaderResult = {
  groups: ReadGroup[];
  reader: 'model' | 'baseline';
  modelName?: string;
  note: string;
  ms: number;
  rounds: Round[];
  check: CheckItem[];
};

/**
 * The detector cuts one package into several blobs, so its groups are merged more
 * loosely than the model's, which reports a count per pack in the first place.
 */
const DETECTOR_GROUP_RGB = 6;

function toReadGroups(groups: PlacementGroup[]): ReadGroup[] {
  return groups.map((g) => ({
    name: g.name,
    brand: g.brand,
    pack: g.pack,
    colour: g.colour,
    qty: g.qty,
    rows: g.rows,
    spots: g.spots,
  }));
}

function detectorPlacements(bytes: Buffer): Placement[] {
  return readShelf(bytes, CATALOG).map((r, i) => ({
    name: '',
    brand: '',
    pack: 'unknown' as const,
    colour: r.labelRgb,
    row: 0,
    pos: i + 1,
    qty: r.qty,
  }));
}

export async function readPhoto(bytes: Buffer, shelf: string, opts: { timeoutMs?: number; model?: string; skipCritic?: boolean; budgetMs?: number } = {}): Promise<ReaderResult> {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const started = Date.now();
  const rounds: Round[] = [];
  const check: CheckItem[] = [];
  // The whole loop has to fit inside one serverless call. A read, a critic and
  // three re-reads do not, so the budget decides which rounds are worth paying
  // for and the trace says when a round was skipped for time.
  const budget = opts.budgetMs ?? 20_000;
  const left = () => budget - (Date.now() - started);

  if (key) {
    const model = opts.model || process.env.HARNESS_VISION_MODEL || 'gemini-2.5-flash';
    let placements: Placement[];
    let readerModel = model;
    let readerProvider = 'Google Gemini';

    // Round one. If the primary cannot answer at all, the backup reads the same
    // frame, and the trace says the primary failed and why.
    try {
      const reading = await placePacks(bytes, 'image/png', { timeoutMs: opts.timeoutMs, model });
      placements = reading.placements;
      rounds.push({ round: 1, step: 'read', provider: readerProvider, model, ms: reading.ms, detail: `Returned ${placements.length} packs from the frame.` });
    } catch (error) {
      const primaryError = (error as Error).message.slice(0, 160);
      const backup = fallbackConfig();
      if (!backup) {
        console.warn('[claimkro] primary reader failed:', primaryError);
        rounds.push({ round: 1, step: 'read', provider: 'Google Gemini', model, ms: Date.now() - started, detail: 'The reader could not answer this frame, and no backup provider is configured on this deployment.' });
        throw new Error('The reader could not answer this frame. Nothing was guessed, and the frame is still queued, so try again in a moment.');
      }
      const fallbackStart = Date.now();
      try {
        const text = await placeWithFallback(bytes, 'image/png', PLACE_PROMPT, backup, { timeoutMs: opts.timeoutMs });
        // The backup's answer goes through the identical parser, so it cannot
        // skip a check the primary would have faced.
        placements = placementsFrom(packsFromText(text));
        readerModel = backup.model;
        readerProvider = backup.name;
        rounds.push({ round: 1, step: 'fallback', provider: backup.name, model: backup.model, ms: Date.now() - fallbackStart, detail: 'The reader could not answer this frame, so the backup read it, and its answer passed the same validation.' });
      } catch (backupError) {
        rounds.push({ round: 1, step: 'fallback', provider: backup.name, model: backup.model, ms: Date.now() - fallbackStart, detail: 'Neither the reader nor the backup could answer this frame.' });
        throw new Error('Neither reader could answer this frame. Nothing was guessed, and the frame is still queued.');
      }
    }

    // Round two runs on the uncertain items only. Latency is the reason, and the
    // trace says so rather than leaving it to be discovered.
    const outOfTime = !opts.skipCritic && left() < 8_000;
    const uncertain = opts.skipCritic || outOfTime ? [] : uncertainIndexes(placements);
    if (placements.length && opts.skipCritic) {
      rounds.push({ round: 2, step: 'skip', provider: 'Google Gemini', model: CRITIC_MODEL, ms: 0, detail: 'This frame was already criticised under its fingerprint, so the cached answer stands and no second pass was paid for.' });
    } else if (placements.length && outOfTime) {
      rounds.push({ round: 2, step: 'skip', provider: 'Google Gemini', model: CRITIC_MODEL, ms: 0, detail: `No time was left in this call for the critic after the read took ${((Date.now() - started) / 1000).toFixed(1)}s, so this frame stands as round one read it. The frame is finished, not stuck.` });
    } else if (placements.length && !uncertain.length) {
      rounds.push({ round: 2, step: 'skip', provider: 'Google Gemini', model: CRITIC_MODEL, ms: 0, detail: `The first read was sure of all ${placements.length} items, so there was nothing for a second reader to check. The frame is finished.` });
    } else if (placements.length && uncertain.length) {
      try {
        const c = await critique(bytes, 'image/png', placements, { timeoutMs: Math.min(11_000, Math.max(4_000, left() - 6_000)) });
        const named = c.disagreements.map((d) => `${d.index}. ${placements[d.index - 1]?.name ?? 'item'}: ${d.reason}`).join(' · ');
        rounds.push({ round: 2, step: 'critic', provider: c.provider, model: c.model, ms: c.ms, detail: `Critic checked ${uncertain.length} uncertain of ${placements.length} items (a full pass on every item would add a second model round trip to every frame, and this app already pays about four and a half seconds per database round trip). ${c.disagreements.length ? `Disagreed: ${named}` : 'Agreed with every item it checked.'}` });

        // Each disagreement is read once more with the criticism in the prompt.
        // One re-read at most. Two re-reads plus a critic plus the first read ran
        // past the function's own limit, and a killed function leaves the frame
        // looking stuck rather than finished.
        const rereads = c.disagreements.slice(0, left() > 9_000 ? 1 : 0);
        for (const d of rereads) {
          const item = placements[d.index - 1];
          if (!item) continue;
          const t0 = Date.now();
          try {
            const again = await placePacks(bytes, 'image/png', {
              timeoutMs: Math.min(7_000, Math.max(3_000, left() - 2_000)),
              model: readerModel,
              prompt: `${PLACE_PROMPT}\n\nA second reader looked at this same photograph and disagreed about one item. Its objection: ${d.reason}\nThe item it objected to was: ${item.brand ? item.brand + ' ' : ''}${item.name} · ${item.pack} · qty ${item.qty}.\nRead that one item again from the photograph and return the corrected full list. If the objection is wrong, return the list unchanged.`,
            });
            const corrected = again.placements;
            const changed = changedItem(item, corrected, d.index - 1);
            if (changed) {
              placements = corrected;
              rounds.push({ round: 2, step: 're-read', provider: readerProvider, model: readerModel, ms: Date.now() - t0, detail: `Re-read item ${d.index} after the criticism: ${changed}.` });
            } else {
              check.push({ name: item.name ?? '', reader: `${item.brand ? item.brand + ' ' : ''}${item.name}, qty ${item.qty}`, critic: d.reason, reason: `The critic objected (${d.issue}) and the re-read did not settle it.` });
              rounds.push({ round: 2, step: 're-read', provider: readerProvider, model: readerModel, ms: Date.now() - t0, detail: `Re-read item ${d.index} and it came back unchanged, so the disagreement stands and goes to the owner.` });
            }
          } catch (error) {
            check.push({ name: item.name ?? '', reader: `${item.brand ? item.brand + ' ' : ''}${item.name}, qty ${item.qty}`, critic: d.reason, reason: 'The re-read failed, so the two readings stand side by side.' });
            console.warn('[claimkro] re-read failed:', (error as Error).message.slice(0, 300));
            rounds.push({ round: 2, step: 're-read', provider: readerProvider, model: readerModel, ms: Date.now() - t0, detail: 'The re-read did not answer, so the disagreement goes to the owner.' });
          }
        }
        for (const d of c.disagreements.slice(rereads.length)) {
          const item = placements[d.index - 1];
          if (!item) continue;
          check.push({ name: item.name ?? '', reader: `${item.brand ? item.brand + ' ' : ''}${item.name}, qty ${item.qty}`, critic: d.reason, reason: 'The loop is capped at two rounds, so this disagreement goes to the owner.' });
        }
      } catch (error) {
        console.warn('[claimkro] critic failed:', (error as Error).message.slice(0, 300));
        rounds.push({ round: 2, step: 'skip', provider: 'Google Gemini', model: CRITIC_MODEL, ms: 0, detail: 'The critic could not answer, so this frame stands as round one read it.' });
      }
    } else if (placements.length) {
      rounds.push({ round: 2, step: 'skip', provider: 'Google Gemini', model: CRITIC_MODEL, ms: 0, detail: 'No item was uncertain enough to be worth a second opinion, so the critic was not run.' });
    }

    const groups = toReadGroups(groupPlacements(placements));
    return {
      groups,
      reader: 'model',
      modelName: readerModel,
      note: `The vision model placed ${placements.length} packs in ${((Date.now() - started) / 1000).toFixed(1)} s, and identical packs grouped into ${groups.length} lines.${check.length ? ` ${check.length} item${check.length === 1 ? '' : 's'} still carry two readings and are asked, not guessed.` : ''}`,
      ms: Date.now() - started,
      rounds,
      check,
    };
  }

  return {
    groups: toReadGroups(groupPlacements(detectorPlacements(bytes), DETECTOR_GROUP_RGB)),
    reader: 'baseline',
    note: 'No vision model is configured on this deployment, so the offline palette detector read the pixels. It counts blobs of catalogue colours rather than packs, so on a real photograph treat its quantities as a demonstration of the pipeline and not as a measurement of this shelf.',
    ms: Date.now() - started,
    rounds: [{ round: 1, step: 'read', provider: 'offline', model: 'palette detector', ms: Date.now() - started, detail: 'No key on the deployment, so the offline detector read the pixels.' }],
    check: [],
  };
}

/** Which items are worth a second opinion: no brand read, a stack, or a repeat. */
function uncertainIndexes(placements: Placement[]): number[] {
  const seen = new Map<string, number>();
  const out: number[] = [];
  placements.forEach((p, i) => {
    const key = `${p.brand}|${p.name}|${p.pack}`.toLowerCase();
    const first = seen.get(key);
    if (first !== undefined && out.length < 6) out.push(i + 1);
    else seen.set(key, i);
    if (out.length < 6 && (!p.brand || p.qty >= 3)) out.push(i + 1);
  });
  return [...new Set(out)].slice(0, 6);
}

/** What the re-read changed, in words, or null when nothing moved. */
function changedItem(before: Placement, after: Placement[], index: number): string | null {
  const now = after[index];
  if (!now) return null;
  const parts: string[] = [];
  const label = (p: Placement) => `${p.brand ? p.brand + ' ' : ''}${p.name}`;
  if (label(now) !== label(before)) parts.push(`name ${label(before)} → ${label(now)}`);
  if (now.qty !== before.qty) parts.push(`qty ${before.qty} → ${now.qty}`);
  if (now.pack !== before.pack) parts.push(`pack ${before.pack} → ${now.pack}`);
  return parts.length ? parts.join(', ') : null;
}
