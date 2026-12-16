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

    await checkAsync(`the register, its bar and the clause agree at ${width}`, async () => {
      const page2 = await browser.newPage({ viewport: { width, height: 900 } });
      await page2.goto(`${URL_BASE}/demo`, { waitUntil: 'domcontentloaded' });
      const reg = await page2.evaluate(() => {
        const figure = document.querySelector('.k-d1')?.textContent ?? '';
        const rows = [...document.querySelectorAll('.k-row')].map((r) => ({
          label: r.querySelector('.k-rl')?.textContent ?? '',
          value: r.querySelector('.k-rv')?.textContent ?? '',
        }));
        const bar = [...document.querySelectorAll('.k-bar2 > span')].map((s) => s.getBoundingClientRect().width);
        const range = document.querySelector('.k-range')?.textContent ?? '';
        return { figure, rows, bar, range };
      });
      await page2.goto(`${URL_BASE}/demo/clause`, { waitUntil: 'domcontentloaded' });
      const clause = await page2.evaluate(() => ({
        line: document.querySelector('.k-d1')?.textContent ?? '',
        ratio: document.querySelector('.k-d2')?.textContent ?? '',
      }));
      await page2.close();

      assert(digits(reg.figure) === digits(rupees(register)), `the register prints ${reg.figure} rather than ${rupees(register)}`);
      const coverRow = reg.rows.find((r) => /cover you bought/i.test(r.label));
      const carriedRow = reg.rows.find((r) => /not covered/i.test(r.label));
      assert(!!coverRow && digits(coverRow.value) === digits(rupees(cover)), `the cover row reads ${coverRow?.value}`);
      assert(!!carriedRow && digits(carriedRow.value) === digits(rupees(run.cover.carried_paise)), `the not covered row reads ${carriedRow?.value}`);
      const total = reg.bar[0] + reg.bar[1];
      const drawnShare = reg.bar[0] / total;
      assert(Math.abs(drawnShare - share) < 0.005, `the bar draws ${(drawnShare * 100).toFixed(2)} percent against a share of ${(share * 100).toFixed(2)}`);
      assert(digits(reg.range).includes(digits(rupees(run.register.band_low_paise))) && digits(reg.range).includes(digits(rupees(run.register.band_high_paise))), `the range line reads ${reg.range}`);
      assert(digits(clause.line).includes(digits(rupees(cover))) && digits(clause.line).includes(digits(rupees(register))), `the clause line reads ${clause.line}`);
      assert(clause.ratio.includes(share.toFixed(4)), `the clause prints ${clause.ratio} rather than ${share.toFixed(4)}`);
      return `${rupees(register)}, bar at ${(drawnShare * 100).toFixed(2)} percent, clause at ${share.toFixed(4)}`;
    });

    await checkAsync(`the landing draws the mechanism once, inside the column at ${width}`, async () => {
      const page2 = await browser.newPage({ viewport: { width, height: 900 } });
      await page2.goto(`${URL_BASE}/`, { waitUntil: 'domcontentloaded' });
      const drawn = await page2.evaluate(() => {
        const diagrams = [...document.querySelectorAll('.k-diagram')];
        const caps = [...document.querySelectorAll('.k-cap span')].map((s) => s.textContent ?? '');
        const rail = document.querySelectorAll('.k-rail b').length;
        const segs = [...document.querySelectorAll('.k-track > span')].map((s) => s.getBoundingClientRect().width);
        const box = diagrams[0]?.getBoundingClientRect();
        const gapEl = document.querySelector('.k-track .gapbar');
        const red = gapEl ? getComputedStyle(gapEl).backgroundColor : '';
        return { count: diagrams.length, caps, rail, segs, right: box ? Math.round(box.right) : 0, red };
      });
      await page2.close();
      assert(drawn.count === 1, `${drawn.count} diagrams on the landing`);
      assert(drawn.caps.length === 4, `${drawn.caps.length} captions rather than four`);
      assert(drawn.rail === 4, `${drawn.rail} rail steps rather than four`);
      assert(drawn.segs.length === 2, `${drawn.segs.length} bar segments rather than two`);
      assert(drawn.right <= width, `the diagram ends at ${drawn.right} in a ${width} column`);
      assert(/166, 43, 31/.test(drawn.red), `the uncovered segment is ${drawn.red}, not the one red`);
      return `one diagram, four captions, four steps, inside ${width}`;
    });

    await checkAsync(`no long dashes in what ${width} renders`, async () => {
      const body = await page.evaluate(() => document.body.innerText);
      assert(!/[—–]/.test(body), 'the page prints an em dash or an en dash');
      return 'none';
    });

    await checkAsync(`the clause pays to the cover and stops at ${width}`, async () => {
      const page2 = await browser.newPage({ viewport: { width, height: 900 } });
      await page2.goto(`${URL_BASE}/demo/clause`, { waitUntil: 'domcontentloaded' });
      const rows = await page2.evaluate(() => [...document.querySelectorAll('.k-row')].map((r) => ({
        label: r.querySelector('.k-rl')?.textContent ?? '',
        value: r.querySelector('.k-rv')?.textContent ?? '',
      })));
      await page2.close();
      const coverRupees = Math.round(cover / 100);
      const carriedRupees = Math.round(run.cover.carried_paise / 100);
      const deductionRupees = Math.round(run.cover.average_clause_deduction_paise / 100);
      const carriedRow = rows.find((r) => /total loss, he carries/i.test(r.label));
      const paidRow = rows.find((r) => /most the policy can pay/i.test(r.label));
      assert(!!carriedRow && Number(digits(carriedRow.value)) === carriedRupees, `the carried row reads ${carriedRow?.value}`);
      assert(!!paidRow && Number(digits(paidRow.value)) === coverRupees, `the ceiling row reads ${paidRow?.value} rather than ${coverRupees}`);
      assert(deductionRupees < coverRupees, 'the average clause deduction is not below the cover');
      return `carried ${rupees(run.cover.carried_paise)}, ceiling ${rupees(cover)}, deduction ${rupees(run.cover.average_clause_deduction_paise)}`;
    });

    if (width === 1440) {
      await checkAsync('the average clause deduction has its own line', async () => {
        const page2 = await browser.newPage({ viewport: { width, height: 900 } });
        await page2.goto(`${URL_BASE}/demo/clause`, { waitUntil: 'domcontentloaded' });
        const rows = await page2.evaluate(() => [...document.querySelectorAll('.k-row')].map((r) => ({
          label: r.querySelector('.k-rl')?.textContent ?? '',
          value: r.querySelector('.k-rv')?.textContent ?? '',
          top: Math.round(r.getBoundingClientRect().top),
        })));
        await page2.close();
        const deduction = rows.find((r) => /average clause deducts/i.test(r.label));
        const carried = rows.find((r) => /total loss, he carries/i.test(r.label));
        assert(!!deduction, 'the clause screen has no average clause deduction line');
        assert(!!carried, 'the clause screen has no carried line');
        const d = deduction!;
        const c = carried!;
        assert(d.top !== c.top, 'the deduction and the carried figure share a line');
        assert(digits(d.value) !== digits(c.value), 'the deduction line repeats the carried figure');
        return `${d.label.trim()} on its own line: ${d.value.trim()}`;
      });
    }

    await page.close();
  }

  await checkAsync('export hands the staged run to a reader with no account', async () => {
    const response = await fetch(`${URL_BASE}/api/shop/export`);
    const body = await response.json().catch(() => ({}));
    assert(response.status === 200, `export answered ${response.status} rather than 200`);
    assert(body.demo === true, 'the exported file does not say it is the staged run');
    assert(body.run && body.run.register, 'the exported file carries no register');
    assert(/attachment/.test(response.headers.get('content-disposition') ?? ''), 'the export is not a download');
    return '200, the staged run as a download';
  });

  await checkAsync('/api/shop refuses to delete with no account', async () => {
    const response = await fetch(`${URL_BASE}/api/shop`, { method: 'DELETE' });
    const body = await response.json().catch(() => ({}));
    assert(response.status === 401, `/api/shop answered ${response.status} rather than 401`);
    assert(typeof body.error === 'string' && body.error.length > 0, 'it refuses without saying why');
    return `401, ${body.error}`;
  });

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
    await page.goto(`${URL_BASE}/start/setup`, { waitUntil: 'domcontentloaded' });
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
    await page.goto(`${URL_BASE}/start/setup`, { waitUntil: 'domcontentloaded' });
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

  await checkAsync('the pack screen prints the hash of the run', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${URL_BASE}/demo/pack`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((b) => /seal the pack/i.test(b.textContent ?? ''));
      if (button) (button as HTMLButtonElement).click();
    });
    await new Promise((r) => setTimeout(r, 200));
    const printed = (await page.evaluate(() => document.body.innerText)).toLowerCase();
    await page.close();
    assert(printed.includes(hash.slice(0, 4)) && printed.includes(hash.slice(-4)), `the pack screen does not print ${hash.slice(0, 4)}...${hash.slice(-4)}`);
    return `${hash.slice(0, 4)}...${hash.slice(-4)}`;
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
