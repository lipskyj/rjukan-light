// node tools/open-ab.mjs [w h] → which piece of the open valley costs frames: the same page, pieces switched off in turn, several rounds, medians.
import { chromium } from 'playwright';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), BASE = process.env.URL || 'http://127.0.0.1:5190/', ROUNDS = +(process.env.ROUNDS || 4);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: W, height: Hh } });
await p.goto(BASE + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open, null, { timeout: 60000 }); await p.waitForTimeout(9000);
const count = () => p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(n / (performance.now() - t0) * 1000); }; requestAnimationFrame(f); }));
const reset = () => { const o = RJ.open, h = document.querySelector('#open'); h.style.display = ''; for (const e of h.children) e.style.display = ''; for (const m of Object.values(o.markers.all)) m.g.visible = true; o.walker.root.visible = true; RJ.G.world.folk.forEach(f => { if (f.userData.k < 4) f.visible = true; }); };
const CASES = {
  'all on': () => {},
  'HUD hidden': () => { document.querySelector('#open').style.display = 'none'; },
  'radar hidden': () => { document.querySelector('#oRadar').style.display = 'none'; },
  'clock hidden': () => { document.querySelector('#oClock').style.display = 'none'; },
  'markers hidden': () => { for (const m of Object.values(RJ.open.markers.all)) m.g.visible = false; },
  'Ingrid hidden': () => { RJ.open.walker.root.visible = false; },
  'everything of the open mode hidden': () => { document.querySelector('#open').style.display = 'none'; for (const m of Object.values(RJ.open.markers.all)) m.g.visible = false; RJ.open.walker.root.visible = false; },
};
const R = {};
for (let k = 0; k < ROUNDS; k++) for (const [name, f] of Object.entries(CASES)) { await p.evaluate(reset); await p.evaluate(f); await p.waitForTimeout(350); (R[name] ||= []).push(await count()); }
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
for (const [name, a] of Object.entries(R)) console.log(name.padEnd(36), med(a).toFixed(0), ' (', a.map(x => x.toFixed(0)).join(' '), ')');
await b.close();
