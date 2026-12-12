// one-off: render Codex's standalone Winter-Street.html headless + muted for a comparison (2026-12-02)
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('file:///C:/Users/user/Documents/Codex/2026-12-02/t/outputs/Winter-Street.html'); await p.waitForTimeout(8000);
await p.screenshot({ path: 'look/street-build/codex-1.png' });
await p.keyboard.press('KeyV'); await p.waitForTimeout(2500); await p.screenshot({ path: 'look/street-build/codex-2.png' });
await p.keyboard.down('KeyW'); await p.waitForTimeout(2500); await p.keyboard.up('KeyW'); await p.waitForTimeout(500); await p.screenshot({ path: 'look/street-build/codex-3.png' });
const fps = await p.evaluate(async () => { let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return n / 2; });
const info = await p.evaluate(() => ({ title: document.title, text: document.body.innerText.slice(0, 400) }));
console.log(JSON.stringify({ fps, errs, info })); await b.close();
