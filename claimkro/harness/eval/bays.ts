/** Read the six bays with the real reader and the real pricing, and print it. */
import fs from 'node:fs';
import { CATALOG } from '../../src/lib/domain/catalog';
import { groupPlacements, priceGroup } from '../../src/lib/harness/placements';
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
        const r = await placePacks(bytes, 'image/jpeg');
        placements = r.placements; ms = r.ms;
        break;
      } catch (error) {
        if (attempt === 3) throw error;
        console.log(`    busy, retrying (${attempt})`);
        await new Promise((res) => setTimeout(res, 4000));
      }
    }
    const groups = groupPlacements(placements);
    let priced = 0, asked = 0, unpriced = 0, rupees = 0;
    const lines: string[] = [];
    for (const g of groups) {
      const m = priceGroup(g);
      if (!m.sku) { unpriced += 1; lines.push(`    ?  ${g.qty}x "${g.name}" ${g.colour} ${g.pack} (${m.reason.slice(0, 60)})`); continue; }
      if (m.band === 'accept') { priced += 1; rupees += g.qty * m.sku.costPaise / 100; }
      else asked += 1;
      lines.push(`    ${m.band === 'accept' ? 'ok' : 'ask'} ${g.qty}x "${g.name}" -> ${m.sku.code} ${m.sku.costPaise / 100}`);
    }
    console.log(`${file.split('/').pop()}  ${placements.length} packs, ${groups.length} groups, ${ms}ms, ${Math.round((Date.now()-t0)/1000)}s wall`);
    console.log(`    accepted ${priced}, asked ${asked}, unpriced ${unpriced}, register Rs ${rupees.toFixed(2)}`);
    if (process.env.VERBOSE) console.log(lines.join('\n'));
    if (process.env.JSON) console.log('JSON ' + JSON.stringify({ file: file.split('/').pop(), packs: placements.length, groups: groups.length, accepted: priced, asked, unpriced, rupees: Number(rupees.toFixed(2)), lines }));
  }
})();
