// close-up screenshots of the four close-up objects: node tools/obj-shots.mjs <tag>
import { chromium } from 'playwright';
const tag = process.argv[2] || 'before';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('' + (process.env.BASE || 'http://127.0.0.1:5199/Rjukan/') + '#p1'); await p.waitForTimeout(5000);
const setup = async (fn) => { await p.evaluate(`window.THREE = window.THREE || RJ.THREE`).catch(() => {}); await p.evaluate(fn); await p.waitForTimeout(1600); };
const hide = `document.querySelectorAll('#dock,#task,#sheet,#ask,#tools,#pins,#bar,#fiction').forEach(e => e.hidden = true);`;
const views = {
  cabin: `const W = RJ.G.world, c = RJ.G.cam; c.stop(); c.mode = 'free'; W.setSun(335, 12); const q = W.setCabin(.78); W.camera.position.set(q.x + 2.6, q.y + .1, q.z + 1.6); W.camera.lookAt(q.x, q.y - .45, q.z);`,
  mirrors: `const W = RJ.G.world, c = RJ.G.cam; c.stop(); c.mode = 'free'; W.setSun(335, 12.5); W.showMirrors(true); const sq = W.mirrors[0].pos.clone().set(0, .05, 0); for (const M of W.mirrors) { M.on = true; W.aimAt(M, sq); W.updateMirror(M); } for (const M of W.mirrors) M.glint.material.opacity = 0; const m = W.mirrors[2].pos; W.camera.position.set(m.x + 2.6, m.y + .5, m.z + 2.2); W.camera.lookAt(m.x - 1.6, m.y - .3, m.z);`,
  crystal: `const W = RJ.G.world, c = RJ.G.cam; c.stop(); c.mode = 'free'; W.setSun(335, 12.5); for (const M of W.mirrors) { M.on = false; W.updateMirror(M); } W.showMirrors(false); W.prism.visible = false; const V = W.camera.position.constructor; W.showMirrors(true); const sq = new V(0, .05, -1); for (const M of W.mirrors) { M.on = M.i === 1; W.aimAt(M, sq); W.updateMirror(M); } const M = W.mirrors[1]; const at = M.hit.clone().addScaledVector(M.r, -1.3); W.prism.visible = true; W.prism.position.copy(at); W.prism.rotation.y = .9; const sd = new V().crossVectors(M.r, new V(0, 1, 0)).normalize(); W.camera.position.copy(at).addScaledVector(sd, 2.6).add(new V(0, .5, 0)).addScaledVector(M.r, -1.2); W.camera.lookAt(at);`,
  lamp: `const W = RJ.G.world, c = RJ.G.cam; c.stop(); c.mode = 'free'; W.setSun(335, 17); W.hemi.intensity = .25; for (const M of W.mirrors) { M.on = false; W.updateMirror(M); } W.showMirrors(false); W.prism.visible = false; W.setLamp(true); W.camera.position.set(3.9, .32, -2.3); W.camera.lookAt(3.2, .33, -3.4);`,
};
for (const [k, js] of Object.entries(views).filter(([k]) => !process.env.ONLY || k === process.env.ONLY)) { await setup(new Function(js + hide)); await p.screenshot({ path: `qa-out/obj_${tag}_${k}.png` }); }
await b.close();
