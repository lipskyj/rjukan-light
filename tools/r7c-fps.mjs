// node tools/r7c-fps.mjs (slice 3 copy of r7b-fps; MB also counted once per image source: clones share one GPU texture) (MODE=gpu: uncapped, 60 synced renders per spot, reported as frames per second of GPU+CPU render time) : paired fps, old (URL_OLD) vs new (URL_NEW), the open valley at 1366x768 on the LOW tier (touch context),
// alternating old/new PAIRS times, one page at a time; plus triangles, draw calls and an estimate of texture memory (unique textures, w*h*4*1.33)
import { chromium } from 'playwright';
const SITES = process.env.SITES ? Object.fromEntries(process.env.SITES.split(',').map(x => x.split('='))) : { old: process.env.URL_OLD, new: process.env.URL_NEW }, PAIRS = +(process.env.PAIRS || 2);
const SPOTS0 = { town: [-3.2, -3.8, 1.0], valley: [10, -45, Math.PI], ridge: [0, 110, 0] }, SPOTS = process.env.SPOTS ? Object.fromEntries(process.env.SPOTS.split(',').map(k => [k, SPOTS0[k]])) : SPOTS0;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const R = {}, I = {};
for (let k = 0; k < PAIRS; k++) for (const name of (k % 2 ? [...Object.keys(SITES)].reverse() : Object.keys(SITES))) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await ctx.newPage();
  await p.addInitScript(() => { let s = 12345; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
  await p.goto(SITES[name] + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open && RJ.G?.world, null, { timeout: 120000 }); await p.waitForTimeout(9000);
  for (const [v, s] of Object.entries(SPOTS)) {
    await p.evaluate(async s => { const o = RJ.open; document.querySelector('#sheet [data-act="start"]')?.click(); await new Promise(r => setTimeout(r, 400)); o.walker.cancelWay(); RJ.G.world.setSun(335, 12); o.walker.teleport(s[0], s[1]); o.walker.st.heading = o.walker.st.yaw = s[2]; await new Promise(r => setTimeout(r, 1200)); }, s);
    const f = process.env.MODE === 'gpu' ? await p.evaluate(() => { const w = RJ.G.world, r = w.renderer, gl = r.getContext(), px = new Uint8Array(4); w.renderer.setAnimationLoop(null); const one = () => { r.render(w.scene, w.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; for (let i = 0; i < 10; i++) one(); const t0 = performance.now(); for (let i = 0; i < 60; i++) one(); const ms = (performance.now() - t0) / 60; w.renderer.setAnimationLoop(() => w.frame()); return 1000 / ms; }) : await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(f) : r(n / (performance.now() - t0) * 1000); }; requestAnimationFrame(f); }));
    ((R[name] ||= {})[v] ||= []).push(f);
    (I[name] ||= {})[v] = await p.evaluate(() => { const r = RJ.G.world.renderer.info.render; return [r.triangles, r.calls]; });
  }
  I[name].mem = await p.evaluate(() => { const w = RJ.G.world, seen = new Set(); let bytes = 0; w.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t?.isTexture && !seen.has(t.uuid)) { seen.add(t.uuid); const im = t.image; if (im?.width) bytes += im.width * im.height * 4 * (t.generateMipmaps !== false ? 1.33 : 1); } } if (o.material?.uniforms) for (const u of Object.values(o.material.uniforms)) { const t = u?.value; if (t?.isTexture && !seen.has(t.uuid)) { seen.add(t.uuid); const im = t.image; if (im?.width) bytes += im.width * im.height * 4 * 1.33; } } });
    for (const u of Object.values(w.terrainU || {})) { const t = u?.value; if (t?.isTexture && !seen.has(t.uuid)) { seen.add(t.uuid); const im = t.image; if (im?.width) bytes += im.width * im.height * 4 * 1.33; } }
    const src = new Set(); let sb = 0; const add = t => { const im = t?.image; if (t?.isTexture && im?.width && !src.has(t.source.uuid)) { src.add(t.source.uuid); sb += im.width * im.height * 4 * 1.33; } }; w.scene.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k in m) add(m[k]); for (const u of Object.values(m.uniforms || {})) add(u?.value); } }); for (const u of Object.values(w.terrainU || {})) add(u?.value);
    return { srcMB: +(sb / 1048576).toFixed(1), MB: +(bytes / 1048576).toFixed(1), textures: seen.size, low: w.low, gpuTex: w.renderer.info.memory.textures }; });
  await ctx.close();
}
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
for (const n of Object.keys(SITES)) console.log(n, Object.entries(R[n]).map(([v, a]) => `${v} ${med(a).toFixed(1)} (${a.map(x => x.toFixed(0)).join('/')}) tris ${I[n][v][0]} calls ${I[n][v][1]}`).join(' · '), JSON.stringify(I[n].mem));
for (const n of Object.keys(SITES)) if (n !== 'old') for (const v of Object.keys(SPOTS)) console.log(`${n}/old ${v}: ${(med(R[n][v]) / med(R.old[v]) * 100).toFixed(0)}%`);
await b.close();
