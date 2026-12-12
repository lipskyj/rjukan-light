// look at the east and west edges of the square (picture houses, villagers): node tools/side-shots.mjs <base> <tag>
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:5199/Rjukan/', tag = process.argv[3] || 'side';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
const st = process.env.STEP || 'p4.orders'; await p.goto(base + '?from=' + st + '#p' + st[1]); await p.waitForTimeout(8000);
await p.evaluate(() => { document.querySelectorAll('#dock,#sheet,#ask').forEach(e => e.style.visibility = 'hidden'); RJ.G.world.alive(4); });
const tg = tag + '-' + (process.env.STEP || 'p4.orders');
for (const [n, x, z, yaw, pitch] of [['east', 1, 0, Math.PI / 2, .08], ['west', -1, 0, -Math.PI / 2, .08], ['folk', 0, -6, 0, -.05], ['folk2', 0, 6.5, Math.PI, -.05]]) {
  await p.evaluate(([x, z, yaw, pitch]) => RJ.G.cam.look(x, z, yaw, pitch, { dur: 0 }), [x, z, yaw, pitch]); await p.waitForTimeout(1200);
  await p.screenshot({ path: `qa-out/town/${tg}_${n}.jpg`, quality: 82 });
}
console.log(errs.length ? 'ERR ' + errs.join(' | ') : 'ok'); await b.close();
