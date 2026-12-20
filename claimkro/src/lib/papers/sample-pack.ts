/**
 * The sample pack, read the way an upload is read.
 *
 * Server side only: it decodes the shipped bytes and runs the same reader the
 * API route runs. The demo's first paint is therefore the harness's own answer,
 * not a table typed into the page.
 */

import { extractPaper } from './extract';
import { PAPERS_DEMO_FALLBACK, SAMPLE_PACK, SAMPLE_VALUES } from './sample';
import { SAMPLE_FILES } from './sample-files';
import type { PapersState, StoredPaper } from './correlate';

/** The one place the demo's fallback is allowed to touch a field. */
export function withSampleFallback(
  paperId: string,
  fileName: string,
  fields: Record<string, string>,
): { fields: Record<string, string>; filled: number } {
  const declared = SAMPLE_VALUES[fileName];
  if (!PAPERS_DEMO_FALLBACK || !declared) return { fields, filled: 0 };
  const out = { ...fields };
  let filled = 0;
  for (const [slot, value] of Object.entries(declared)) {
    if (out[slot] === undefined || out[slot] === '') {
      out[slot] = value;
      filled += 1;
    }
  }
  return { fields: out, filled };
}

export function readSamplePack(at: string): PapersState {
  const state: PapersState = {};
  for (const { id, file } of SAMPLE_PACK) {
    const b64 = SAMPLE_FILES[file];
    if (!b64) continue;
    const bytes = Uint8Array.from(Buffer.from(b64, 'base64'));
    const read = extractPaper(id, file, bytes);
    const fallback = withSampleFallback(id, file, read.fields);
    const stored: StoredPaper = {
      id,
      file,
      at,
      read: read.read,
      fields: fallback.fields,
      rows: read.rows,
      filledBy: fallback.filled > 0 ? 'sample' : 'reader',
    };
    state[id] = stored;
  }
  return state;
}

/** A paper the pack ships but does not pre-load, so the gap can be closed live. */
export function samplePaperBytes(file: string): Uint8Array | null {
  const b64 = SAMPLE_FILES[file];
  return b64 ? Uint8Array.from(Buffer.from(b64, 'base64')) : null;
}
