/**
 * The sample pack, read the way an upload is read.
 *
 * Server side only: it decodes the shipped bytes and runs the same reader the
 * API route runs. The demo's first paint is therefore the reader's own answer,
 * not a table typed into the page. A paper that arrives as several files, such
 * as three purchase invoices, is merged: totals add, dates and numbers keep the
 * first value read, and every file name is kept so the screen can show them.
 */

import { extractPaper } from './extract';
import { SAMPLE_PACK } from './sample';
import { SAMPLE_FILES } from './sample-files';
import type { PapersState, StoredPaper } from './correlate';

export function readSamplePack(at: string): PapersState {
  const state: PapersState = {};
  for (const entry of SAMPLE_PACK) {
    const b64 = SAMPLE_FILES[entry.file];
    if (!b64) continue;
    const bytes = Uint8Array.from(Buffer.from(b64, 'base64'));
    const read = extractPaper(entry.reader, entry.file, bytes);

    const prior = state[entry.paper];
    if (!prior) {
      state[entry.paper] = {
        id: entry.paper,
        file: entry.file,
        at,
        read: read.read,
        fields: read.fields,
        rows: read.rows,
        filledBy: 'reader',
      };
      continue;
    }

    const fields = { ...prior.fields };
    for (const [slot, value] of Object.entries(read.fields)) {
      const add = slot === 'purchase_bills_total' || slot === 'cash_bills_total';
      if (add && fields[slot] !== undefined) {
        fields[slot] = String(Number(fields[slot]) + Number(value));
      } else if (fields[slot] === undefined || fields[slot] === '') {
        fields[slot] = value;
      }
    }

    const merged: StoredPaper = {
      ...prior,
      file: `${prior.file} + ${entry.file}`,
      fields,
      rows: [...prior.rows, ...read.rows],
      read: prior.read === 'pdf' ? 'pdf' : read.read,
    };
    state[entry.paper] = merged;
  }
  return state;
}

/** A paper the pack ships but does not pre-load, so a gap can be closed live. */
export function samplePaperBytes(file: string): Uint8Array | null {
  const b64 = SAMPLE_FILES[file];
  return b64 ? Uint8Array.from(Buffer.from(b64, 'base64')) : null;
}

/** Kept for the API route's signature: the pack no longer ships fallback values. */
export function withSampleFallback(
  _paperId: string,
  _fileName: string,
  fields: Record<string, string>,
): { fields: Record<string, string>; filled: number } {
  return { fields, filled: 0 };
}
