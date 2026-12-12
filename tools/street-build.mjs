// node tools/street-build.mjs → the painted street build (2026-12-02, brief painted-street-build-brief_2026-12-02.md). No judging round:
// four stills of the new street (head-on, from the side, from above, walking past), the same four of today's street for reference, fps in
// every view (median of RUNS), the cost (draw calls and triangles, new vs today, same camera), a walk end to end, two collision probes
// (a house front and a fence), console errors. Headless Chrome on the GPU, muted, 1366x768. URL=http://127.0.0.1:5628/streetbuild.html
import { chromium } from 'playwright'; import fs from 'node:fs';
const W = 1366, Hh = 768, OUT = process.env.OUT || 'look/street-build', URL = process.env.URL || 'http://127.0.0.1:5628/streetbuild.html', RUNS = +(process.env.RUNS || 3);
fs.mkdirSync(`${OUT}/stills`, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: Hh } }); const errs = [];
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
await p.goto(URL + '?shot=1'); await p.waitForFunction(() => document.body.dataset.ready === '1' && window.ST.propsSolid, null, { timeout: 40000 }); await p.waitForTimeout(3000);
const VIEWS = {
  'head-on': { en: 'Head-on: the north side from across the street, Ingrid on the road', js: `her(13.05, ZC - .05, Math.PI * .9); at([13.5, .19, ZC + .6], [13.5, .3, ZN], 64)` },
  'side': { en: 'From the side: from a yard gap, the side walls, a side window, the fences and drifts', js: `her(15.45, ZN + .5, -Math.PI * .75); at([16.2, .3, ZN + .7], [13.2, .24, ZN - .65], 60)` },
  'above': { en: 'From above: both sides, roofs, chimneys and yards', js: `her(15.5, ZC, -Math.PI / 2); at([21.6, 2.4, ZC + 2.0], [14.2, 0, ZC - .1], 50)` },
  'walking': { en: 'Walking past: Ingrid walks east down the street, the game camera behind her', js: `await walk(9.0, ZC + .25, 19.4)` },
};
const SETUP = `const { world, walker, at: at0, H, THREE, ZC, ZN, ZS } = window.ST; world.setSun(335, 14);
  const at = (...a) => at0(...a);
  const her = (x, z, hd) => { walker.cancelWay(); walker.st.hold = true; walker.P.x = x; walker.P.z = z; walker.st.heading = hd; walker.st.walking = false; };
  const walk = async (x0, z, x1) => { walker.cancelWay(); walker.P.x = x0; walker.P.z = z; walker.st.heading = walker.st.yaw = Math.PI / 2; walker.st.pitch = .3; walker.st.hold = false; walker.goTo(x1, z, { r: .3, id: 'end' }); await new Promise(r => setTimeout(r, 3800)); };`;
const fpsJs = `(async () => { await new Promise(r => setTimeout(r, 500)); let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return n / 2; })()`;
const infoJs = `new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const i = window.ST.world.renderer.info; r({ calls: i.render.calls, tris: i.render.triangles }); })))`;
const go = (js, street, lk) => p.evaluate(async ([SETUP, js, street, lk]) => { await eval(`(async () => { ${SETUP} window.ST.setStreet('${street}'); world.setAD({ look: ${lk}, snap: window.ST.SNAP }); ${js}; })()`); }, [SETUP, js, street, lk]);
const fps = {}, cost = {};
for (const [v, V] of Object.entries(VIEWS)) {
  const runs = {};
  for (let k = 0; k < RUNS; k++) for (const street of ['new', 'old']) {
    await go(V.js, street, 3);
    if (k === 0) await p.screenshot({ path: `${OUT}/stills/${v}-${street}.png` });
    if (k === 0 && v !== 'walking') { await go(V.js, street, 0); (cost[v] ||= {})[street] = await p.evaluate(infoJs); await go(V.js, street, 3); }
    (runs[street] ||= []).push(await p.evaluate(fpsJs));
  }
  fps[v] = Object.fromEntries(Object.entries(runs).map(([id, s]) => { s.sort((a, b) => a - b); return [id, { median: Math.round(s[s.length >> 1]), all: s.map(Math.round) }]; }));
  console.log(v, JSON.stringify(fps[v]), JSON.stringify(cost[v] || {}));
}
// where the new street's draw calls go (head-on camera, photoreal pass off so only the scene counts)
const split = {};
for (const [k, js] of [['houses+fences only', `window.ST.props.visible = false; for (const s of window._puffs) s.visible = false;`], ['+ props', `window.ST.props.visible = true;`], ['+ smoke', `for (const s of window._puffs) s.visible = true;`]]) {
  if (k === 'houses+fences only') await go(VIEWS['head-on'].js, 'new', 0); await p.evaluate(js); split[k] = await p.evaluate(infoJs); }
split.puffs = await p.evaluate(() => window._puffs.length);
// photoreal (P) of the head-on view, new street, for the page
await go(VIEWS['head-on'].js, 'new', 0); await p.screenshot({ path: `${OUT}/stills/head-on-new-photoreal.png` });
// the same head-on view in the game's own grade (C), for the page
await go(VIEWS['head-on'].js, 'new', 3); await p.evaluate(() => window.ST.world.setAD({ snap: .6, sat: .68, shade: .28, lift: 1 })); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/stills/head-on-new-gamegrade.png` }); await p.evaluate(() => window.ST.world.setAD({ snap: window.ST.SNAP, ...window.ST.GRADE }));
// Ingrid walks the whole street by herself
const walked = await p.evaluate(async () => { const { walker, ZC, setStreet, world } = window.ST; setStreet('new'); world.setAD({ look: 3, snap: window.ST.SNAP }); delete document.body.dataset.walked; walker.cancelWay(); walker.P.x = 8.7; walker.P.z = ZC; walker.st.hold = false; walker.goTo(19.6, ZC, { r: .3, id: 'end' }); const t0 = performance.now();
  while (!document.body.dataset.walked && performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 200)); return { arrived: !!document.body.dataset.walked, seconds: +((performance.now() - t0) / 1000).toFixed(1), at: [+walker.P.x.toFixed(2), +walker.P.z.toFixed(2)] }; });
// collision probes: she walks north with W held for 3 s, at a house front (N2, no porch) and at a fence (between N1 and N2); she must stop at it
const probe = async (x, label) => { await p.evaluate(([x]) => { const { walker, ZC } = window.ST; walker.cancelWay(); walker.teleport(x, ZC); walker.st.hold = false; walker.st.yaw = walker.st.heading = Math.PI; }, [x]);
  await p.keyboard.down('KeyW'); await p.waitForTimeout(3000); await p.keyboard.up('KeyW');
  return { label, x, z: await p.evaluate(() => +window.ST.walker.P.z.toFixed(3)), stopAt: await p.evaluate(() => window.ST.ZN) }; };
const hits = [];
{ const l = await p.evaluate(() => window.ST.lots.filter(l => l.zFront === window.ST.ZN).sort((a, b) => a.x0 - b.x0).slice(0, 2).map(l => [l.x0, l.x1]));
  hits.push(await probe((l[1][0] + l[1][1]) / 2, 'house front N2')); hits.push(await probe((l[0][1] + l[1][0]) / 2, 'fence N1-N2')); }
const st = await p.evaluate(() => ({ ...window.ST.cost, gpu: (() => { const g = window.ST.world.renderer.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(d.UNMASKED_RENDERER_WEBGL); })(), props: window.ST.FILES, gone: window.ST.gone.length }));
const out = { size: `${W}x${Hh}`, when: new Date().toISOString(), street: st, cost, split, fps, walked, hits, errors: errs, views: Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, v.en])) };
fs.writeFileSync(`${OUT}/qa.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ walked, hits, errors: errs, street: st }, null, 1)); await b.close();
