// Round 6A: frames per second old against new, low tier (the game picks it on a touch device), 1366x768, capped by the display's
// vsync as the game runs. Views: town, valley, ridge, the square with the three mirrors' light on. Alternating builds, ROUNDS rounds.
// OLD=http://127.0.0.1:5234/ NEW=http://127.0.0.1:5231/ node tools/r6a-fps.mjs
import { chromium } from 'playwright';
const SITES = { old: process.env.OLD || 'http://127.0.0.1:5234/', new: process.env.NEW || 'http://127.0.0.1:5231/' }, ROUNDS = +(process.env.ROUNDS || 3);
const VIEWS = { town: [{ t: 720, won: false }, [-3.2, -3.8, 1.0, .3]], valley: [{ t: 720, won: false }, [10, -45, Math.PI, .3]], ridge: [{ t: 720, won: false }, [0, 110, 0, .3]], square: [{ t: 750, won: true }, [0.4, -2.6, .25, .32]] };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const R = {}, info = {};
for (let k = 0; k < ROUNDS; k++) for (const [name, url] of Object.entries(SITES)) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await ctx.newPage();
  await p.goto(url + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day && window.RJ?.G?.world, null, { timeout: 60000 }); await p.waitForTimeout(7000);
  await p.evaluate(async () => { document.querySelector('#sheet [data-act="start"]')?.click(); await new Promise(r => setTimeout(r, 400)); RJ.open.walker.cancelWay?.(); });
  for (const [v, [st, w]] of Object.entries(VIEWS)) {
    await p.evaluate(async ([st, w]) => { const o = RJ.open; o.day.dev.set({ S: st, m: { shown: false, motor: false, clean: true, frost: false } }); o.walker.teleport(w[0], w[1]); o.walker.st.heading = o.walker.st.yaw = w[2]; o.walker.st.pitch = w[3]; await new Promise(r => setTimeout(r, 1500)); }, [st, w]);
    const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(f) : r(n / (performance.now() - t0) * 1000); }; requestAnimationFrame(f); }));
    const ri = await p.evaluate(() => { const i = RJ.G.world.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, tex: i.memory.textures, geo: i.memory.geometries, low: RJ.G.world.low }; });
    ((R[name] ||= {})[v] ||= []).push(fps); (info[name] ||= {})[v] = ri;
  }
  await ctx.close();
}
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const v of Object.keys(VIEWS)) { const o = med(R.old[v]), n = med(R.new[v]); console.log(`${v.padEnd(7)} old ${o.toFixed(1)} new ${n.toFixed(1)} (${((n / o - 1) * 100).toFixed(1)}%)  runs old ${R.old[v].map(x => x.toFixed(0))} new ${R.new[v].map(x => x.toFixed(0))}  calls ${info.old[v].calls}/${info.new[v].calls} tris ${info.old[v].tris}/${info.new[v].tris} tex ${info.old[v].tex}/${info.new[v].tex} low ${info.old[v].low}/${info.new[v].low}`); }
await b.close();
