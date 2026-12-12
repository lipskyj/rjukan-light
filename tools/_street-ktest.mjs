// K switch check (2026-12-02 unreal palette): loads the street, head-on view, unreal → K → real → K → unreal; screenshots, errors, fps each way.
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://127.0.0.1:5628/streetbuild.html', OUT = process.env.OUT || 'look/street-build';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = [];
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); }); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
await p.goto(URL); await p.waitForFunction(() => document.body.dataset.ready === '1' && window.ST.propsSolid, null, { timeout: 40000 }); await p.waitForTimeout(2500);
const view = () => p.evaluate(() => { const { at, ZC, ZN } = window.ST; at([13.5, .19, ZC + .6], [13.5, .3, ZN], 64); });
const fps = () => p.evaluate(async () => { await new Promise(r => setTimeout(r, 400)); let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 1500 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return Math.round(n / 1.5); });
const state = () => p.evaluate(() => ({ pal: window.ST.palette, btn: document.querySelector('#palBtn').textContent, meshes: window.ST.street.children.length, inScene: window.ST.world.scene.children.filter(o => o.name === 'painted-street').length }));
const out = [];
await view(); out.push({ step: 'load', ...(await state()), fps: await fps() }); await p.screenshot({ path: `${OUT}/k-0.png` });
for (let i = 1; i <= 2; i++) { await p.keyboard.press('KeyK'); await p.waitForTimeout(500); await view(); out.push({ step: 'K' + i, ...(await state()), fps: await fps() }); await p.screenshot({ path: `${OUT}/k-${i}.png` }); }
await p.click('#palBtn'); await p.waitForTimeout(300); out.push({ step: 'button', ...(await state()) });
console.log(JSON.stringify({ out, errs }, null, 1)); await b.close();
