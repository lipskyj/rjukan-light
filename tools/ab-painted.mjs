// node tools/ab-painted.mjs [w h] → the painted-realism look test (2026-12-01): the same four views of the valley in both looks from ONE page
// (same camera, same moment), fps for each look in each view, and blind pairs (A/B shuffled per view; key.json says which is which).
// Headless Chrome on the GPU, muted. URL=http://127.0.0.1:5623/look.html  OUT=look/ab-painted
import { chromium } from 'playwright'; import fs from 'node:fs'; import path from 'node:path';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), OUT = process.env.OUT || 'look/ab-painted', URL = process.env.URL || 'http://127.0.0.1:5623/look.html';
const SHOTS = process.env.FPSONLY ? false : true; fs.mkdirSync(`${OUT}/raw`, { recursive: true }); fs.mkdirSync(`${OUT}/pairs`, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: Hh } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL); await p.waitForTimeout(7000);
const mir = on => `world.showMirrors(true); for (const [i, M] of world.mirrors.entries()) { M.on = ${on}; if (${on}) world.aimAt(M, new THREE.Vector3((i - 1) * .5, 0, (i - 1) * .3)); world.updateMirror(M); }`;
// the game's own moments on 1 December: 14:00 = dusk on the square (lamps, windows); noon = the north slope in sun, the square in the ridge's shadow
const VIEWS = {
  'square-dusk': { he: 'הכיכר בדמדומים (חלק 1)', en: 'The square at dusk, where the player stands (part 1)', js: `world.alive(4); world.fest.visible = false; ${mir(false)}; world.setSun(335, 14); at([0, H(0,0) + .17, 1.6], [0, H(0,0) + .95, -8], 62)` },
  'houses-dusk': { he: 'בתים ופנס מקרוב', en: 'A picture house and the lamp, close, at dusk', js: `world.alive(4); ${mir(false)}; world.setSun(335, 14); at([5.4, .32, -2.2], [8.6, .55, -4.9], 50)` },
  'valley-noon': { he: 'העמק בצהריים (חלק 2)', en: 'The valley at noon, the mirrors on (part 2)', js: `world.alive(4); ${mir(true)}; world.setSun(335, 12.5); at([200, 64.7, 88.4], [0, 22, 22], 48)` },
  'vemork-noon': { he: 'הגישה לתחנת הכוח', en: 'The approach to the Vemork plant, noon', js: `world.alive(4); ${mir(false)}; world.setSun(335, 12.5); { const y = H(-134, -12); at([-121, y + 4.5, 4], [-134, y + 1.6, -13], 50); }` },
};
const fpsJs = `(async () => { await new Promise(r => setTimeout(r, 400)); let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return n / 2; })()`;
const fps = {}, key = {}; const LOOKS = process.env.LOOKS ? Object.fromEntries(process.env.LOOKS.split(',').map(x => x.split(':')).map(([k, v]) => [k, +v])) : { photoreal: 0, painted: 1 }; const RUNS = +(process.env.RUNS || 3), PAIRS = Object.keys(LOOKS).length === 2;
const ONLY = process.env.VIEWS ? process.env.VIEWS.split(',') : null;
for (const [v, { js }] of Object.entries(VIEWS)) { if (ONLY && !ONLY.includes(v)) continue;
  fps[v] = {}; const runs = Object.fromEntries(Object.keys(LOOKS).map(k => [k, []]));
  for (let k = 0; k < RUNS; k++) for (const [name, look] of Object.entries(LOOKS)) { // alternate three times: the GPU is shared with other chats, trust the median
    const r = await p.evaluate(async ([js, look, fpsJs]) => { const { world, cam, THREE, H, at } = window.LOOK; eval(js); world.setAD({ look }); return eval(fpsJs); }, [js, look, fpsJs]);
    runs[name].push(r);
    if (SHOTS && k === 0) await p.screenshot({ path: `${OUT}/raw/${v}-${name}.png` });
  }
  for (const name in runs) { const s = runs[name].sort((a, b) => a - b); fps[v][name] = { median: +s[s.length >> 1].toFixed(0), all: s.map(x => +x.toFixed(0)) }; }
  if (SHOTS && PAIRS) { const flip = Math.random() < .5; key[v] = { A: flip ? 'painted' : 'photoreal', B: flip ? 'photoreal' : 'painted' }; for (const L of ['A', 'B']) fs.copyFileSync(`${OUT}/raw/${v}-${key[v][L]}.png`, `${OUT}/pairs/${v}-${L}.png`); }
}
const info = await p.evaluate(() => { const g = window.LOOK.world.renderer.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'), i = window.LOOK.world.renderer.info; return { gpu: g.getParameter(d.UNMASKED_RENDERER_WEBGL), calls: i.render.calls, tris: i.render.triangles }; });
const out = { size: `${W}x${Hh}`, when: new Date().toISOString(), gpu: info.gpu, calls: info.calls, tris: info.tris, fps, errors: errs };
fs.writeFileSync(`${OUT}/fps-${W}.json`, JSON.stringify(out, null, 1)); if (SHOTS) fs.writeFileSync(`${OUT}/key.json`, JSON.stringify({ key, views: Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, { he: v.he, en: v.en }])) }, null, 1));
console.log(JSON.stringify(out, null, 1)); await b.close();
