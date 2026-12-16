/**
 * Turn a recorded five bay pass into the run payload the app reads.
 *
 * Built from the harness's own JSON lines, so nothing is retyped and every
 * figure traces to a bay. Written beside the stored run rather than over it,
 * because the app also reads reconciliation against a purchase ledger and these
 * five bays have none: swapping the file without that would print an empty
 * variance table and call it a clean shop.
 */
import fs from 'node:fs';
import { BY_CODE, CATALOG } from '../../src/lib/domain/catalog';
import { evaluate } from '../../src/lib/domain/averageClause';
import { valueRegister } from '../../src/lib/harness/valuation';
import { build } from '../../src/lib/domain/reconcile';
import ledgerData from '../../src/data/ledger.json';

const DECLARED_RUPEES = 8000;

type LogRow = { said: string; code: string; by: 'named' | 'colour' | 'none'; decision: string; qty: number; unit: number; candidates?: string[]; colour?: string; pack?: string; question?: string | null };
type Bay = { file: string; packs: number; groups: number; accepted: number; asked: number; unpriced: number; demoted: number; rupees: number; log: LogRow[] };

const source = process.argv[2];
const bays: Bay[] = fs.readFileSync(source, 'utf8').split('\n').filter((l) => l.startsWith('JSON ')).map((l) => JSON.parse(l.slice(5)));
if (bays.length !== 5) throw new Error(`expected five bays, found ${bays.length}`);

const lines: any[] = [];
const matches: any[] = [];
const judgments: any[] = [];
const captures: any[] = [];
const questions: any[] = [];

bays.forEach((bay, photoIndex) => {
  const shelf = `Bay ${String(photoIndex + 1).padStart(2, '0')}`;
  bay.log.forEach((row, i) => {
    const id = `p${photoIndex + 1}-l${i + 1}`;
    const sku = row.code ? BY_CODE[row.code] : null;
    lines.push({
      id, photoIndex, shelf,
      rawText: row.said,
      labelRgb: sku?.labelRgb ?? '',
      qty: row.qty,
      confidence: row.decision === 'accept' ? 0.95 : 0.5,
      sizeClass: sku?.sizeClass ?? null,
      printed: row.said,
    });
    matches.push({
      lineId: id,
      skuCode: row.code,
      skuName: sku?.name ?? null,
      method: row.by,
      score: row.decision === 'accept' ? 0.95 : 0.5,
      ambiguousWith: [],
      reason: row.code
        ? `"${row.said}" ${row.by === 'named' ? 'names' : 'is placed by shape and colour as'} ${row.code}`
        : 'no catalogue item this shop stocks',
    });
    judgments.push({
      lineId: id,
      decision: row.decision,
      reason: row.decision === 'accept'
        ? `accepted at ${row.unit / 100} rupees a unit`
        : 'went back to the merchant as a question',
    });
    if (row.decision === 'ask') {
      // A question is not a text box. The merchant is standing in front of a
      // shelf on a phone, so every question carries a shape the screen can render
      // without them typing: a choice between named options, a yes or no against
      // the line the reader is proposing, or a quantity. It also carries the
      // photograph that raised it, and a way to say the line is not there at all,
      // because a question with no way to say no is not a question.
      // A named line's rivals come from the words alone, so they can be worked
      // out here without another read: same keys, same longest key wins, exactly
      // as priceGroup does it.
      const said = row.said.toLowerCase();
      const rivals = row.by === 'named'
        ? CATALOG
            .map((s) => ({ code: s.code, key: s.matchKeys.reduce((best, k) => (said.includes(k) && k.length > best ? k.length : best), 0) }))
            .filter((h) => h.key > 0)
            .sort((a, b) => b.key - a.key)
        : [];
      const best = rivals[0]?.key ?? 0;
      const candidates = rivals.filter((h) => h.key === best).map((h) => h.code);
      const options = candidates.map((code) => {
        const s = BY_CODE[code];
        return { code, name: s?.name ?? code, pack: s?.pack ?? '', priceRupees: (s?.costPaise ?? 0) / 100 };
      });
      const kind: 'choice' | 'confirm' = options.length > 1 ? 'choice' : 'confirm';
      questions.push({
        lineId: id,
        shelf,
        photoIndex,
        kind,
        asked: row.question ?? `${row.qty} ${row.said} hai?`,
        options: kind === 'choice' ? options : [],
        proposed: { code: row.code, name: sku?.name ?? row.said, pack: sku?.pack ?? '', priceRupees: (sku?.costPaise ?? 0) / 100, qty: row.qty },
        crop: { photoIndex, shelf, lineId: id, box: null, of: row.said },
        canReject: true,
        rejectLabel: 'Yeh shelf par nahi hai',
      });
    }
  });
  captures.push({ photoIndex, shelf, provider: 'model:gemini-2.5-flash', lines: bay.log.length, ms: 0, error: null });
});

const registerPaise = Math.round(bays.reduce((s, b) => s + b.rupees, 0) * 100);
const statedPaise = DECLARED_RUPEES * 100;
const under = evaluate(registerPaise, statedPaise, 0.15);
const valuation = valueRegister(registerPaise, { sumInsured: statedPaise, forgiveness: 0.15 }, 'accepted lines only, at cost, five bays, read by the model with the sampler pinned');

// Reconcile against the sample ledger the same way the sweep does, so the
// variance table on the page is computed, not asserted.
const shelfBySku: Record<string, number> = {};
for (const m of matches) {
  if (!m.skuCode) continue;
  const line = lines.find((l) => l.id === m.lineId);
  const judgment = judgments.find((j) => j.lineId === m.lineId);
  if (!line || judgment?.decision !== 'accept') continue;
  shelfBySku[m.skuCode] = (shelfBySku[m.skuCode] ?? 0) + line.qty;
}
const skusByCode: Record<string, { code: string; mrpPaise: number; costPaise: number }> = {};
for (const s of BY_CODE ? Object.values(BY_CODE) : []) skusByCode[s.code] = { code: s.code, mrpPaise: s.mrpPaise, costPaise: s.costPaise };
const rec = build(ledgerData.purchaseLines, ledgerData.settlementTotalPaise, shelfBySku, skusByCode);

const run = {
  runId: `five-bays-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`,
  startedAt: new Date().toISOString(),
  durationMs: 0,
  provider: 'model:gemini-2.5-flash',
  model: 'gemini-2.5-flash',
  photos: bays.map((b, i) => ({ shelf: `Bay ${String(i + 1).padStart(2, '0')}`, path: `harness/photos/${b.file}` })),
  captures, lines, quarantine: [], matches, judgments, questions,
  reconciliation: rec,
  valuation: {
    ...valuation,
    shortfallPaise: under.shortfallPaise,
    forgiveness: under.forgiveness,
    coveredShare: under.coveredShare,
    ratio: under.ratio,
    verdict: under.verdict,
  },
  verdict: 'valued',
  abstainReason: null,
  declaredBasis: 'the merchant declared the sum insured. It is a statement, not a measurement, and the register is what we counted.',
  usage: { bays: bays.length, accepted: judgments.filter((j) => j.decision === 'accept').length },
  // What the questions are about, so the next reader fix can be aimed rather than guessed.
  questionSummary: {
    total: questions.length,
    namedButAmbiguous: matches.filter((m) => m.method === 'named' && questions.some((q) => q.lineId === m.lineId)).length,
    colourOnly: matches.filter((m) => m.method === 'colour' && questions.some((q) => q.lineId === m.lineId)).length,
    note: 'a question is a line the reader could not settle: either two catalogue items fit it equally well, or only shape and colour placed it and the price is out of line with its shelf',
  },
  trace: [], checkpoints: [], interrupts: [],
};

fs.writeFileSync('src/data/run-five-bays.json', JSON.stringify(run, null, 2) + '\n');
console.log('lines', lines.length, 'accepted', run.usage.accepted, 'asked', questions.length);
console.log('register Rs', registerPaise / 100, 'declared Rs', DECLARED_RUPEES, 'gap Rs', under.shortfallPaise / 100, `${(under.shortfallPct * 100).toFixed(2)}%`, 'carries Rs', under.totalLossBornePaise / 100);
