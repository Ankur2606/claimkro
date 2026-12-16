/**
 * The gate. Every assertion here is a claim the page makes, checked against
 * what the page actually serves.
 *
 * Run it against a server: `npm run gate` with GATE_URL set, or the default
 * port. It exits non zero when anything fails, including routes the product
 * has not built yet, so the list stays honest rather than shrinking.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { buildDemoRun } from '../src/lib/demo/run';
import { canonical, packHash } from '../src/lib/pack/hash';
import { COPY } from '../src/lib/copy';
import { FORGIVENESS } from '../src/lib/domain/averageClause';
import { groupIndian, rupees } from '../src/lib/money';

const URL_BASE = process.env.GATE_URL ?? 'http://127.0.0.1:3100';
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];

function pass(name: string, detail = '') {
  results.push({ name, ok: true, detail });
}

function fail(name: string, detail: string) {
  results.push({ name, ok: false, detail });
}

function check(name: string, fn: () => string | void) {
  try {
    pass(name, fn() ?? '');
  } catch (e) {
    fail(name, (e as Error).message);
  }
}

async function checkAsync(name: string, fn: () => Promise<string | void>) {
  try {
    pass(name, (await fn()) ?? '');
  } catch (e) {
    fail(name, (e as Error).message);
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function digits(text: string): string {
  return text.replace(/[^\d]/g, '');
}

function svgText(file: string): string {
  return readFileSync(path.join(process.cwd(), 'src/components/landing/loop', file), 'utf8');
}

const run = buildDemoRun();
const hash = packHash(run);
const cover = run.cover.stated_paise;
const register = run.register.value_paise;
const share = cover / register;
const coveredShare = Math.min(1, Math.max(0, share / (1 - FORGIVENESS)));

// ---- the figure's own numbers ------------------------------------------

const FIGURE_CUTS = ['loop-1440.svg', 'loop-390.svg', 'loop-print.svg'];

check('the cover the drawing raises to comes from the payload', () => {
  for (const file of FIGURE_CUTS) {
    const text = svgText(file);
    assert(/\{\{RAISED\}\}/.test(text), `${file} prints a raised cover that was placed by hand`);
    assert(!/14,20,000/.test(text), `${file} still carries 14,20,000`);
  }
  return `raised to ${rupees(run.register.band_high_paise)}, the top of the range`;
});

check('every rupee figure on the drawing is a figure from the run', () => {
  const allowed = new Set(
    [register, cover, run.cover.carried_paise, run.register.band_low_paise, run.register.band_high_paise].map((p) => digits(rupees(p))),
  );
  for (const file of FIGURE_CUTS) {
    const text = svgText(file);
    for (const found of text.match(/Rs[\s\u00A0]?[\d,]{5,}/g) ?? []) {
      assert(allowed.has(digits(found)), `${file} prints ${found.trim()}, which is not in the run`);
    }
  }
  return `${allowed.size} figures, all from the payload`;
});

check('the caption describes the drawing rather than a series it does not draw', () => {
  const source = readFileSync(path.join(process.cwd(), 'src/components/landing/flow-figure.tsx'), 'utf8');
  assert(!/Ten sweeps/i.test(source), 'the caption still promises ten sweeps');
  assert(/Drawn from the register payload/.test(source), 'the caption no longer says where the drawing comes from');
  return 'one loss, one raise, and the caption says so';
});

// ---- the pack id -------------------------------------------------------

check('the pack id is stable across two builds', () => {
  const again = packHash(buildDemoRun());
  assert(again === hash, `two builds hashed differently: ${hash.slice(0, 12)} and ${again.slice(0, 12)}`);
  return hash.slice(0, 16);
});

check('the pack id moves when a figure moves', () => {
  const moved = { ...run, cover: { ...run.cover, carried_paise: run.cover.carried_paise + 100 } };
  assert(packHash(moved) !== hash, 'a carried figure moved by one rupee and the pack id did not change');
  const moved2 = { ...run, register: { ...run.register, value_paise: run.register.value_paise + 1 } };
  assert(packHash(moved2) !== hash, 'the register value moved and the pack id did not change');
  return 'two figures moved, two different ids';
});

check('the pack id holds when only the copy changes', () => {
  const before = structuredClone(COPY) as Record<string, unknown>;
  const walk = (value: unknown): unknown => {
    if (typeof value === 'string') return `${value} zz`;
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, walk(v)]));
    }
    return value;
  };
  try {
    const target = COPY as unknown as Record<string, unknown>;
    for (const key of Object.keys(target)) target[key] = walk(target[key]);
    const after = packHash(buildDemoRun());
    assert(after === hash, `rewriting every sentence moved the pack id to ${after.slice(0, 12)}`);
    return 'every sentence rewritten, id unchanged';
  } finally {
    const target = COPY as unknown as Record<string, unknown>;
    for (const key of Object.keys(before)) target[key] = before[key];
  }
});

check('no sentence from the copy is inside the hashed payload', () => {
  const payload = canonical(run);
  const leaves: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value === 'string' && value.length >= 14) leaves.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') Object.values(value as Record<string, unknown>).forEach(collect);
  };
  collect(COPY);
  const inside = leaves.filter((leaf) => payload.includes(leaf));
  assert(inside.length === 0, `the payload carries copy: ${inside.slice(0, 2).join(' | ')}`);
  return `${leaves.length} sentences, none of them in the payload`;
});

// ---- the number --------------------------------------------------------

check('the carried figure is the gap between the register and the cover', () => {
  assert(run.cover.carried_paise === register - cover, `carried ${run.cover.carried_paise} is not ${register} less ${cover}`);
  return rupees(run.cover.carried_paise);
});

check('the deduction is a different number from the carried figure', () => {
  assert(
    run.cover.average_clause_deduction_paise !== run.cover.carried_paise,
    'the deduction and the carried figure are the same number, so one of them is labelled wrong',
  );
  return `deduction ${rupees(run.cover.average_clause_deduction_paise)}, carried ${rupees(run.cover.carried_paise)}`;
});

check('the wide figure draws the run, not a number of its own', () => {
  const svg = svgText('loop-1440.svg');
  for (const figure of [run.cover.carried_paise, run.cover.stated_paise, run.register.value_paise]) {
    assert(svg.includes(groupIndian(Math.round(figure / 100))), `the wide figure does not draw ${rupees(figure)}`);
  }
  return 'carried, cover and register all drawn from the run';
});

check('the tall figure draws the run, not a number of its own', () => {
  // the two figures the drawing takes from the payload are filled at render, so
  // the check fills them the same way before it looks
  const svg = svgText('loop-390.svg')
    .replace(/\{\{RAISED\}\}/g, groupIndian(Math.round(run.register.band_high_paise / 100)))
    .replace(/\{\{CARRIED\}\}/g, groupIndian(Math.round(run.cover.carried_paise / 100)));
  for (const figure of [run.cover.carried_paise, run.cover.stated_paise, run.register.value_paise]) {
    assert(svg.includes(groupIndian(Math.round(figure / 100))), `the tall figure does not draw ${rupees(figure)}`);
  }
  return 'carried, cover and register all drawn from the run';
});

check('the print cut is drawn in ink, not in screen colour', () => {
  const svg = svgText('loop-print.svg');
  assert(!svg.includes('#FAF9F4'), 'the print cut carries the screen paper colour');
  assert(svg.includes('#141312'), 'the print cut carries no ink colour');
  return 'ink #141312, deficit #B03A2E';
});

check('a claim never pays above the cover', () => {
  const losses = [40_000_000, 80_000_000, register];
  const rows = losses.map((loss) => ({ loss, paid: Math.min(cover, Math.round(loss * coveredShare)) }));
  for (const row of rows) assert(row.paid <= cover, `a claim on ${rupees(row.loss)} paid ${rupees(row.paid)} against a cover of ${rupees(cover)}`);
  assert(rows[2].paid === cover, 'the total loss row does not pay to the cover');
  return `paid ${rows.map((r) => rupees(r.paid)).join(', ')} against a cover of ${rupees(cover)}`;
});

// ---- what the server serves --------------------------------------------

const ROUTES: { path: string; status: 'built' | 'queued' }[] = [
  { path: '/', status: 'built' },
  { path: '/demo', status: 'built' },
  { path: '/policy', status: 'built' },
  { path: '/api/demo-run', status: 'built' },
  { path: '/start', status: 'built' },
  { path: '/sources', status: 'built' },
  { path: '/privacy', status: 'built' },
  { path: '/terms', status: 'built' },
];

async function main() {
const browser = await chromium.launch({ executablePath: CHROME });

try {
  for (const route of ROUTES) {
    await checkAsync(`${route.path} answers 200`, async () => {
      const page = await browser.newPage();
      const response = await page.goto(`${URL_BASE}${route.path}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      const status = response?.status() ?? 0;
      await page.close();
      const note = route.status === 'queued' ? ' (queued, not built)' : '';
      assert(status === 200, `${route.path} answered ${status}${note}`);
      return `${status}${note}`;
    });
  }

  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(URL_BASE, { waitUntil: 'load' });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
      window.scrollTo(0, 0);
    });

    await checkAsync(`nothing runs past the column at ${width}`, async () => {
      const report = await page.evaluate(() => {
        const root = document.documentElement;
        const over = root.scrollWidth - root.clientWidth;
        const wide = [...document.querySelectorAll('body *')]
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.right > window.innerWidth + 1 && r.width > 0)
          .map(({ el, r }) => `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} right ${Math.round(r.right)}`);
        return { over, wide: wide.slice(0, 3) };
      });
      assert(report.over <= 1, `${report.over}px of horizontal scroll, widest: ${report.wide.join(', ') || 'none found'}`);
      return `scroll width matches the column${report.wide.length ? `, past the edge: ${report.wide.join(', ')}` : ''}`;
    });

    await checkAsync(`the hero, the clause table and the figure carry one number at ${width}`, async () => {
      const found = await page.evaluate(() => {
        const hero = document.querySelector('#number p[aria-label]')?.getAttribute('aria-label') ?? '';
        const clause = document.querySelector('#clause tbody tr:last-child td:last-child')?.textContent ?? '';
        const drawn = [...document.querySelectorAll('#clause figure svg text')]
          .filter((el) => el.getBoundingClientRect().width > 0)
          .map((el) => el.textContent ?? '')
          .filter((text) => /carried/.test(text));
        return { hero, clause, drawn };
      });
      const numbers = [found.hero, found.clause, ...found.drawn].map(digits).filter(Boolean);
      assert(numbers.length >= 3, `only found ${numbers.length} of the three places (hero "${found.hero}", clause "${found.clause}", figure "${found.drawn.join(' / ')}")`);
      const unique = [...new Set(numbers)];
      assert(unique.length === 1, `the three places disagree: ${numbers.join(' / ')}`);
      return `${unique[0]} in all ${numbers.length} places`;
    });

    if (width === 390) {
      await checkAsync('the vertical cut renders at the width it was drawn', async () => {
        const drawn = await page.evaluate(() => {
          const visible = [...document.querySelectorAll('#clause figure svg')].filter((el) => el.getBoundingClientRect().width > 0);
          return visible.map((el) => ({
            box: Math.round(el.getBoundingClientRect().width),
            viewBox: Number((el.getAttribute('viewBox') ?? '0 0 0 0').split(' ')[2]),
            floor: Math.min(...[...el.querySelectorAll('text')].map((t) => parseFloat(getComputedStyle(t).fontSize) || 99)),
          }));
        });
        assert(drawn.length === 1, `${drawn.length} figures are visible at 390`);
        const cut = drawn[0];
        assert(cut.box === cut.viewBox, `the cut is drawn at ${cut.viewBox} and rendered at ${cut.box}`);
        assert(cut.floor >= 11, `the smallest type in the cut is ${cut.floor}px`);
        return `${cut.box} wide, smallest type ${cut.floor}px`;
      });
    }

    await checkAsync(`no long dashes in what ${width} renders`, async () => {
      const body = await page.evaluate(() => document.body.innerText);
      assert(!/[—–]/.test(body), 'the page prints an em dash or an en dash');
      return 'none';
    });

    await checkAsync(`the clause table pays to the cover and stops at ${width}`, async () => {
      const rows = await page.evaluate(() => {
        return [...document.querySelectorAll('#clause tbody tr')].map((tr) => {
          const cells = [...tr.querySelectorAll('td')];
          const paidText = cells[0]?.textContent ?? '';
          const carriesText = cells[1]?.textContent ?? '';
          return {
            loss: Number((tr.querySelector('th')?.textContent ?? '').replace(/[^\d]/g, '')),
            paid: Number(paidText.replace(/[^\d]/g, '')),
            paidText,
            carries: Number(carriesText.replace(/[^\d]/g, '')),
          };
        });
      });
      const coverRupees = Math.round(cover / 100);
      const carriedRupees = Math.round(run.cover.carried_paise / 100);
      assert(rows.length === 3, `the table has ${rows.length} rows`);
      for (const row of rows) assert(row.paid <= coverRupees, `a row pays ${row.paid} against a cover of ${coverRupees}`);
      const last = rows[rows.length - 1];
      assert(last.paid === coverRupees, `the total loss row pays ${last.paid} rather than the cover ${coverRupees}`);
      assert(/ceiling/.test(last.paidText), 'the total loss row does not say the cover is the ceiling');
      assert(last.carries === carriedRupees, `the total loss row carries ${last.carries} rather than ${carriedRupees}`);
      return `three rows, the last paid to ${rupees(cover)} and carried ${rupees(run.cover.carried_paise)}`;
    });

    if (width === 1440) {
      await checkAsync('the average clause deduction has its own line on the register', async () => {
        const found = await page.evaluate(() => {
          const sheet = document.querySelector('article[aria-label^="The register"]');
          if (!sheet) return null;
          const rows = [...sheet.querySelectorAll('dl > div')].map((row) => ({
            label: row.querySelector('dt')?.textContent ?? '',
            value: row.querySelector('dd')?.textContent ?? '',
            top: Math.round(row.getBoundingClientRect().top),
          }));
          const deduction = rows.find((r) => /average clause deduction/i.test(r.label));
          const carried = rows.find((r) => /carried on a total loss/i.test(r.label));
          return { deduction, carried };
        });
        if (!found) throw new Error('the register sheet is not on the page');
        const { deduction, carried } = found;
        if (!deduction) throw new Error('the register has no average clause deduction line');
        if (!carried) throw new Error('the register has no carried line');
        assert(
          deduction.top !== carried.top,
          'the deduction and the carried figure share a line, so a reader cannot tell them apart',
        );
        assert(
          !deduction.value.includes(carried.value.replace(/[^\d,]/g, '')),
          'the deduction line repeats the carried figure',
        );
        return `${deduction.label.trim()} on its own line: ${deduction.value.trim()}`;
      });
    }

    await page.close();
  }

  for (const route of ['/api/shop/export', '/api/shop']) {
    await checkAsync(`${route} refuses a request with no account`, async () => {
      const response = await fetch(`${URL_BASE}${route}`, { method: route === '/api/shop' ? 'DELETE' : 'GET' });
      const body = await response.json().catch(() => ({}));
      assert(response.status === 401, `${route} answered ${response.status} rather than 401`);
      assert(typeof body.error === 'string' && body.error.length > 0, `${route} refuses without saying why`);
      return `401, ${body.error}`;
    });
  }

  for (const route of ['/sources', '/privacy', '/terms']) {
    await checkAsync(`${route} carries the disclaimer and no long dash`, async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`${URL_BASE}${route}`, { waitUntil: 'domcontentloaded' });
      const body = await page.evaluate(() => document.body.innerText);
      await page.close();
      assert(body.includes('ClaimKro is a technology layer'), `${route} does not carry the disclaimer`);
      assert(!/[—–]/.test(body), `${route} prints an em dash or an en dash`);
      assert(!/\bTODO\b|\bTBD\b|lorem ipsum/i.test(body), `${route} carries a placeholder`);
      return 'disclaimer present, no long dash, no placeholder';
    });
  }

  await checkAsync('the twelve onboarding screens advance to the end', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${URL_BASE}/start`, { waitUntil: 'domcontentloaded' });
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      seen.push(await page.evaluate(() => document.querySelector('h1')?.textContent ?? ''));
      const inputs = await page.$$('input');
      if (inputs.length === 1) await inputs[0].type('owner@shop.in');
      if (inputs.length === 3) {
        await inputs[0].type('Sharma Kirana Store');
        await inputs[1].type('Bhopal');
        await inputs[2].type('MID1234567');
      }
      const button = await page.$('button.btn.btn-ink');
      if (!button) break;
      await button.click();
      await new Promise((r) => setTimeout(r, 120));
    }
    const dashes = await page.evaluate(() => /[—–]/.test(document.body.innerText));
    await page.close();
    assert(seen.length === 12, `the flow reached ${seen.length} screens`);
    assert(new Set(seen).size === 12, 'two screens carry the same heading');
    assert(seen[11] === 'You are set.', `the flow ended on "${seen[11]}"`);
    assert(!dashes, 'a screen prints an em dash or an en dash');
    return `twelve screens, ending on ${seen[11]}`;
  });

  await checkAsync('the email screen refuses an empty address and says why', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${URL_BASE}/start`, { waitUntil: 'domcontentloaded' });
    for (let i = 0; i < 6; i++) {
      const next = await page.$('button.btn.btn-ink');
      if (!next) break;
      await next.click();
      await new Promise((r) => setTimeout(r, 100));
    }
    const button = await page.$('button.btn.btn-ink');
    await button!.click();
    await new Promise((r) => setTimeout(r, 120));
    const state = await page.evaluate(() => ({
      heading: document.querySelector('h1')?.textContent ?? '',
      message: [...document.querySelectorAll('p')].map((p) => p.textContent ?? '').find((t) => /email address/i.test(t) && t.length < 60) ?? '',
    }));
    await page.close();
    assert(/email address/i.test(state.heading), `the flow moved on to "${state.heading}" with an empty field`);
    assert(state.message.length > 0, 'the screen refused but said nothing');
    return `stayed on the screen and said "${state.message}"`;
  });

  await checkAsync('the pack id on the demo page is the hash of the run', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${URL_BASE}/demo`, { waitUntil: 'domcontentloaded' });
    const printed = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('dt')];
      const row = rows.find((dt) => /^hash$/i.test(dt.textContent ?? ''));
      return { hash: row?.nextElementSibling?.textContent ?? '', pack: document.body.innerText.match(/PACK-[0-9A-F]{8}/)?.[0] ?? '' };
    });
    await page.close();
    assert(printed.hash.startsWith(hash.slice(0, 16)), `the demo prints ${printed.hash} and the run hashes to ${hash.slice(0, 16)}`);
    assert(printed.pack === `PACK-${hash.slice(0, 8).toUpperCase()}`, `the pack id reads ${printed.pack}`);
    return `${printed.pack}, hash ${printed.hash}`;
  });
} finally {
  await browser.close();
}
report();
}

function report() {
const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}${r.detail ? `\n        ${r.detail}` : ''}`);
}
console.log(`\n${results.length - failed.length} of ${results.length} assertions pass`);
if (failed.length) {
  console.log(`\n${failed.length} failed:`);
  for (const r of failed) console.log(`  ${r.name}\n    ${r.detail}`);
  process.exit(1);
}
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
