import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
for (const h of ['#p1', '#p3', '#p4']) {
  await p.goto('http://127.0.0.1:5199/Rjukan/?x=' + Date.now() + h); await p.waitForTimeout(6000);
  console.log(h, JSON.stringify(await p.evaluate(() => { const r = RJ.G.world.renderer, i = r.info; return { calls: i.render.calls, tris: i.render.triangles, geo: i.memory.geometries, tex: i.memory.textures }; })));
}
await b.close();
