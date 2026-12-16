/**
 * The asset library's index. Walks public/, writes public/assets/manifest.json
 * and design/asset-library.md, so the next screen starts from a list of what
 * exists instead of from a folder someone has to read.
 *
 *   node scripts/asset-manifest.mjs
 *
 * The "used in" column is a grep over src/ for the file's path; a file nothing
 * references is reported as unused, and unused files are what this is for.
 */
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const PUBLIC = join(ROOT, 'public');
const SKIP = new Set(['assets/manifest.json']);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const files = (await walk(PUBLIC)).map((f) => relative(PUBLIC, f)).filter((f) => !SKIP.has(f)).sort();

const sources = [];
async function walkSrc(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walkSrc(full);
    else if (/\.(tsx?|css|mjs|json|md)$/.test(entry.name)) sources.push({ path: full, text: await readFile(full, 'utf8') });
  }
}
await walkSrc(join(ROOT, 'src'));
// the design system lives at the repository root, one level above the app
await walkSrc(join(ROOT, '..', 'design'));
// a stylesheet inside public/ is what references the font files, so it counts
await walkSrc(join(ROOT, 'public', 'fonts'));
// the manifest, the worker and the offline page reference files too
for (const f of ['manifest.webmanifest', 'sw.js', 'offline.html']) {
  sources.push({ path: join(ROOT, 'public', f), text: await readFile(join(ROOT, 'public', f), 'utf8') });
}
// the library page is generated from this walk, so it cannot count as a user
sources.splice(0, sources.length, ...sources.filter((x) => !x.path.endsWith('design/asset-library.md')));

const rows = [];
for (const file of files) {
  const url = `/${file}`;
  const base = file.split('/').pop() ?? file;
  const users = sources
    .filter((s) => s.text.includes(url) || s.text.includes(file) || s.text.includes(base))
    .map((s) => relative(ROOT, s.path).replace(/^src\//, ''))
    .slice(0, 4);
  const info = await stat(join(PUBLIC, file));
  rows.push({ path: url, bytes: info.size, kb: Math.round(info.size / 102.4) / 10, usedIn: users });
}

const manifest = {
  generatedBy: 'scripts/asset-manifest.mjs',
  rule: 'Nothing stock that is not used ships. A row with no usedIn is a candidate for deletion.',
  count: rows.length,
  assets: rows,
};
await writeFile(join(PUBLIC, 'assets', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const lines = [
  '# The asset library',
  '',
  'Every file the site serves out of `public/`, what it is, and where it is used. This page is',
  'generated: `npm run assets` rewrites it from the tree, so it cannot drift. `public/assets/manifest.json`',
  'is the same list for a script to read.',
  '',
  'The rule: nothing stock that is not used ships. A row with no screen against it is a candidate for',
  'deletion, not a spare.',
  '',
  '| File | Size | Used in |',
  '| --- | --- | --- |',
  ...rows.map((r) => `| \`${r.path}\` | ${r.kb} KB | ${r.usedIn.length ? r.usedIn.join(', ') : '**unused**'} |`),
  '',
];
await writeFile(join(ROOT, '..', 'design', 'asset-library.md'), lines.join('\n'));
console.log(`${rows.length} assets indexed, ${rows.filter((r) => !r.usedIn.length).length} unused`);

// The app carries a copy of the tokens because Next cannot import from outside
// its own directory. A promise to keep them in step is worth nothing; this is
// the check that makes it true.
const rootTokens = await readFile(join(ROOT, '..', 'design', 'tokens.css'), 'utf8');
const appTokens = await readFile(join(ROOT, 'src', 'app', 'tokens.css'), 'utf8');
if (rootTokens !== appTokens) {
  console.error('tokens drift: design/tokens.css and claimkro/src/app/tokens.css differ. Copy one over the other.');
  process.exit(1);
}
