import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CATALOG } from '@/lib/domain/catalog';
import { readShelf, type BaselineReading } from '@/lib/harness/baseline';
import { modelVision } from '@/lib/harness/vision';

/**
 * One photograph in, the lines on the shelf out, whichever reader is available.
 *
 * With a key on the deployment the photograph goes to the vision model, which is
 * the loop the eval measures and the loop the demo should show. With no key the
 * offline colour and blob detector reads it instead, so a clone still runs and
 * still refuses a frame that is not a shelf. The response always says which one
 * ran, because a number from one reader and a demo from the other is how two
 * systems and two numbers happen.
 */
export type ReaderResult = { readings: BaselineReading[]; reader: 'model' | 'baseline'; note: string };

export async function readPhoto(bytes: Buffer, shelf: string): Promise<ReaderResult> {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (key) {
    const file = path.join(os.tmpdir(), `claimkro-frame-${Date.now()}-${Math.round(Math.random() * 1e6)}.png`);
    try {
      fs.writeFileSync(file, bytes);
      const reading = await modelVision().extract({ path: file, shelf }, 0);
      const readings: BaselineReading[] = reading.lines.map((l) => ({
        code: '',
        labelRgb: l.labelRgb,
        qty: l.qty,
        confidence: l.confidence,
        sizeClass: (l.sizeClass ?? 'M') as 'S' | 'M' | 'L',
        medianBlobPx: 0,
        areaSpread: 0,
      }));
      return {
        readings,
        reader: 'model',
        note: 'Read by the vision model. The matcher placed each line on a SKU, and the confidence floor decided what to accept.',
      };
    } catch (error) {
      // A model that cannot answer is a failed capture, not a reason to invent a
      // register. Fall back to the detector and say so.
      const readings = readShelf(bytes, CATALOG);
      return {
        readings,
        reader: 'baseline',
        note: `The model could not read this frame (${(error as Error).message.slice(0, 120)}), so the offline detector read it instead.`,
      };
    } finally {
      fs.rmSync(file, { force: true });
    }
  }

  return {
    readings: readShelf(bytes, CATALOG),
    reader: 'baseline',
    note: 'No vision model is configured on this deployment, so the offline detector read the pixels.',
  };
}
