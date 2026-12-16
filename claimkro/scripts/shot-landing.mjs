import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--hide-scrollbars'] });
for (const [w, h, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: tag === '390', hasTouch: tag === '390' });
  await page.goto(BASE, { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: `/downloads/landing-${tag}-hero.png` });
  await page.screenshot({ path: `/downloads/landing-${tag}-full.png`, fullPage: true });
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  const V = h;
  let i = 0;
  for (const f of [0.16, 0.3, 0.42, 0.58, 0.72, 0.86]) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round((H - V) * f));
    await new Promise((r) => setTimeout(r, 900));
    await page.screenshot({ path: `/downloads/landing-${tag}-s${i}.png` });
    i++;
  }
  console.log(tag, 'height', H);
  await page.close();
}
await browser.close();
