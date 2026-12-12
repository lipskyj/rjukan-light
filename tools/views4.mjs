// node tools/views4.mjs <outdir> → the critic views of the Rjukan valley (+ clean angles for the photoreal targets). Headless Chrome, GPU, muted.
// URL=http://127.0.0.1:<port>/look.html  ONLY=1-overview,5-mirrors  W=1366 H=768
import { chromium } from 'playwright'; import fs from 'node:fs';
const OUT = process.argv[2] || 'qa-out/v4', URL = process.env.URL || 'http://127.0.0.1:5191/look.html', W = +(process.env.W || 1366), H = +(process.env.H || 768);
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL); await p.waitForTimeout(5000);
const wire = on => `{ const s = world.scene; if (world.ad) { if (${on}) { world.__ao = world.ad.ao; world.setAD({ ao: 0 }); } else if (world.__ao != null) world.setAD({ ao: world.__ao }); } if (${on}) { s.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0x00e0ff, wireframe: true }); s.background = new THREE.Color(0x05080f); world.sky.visible = world.sunSprite.visible = false; } else { s.overrideMaterial = null; s.background = null; world.sky.visible = true; world.sunSprite.visible = true; } }`;
// the game's own states: 1 December (day 335), noon = the square in the ridge's shadow, the north slope in sun; the town fully alive
const noon = 'world.alive(4); world.fest.visible = false; world.showMirrors(true); world.setSun(335, 12.5); for (const [i, M] of world.mirrors.entries()) { M.on = true; world.aimAt(M, new THREE.Vector3((i - 1) * .5, 0, (i - 1) * .3)); world.updateMirror(M); }';
const off = 'for (const M of world.mirrors) { M.on = false; world.updateMirror(M); }';
const sq = 'H(0,0)';
const views = {
  '1-overview': `${noon}; at([200,64.7,88.4],[0,22,22],48)`,             // the part-2 valley view
  '2-closeup': `${noon}; at([5.4,.32,-2.2],[8.6,.55,-4.9],50)`,             // a picture house and the lamp, 30 m away
  '3-low': `${noon}; at([-3.4,.07,4.2],[3.5,.45,-6],62)`,                   // eye on the snow: is anything floating?
  '4-wireframe': `${wire(true)}; at([200,64.7,88.4],[0,22,22],48)`,
  '5-mirrors': `${wire(false)}; ${noon}; at([40.5,43.2,43.1],[0,16,-34],50)`, // the part-3 view: three heliostats on the north wall
  '6-heliostat': `${noon}; { const y = H(0,-77.6); at([2.6,y+1.9,-73.9],[0,y+1.0,-77.6],50); }`,
  '7-vemork': `${noon}; ${off}; { const y = H(-134,-12); at([-121,y+4.5,4],[-134,y+1.6,-13],50); }`,
  // clean angles for the photoreal targets (not scored)
  'p-valley': `${noon}; ${off}; at([200,64.7,88.4],[0,22,22],48)`,
  'p-mirrors': `${noon}; ${off}; at([40.5,43.2,43.1],[0,16,-34],50)`,
  'p-vemork': `${noon}; ${off}; { const y = H(-134,-12); at([-121,y+4.5,4],[-134,y+1.6,-13],50); }`,
  'p-square': `${noon}; ${off}; at([0,${sq}+.17,1.6],[0,${sq}+.95,-8],62)`, // the part-1 standing view, by day
};
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const [n, js] of Object.entries(views)) { if (only && !only.includes(n)) continue; await p.evaluate(js => { const { world, cam, THREE, H, at } = window.LOOK; eval(js); }, js); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/${n}.png` }); }
console.log(await p.evaluate(() => { const g = window.LOOK.world.renderer.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); const i = window.LOOK.world.renderer.info; return [g.getParameter(d.UNMASKED_RENDERER_WEBGL), 'calls', i.render.calls, 'tris', i.render.triangles].join(' '); }));
console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
