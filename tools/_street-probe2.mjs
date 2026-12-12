// collision probe for every small street prop (painted street build, 2026-12-02): Ingrid is put 0.25 on the road side of the prop,
// faces it, holds W for 1.5 s; reports whether she ended up inside the prop's box. node tools/_street-probe2.mjs  (dev server on 5628)
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto((process.env.URL || 'http://127.0.0.1:5628/streetbuild.html') + '?shot=1');
await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 40000 }); await p.waitForTimeout(3500);
const rows = await p.evaluate(() => window.ST.PT.filter(r => r[6] > 0).map(r => ({ file: r[0].replace('.glb', ''), x: r[1], z: r[2], w: r[6], d: r[7] })));
const out = [];
for (const r of rows) {
  const north = r.z < -9.5, zs = north ? r.z + .25 : r.z - .25, yaw = north ? Math.PI : 0;
  await p.evaluate(([x, z, yaw]) => { const { walker } = window.ST; walker.cancelWay(); walker.teleport(x, z); walker.st.hold = false; walker.st.yaw = walker.st.heading = yaw; }, [r.x, zs, yaw]);
  await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await p.keyboard.up('KeyW'); await p.waitForTimeout(150);
  const e = await p.evaluate(() => ({ x: window.ST.walker.P.x, z: window.ST.walker.P.z }));
  const inside = Math.abs(e.x - r.x) < r.w / 2 && Math.abs(e.z - r.z) < r.d / 2;
  const edgeZ = north ? r.z + r.d / 2 : r.z - r.d / 2, gap = north ? e.z - edgeZ : edgeZ - e.z;
  out.push({ prop: r.file, at: [+r.x.toFixed(2), +r.z.toFixed(2)], ingrid: [+e.x.toFixed(3), +e.z.toFixed(3)], insideBox: inside, gapToBoxEdge: +gap.toFixed(3) });
}
console.log(JSON.stringify({ n: out.length, blocked: out.filter(o => !o.insideBox).length, inside: out.filter(o => o.insideBox).length, out, errs }, null, 1)); await b.close();
