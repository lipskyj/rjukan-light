// palette-snap check (painted street test): the same view in look 3 with snap 0 / .6 / 1, dusk and noon
import { chromium } from 'playwright';
const OUT = 'look/ab-street/slice';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto(`http://127.0.0.1:5627/street.html?shot=1`); await p.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 30000 }); await p.waitForTimeout(3000);
for (const hour of [14, 12.5]) for (const snap of (process.env.SNAPS || '0,.6,1').split(',').map(Number)) {
  await p.evaluate(([snap, hour]) => { const { world, at, row, zf, H } = window.ST; world.setSun(335, hour); world.setAD({ look: 3, snap }); const xm = (row[0].x + row[5].x) / 2; at([xm - .3, H(xm, zf + 2) + .17, zf + 2.2], [xm, H(xm, zf) + .35, zf - .2], 55); }, [snap, hour]);
  await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/snap${snap}-h${hour}.png`, scale: 'css' });
}
await b.close();
