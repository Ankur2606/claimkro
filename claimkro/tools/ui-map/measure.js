const p = require('/downloads/claimkro/claimkro/node_modules/puppeteer-core');
const fs = require('fs');
const BASE = 'http://localhost:3101';
const ROUTES = ['/','/app','/sweep','/demo','/demo/pack','/demo/clause','/start','/start/setup','/start/merchant','/pay','/proof','/sources','/policy','/privacy','/terms','/about'];
(async () => {
  const b = await p.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const out = {};
  for (const r of ROUTES) {
    const pg = await b.newPage();
    try {
      const res = await pg.goto(BASE + r, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await new Promise(x => setTimeout(x, 250));
      const links = await pg.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map(a => ({
        href: a.getAttribute('href'), text: (a.textContent || '').trim().slice(0, 40),
        where: a.closest('footer') ? 'foot' : a.closest('header,nav') ? 'head' : 'body',
      })));
      const norm = (l) => l.href.split('#')[0].replace(/\/$/, '') || '/';
      const of = (w) => [...new Set(links.filter(l => l.where === w && l.href.startsWith('/')).map(norm))].sort();
      const body = of('body'), head = of('head'), foot = of('foot');
      const chrome = [...new Set([...head, ...foot])].sort();
      out[r] = { status: res && res.status(), body, head, foot, chrome };
    } catch (e) { out[r] = { error: e.message.slice(0, 60) }; }
    await pg.close();
  }
  // every internal link any page carries, checked against the pages that exist,
  // because a link into nothing is the same fault as a page nothing links to
  const seen = new Set();
  for (const r in out) {
    if (!out[r].body) continue;
    for (const h of [...out[r].body, ...out[r].chrome]) seen.add(h);
  }
  const dead = [];
  for (const h of [...seen].sort()) {
    if (h.startsWith('/api/')) continue;
    if (ROUTES.includes(h)) {
      const st = out[h].status;
      if (st && st >= 400) dead.push({ href: h, status: st });
      continue;
    }
    const pg = await b.newPage();
    try {
      const res = await pg.goto(BASE + h, { waitUntil: 'domcontentloaded', timeout: 15000 });
      const st = res && res.status();
      if (!st || st >= 400) dead.push({ href: h, status: st || 'no response' });
    } catch (e) { dead.push({ href: h, status: 'error: ' + e.message.slice(0, 40) }); }
    await pg.close();
  }
  out._dead = dead;
  await b.close();
  fs.writeFileSync('/downloads/arc/links-measured.json', JSON.stringify(out, null, 1));
  for (const k in out) console.log(k, JSON.stringify(out[k]));
  console.log(dead.length ? 'DEAD LINKS: ' + JSON.stringify(dead) : 'no dead links: every internal link points at a page that answers');
})();
