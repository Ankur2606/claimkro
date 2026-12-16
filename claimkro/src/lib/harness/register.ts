/**
 * The register, built in one place.
 *
 * A frame goes to the reader, the reader comes back with groups of identical
 * packs, and this turns each group into a line: place it on the shop's
 * catalogue, ask when two items fit, value it at cost, and compare the total
 * against the cover. The read route, the queued read and the answer route all
 * go through here, so the screen and the stored sweep cannot disagree.
 */
import { matchPlacement } from '@/lib/harness/placements';
import type { ReadGroup, ReaderResult } from '@/lib/harness/read-photo';
import { FLOOR, valueRegister, type Policy, type Valuation } from '@/lib/harness/valuation';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';

export type RegisterLine = {
  lineId: string;
  shelf: string;
  skuCode: string;
  skuName: string | null;
  qty: number;
  unitCostPaise: number;
  valuePaise: number;
  confidence: number;
  matchScore: number;
  decision: 'accept' | 'ask' | 'reject';
  reason: string;
  question: string | null;
  pack: string;
  colour: string;
  candidates: { code: string; name: string }[];
};

export type RegisterStep = { key: string; state: 'pass' | 'ask' | 'refused' | 'skipped'; reason: string; ms: number };

export type Register = {
  lines: RegisterLine[];
  steps: RegisterStep[];
  accepted: number;
  asked: number;
  valuation: Valuation | null;
  registerPaise: number;
  groups: number;
};

function questionFor(qty: number, match: ReturnType<typeof matchPlacement>): string | null {
  if (match.method === 'ambiguous' && match.candidates.length > 1) {
    const [a, b] = match.candidates;
    return `${qty} ${a.brand} ${a.pack} hai ya ${b.brand} ${b.pack}? Dono ek jaise dikh rahe hain, ek baar bata dijiye.`;
  }
  if (match.sku) {
    return `${qty} ${match.sku.brand} ${match.sku.pack} pada hai? Match ${Math.round(match.score * 100)}% hai, ek baar confirm kar dijiye.`;
  }
  return null;
}

export function buildRegister(input: { groups: ReadGroup[]; shelf: string; reader: ReaderResult['reader']; policy: Policy; readMs: number }): Register {
  const lines: RegisterLine[] = input.groups.map((group, index) => {
    const match = matchPlacement(group);
    const confidence = match.score;
    const decision: RegisterLine['decision'] = !match.sku ? 'reject' : match.method === 'ambiguous' || confidence < FLOOR ? 'ask' : 'accept';
    return {
      lineId: `L${index + 1}`,
      shelf: input.shelf,
      skuCode: match.sku?.code ?? '',
      skuName: match.sku?.name ?? null,
      qty: group.qty,
      unitCostPaise: match.sku?.costPaise ?? 0,
      valuePaise: match.sku ? match.sku.costPaise * group.qty : 0,
      confidence,
      matchScore: confidence,
      decision,
      reason: match.reason,
      question: questionFor(group.qty, match),
      pack: group.pack,
      colour: group.colour,
      candidates: match.candidates.map((c) => ({ code: c.code, name: c.name })),
    };
  });

  const accepted = lines.filter((l) => l.decision === 'accept');
  const asked = lines.filter((l) => l.decision === 'ask');
  const rejected = lines.filter((l) => l.decision === 'reject');
  const registerPaise = accepted.reduce((sum, l) => sum + l.valuePaise, 0);
  const matched = lines.filter((l) => l.skuName).length;

  const steps: RegisterStep[] = [
    {
      key: 'detect',
      state: lines.length ? 'pass' : 'refused',
      reason: lines.length
        ? `${input.groups.length} groups of packs in the frame, read by the ${input.reader} reader in ${(input.readMs / 1000).toFixed(1)} s`
        : 'no shelf-like content: the frame reads as a flat surface with no packs on it, so nothing was counted',
      ms: input.readMs,
    },
    {
      key: 'place',
      state: lines.length ? 'pass' : 'skipped',
      reason: 'identical packs standing together were counted once, so six bottles are one line of six',
      ms: 0,
    },
    {
      key: 'match',
      state: matched === lines.length ? 'pass' : matched > 0 ? 'ask' : 'refused',
      reason: `${matched} of ${lines.length} groups placed on a catalogue item by shape and colour`,
      ms: 0,
    },
    {
      key: 'quantity',
      state: asked.length ? 'ask' : 'pass',
      reason: asked.length
        ? `${asked.length} line${asked.length === 1 ? '' : 's'} went back as questions, either two catalogue items fit or the match is under the ${Math.round(FLOOR * 100)}% floor`
        : 'every line cleared the match floor with one candidate',
      ms: 0,
    },
    {
      key: 'price',
      state: accepted.length ? 'pass' : 'skipped',
      reason: rejected.length
        ? `${rejected.length} group${rejected.length === 1 ? '' : 's'} had no catalogue item this shop stocks, so ${rejected.length === 1 ? 'it is' : 'they are'} shown and not priced`
        : 'each accepted line valued at cost from the catalogue, never at retail',
      ms: 0,
    },
  ];

  const valuation = valueRegister(registerPaise, input.policy);
  steps.push({
    key: 'policy',
    state: valuation ? 'pass' : 'skipped',
    reason: valuation
      ? `register compared against cover Rs ${Math.round((input.policy?.sumInsured ?? 0) / 100)}`
      : 'nothing accepted, so there was no register to compare against cover',
    ms: 0,
  });
  steps.push({
    key: 'claim',
    state: valuation ? 'pass' : 'skipped',
    reason: valuation
      ? 'a claim file can be built on this register, with these lines and these frame hashes'
      : 'no register, so no claim file',
    ms: 0,
  });

  return { lines, steps, accepted: accepted.length, asked: asked.length, valuation, registerPaise, groups: input.groups.length };
}

/** The cover the register is compared against, if this deployment has an account. */
export async function currentPolicy(): Promise<Policy> {
  const db = database();
  if (!db) return null;
  const account = await getAccount();
  if (!account) return null;
  const policy = await db.policy.findFirst({
    where: { merchantId: account.merchantId },
    orderBy: { createdAt: 'desc' },
    select: { sumInsured: true, forgiveness: true },
  });
  return policy ?? null;
}
