// look all around the square (8 directions) + two wide views: node tools/ring-shots.mjs <base> <tag>  → qa-out/ring/<tag>_*.jpg
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:5199/Rjukan/', tag = process.argv[3] || 'ring', st = process.env.STEP || 'p3.light-in-square';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(base + '?from=' + st + '#p' + st[1]); await p.waitForTimeout(8000);
await p.evaluate(() => { document.querySelectorAll('#dock,#sheet,#ask,.film').forEach(e => e.style.visibility = 'hidden'); RJ.G.world.alive(4); });
const views = [...Array(8)].map((_, i) => [`d${i}`, 0, 0, i * Math.PI / 4, .1]).concat([['corner', 6.5, 5.5, -2.4, .12], ['corner2', -6.5, -5.5, .75, .12]]);
for (const [n, x, z, yaw, pitch] of views) {
  await p.evaluate(([x, z, yaw, pitch]) => RJ.G.cam.look(x, z, yaw, pitch, { dur: 0, fov: 70 }), [x, z, yaw, pitch]); await p.waitForTimeout(900);
  await p.screenshot({ path: `qa-out/ring/${tag}_${n}.jpg`, quality: 80 });
}
console.log(tag, errs.length ? 'ERR ' + errs.join(' | ') : 'ok', JSON.stringify(await p.evaluate(() => { const i = RJ.G.world.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; })));
await b.close();
