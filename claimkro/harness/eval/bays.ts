/**
 * Read the six bays with the real reader, price them with the real pricing, and
 * print it.
 *
 * This goes through priceLines and demoteOutliers, the same two functions the
 * app uses, so what a pass reports here is what the screen would show. Anything
 * measured by a second copy of the pricing is a measurement of the copy.
 */
import fs from 'node:fs';
import { groupPlacements } from '../../src/lib/harness/placements';
import { priceLines, demoteOutliers } from '../../src/lib/harness/register';
import { groupPlacements as group } from '../../src/lib/harness/placements';
import { placePacks } from '../../src/lib/harness/vision-rest';

const bays = process.argv.slice(2);
(async () => {
  for (const file of bays) {
    const bytes = fs.readFileSync(file);
    const t0 = Date.now();
    let placements: any[] = [];
    let ms = 0;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const r = await placePacks(bytes, 'image/jpeg', { timeoutMs: Number(process.env.READ_TIMEOUT_MS || 0) || undefined });
        placements = r.placements; ms = r.ms;
        break;
      } catch (error) {
        if (attempt === 3) throw error;
        console.log(`    busy, retrying (${attempt})`);
        await new Promise((res) => setTimeout(res, 4000));
      }
    }
    const groups = groupPlacements(placements);
    const shelf = file.split('/').pop() ?? 'shelf';
    const lines = priceLines(groups, shelf);
    const demoted = demoteOutliers(lines);
    const accepted = lines.filter((l) => l.decision === 'accept');
    const asked = lines.filter((l) => l.decision === 'ask');
    const unpriced = lines.filter((l) => !l.skuCode).length;
    const rupees = accepted.reduce((sum, l) => sum + l.valuePaise, 0) / 100;
    const shown = lines.map((l) => {
      const mark = l.decision === 'accept' ? 'ok ' : l.decision === 'ask' ? 'ask' : '   ';
      const price = l.unitCostPaise ? ` Rs ${l.unitCostPaise / 100} x${l.qty}` : '';
      const how = l.skuCode ? ` -> ${l.skuCode} (${l.matchedBy})` : '';
      return `    ${mark} "${l.said}"${how}${price}`;
    });
    console.log(`${shelf}  ${placements.length} packs, ${groups.length} groups, ${ms}ms, ${Math.round((Date.now() - t0) / 1000)}s wall`);
    console.log(`    accepted ${accepted.length}, asked ${asked.length}, unpriced ${unpriced}, demoted ${demoted}, register Rs ${rupees.toFixed(2)}`);
    if (process.env.VERBOSE) console.log(shown.join('\n'));
    if (process.env.JSON) console.log('JSON ' + JSON.stringify({
      file: shelf, packs: placements.length, groups: groups.length,
      accepted: accepted.length, asked: asked.length, unpriced, demoted,
      rupees: Number(rupees.toFixed(2)), lines: shown,
      log: lines.map((l) => ({
        said: l.said, code: l.skuCode, by: l.matchedBy, decision: l.decision, qty: l.qty, unit: l.unitCostPaise,
        candidates: l.candidates.map((c) => c.code),
        colour: l.colour, pack: l.pack, question: l.question,
      })),
    }));
  }
})();
