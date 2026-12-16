/**
 * Capture the eight screens the landing's wall shows, at the two widths the page
 * is built for, and print where each file landed.
 *
 *   BASE=https://idyllic-lollipop-42a46e.netlify.app node scripts/capture-screens.mjs
 *   BASE=http://127.0.0.1:3111 node scripts/capture-screens.mjs
 *
 * The wall is the one part of the landing a judge cannot fake, so it is captured
 * from a running build rather than drawn. Re-run it after any change to a screen
 * and commit the WebP files it writes to public/shots.
 */
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';

const BASE = process.env.BASE || 'http://127.0.0.1:3111';
const OUT = process.env.OUT || 'public/shots';
const ROUTES = [
  ['demo', 'register'],
  ['demo/clause', 'clause'],
  ['demo/pack', 'pack'],
  ['start', 'start'],
  ['start/setup', 'setup'],
  ['sweep', 'sweep'],
  ['proof', 'proof'],
  ['sources', 'sources'],
];

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--hide-scrollbars'],
});

for (const [route, name] of ROUTES) {
  for (const [width, height, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 2, isMobile: tag === '390', hasTouch: tag === '390' });
    await page.goto(`${BASE}/${route}`, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 900));
    const png = `/tmp/${name}-${tag}.png`;
    await page.screenshot({ path: png });
    await page.close();
    execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open("${png}").convert("RGB")
w, h = im.size
tw = 1280 if "${tag}" == "1440" else 780
if w > tw:
    im = im.resize((tw, round(h * tw / w)), Image.LANCZOS)
im.save("${OUT}/${name}-${tag}.webp", "WEBP", quality=82, method=6)
# the app draws its content in the middle of a wide window, so a full width
# capture is mostly margin. The crop keeps the column and a little air, which is
# what the loop and the wall actually show.
if "${tag}" == "1440":
    cw, ch = im.size
    im.crop((round(cw * 0.164), 0, round(cw * 0.836), ch)).save(
        "${OUT}/${name}-${tag}-crop.webp", "WEBP", quality=84, method=6)
`]);
    console.log(`${name}-${tag}.webp`);
  }
}

await browser.close();
