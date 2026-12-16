/**
 * The pack id is the hash of the run and nothing else, so a figure that moves
 * moves the id and a sentence that gets rewritten does not.
 */
import { createHash } from 'node:crypto';

/** Keys sorted at every level: a change of key order is not a change of data. */
export function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const record = value as Record<string, unknown>;
  const entries = Object.keys(record).sort();
  return `{${entries.map((k) => `${JSON.stringify(k)}:${canonical(record[k])}`).join(',')}}`;
}

export function packHash(run: unknown): string {
  return createHash('sha256').update(canonical(run)).digest('hex');
}

export function packId(hash: string): string {
  return `PACK-${hash.slice(0, 8).toUpperCase()}`;
}

/** Four and four, the way a person reads it off a printed sheet. */
export function hashShort(hash: string): string {
  return `${hash.slice(0, 4)}…${hash.slice(-4)}`.toUpperCase();
}
