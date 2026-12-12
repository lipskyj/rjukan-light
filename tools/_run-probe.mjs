// one-off probe: where is the camera during the ride, and what does it see?
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto('http://127.0.0.1:5623/run.html?auto=1&ride=30'); await p.waitForTimeout(9000);
for (let i = 0; i < 40; i++) { await p.waitForTimeout(1000); if (await p.evaluate(() => window.RUN.phase) === 'ride') break; }
await p.waitForTimeout(2500);
console.log(await p.evaluate(() => { const { world, THREE } = window.RUN; const c = world.camera, cab = world.cabin; const dir = new THREE.Vector3(); c.getWorldDirection(dir);
  const g = cab.children[cab.children.length - 1], shell = g.children[0]; shell.updateWorldMatrix(true, false); const box = new THREE.Box3().setFromObject(shell); const ray = new THREE.Raycaster(c.position.clone(), dir, .001, 50); const hits = ray.intersectObjects(cab.children.filter(o => !o.isSprite), true).slice(0, 4).map(h => ({ d: +h.distance.toFixed(3), geo: h.object.geometry?.type, side: [].concat(h.object.material)[0]?.side, parentIsQA: h.object.parent === g })); const inside = box.containsPoint(c.position), boxMin = box.min.toArray().map(v => +v.toFixed(2)), boxMax = box.max.toArray().map(v => +v.toFixed(2)), gKids = g.children.length, gWorldY = g.getWorldPosition(new THREE.Vector3()).y.toFixed(2);
  return JSON.stringify({ phase: window.RUN.phase, cam: c.position.toArray().map(v => +v.toFixed(2)), cab: cab.position.toArray().map(v => +v.toFixed(2)), cabinT: world.cabinT, floorY: world.qaCabinFloorY(), dir: dir.toArray().map(v => +v.toFixed(2)), near: c.near, fov: c.fov, hits, inside, boxMin, boxMax, gKids, gWorldY, children: cab.children.length }, null, 1); }));
await p.screenshot({ path: 'look/run-qa/shots/probe-ride.png' }); await b.close();
