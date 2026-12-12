import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file:///C:/Dev/rjukan-light/qa-concept/samples.html'); await p.waitForTimeout(1200);
await p.click('#film .opt >> nth=0'); await p.click('#route .opt >> nth=0');
console.log('overflowX', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'errors', errs.join('|') || 'none', 'pressed', await p.locator('.opt[aria-pressed="true"]').count());
await p.screenshot({ path: 'qa-out/samples_phone.png', fullPage: true }); await b.close();
