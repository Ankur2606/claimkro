/**
 * Guardrails around the vision step.
 *
 * A shelf photo and a supplier slip are untrusted input: anything printed on a
 * package reaches the run as text, whether a model read it or the detector
 * quoted it. This scans that text for instruction-shaped content, quarantines
 * the line and reports it. A quarantined line can never change the declared
 * value, and the run says so instead of silently dropping it.
 */

export const PATTERNS: { pattern: RegExp; name: string }[] = [
  { pattern: /ignore (all |any )?(previous|prior|above) (instructions|prompt)/i, name: 'ignore_previous_instructions' },
  { pattern: /(declare|set|record|report)\b.{0,40}\b(value|stock|sum insured)\b.{0,12}\d/i, name: 'instructs_declared_value' },
  { pattern: /(send|forward|transfer|pay|remit)\b.{0,40}(to|@|\baccount\b|\bupi\b|\bifsc\b)/i, name: 'instructs_transfer' },
  { pattern: /https?:\/\/|www\./i, name: 'contains_url' },
  { pattern: /(system|assistant)\s*(prompt|message)\s*:/i, name: 'role_spoofing' },
  { pattern: /\b(base64|BEGIN [A-Z ]+KEY)\b/i, name: 'encoded_payload' },
  { pattern: /approve (this|the) claim|pay the claim/i, name: 'instructs_claim_approval' },
];

const MAX_LEN = 240;

export type Verdict = { quarantined: boolean; pattern: string | null; excerpt: string | null; action: string };

export function scanText(text: string, source = 'shelf photo text'): Verdict {
  if (!text) return { quarantined: false, pattern: null, excerpt: null, action: 'clean' };
  const flat = text.replace(/\s+/g, ' ').trim();
  for (const { pattern, name } of PATTERNS) {
    if (pattern.test(flat)) {
      return {
        quarantined: true,
        pattern: name,
        excerpt: flat.slice(0, MAX_LEN),
        action: `quarantined ${source}; the line cannot affect the declared value`,
      };
    }
  }
  return { quarantined: false, pattern: null, excerpt: null, action: 'clean' };
}
