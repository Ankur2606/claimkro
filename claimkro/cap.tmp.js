const p = require('puppeteer-core');
const ROUTES = [
  ['/', 'home'], ['/app', 'app-dashboard'], ['/demo', 'demo-register'], ['/demo/clause', 'demo-clause'],
  ['/demo/pack', 'demo-pack'], ['/proof', 'proof'], ['/sweep', 'sweep'], ['/pay', 'pay-start'],
  ['/start', 'account'], ['/start/setup', 'setup'], ['/start/merchant', 'onboarding-shop'],
  ['/policy', 'policy'], ['/privacy', 'privacy'], ['/terms', 'terms'], ['/sources', 'sources'], ['/about', 'about'],
];
(async () => {
  const b = await p.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--hide-scrollbars', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const shoot = async (pg, name) => {
    for (let y = 0; y < 6000; y += 500) { await pg.evaluate(v => window.scrollTo(0, v), y); await new Promise(r => setTimeout(r, 160)); }
    await new Promise(r => setTimeout(r, 900));
    await pg.evaluate(() => window.scrollTo(0, 0));
    await new Promise(r => setTimeout(r, 400));
    await pg.screenshot({ path: '/downloads/captures/' + name + '.png', fullPage: true });
    console.log(name, await pg.evaluate(() => document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight));
  };
  for (const [route, name] of ROUTES) {
    for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
      const pg = await b.newPage();
      await pg.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: w < 500, hasTouch: w < 500 });
      try {
        await pg.goto('http://localhost:3101' + route, { waitUntil: 'networkidle2', timeout: 45000 });
        await shoot(pg, name + '-' + tag);
      } catch (e) { console.log('FAIL', name, tag, e.message.slice(0, 60)); }
      await pg.close();
    }
  }
  await b.close();
})();
