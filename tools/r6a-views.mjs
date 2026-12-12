// Round 6A (look only): the same views on two builds, for old-against-new pictures. Headless, muted, UI hidden (the world only).
// URL=http://127.0.0.1:5231/ TAG=new OUT=qa/r6a VIEWS=sq-lit3,town-1200 node tools/r6a-views.mjs [w h]
// Each view: the day's state (dev.set), then a walker camera (x, z, yaw, pitch) or an orbit (target, r, yaw, pitch, fov).
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), BASE = process.env.URL || 'http://127.0.0.1:5231/', TAG = process.env.TAG || 'new', OUT = process.env.OUT || 'qa/r6a';
const UI = !!process.env.UI;   // UI=1 keeps the interface on the pictures
mkdirSync(OUT, { recursive: true });
const OFFM = { shown: false, motor: false, clean: true, frost: false, at: null };
// [state, camera, extra]
const VIEWS = {
  'sq-lit3': [{ S: { t: 750, won: true } }, { w: [0, 5.2, Math.PI, .22] }],
  'sq-lit3b': [{ S: { t: 750, won: true } }, { w: [-3.5, 3.2, 2.3, .3] }],
  'sq-lit1': [{ S: { t: 720, won: false }, m: { ...OFFM, motor: true } }, { w: [1.2, 4.6, Math.PI + .2, .22] }],
  'sq-lit3-high': [{ S: { t: 750, won: true } }, { o: [[0, 0, 0], 16, Math.PI * .15, .55, 50] }],
  'pool-in': [{ S: { t: 750, won: true } }, { w: [0.4, -2.6, 0.25, .32] }],
  'pool-side': [{ S: { t: 750, won: true } }, { w: [-5.5, .4, 1.5, .25] }],
  'pool-close': [{ S: { t: 750, won: true } }, { w: [0.5, 0.2, 0.15, .42] }],
  'ring-side': [{ S: { t: 725, won: false }, m: { ...OFFM } }, { w: [6.2, 2.2, .75, .28] }],
  'ring-side2': [{ S: { t: 725, won: false }, m: { ...OFFM } }, { w: [-6, -2.5, -2.4, .28] }],
  'pool-10m': [{ S: { t: 750, won: true } }, { w: [0.3, 2.2, Math.PI, .3] }],
  'pool-40m': [{ S: { t: 750, won: true } }, { w: [0.3, 5.2, Math.PI, .22] }],
  'pool-80m': [{ S: { t: 750, won: true } }, { w: [0.3, 8.2, Math.PI, .18] }],
  'aim-lit': [{ S: { t: 750, won: true } }, { o: [[0, -5, -34], 104, Math.PI, 1.065, 52], aim: true }],
  'ridge-lit': [{ S: { t: 750, won: true } }, { o: [[0, 10, -30], 182, -.25, .37, 54] }],
  'aim': [{ S: { t: 750, won: false }, m: { ...OFFM } }, { o: [[0, -5, -34], 104, Math.PI, 1.065, 52], aim: true }],
  'town-0900': [{ S: { t: 545, won: false }, m: { ...OFFM } }, { w: [0, -11, 0, .2] }],
  'town-1200': [{ S: { t: 720, won: false }, m: { ...OFFM } }, { w: [0, -11, 0, .2] }],
  'town-1430': [{ S: { t: 870, won: false }, m: { ...OFFM } }, { w: [0, -11, 0, .2] }],
  'town-1500': [{ S: { t: 900, won: false }, m: { ...OFFM } }, { w: [0, -11, 0, .2] }],
  'square-1200': [{ S: { t: 720, won: false }, m: { ...OFFM } }, { w: [2, 6, Math.PI + .4, .2] }],
  'peaks': [{ S: { t: 720, won: false }, m: { ...OFFM } }, { o: [[0, 58, -100], 122, 0, -.49, 54] }],
  'cart': [{ S: { t: 725, won: false }, m: { ...OFFM } }, { w: [5.6, 1.6, -2.2, .35] }],
  'houses-e': [{ S: { t: 725, won: false }, m: { ...OFFM } }, { w: [9.5, -3, -1.2, .3] }],
  'snow-near': [{ S: { t: 725, won: false }, m: { ...OFFM } }, { w: [-2, 3, .8, .9] }],
  'station-look': [{ S: { t: 720, won: false }, m: { ...OFFM } }, { view: 'look' }],
  'station-near': [{ S: { t: 720, won: false }, m: { ...OFFM } }, { st: [9, .35, .25] }],
  'ledge-turn': [{ S: { t: 780, won: false }, m: { ...OFFM } }, { place: 'mirror', yaw: Math.PI / 2 + .3, pitch: .3 }],
  'ledge-e': [{ S: { t: 780, won: false }, m: { ...OFFM } }, { place: 'mirror', yaw: 1.2, pitch: .15 }],
  'ledge-w': [{ S: { t: 780, won: false }, m: { ...OFFM } }, { place: 'mirror', yaw: -1.4, pitch: .15 }],
  'ledge-down': [{ S: { t: 780, won: false }, m: { ...OFFM } }, { place: 'mirror', yaw: Math.PI + .1, pitch: .35 }],
  'torch': [{ S: { t: 660, won: false }, m: { ...OFFM } }, { place: 'home', yaw: Math.PI, pitch: .25 }, { tool: 'torch', mouse: [.56, .3] }],
  'hand': [{ S: { t: 590, won: false }, m: { ...OFFM } }, { place: 'ridge', yaw: 2.6, pitch: .45 }, { tool: 'mirror', mouse: [.42, .62] }],
};
const pick = (process.env.VIEWS || Object.keys(VIEWS).join(',')).split(',');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1 });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('ERR ' + m.text()); });
await p.goto(BASE + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day && window.RJ?.G?.world, null, { timeout: 60000 });
await p.waitForTimeout(6000);
await p.evaluate(async () => { document.querySelector('#sheet [data-act="start"]')?.click(); await new Promise(r => setTimeout(r, 500)); RJ.open.walker.cancelWay?.(); });
// the yellow place markers (round B's work) are hidden on both builds, so the pictures compare the world and the light
if (!process.env.MARKERS) await p.evaluate(() => { const f = () => { const a = RJ.open.markers?.all || {}; for (const k in a) a[k].g.visible = false; requestAnimationFrame(f); }; f(); });
if (!UI) await p.addStyleTag({ content: 'body > *:not(#gl){visibility:hidden !important} #open, #open *{visibility:hidden !important}' });
for (const id of pick) {
  const v = VIEWS[id]; if (!v) { console.log('no view', id); continue; }
  const [st, cm, ex = {}] = v;
  await p.evaluate(async ([st, cm, ex]) => {
    const o = RJ.open, d = o.day, w = o.walker, G = RJ.G, T = o.world.THREE;
    if (d.tools?.held) d.tools.put(null);
    G.cam.stop?.(); G.cam.mode = 'free'; w.st.hold = false;
    d.dev.set(st); await new Promise(r => setTimeout(r, 200)); d.dev.set(st);
    if (cm.w) { w.teleport(cm.w[0], cm.w[1]); w.st.heading = w.st.yaw = cm.w[2]; w.st.pitch = cm.w[3]; }
    if (cm.place) { const q = o.PLACES[cm.place]; w.teleport(q.x, q.z); w.st.heading = w.st.yaw = cm.yaw; w.st.pitch = cm.pitch; }
    if (cm.o) { const A = cm.aim && G.world.r8?.aimView; w.st.hold = true; G.cam.orbit(new T.Vector3(...(A ? A.t : cm.o[0])), cm.o[1], cm.o[2], cm.o[3], { dur: 0, fov: A ? A.fov : cm.o[4] }); }
    if (cm.view) { const q = o.PLACES.cable; w.teleport(q.x, q.z); await new Promise(r => setTimeout(r, 300)); w.st.hold = true; const VW = G.world.r8?.lookView || [[0, 0, 0], 130, 2.75, .57]; G.cam.orbit(new T.Vector3(...VW[0]), VW[1], VW[2], VW[3], { dur: 0, fov: 54 }); }
    if (cm.st) { const g = G.world.r7dStation || G.world.gB; const P = g.position || g; w.st.hold = true; G.cam.orbit(new T.Vector3(P.x, P.y + 1, P.z), cm.st[0], cm.st[1], cm.st[2], { dur: 0, fov: 50 }); }
    if (ex.tool) { d.S.bag = ['mirror', 'torch']; d.S.loc = { ...(d.S.loc || {}), mirror: 'bag', torch: 'bag' }; d.tools.put(ex.tool); }
  }, [st, cm, ex]);
  await p.waitForTimeout(1500);
  if (ex.mouse) { for (let i = 0; i < 6; i++) { await p.mouse.move(W * ex.mouse[0] + i * 3, Hh * ex.mouse[1]); await p.waitForTimeout(120); } await p.waitForTimeout(600); }
  await p.waitForTimeout(600);
  if (process.env.JS) console.log('js:', JSON.stringify(await p.evaluate(process.env.JS)));
  if (process.env.JS) await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${id}-${TAG}.png` });
  console.log('shot', id);
}
console.log(errs.slice(0, 8).join('\n') || 'no errors'); await b.close();
