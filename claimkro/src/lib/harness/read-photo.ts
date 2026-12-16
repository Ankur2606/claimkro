import { CATALOG } from '@/lib/domain/catalog';
import { readShelf } from '@/lib/harness/baseline';
import { groupPlacements, type PackFamily, type Placement, type PlacementGroup } from '@/lib/harness/placements';
import { placePacks } from '@/lib/harness/vision-rest';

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

export type ReaderResult = {
  groups: ReadGroup[];
  reader: 'model' | 'baseline';
  modelName?: string;
  note: string;
  ms: number;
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

export async function readPhoto(bytes: Buffer, shelf: string, opts: { timeoutMs?: number; model?: string } = {}): Promise<ReaderResult> {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const started = Date.now();

  if (key) {
    try {
      const reading = await placePacks(bytes, 'image/png', { timeoutMs: opts.timeoutMs, model: opts.model });
      const groups = toReadGroups(groupPlacements(reading.placements));
      return {
        groups,
        reader: 'model',
        modelName: reading.model,
        note: `The vision model placed ${reading.placements.length} packs in ${(reading.ms / 1000).toFixed(1)} s, and identical packs grouped into ${groups.length} lines. Each line is placed on a catalogue item, and the confidence you see is that match, not the model's opinion of itself.`,
        ms: Date.now() - started,
      };
    } catch (error) {
      // A model that cannot answer is a failed read, not a reason to hand the
      // merchant a weaker reader without saying so. The offline detector counts
      // palette masks rather than packs, so on a real photograph it produces
      // confident nonsense, and falling back to it silently is how a demo ends up
      // showing 53 bags of jaggery. The frame is already stored, so the next poll
      // retries it.
      throw new Error(
        `the vision model could not read this frame (${(error as Error).message.slice(0, 140)}). Nothing was guessed, and the frame is still queued, so try again in a moment`,
      );
    }
  }

  return {
    groups: toReadGroups(groupPlacements(detectorPlacements(bytes), DETECTOR_GROUP_RGB)),
    reader: 'baseline',
    note: 'No vision model is configured on this deployment, so the offline palette detector read the pixels. It counts blobs of catalogue colours rather than packs, so on a real photograph treat its quantities as a demonstration of the pipeline and not as a measurement of this shelf.',
    ms: Date.now() - started,
  };
}
