// node tools/run-qa.mjs → plays run.html on autopilot headless and muted: screenshots at the moments, console errors, fps, the files it loads,
// and a video of the run (webm in look/run-qa/video). URL=http://127.0.0.1:5623/run.html  RIDE=20
import { chromium } from 'playwright'; import fs from 'node:fs';
const OUT = 'look/run-qa', URL = (process.env.URL || 'http://127.0.0.1:5623/run.html') + `?auto=1&ride=${process.env.RIDE || 20}`;
fs.mkdirSync(`${OUT}/shots`, { recursive: true }); fs.mkdirSync(`${OUT}/video`, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, recordVideo: process.env.NOVIDEO ? undefined : { dir: `${OUT}/video`, size: { width: 1366, height: 768 } } });
const p = await ctx.newPage(); const errs = [], files = new Set();
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); try { const u = new URL(r.url()); if (u.host.startsWith('127.0.0.1') && r.status() === 200) files.add(u.pathname + u.search); } catch {} });
await p.goto(URL); const t0 = Date.now();
const shot = n => p.screenshot({ path: `${OUT}/shots/${n}.png` });
await p.waitForTimeout(1200); await shot('0-start');
await p.waitForTimeout(5500); await shot('1-run-start');
const fps = await p.evaluate(async () => { let n = 0; const t = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t < 2000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return n / 2; });
let last = ''; for (let i = 0; i < 100; i++) { await p.waitForTimeout(1500); const ph = await p.evaluate(() => window.RUN.phase); if (ph !== last) { last = ph; if (ph === 'ride') { await p.waitForTimeout(1500); await shot('3-ride'); } if (ph === 'top') await shot('5-top'); }
  if (i === 6) await shot('2-running'); if (ph === 'ride' && i % 6 === 0) await shot(`4-ride-${i}`); const done = await p.evaluate(() => document.body.dataset.done); if (done) { await p.waitForTimeout(1800); await shot('6-end'); console.log('done:', done, 'after', Math.round((Date.now() - t0) / 1000), 's'); break; } }
const pos = await p.evaluate(() => [window.RUN.walker.P.x.toFixed(1), window.RUN.walker.P.z.toFixed(1), window.RUN.phase]);
console.log('fps', fps.toFixed(0), 'pos/phase', pos.join(' '), 'files', files.size);
fs.writeFileSync(`${OUT}/files.json`, JSON.stringify([...files], null, 1));
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors');
await ctx.close(); await b.close();
