// node tools/fps-open.mjs [w h] → frames per second, the open valley (?open=1) against the linear game drawing the SAME views
// (same camera, same sun, same town state), alternating, one page open at a time; prints medians. Headless Chrome on the GPU, muted.
// MOBILE=1 = a touch phone-size context, where the game picks its low tier by itself. LIVE=<url> adds the live site as a third column.
// Other chats' headless browsers share the GPU, so single readings are noisy: trust the medians and the ratio.
import { chromium } from 'playwright';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), BASE = process.env.URL || 'http://127.0.0.1:5190/', ROUNDS = +(process.env.ROUNDS || 3);
const mobile = !!process.env.MOBILE;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctxOpt = { viewport: { width: W, height: Hh }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile };
const SPOTS = { town: [-3.2, -3.8, 1.0], valley: [10, -45, Math.PI], ridge: [0, 110, 0] };   // x, z, heading (= camera yaw)
// TOOL=mirror|torch (round 5 slice 3): in the open valley the tool is held, and the mouse sweeps over the view while counting (on every
// site, so the comparison is fair); a build without free tools (an older snapshot at URL) just runs with the mouse moving
const TOOL = process.env.TOOL || '';
const sweep = async p => { if (!TOOL) return; for (let i = 0; i < 40; i++) { await p.mouse.move(W * (.3 + .4 * ((i % 10) / 10)), Hh * (.45 + .1 * Math.sin(i))); await p.waitForTimeout(60); } };
const count = p => p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 2500 ? requestAnimationFrame(f) : r(n / (performance.now() - t0) * 1000); }; requestAnimationFrame(f); }));
const R = {}, cams = {}, info = {};
const SITES = { open: BASE + '?open=1&fresh=1&intro=0', linear: BASE, ...(process.env.LIVE ? { live: process.env.LIVE } : {}) };
for (let k = 0; k < ROUNDS; k++) for (const name of Object.keys(SITES)) {
  const ctx = await b.newContext(ctxOpt), p = await ctx.newPage(); await p.goto(SITES[name]); await p.waitForFunction(() => window.RJ?.G?.world, null, { timeout: 60000 });
  await p.waitForTimeout(9000);                                                             // the automatic quality step settles first
  if (name !== 'open') await p.evaluate(() => { const w = RJ.G.world, c = RJ.G.cam; c.stop(); c.mode = 'free'; w.setSun(335, 12); w.setLamp(true); w.showMirrors(true); w.alive(2); document.querySelector('#cover').hidden = true; });
  for (const [v, s] of Object.entries(SPOTS)) {
    if (name === 'open') { cams[v] = await p.evaluate(async s => { const o = RJ.open; document.querySelector('#sheet [data-act="start"]')?.click(); await new Promise(r => setTimeout(r, 400)); o.walker.cancelWay(); RJ.G.world.setSun(335, 12);   /* the day loop (2026-11-23): its mission card closed, the same sun as the linear views */ o.walker.teleport(s[0], s[1]); o.walker.st.heading = o.walker.st.yaw = s[2]; await new Promise(r => setTimeout(r, 900)); const c = RJ.G.world.camera; return { p: c.position.toArray(), q: c.quaternion.toArray(), fov: c.fov, near: c.near }; }, s); }
    else if (cams[v]) await p.evaluate(async cm => { const c = RJ.G.world.camera, C = RJ.G.cam; C.mode = 'free'; C.fov = cm.fov; c.position.fromArray(cm.p); c.quaternion.fromArray(cm.q); c.fov = cm.fov; c.near = cm.near; c.updateProjectionMatrix(); await new Promise(r => setTimeout(r, 900)); }, cams[v]);
    if (name === 'open' && TOOL) info.tool = await p.evaluate(k => { const d = RJ.open.day; if (!d.tools) return 'none (no free tools in this build)'; d.S.bag = ['mirror', 'torch']; d.S.loc.mirror = d.S.loc.torch = 'bag'; if (d.tools.held !== k) d.tools.put(k); return d.tools.held; }, TOOL);
    ((R[name] ||= {})[v] ||= []).push((await Promise.all([count(p), sweep(p)]))[0]);
  }
  info[name] = await p.evaluate(() => ({ low: RJ.G.world.low, quality: RJ.G.world.quality || 0, dpr: RJ.G.world.renderer.getPixelRatio(), calls: RJ.G.world.renderer.info.render.calls, tris: RJ.G.world.renderer.info.render.triangles }));
  await ctx.close();
}
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
if (TOOL) console.log('tool held in the open valley:', info.tool);
for (const name of Object.keys(SITES)) console.log(name.padEnd(7), `${W}x${Hh}${mobile ? ' touch' : ''}`, Object.entries(R[name]).map(([v, a]) => `${v} ${med(a).toFixed(0)}`).join(' · '), ' (all:', Object.values(R[name]).flat().map(x => x.toFixed(0)).join(' '), ')', JSON.stringify(info[name]));
for (const v of Object.keys(SPOTS)) console.log(`open / linear, ${v}: ${(med(R.open[v]) / med(R.linear[v]) * 100).toFixed(0)}%`);
await b.close();
