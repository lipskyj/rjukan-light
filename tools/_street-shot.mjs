// quick headless shots for the street build (muted). node tools/_street-shot.mjs "<query>" name "[cam]" "[target]" [fov]
import { chromium } from 'playwright';
const [qs = '', name = 'probe', camS, tgtS, fov = '55'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = [];
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.type() + ' ' + m.text()); }); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
await p.goto('http://127.0.0.1:5628/streetbuild.html?shot=1&' + qs);
try { await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 40000 }); } catch (e) { errs.push('not ready'); }
await p.waitForTimeout(3500);
if (camS) await p.evaluate(([c, t, f]) => window.ST.at(JSON.parse(c), JSON.parse(t), +f), [camS, tgtS, fov]);
await p.waitForTimeout(800);
await p.screenshot({ path: `look/street-build/${name}.png` });
console.log(JSON.stringify({ cost: await p.evaluate(() => window.ST?.cost), errs }, null, 1)); await b.close();
