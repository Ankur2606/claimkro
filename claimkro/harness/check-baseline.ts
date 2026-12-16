import fs from 'node:fs';
import { readShelf } from '../src/lib/harness/baseline';
import { CATALOG } from '../src/lib/domain/catalog';

for (const n of [1, 2, 3]) {
  const t0 = Date.now();
  const buf = fs.readFileSync(`${__dirname}/photos/shelf-11-${n}.png`);
  const lines = readShelf(buf, CATALOG);
  console.log(`--- shelf-11-${n}  ${Date.now() - t0}ms  ${lines.length} groups`);
  console.log(lines.map((l) => `${l.labelRgb} x${l.qty} (${l.confidence}) ${l.sizeClass}`).join('; '));
}
