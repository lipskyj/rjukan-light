// The cover at several moments: node tools/cover-shot.mjs <site> <outPrefix>
import { chromium } from 'playwright';
const [site, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto(site.replace(/\/$/, '') + '/Rjukan/');
for (const t of [3500, 8000]) { await p.waitForTimeout(t === 3500 ? 3500 : 4500); await p.screenshot({ path: `${out}_${t}.png`, clip: { x: 300, y: 150, width: 766, height: 130 } }); }
console.log(await p.evaluate(() => [...document.querySelectorAll('#cover h1 *, #cover h1')].map(e => e.tagName + '.' + e.className + ' op=' + getComputedStyle(e).opacity + ' col=' + getComputedStyle(e).color).join('\n')));
await b.close();
