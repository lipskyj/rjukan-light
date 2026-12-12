import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
for (const [w, h, tag] of [[390, 844, 'phone'], [1280, 800, 'desk']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file:///C:/Dev/rjukan-light/qa-concept/index.html'); await p.waitForTimeout(1500);
  await p.click('#frame .play'); await p.click('#narrator .play >> nth=0'); await p.click('#flag .chip >> nth=2'); for (let i = 0; i < 4; i++) await p.click('#rGo'); await p.click('#narrator .opt >> nth=0');
  await p.waitForTimeout(9000);
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await p.screenshot({ path: `qa-out/concept_${tag}.png`, fullPage: true });
  console.log(tag, 'overflowX', ow, 'errors', errs.join(' | ') || 'none', 'sent:', await p.textContent('#narrator .sent'));
}
await b.close();
