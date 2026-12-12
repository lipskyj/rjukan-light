// screenshot key steps on any base URL (town look before/after): node tools/town-shots.mjs <base> <tag>
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:5199/Rjukan/', tag = process.argv[3] || 'town';
const steps = (process.env.STEPS || 'p1.find p1.lamp-predict p2.side-view p2.shadow-seen p3.light-in-square p3.aim-three p4.flag-seen p4.orders p4.finale').split(' ');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
for (const [w, h] of (process.env.SIZES || '1366x768').split(' ').map(s => s.split('x').map(Number))) for (const s of steps) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + '?from=' + s + '#p' + s[1]); await p.waitForTimeout(8000);
  await p.screenshot({ path: `qa-out/town/${tag}_${s}_${w}.jpg`, quality: 80 }); console.log(tag, s, w, errs.length ? 'ERR ' + errs.join(' | ') : 'ok'); await p.close();
}
await b.close();
