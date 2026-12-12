// node tools/r7-shots.mjs <tag> [w h]  -> qa/r7/<view>-<tag>.png : the round-7 look views B (square), C (mirrors), D (power plant)
// in the open valley, with a fixed free camera and the same sun as tools/fps-open.mjs. Headless, muted, canvas only (no UI).
// VIEWS=b,c,d picks views. WIRE=1 adds a wireframe-ish low-angle view (e) for the critic.
import { chromium } from 'playwright';
const tag = process.argv[2] || 'now', W = +(process.argv[3] || 1366), Hh = +(process.argv[4] || 768);
const BASE = process.env.URL || 'http://127.0.0.1:5193/';
const VIEWS = {
  b: { p: [0, .55, 7.5], t: [0, 7.2, -60], fov: 60 },          // standing in the square, looking north to the sunlit wall and the mirrors
  c: { p: [-6, 13, 26], t: [2, 22, -70], fov: 62 },             // above the town, the north wall with the mirrors, Vemork far left, the cable right
  d: { p: [-152, 5.2, 10], t: [-132, 4.5, -22], fov: 62 },      // over the roofs towards the Vemork hall and its penstocks
  f: { p: [2.2, .45, -1.2], t: [4.3, .2, -6.6], fov: 60 },        // eye level at the cafe front: snow, tracks, window light
  e: { p: [3, 41, -64], t: [0, 44.5, -78], fov: 55 },            // close to the mirrors on their ledge
};
const pick = (process.env.VIEWS || 'b,c,d').split(',');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1 });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('ERR ' + m.text()); });
await p.goto(BASE + '?open=1&fresh=1&intro=0', { timeout: 120000 }); await p.waitForFunction(() => window.RJ?.open && RJ.G?.world, null, { timeout: 120000 });
await p.waitForTimeout(6000);
await p.evaluate(async () => { const o = RJ.open; document.querySelector('#sheet [data-act="start"]')?.click(); await new Promise(r => setTimeout(r, 400)); o.walker.cancelWay(); o.walker.teleport(0, 18); RJ.G.world.setSun(335, 12); });
if (process.env.EVAL) console.log('eval:', await p.evaluate(process.env.EVAL));
await p.addStyleTag({ content: '*{visibility:hidden!important} #gl{visibility:visible!important}' });
for (const v of pick) {
  const V = VIEWS[v];
  const info = await p.evaluate(async V => {
    const w = RJ.G.world, c = w.camera, T = window.LOOKR7 ||= {}; T.V = V;
    if (!T.f) { T.f = () => { const V = T.V; if (!V) return; for (const m of Object.values(RJ.open.markers?.all || {})) m.g.visible = false; c.position.set(...V.p); c.lookAt(...V.t); if (c.fov !== V.fov) { c.fov = V.fov; c.updateProjectionMatrix(); } }; w.tick.push(T.f); }
    await new Promise(r => setTimeout(r, 1500));
    return { calls: w.renderer.info.render.calls, tris: w.renderer.info.render.triangles };
  }, V);
  await p.locator('canvas').first().screenshot({ path: `qa/r7/${v}-${tag}.png` });
  console.log(v, JSON.stringify(info));
}
console.log(errs.join('\n') || 'no errors'); await b.close();
