// node tools/ab-street.mjs → the painted street test (2026-12-02, brief painted-street-brief_2026-12-02.md): the same four views of the
// street north of the square, built new (six colour-block houses, library props painted flat) and as it is today (picture houses), each
// in painted realism (look 3, palette snap .6) and photoreal (look 0), from ONE page (street.html: N swaps the street). Ingrid in every view.
// fps for each of the 16 frames (median of RUNS, alternating), console errors, a walk-the-street check, and blind sets of four per view
// (letters shuffled per view; key.json says which is which). Headless Chrome on the GPU, muted. URL=http://127.0.0.1:5627/street.html
import { chromium } from 'playwright'; import fs from 'node:fs';
const W = 1366, Hh = 768, OUT = process.env.OUT || 'look/ab-street', URL = process.env.URL || 'http://127.0.0.1:5627/street.html', RUNS = +(process.env.RUNS || 3);
for (const d of ['raw', 'blind']) fs.mkdirSync(`${OUT}/${d}`, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: Hh } }); const errs = [];
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
await p.goto(URL + '?shot=1'); await p.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 30000 }); await p.waitForTimeout(4000);
// each view: the hour, where Ingrid stands (or walks: walk = the walker's own camera behind her), and the camera
const VIEWS = {
  'street-dusk': { en: 'The street from the square at dusk, eye height', js: `world.setSun(335, 14); her(xm - 1.0, zf + 1.3, Math.PI * .8); at([xm, H(xm, zf + 2.5) + .16, zf + 2.5], [xm, H(xm, zf) + .3, zf], 60)` },
  'along-dusk': { en: 'Along the street at dusk, over the shoulder of Ingrid at her height (where the game camera rides)', js: `world.setSun(335, 14); her(xs[1] - .2, zf + .95, Math.PI / 2); at([xs[1] - 1.05, H(xs[1] - 1.05, zf + 1.35) + .26, zf + 1.35], [xs[4], H(xs[4], zf) + .2, zf + .25], 58)` },
  'door-dusk': { en: 'Ingrid at a front door, close, at dusk', js: `world.setSun(335, 14); const x = xs[2] + .17; her(x, zf + .28, Math.PI); at([xs[2] - .15, H(xs[2], zf + 1.15) + .19, zf + 1.15], [xs[2] + .05, H(xs[2], zf) + .24, zf], 52)` },
  'street-noon': { en: 'The street at noon, from above the square (the town in the ridge shadow)', js: `world.setSun(335, 12.5); her(xm + .7, zf + .9, -Math.PI / 2); at([xs[5] + 2.4, H(xs[5] + 2.4, zf + 3.2) + .8, zf + 3.2], [xm - .5, H(xm, zf) + .22, zf - .3], 50)` },
};
const SETUP = `const { world, walker, at: at0, H, THREE, xs, zf } = window.ST, xm = (xs[0] + xs[5]) / 2;
  const at = (...a) => at0(...a);
  const her = (x, z, hd) => { walker.cancelWay(); walker.st.hold = true; walker.P.x = x; walker.P.z = z; walker.st.heading = hd; walker.st.walking = false; };
  const walk = async (x0, z, x1) => { walker.cancelWay(); walker.P.x = x0; walker.P.z = z; walker.st.heading = walker.st.yaw = Math.PI / 2; walker.st.pitch = .3; walker.st.hold = false; walker.goTo(x1, z, { r: .3, id: 'end' }); await new Promise(r => setTimeout(r, 2600)); };`;
const fpsJs = `(async () => { await new Promise(r => setTimeout(r, 500)); let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return n / 2; })()`;
const COMBOS = [['new', 'painted', 3], ['new', 'photoreal', 0], ['old', 'painted', 3], ['old', 'photoreal', 0]];
const fps = {}, key = {}, L = ['A', 'B', 'C', 'D'];
for (const [v, V] of Object.entries(VIEWS)) {
  const runs = {};
  for (let k = 0; k < RUNS; k++) for (const [street, look, lk] of COMBOS) {
    const id = `${street}-${look}`;
    // walk view: the shot is taken mid-walk (the camera follows her), then fps is measured while she keeps walking
    await p.evaluate(async ([SETUP, js, street, lk]) => { await eval(`(async () => { ${SETUP} window.ST.setStreet('${street}'); world.setAD({ look: ${lk}, snap: .6 }); ${js}; })()`); }, [SETUP, V.js, street, lk]);
    if (k === 0) await p.screenshot({ path: `${OUT}/raw/${v}-${id}.png` });
    const f = await p.evaluate(fpsJs); (runs[id] ||= []).push(f);
  }
  fps[v] = Object.fromEntries(Object.entries(runs).map(([id, s]) => { s.sort((a, b) => a - b); return [id, { median: Math.round(s[s.length >> 1]), all: s.map(Math.round) }]; }));
  const order = COMBOS.map(c => `${c[0]}-${c[1]}`).sort(() => Math.random() - .5); key[v] = {};
  order.forEach((id, i) => { key[v][L[i]] = id; fs.copyFileSync(`${OUT}/raw/${v}-${id}.png`, `${OUT}/blind/${v}-${L[i]}.png`); });
  console.log(v, JSON.stringify(fps[v]));
}
// Ingrid walks the whole street by herself (new street, painted): she must arrive past the last house
const walked = await p.evaluate(async () => { const { walker, xs, zf, setStreet, world } = window.ST; setStreet('new'); world.setAD({ look: 3, snap: .6 }); delete document.body.dataset.walked; walker.P.x = xs[0] - 1.6; walker.P.z = zf + .85; walker.st.hold = false; walker.goTo(xs[5] + 1.6, zf + .85, { r: .3, id: 'end' }); const t0 = performance.now();
  while (!document.body.dataset.walked && performance.now() - t0 < 25000) await new Promise(r => setTimeout(r, 200)); return { arrived: !!document.body.dataset.walked, seconds: +((performance.now() - t0) / 1000).toFixed(1), at: [+walker.P.x.toFixed(2), +walker.P.z.toFixed(2)], hops: walker.st.hops || 0 }; });
const favicon = await p.evaluate(async () => (await fetch('/favicon.ico')).status); // the one expected 404: the page has no favicon
// cost: the scene's own draw calls and triangles per street (look 0, the street-dusk camera), read inside a rAF right after a frame (renderer.info autoResets each frame; the painted pass's full-screen quad is not counted)
const cost = {};
for (const street of ['new', 'old']) {
  await p.evaluate(async ([SETUP, js, street]) => { await eval(`(async () => { ${SETUP} window.ST.setStreet('${street}'); world.setAD({ look: 0, snap: .6 }); ${js}; })()`); }, [SETUP, VIEWS['street-dusk'].js, street]);
  cost[street] = await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const i = window.ST.world.renderer.info; r({ calls: i.render.calls, tris: i.render.triangles }); }))));
}
const info = await p.evaluate(() => { const w = window.ST.world, g = w.renderer.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); let tris = 0, meshes = 0; window.ST.houses.forEach(h => h.traverse(o => { if (o.isMesh) { meshes++; tris += o.geometry.attributes.position.count / 3; } })); return { gpu: g.getParameter(d.UNMASKED_RENDERER_WEBGL), streetHouses: { meshes, tris: Math.round(tris) } }; });
const out = { size: `${W}x${Hh}`, when: new Date().toISOString(), ...info, cost, fps, walked, favicon, errors: errs };
fs.writeFileSync(`${OUT}/fps.json`, JSON.stringify(out, null, 1)); fs.writeFileSync(`${OUT}/key.json`, JSON.stringify({ key, views: Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, v.en])) }, null, 1));
console.log(JSON.stringify({ walked, favicon, errors: errs, cost, streetHouses: info.streetHouses }, null, 1)); await b.close();
