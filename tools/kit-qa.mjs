// review kit check: "?" shows, team bar opens, jump list = every step, autofill finishes tasks / cards / predictions
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:5199/Rjukan/';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); let ok = 0, n = 0; const chk = (c, m) => { n++; if (c) ok++; console.log(c ? 'PASS' : 'FAIL', m); };
await p.goto(base); await p.waitForTimeout(3000);
chk(await p.locator('#amit-dev-entry').isVisible(), 'the small "?" is on the cover');
await p.click('#amit-dev-entry'); await p.waitForTimeout(500);
chk(await p.evaluate(() => DEV.on()), 'team mode on after tapping "?"');
const L = await p.evaluate(() => DEV.list().length); chk(L >= 90, 'jump list holds every step (' + L + ')');
for (const id of ['p1.switch', 'p2.why', 'p3.hour-predict', 'p4.orders']) {
  // a jump fast-forwards through the steps before it: wait until it lands (up to 40 s; a fixed 9 s failed on a busy PC) and say how long it took
  const t0 = Date.now(); await p.evaluate(id => DEV.jump(id), id).catch(() => {});
  // (a jump may reload the page, so each look can fail while it loads)
  const step = () => p.evaluate(() => window.RJ?.step).catch(() => null);
  while (Date.now() - t0 < 40000 && await step() !== id) await p.waitForTimeout(500);
  const at = await step(); chk(at === id, `jump to ${id} (at ${at}, ${((Date.now() - t0) / 1000).toFixed(1)} s)`); await p.waitForTimeout(1000);
  for (let k = 0; k < 8 && await p.evaluate(id => RJ.step === id, id); k++) { await p.evaluate(() => DEV.fillHere()); await p.waitForTimeout(2500); }
  const after = await p.evaluate(() => RJ.step); chk(after !== id, `autofill moved past ${id} (now ${after})`);
}
chk(!errs.length, 'no page errors ' + errs.join(' | '));
console.log(`KIT QA: ${ok}/${n}`); await b.close();
