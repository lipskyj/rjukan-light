// critic break-it pass (2026-12-02): where does the game camera end up when Ingrid stands against walls? Numbers only, no stills.
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto('http://127.0.0.1:5630/streetbuild.html?shot=1'); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 150000 });
await p.waitForFunction(() => window.ST.propsSolid, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
const T = [['open road facing east', 14, -9.5, Math.PI / 2], ['back to N2 front wall, facing south', 10.67, -10.6, 0], ['back to S2 front wall, facing north', 11.9, -8.4, Math.PI], ['in N1 porch at the door, facing south', 9.81, -10.61, 0],
  ['yard behind fence N2-N3, facing north', 11.2, -10.85, Math.PI], ['yard between N2 and N3, facing south', 11.2, -11.3, 0], ['beside N5 west wall (3 storeys), facing east', 13.64, -11.0, Math.PI / 2], ['behind N3 back wall, facing north', 11.8, -11.65, Math.PI], ['road edge by N row facing north', 12.0, -10.3, Math.PI]];
const out = [];
for (const [label, x, z, yaw] of T) {
  await p.evaluate(([x, z, yaw]) => { const w = window.ST.walker; w.teleport(x, z); w.st.yaw = w.st.heading = yaw; w.st.hold = false; }, [x, z, yaw]);
  await p.keyboard.down('KeyW'); await p.waitForTimeout(120); await p.keyboard.up('KeyW'); await p.waitForTimeout(1800);
  out.push(await p.evaluate(label => { const S = window.ST, c = S.world.camera.position, P = S.walker.P; let inHouse = null;
    for (const l of S.lots) { const za = l.ry ? l.zFront : l.zFront - .92, zb = l.ry ? l.zFront + .92 : l.zFront; const h = .05 + l.p.storeys * .28;
      if (c.x > l.x0 && c.x < l.x1 && c.z > za && c.z < zb && c.y < h + .3) inHouse = (l.ry ? 'S' : 'N') + ' house x0 ' + l.x0.toFixed(2) + ' (cam y ' + c.y.toFixed(2) + ', wall top ' + h.toFixed(2) + ')'; }
    return { label, P: [+P.x.toFixed(2), +P.z.toFixed(2)], cam: [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)], dist: +Math.hypot(c.x - P.x, c.z - P.z).toFixed(2), inHouse }; }, label));
}
const root = await p.evaluate(() => { const r = window.ST.walker.root, T = window.ST.THREE; const bx = new T.Box3().setFromObject(r); return { h: +(bx.max.y - bx.min.y).toFixed(3), w: +(Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z)).toFixed(3) }; });
console.log(JSON.stringify({ out, ingrid: root }, null, 0)); await b.close();
