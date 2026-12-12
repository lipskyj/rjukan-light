// node tools/r7c-probe.mjs <view> x,y [x,y...] : what object is under these screen pixels in a qa/r7c view (raycast, first hits)
import { chromium } from 'playwright';
const BASE = process.env.URL || 'http://127.0.0.1:5261/';
const VIEWS = { b: { p: [0, .55, 7.5], t: [0, 7.2, -60], fov: 60 }, s: { p: [-2, .75, 6], t: [-2, .05, -5], fov: 60 }, c: { p: [-6, 13, 26], t: [2, 22, -70], fov: 62 }, d: { p: [-152, 5.2, 10], t: [-132, 4.5, -22], fov: 62 } };
const [, , v, ...pts] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); await p.addInitScript(() => { let s = 12345; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
await p.goto(BASE + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open && RJ.G?.world, null, { timeout: 120000 }); await p.waitForTimeout(5000);
const out = await p.evaluate(async ([V, pts]) => { const o = RJ.open; document.querySelector('#sheet [data-act="start"]')?.click(); await new Promise(r => setTimeout(r, 400)); o.walker.cancelWay(); o.walker.teleport(0, 18);
  const w = RJ.G.world, c = w.camera, T = RJ.open.world.THREE; w.tick.push(() => { c.position.set(...V.p); c.lookAt(...V.t); c.fov = V.fov; c.updateProjectionMatrix(); }); await new Promise(r => setTimeout(r, 800));
  const rc = new T.Raycaster(); return pts.map(([x, y]) => { rc.setFromCamera(new T.Vector2(x / 1366 * 2 - 1, -(y / 768) * 2 + 1), c); const h = rc.intersectObjects(w.scene.children, true).filter(i => i.object.visible).slice(0, 3);
    return [x, y, h.map(i => { let n = i.object, ch = []; while (n && n !== w.scene) { ch.push((n.name || n.type) + (n.geometry ? ':' + n.geometry.type : '')); n = n.parent; } const m = [].concat(i.object.material)[0]; return { d: +i.distance.toFixed(2), p: i.point.toArray().map(v => +v.toFixed(2)), ch: ch.join(' < '), col: m?.color?.getHexString(), map: m?.map?.image?.src?.slice(-40) }; })]; }); }, [VIEWS[v], pts.map(s => s.split(',').map(Number))]);
console.log(JSON.stringify(out, null, 1)); await b.close();
