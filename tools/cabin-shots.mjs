// node tools/cabin-shots.mjs → the cable-car scenario (look.html?cabin=1) in photoreal and painted realism. Headless, GPU, muted.
import { chromium } from 'playwright'; import fs from 'node:fs';
const OUT = process.env.OUT || 'look/cabin-qa', URL = process.env.URL || 'http://127.0.0.1:5623/look.html?cabin=1&ih=.28', W = 1366, Hh = 768;
fs.mkdirSync(`${OUT}/raw`, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: Hh } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL); await p.waitForTimeout(8000);
const dusk = 'world.alive(4); world.fest.visible = false; world.showMirrors(true); for (const M of world.mirrors) { M.on = false; world.updateMirror(M); } world.setSun(335, 14);';
const noon = 'world.alive(4); world.showMirrors(true); for (const [i, M] of world.mirrors.entries()) { M.on = true; world.aimAt(M, new THREE.Vector3((i - 1) * .5, 0, (i - 1) * .3)); world.updateMirror(M); } world.setSun(335, 12.5);';
const SHOTS = {
  '1-approach': `${dusk} world.setCabin(0); const g = world.gA, y0 = H(40.6, -21); world.qaIngrid('side', 40.6, y0, -21.5, Math.PI / 2); at([41.2, g.y + .9, -30.5], [40.2, g.y - .7, -21], 52)`,
  '2-door': `${dusk} world.setCabin(0); const fy = world.qaCabinFloorY(); world.qaIngrid('side', 40.5, fy, -24.05, Math.PI / 2); at([41.05, fy + .16, -23.75], [40.1, fy + .18, -24.1], 70)`,
  '3-inside': `${dusk} world.setCabin(.15); const c = world.cabin.position, fy = world.qaCabinFloorY(); world.qaIngrid('side', 0, -99, 0); at([c.x + .18, fy + .2, c.z + .32], [c.x - .12, fy + .22, c.z - .38], 75)`,
  '4-window-dusk': `${dusk} world.setCabin(.15); const c = world.cabin.position, fy = world.qaCabinFloorY(); world.qaIngrid('side', 0, -99, 0); at([c.x, fy + .3, c.z + .18], [c.x - .35, fy - .45, c.z + 2.4], 62)`,
  '5-window-noon': `${noon} world.setCabin(.15); const c = world.cabin.position, fy = world.qaCabinFloorY(); world.qaIngrid('side', 0, -99, 0); at([c.x, fy + .3, c.z + .18], [c.x - .35, fy - .45, c.z + 2.4], 62)`,
};
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const [n, js] of Object.entries(SHOTS)) { if (ONLY && !ONLY.includes(n)) continue; for (const [name, look] of [['photoreal', 0], ['painted', 3]]) {
  await p.evaluate(([js, look]) => { const { world, cam, THREE, H, at } = window.LOOK; eval(js); world.setAD({ look }); }, [js, look]); await p.waitForTimeout(1200);
  await p.screenshot({ path: `${OUT}/raw/${n}-${name}.png` });
} }
console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
