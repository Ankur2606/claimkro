/**
 * What the owner said, turned into a decision about one line.
 *
 * The confirm gate is the point. A spoken number never commits by itself: it
 * comes back as a read back and waits for a yes. Only an answer that is
 * unambiguously a yes commits the number that was read out, and only an
 * unambiguously empty shelf drops a line. Everything else asks again rather
 * than guessing, because a wrong quantity on a stock register becomes a wrong
 * claim.
 */
import { isConfirmation, parseQuantity } from './quantity';

export type Verdict =
  | { kind: 'confirm' }
  | { kind: 'correct'; qty: number; unit: string | null; raw: string }
  | { kind: 'reject' }
  | { kind: 'unclear'; why: string };

const NO_WORDS = ['nahi', 'nahin', 'nah', 'no', 'galat', 'wrong', 'cancel', 'hata', 'hatao', 'नहीं', 'नही', 'गलत'];

function words(utterance: string): string[] {
  return utterance.toLowerCase().replace(/[.,!?;:]/g, ' ').split(/\s+/).filter(Boolean);
}

/** True when the utterance carries a no and no quantity to correct it with. */
export function isRejection(utterance: string): boolean {
  const t = words(utterance);
  if (!t.some((w) => NO_WORDS.includes(w))) return false;
  return parseQuantity(utterance) === null;
}

export function interpretAnswer(utterance: string, expected: { qty: number }): Verdict {
  const text = utterance.trim();
  if (!text) return { kind: 'unclear', why: 'nothing was heard' };

  const qty = parseQuantity(text);
  if (qty && qty.qty !== expected.qty) {
    return { kind: 'correct', qty: qty.qty, unit: qty.unit, raw: qty.raw };
  }
  if (isConfirmation(text)) return { kind: 'confirm' };
  if (qty && qty.qty === expected.qty) return { kind: 'confirm' };
  if (isRejection(text)) return { kind: 'reject' };
  return { kind: 'unclear', why: 'no yes, no no, and no quantity in it' };
}
