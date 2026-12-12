// thin slice check (painted street test, 2026-12-02): street.html?n=N, one close view of the first house(s), both looks, errors
import { chromium } from 'playwright';
const N = process.argv[2] || 1, OUT = 'look/ab-street/slice';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(`http://127.0.0.1:5627/street.html?shot=1&n=${N}`); await p.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 30000 }); await p.waitForTimeout(3000);
const info = await p.evaluate(() => { const { row, zf } = window.ST; return { row: row.map(r => [r.x.toFixed(2), r.z.toFixed(2), r.w.toFixed(2), r.kind]), zf }; });
console.log(JSON.stringify(info), await p.evaluate(() => window.ST.world.day01));
for (const look of [3, 0]) {
  await p.evaluate(([look, N]) => { const { world, at, row, zf, H } = window.ST; world.setAD({ look }); const r = row[0], r2 = row[Math.min(+N, row.length) - 1], xm = (r.x + r2.x) / 2; at([xm - .3, H(xm, zf + 2) + .17, zf + 2.2], [xm, H(xm, zf) + .35, zf - .2], 55); }, [look, N]);
  await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/n${N}-look${look}.png` });
}
console.log('errors', JSON.stringify(errs)); await b.close();
