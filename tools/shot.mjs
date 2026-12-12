// headless, muted look-check: node tools/shot.mjs [w] [h] → qa-out/*.png
import { chromium } from 'playwright';
const [W, Hh] = [+(process.argv[2] || 1366), +(process.argv[3] || 768)], URL = process.env.URL || 'http://127.0.0.1:5182/', tag = process.env.TAG || `${W}`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const isMobile = W < 700;
const p = await b.newPage({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1, hasTouch: isMobile, isMobile });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
const shot = async n => { await p.waitForTimeout(400); await p.screenshot({ path: `qa-out/${tag}_${n}.png` }); };
await p.goto(URL); await p.waitForTimeout(2500); await shot('00cover');
for (const n of (process.env.PARTS || '1,2,3,4').split(',')) {
  await p.evaluate(n => { RJ.G.first = true; RJ.go(+n); }, n); await p.waitForTimeout(4500); await shot(`p${n}a`);
}
console.log(errs.join('\n') || 'no errors'); await b.close();
