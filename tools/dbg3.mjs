import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:5199/Rjukan/?from=p3.three-intro#p3'); await p.waitForTimeout(6000);
console.log(await p.evaluate(() => { const W = RJ.G.world, out = []; const sq = W.mirrors[0].pos.clone().set(0, .05, 0);
  for (const h of [13, 13.5, 13.75]) { W.setSun(335, h); for (const M of W.mirrors) { M.on = true; W.aimAt(M, sq); W.updateMirror(M); out.push(h + ' m' + M.i + ' hit=' + (M.hit ? Math.hypot(M.hit.x, M.hit.z).toFixed(2) : 'none')); } } return out.join(' | '); }));
await b.close();
