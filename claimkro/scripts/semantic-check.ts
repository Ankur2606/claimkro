/**
 * Offline checks for the semantic layer and the placement rules it feeds.
 *
 * No key and no network: the point of these cases is what happens without one.
 * The base URL is pointed at a closed port before anything imports the client, so
 * even the failure path is exercised locally instead of against the real API.
 */
process.env.SIE_BASE_URL = 'http://127.0.0.1:9';
delete process.env.SIE_API_KEY;

import { priceGroup, MEANING_MARGIN } from '@/lib/harness/placements';
import { CATALOG } from '@/lib/domain/catalog';
import type { PlacementGroup } from '@/lib/harness/placements';

let failed = 0;
function check(name: string, condition: boolean, detail = '') {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const group = (patch: Partial<PlacementGroup>): PlacementGroup => ({
  name: '',
  brand: '',
  pack: 'jar',
  colour: '#00FF00',
  qty: 4,
  rows: [1],
  spots: 4,
  ...patch,
});

async function main() {
  console.log('semantic layer');

  const { rankGroups } = await import('@/lib/harness/semantic');

  const noKey = await rankGroups([group({ name: 'chai patti', pack: 'carton' })]);
  check('no key is a clean skip, not a throw', noKey.ok === false);
  check('the skip names the variable', /SIE_API_KEY is not set/.test(noKey.reason), noKey.reason);
  check('a skipped step offers no hints', noKey.hints.size === 0);
  const skipRow = noKey.row('match', 7);
  check(
    'the skip still writes a trace row',
    skipRow.node === 'match' && skipRow.step === 7 && skipRow.actor === 'tool' && skipRow.decision === 'skipped semantic ranking',
    JSON.stringify(skipRow),
  );

  process.env.SIE_API_KEY = 'sk-sie-not-a-real-key';
  const unreachable = await rankGroups([group({ name: 'chai patti', pack: 'carton' })]);
  check('an unreachable endpoint is a skip too', unreachable.ok === false, unreachable.reason);
  check('the skip says what failed', unreachable.reason.length > 10, unreachable.reason);
  delete process.env.SIE_API_KEY;

  console.log('placement with and without meaning');

  const far = group({ pack: 'jar', colour: '#00FF00' });
  const farPlain = priceGroup(far);
  check('a jar far from every jar is still a question', farPlain.band === 'ask' && farPlain.candidates.length > 0);

  const jarHint = {
    codes: ['PICKLE-MIX-500', 'BRU-500', 'NESCAFE-200', 'NOT-A-CODE'],
    scores: [0.81, 0.42, 0.4, 0.99],
  };
  const farMeaning = priceGroup(far, undefined, jarHint);
  check('the words reorder the shortlist', farMeaning.candidates[0]?.code === 'PICKLE-MIX-500', farMeaning.candidates.map((c) => c.code).join(','));
  check('a code the catalogue does not hold is never offered', !farMeaning.candidates.some((c) => c.code === 'NOT-A-CODE'));
  check('and the band does not move: it is still a question', farMeaning.band === 'ask', farMeaning.band);

  const tie = group({ pack: 'bar', colour: '#F3EAD8' });
  const tiePlain = priceGroup(tie);
  check('two soaps the pixels cannot separate are a question', tiePlain.band === 'ask' && tiePlain.method === 'ambiguous', `${tiePlain.band}/${tiePlain.method}`);
  const tieHint = { codes: ['LUX-100', 'DOVE-100', 'DETTOL-125'], scores: [0.88, 0.2, 0.1] };
  const tieMeaning = priceGroup(tie, undefined, tieHint);
  check('the words settle a colour tie', tieMeaning.method === 'semantic' && tieMeaning.sku?.code === 'LUX-100', `${tieMeaning.method}/${tieMeaning.sku?.code}`);
  check('a settled tie is accepted, and says why', tieMeaning.band === 'accept' && /on meaning/.test(tieMeaning.reason), tieMeaning.reason);
  const weakHint = { codes: ['LUX-100', 'DOVE-100'], scores: [0.3, 0.3 - MEANING_MARGIN / 2] };
  const weak = priceGroup(tie, undefined, weakHint);
  check('a lead under the margin is still a question', weak.band === 'ask' && weak.method === 'ambiguous', `${weak.band}/${weak.method}`);

  const clean = group({ pack: 'jar', colour: '#5A3A22', name: '' });
  const cleanPlain = priceGroup(clean);
  check('a clean colour accept still accepts', cleanPlain.band === 'accept' && cleanPlain.sku?.code === 'BRU-500', `${cleanPlain.band}/${cleanPlain.sku?.code}`);
  const cleanHint = { codes: ['NESCAFE-200', 'BRU-500'], scores: [0.95, 0.1] };
  const cleanMeaning = priceGroup(clean, undefined, cleanHint);
  check('meaning never overrides a clean colour accept', cleanMeaning.sku?.code === 'BRU-500' && cleanMeaning.band === 'accept', `${cleanMeaning.band}/${cleanMeaning.sku?.code}`);

  const named = priceGroup(group({ pack: 'pouch', colour: '#F5D33D', name: 'parle-g' }), undefined, { codes: ['OREO-120'], scores: [0.9] });
  check('a name the catalogue knows still wins outright', named.sku?.code === 'PARLEG-100' && named.named === true, `${named.sku?.code}/${named.named}`);

  const everyCode = new Set(CATALOG.map((sku) => sku.code));
  check('every catalogue code is unique', everyCode.size === CATALOG.length);
  check('the catalogue carries a colour family for the model to read', CATALOG.every((sku) => typeof sku.colourFamily === 'string' && sku.colourFamily.length > 0));

  console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
  process.exit(failed ? 1 : 0);
}

void main();
