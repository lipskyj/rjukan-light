// node tools/open-prof.mjs [w h] → what the open valley adds to a frame, measured in a way the shared GPU cannot blur:
// the milliseconds of script each per-frame function takes (the world's own and the open mode's), and the draw calls and triangles.
// SPOT=x,z,heading picks where Ingrid stands (default: the town).
import { chromium } from 'playwright';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), BASE = process.env.URL || 'http://127.0.0.1:5190/';
const mobile = !!process.env.MOBILE;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile }), p = await ctx.newPage();
await p.goto(BASE + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open, null, { timeout: 60000 }); await p.waitForTimeout(6000);
for (const spot of (process.env.SPOT ? [process.env.SPOT.split(',').map(Number)] : [[-3.2, -3.8, 1.0], [10, -45, Math.PI], [0, 110, 0]])) {
  const out = await p.evaluate(async s => {
    const o = RJ.open, w = RJ.G.world; o.walker.teleport(s[0], s[1]); o.walker.st.heading = o.walker.st.yaw = s[2];
    const bl = o.blips.find(b => b.id === 'square'); o.goPlace('ridge');                               // walking, with a route on the radar: the costly case
    await new Promise(r => setTimeout(r, 600));
    const orig = w.tick.slice(), T = orig.map(() => 0); let frames = 0;
    orig.forEach((f, i) => { w.tick[i] = (dt, t) => { const t0 = performance.now(); f(dt, t); T[i] += performance.now() - t0; if (i === 0) frames++; }; });
    const r0 = w.renderer.render.bind(w.renderer); let rT = 0; w.renderer.render = (...a) => { const t0 = performance.now(); r0(...a); rT += performance.now() - t0; };
    await new Promise(r => setTimeout(r, 4000));
    orig.forEach((f, i) => { w.tick[i] = f; }); w.renderer.render = r0; o.walker.cancelWay();
    const rows = orig.map((f, i) => ({ i, ms: T[i] / frames, src: String(f).replace(/\s+/g, ' ').slice(0, 60) })).filter(x => x.ms > .01).sort((a, b) => b.ms - a.ms);
    return { frames, fps: frames / 4, renderMs: rT / frames, rows, calls: w.renderer.info.render.calls, tris: w.renderer.info.render.triangles, quality: w.quality || 0, low: w.low };
  }, spot);
  console.log(`spot ${spot.join(',')}: ${out.frames} frames (${out.fps.toFixed(0)} fps) · three.js render call ${out.renderMs.toFixed(2)} ms/frame (script side) · draw calls ${out.calls} · triangles ${out.tris} · quality step ${out.quality} · low ${out.low}`);
  for (const r of out.rows.slice(0, 8)) console.log(`   ${r.ms.toFixed(3)} ms/frame  [${r.i}] ${r.src}`);
}
await b.close();
