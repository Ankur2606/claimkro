/**
 * The register, built in one place.
 *
 * A frame goes to the reader, the reader comes back with groups of identical
 * packs, and this turns each group into a line: place it on the shop's
 * catalogue, ask when two items fit, value it at cost, and compare the total
 * against the cover. The read route, the queued read and the answer route all
 * go through here, so the screen and the stored sweep cannot disagree.
 */
import { priceGroup, ACCEPT_RGB, type PlacementMatch } from '@/lib/harness/placements';
import type { SemanticHint, SemanticOutcome } from '@/lib/harness/semantic';
import type { TraceRow } from '@/lib/harness/types';
import type { ReadGroup, ReaderResult } from '@/lib/harness/read-photo';
import { valueRegister, type Policy, type Valuation } from '@/lib/harness/valuation';
import { getAccount } from '@/lib/auth/account';
import { database } from '@/lib/db';

export type RegisterLine = {
  lineId: string;
  shelf: string;
  /** The reader's own words for this line, kept so a price can be traced back to what it saw. */
  said: string;
  /** How the line was priced: the reader named it, or shape and colour placed it. */
  matchedBy: 'named' | 'colour' | 'semantic' | 'none';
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
  /** The semantic step as the harness records steps, so a run can carry it too. */
  semanticTrace: TraceRow | null;
};

function questionFor(qty: number, match: PlacementMatch): string | null {
  if (match.method === 'ambiguous' && match.candidates.length > 1) {
    const [a, b] = match.candidates;
    return `${qty} ${a.brand} ${a.pack} hai ya ${b.brand} ${b.pack}? Dono ek jaise dikh rahe hain, ek baar bata dijiye.`;
  }
  if (match.sku) {
    return `${qty} ${match.sku.name} pada hai? Colour match ${Math.round(match.score * 100)}% hai, ek baar confirm kar dijiye.`;
  }
  return null;
}

/**
 * Place every group on the catalogue, then count the ones that land together.
 *
 * The reader reports packs, and a shelf holds several packs of the same thing,
 * so the register is built the other way round from a nearest colour lookup:
 * each group is placed on its own, and groups that land on the same item are
 * added up into one line. Four bags of rice come back as one line of four, not
 * four lines and three rejects. A group that two items fit equally well stays
 * its own line and goes to the owner as a question.
 */
export type Placed = {
  match: PlacementMatch;
  qty: number;
  packs: number;
  said: string;
  /** Which group in the frame this line came from, so its ranking can follow it. */
  at: number;
};

function words(group: ReadGroup): string {
  return `${group.name ?? ''} ${group.brand ?? ''}`.trim();
}

/** Two groups on one line, both named: keep both names, three at most. */
function mergeSaid(a: string, b: string): string {
  if (!b || a.includes(b)) return a;
  if (!a) return b;
  const parts = a.split(' | ');
  return parts.length >= 3 ? a : `${a} | ${b}`;
}

export function placeGroups(groups: ReadGroup[], hints?: Map<number, SemanticHint>): Placed[] {
  const placed: Placed[] = [];
  const byCode = new Map<string, Placed>();

  const byQuestion = new Map<string, Placed>();

  groups.forEach((group, at) => {
    const match = priceGroup(group, undefined, hints?.get(at));
    if (match.band === 'ask' && match.candidates.length > 1) {
      // The same question asked four times down one shelf is one question. Groups
      // that could be any of the same items are added up and asked once.
      const key = match.candidates.map((c) => c.code).sort().join('+');
      const asked = byQuestion.get(key);
      if (asked) {
        asked.qty += group.qty;
        asked.packs += 1;
        asked.said = mergeSaid(asked.said, words(group));
        return;
      }
      const entry: Placed = { match, qty: group.qty, packs: 1, said: words(group), at };
      byQuestion.set(key, entry);
      placed.push(entry);
      return;
    }
    if (!match.sku || match.band === 'ask') {
      placed.push({ match, qty: group.qty, packs: 1, said: words(group), at });
      return;
    }
    const hit = byCode.get(match.sku.code);
    if (hit) {
      hit.qty += group.qty;
      hit.packs += 1;
      hit.said = mergeSaid(hit.said, words(group));
      return;
    }
    const entry: Placed = { match, qty: group.qty, packs: 1, said: words(group), at };
    byCode.set(match.sku.code, entry);
    placed.push(entry);
  });
  return placed;
}


/**
 * A price far out of line with the rest of the shelf is a question, not a line.
 *
 * One line priced at forty five times its neighbours does not look like an error
 * on a total, it looks like a valuable shop, and that is the worst kind of wrong
 * number. So a line that takes more than a third of the shelf while sitting at
 * more than four times the middle price of what else the reader placed there is
 * demoted to a question. Both tests have to hold, which keeps a genuinely
 * expensive item on a shelf of cheap ones where it belongs.
 */
export function demoteOutliers(lines: RegisterLine[]): number {
  const priced = lines.filter((l) => l.decision === 'accept' && l.unitCostPaise > 0);
  if (priced.length < 3) return 0;
  const total = priced.reduce((sum, l) => sum + l.valuePaise, 0);
  if (total <= 0) return 0;
  const units = priced.map((l) => l.unitCostPaise).sort((a, b) => a - b);
  const median = units[Math.floor(units.length / 2)];
  let demoted = 0;
  for (const line of priced) {
    const share = line.valuePaise / total;
    const ratio = median > 0 ? line.unitCostPaise / median : 0;
    if (share > 0.35 && ratio > 4) {
      line.decision = 'ask';
      line.confidence = Math.min(line.confidence, 0.5);
      line.matchScore = Math.min(line.matchScore, 0.5);
      line.reason = `${line.skuCode} is ${ratio.toFixed(1)} times the middle price on this shelf and ${Math.round(share * 100)}% of it, so the line is a question`;
      line.question = `${line.qty} ${line.skuName ?? line.skuCode} ka daam baaki shelf se ${ratio.toFixed(1)} guna zyada aa raha hai. Yahi item hai ya kuch aur? Ek baar bata dijiye.`;
      demoted += 1;
    }
  }
  return demoted;
}

export function priceLines(groups: ReadGroup[], shelf: string, semantic?: SemanticOutcome): RegisterLine[] {
  const placed = placeGroups(groups, semantic?.hints);
  const lines: RegisterLine[] = placed.map((entry, index) => {
    const match = entry.match;
    const confidence = match.score;
    const decision: RegisterLine['decision'] = match.band;
    return {
      lineId: `L${index + 1}`,
      shelf: shelf,
      said: entry.said,
      matchedBy: match.named ? 'named' : match.method === 'semantic' ? 'semantic' : match.sku ? 'colour' : 'none',
      skuCode: match.sku?.code ?? '',
      skuName: match.sku?.name ?? null,
      qty: entry.qty,
      unitCostPaise: match.sku?.costPaise ?? 0,
      valuePaise: match.sku ? match.sku.costPaise * entry.qty : 0,
      confidence,
      matchScore: confidence,
      decision,
      reason: match.reason,
      question: questionFor(entry.qty, match),
      pack: match.sku?.form ?? 'unknown',
      colour: match.sku?.labelRgb ?? '',
      candidates: match.candidates.map((c) => ({ code: c.code, name: c.name })),
    };
  });
  return lines;
}

export function buildRegister(input: {
  groups: ReadGroup[];
  shelf: string;
  reader: ReaderResult['reader'];
  policy: Policy;
  readMs: number;
  /** The semantic ranking, when one ran. Its absence changes nothing else. */
  semantic?: SemanticOutcome;
}): Register {
  const lines = priceLines(input.groups, input.shelf, input.semantic);

  const demoted = demoteOutliers(lines);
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
      // The semantic step is its own row because the routing has to be readable:
      // which model ranked the catalogue, over how many items, in how long, or
      // that it was skipped and matching ran on names and colour alone.
      key: 'semantic',
      state: input.semantic?.ok ? 'pass' : 'skipped',
      reason: input.semantic
        ? input.semantic.ok
          ? `${input.semantic.model} ranked ${input.semantic.candidates} catalogue items for ${input.semantic.groups} group${input.semantic.groups === 1 ? '' : 's'} in ${input.semantic.ms} ms, and the shortlist each question offers is the one it ordered`
          : `semantic ranking skipped: ${input.semantic.reason}. Names and colour matched exactly as before, nothing else changed`
        : 'no semantic ranking was requested for this read',
      ms: input.semantic?.ms ?? 0,
    },
    {
      key: 'quantity',
      state: asked.length ? 'ask' : 'pass',
      reason: asked.length
        ? `${asked.length} line${asked.length === 1 ? '' : 's'} went back as questions, either two catalogue items fit equally well or the colour was more than ${ACCEPT_RGB} away from the nearest one`
        : `every line was within ${ACCEPT_RGB} of one catalogue item and nothing else fit it`,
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

  const semanticStep = steps.findIndex((step) => step.key === 'semantic');
  return {
    lines,
    steps,
    accepted: accepted.length,
    asked: asked.length,
    valuation,
    registerPaise,
    groups: input.groups.length,
    semanticTrace: input.semantic ? input.semantic.row('match', semanticStep + 1) : null,
  };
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
