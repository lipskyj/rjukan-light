// node tools/moments.mjs <outdir> → the game's own moments in the look page (part 1 dusk, part 2 ride, part-4 flag under blue and red light)
import { chromium } from 'playwright'; import fs from 'node:fs';
const OUT = process.argv[2], URL = process.env.URL; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await p.goto(URL); await p.waitForTimeout(5000);
const M = {
  'm1-dusk': 'world.alive(0); world.setSun(335, 14); world.setMoon(-45, 42); world.setLamp(true); world.showMirrors(false); cam.look(0, 1.2, Math.PI, .12, { dur: 0, fov: 60 })',
  'm2-ride': 'world.alive(2); world.setSun(335, 12); world.setCabin(.45); { const c = world.camera, q = world.cableCurve.getPoint(.45); cam.mode = "free"; c.position.copy(q).add(new THREE.Vector3(3.2, .2, 2.4)); c.lookAt(q.clone().add(new THREE.Vector3(-.4, -.4, 0))); }',
  'm4-blue': 'world.alive(3); world.setSun(335, 17); world.hemi.intensity = .1; world.mirrors.forEach(M => { M.on = false; world.updateMirror(M); }); world.fest.visible = true; world.setLamp(false); world.setStage(0x2a5cff); cam.look(-.6, -2.4, Math.PI, -.08, { dur: 0, fov: 55 })',
  'm4-red': 'world.setStage(0xff2a2a)',
  'm4-white': 'world.setStage(0xffffff)',
};
for (const [n, js] of Object.entries(M)) { await p.evaluate(js => { const { world, cam, THREE } = window.LOOK; eval(js); }, js); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/${n}.png` }); }
await b.close();
