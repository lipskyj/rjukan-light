// critic break-it pass (2026-12-02): data probe, key walks, toggles, fps. Read-only on the project; output to the scratchpad.
import { chromium } from 'playwright'; import fs from 'node:fs';
const OUT = process.argv[2];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const logs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 200)); });
p.on('pageerror', e => logs.push('pageerror: ' + String(e).slice(0, 200))); p.on('requestfailed', r => logs.push('reqfail: ' + r.url().slice(-80))); p.on('response', r => { if (r.status() >= 400) logs.push('http ' + r.status() + ' ' + r.url().slice(-80)); });
const t0 = Date.now();
await p.goto('http://127.0.0.1:5630/streetbuild.html'); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 150000 });
const ready = await p.evaluate(() => document.body.dataset.ready); const loadS = (Date.now() - t0) / 1000;
await p.waitForFunction(() => window.ST.propsSolid, null, { timeout: 60000 }).catch(() => logs.push('propsSolid never true'));
await p.waitForTimeout(1500);
const R = { ready, loadS };
R.data = await p.evaluate(() => { const S = window.ST, f = v => +v.toFixed(3), H = S.H, T = S.THREE;
  const lots = S.lots.map(l => { const d = .92, zb = l.zFront + (l.ry ? d : -d), cx = (l.x0 + l.x1) / 2, base = H(cx, l.zFront);
    return { side: l.ry ? 'S' : 'N', x0: f(l.x0), x1: f(l.x1), base: f(base), dFrontL: f(H(l.x0, l.zFront) - base), dFrontR: f(H(l.x1, l.zFront) - base), dBackL: f(H(l.x0, zb) - base), dBackR: f(H(l.x1, zb) - base), st: l.p.storeys, gable: !!l.p.gable, porch: !!l.p.porch, lit: !!l.p.lit, win: l.p.win || null }; });
  const fenceH = []; for (const zf of [S.ZN, S.ZS]) { const z = zf + (zf === S.ZN ? -.06 : .06); for (let x = 9.5; x < 19.5; x += 1) fenceH.push([x, f(z), f(H(x, z))]); }
  const roadH = []; for (let x = 8.5; x <= 20; x += 1) roadH.push([x, f(H(x, S.ZC)), f(H(x, S.ZN)), f(H(x, S.ZS))]);
  const props = S.props.children.map((c, i) => { const bx = new T.Box3().setFromObject(c); let nm = ''; c.traverse(o => { if (!nm && o.isMesh) nm = o.name; }); return { i, nm, pos: [f(c.position.x), f(c.position.z)], min: [f(bx.min.x), f(bx.min.y), f(bx.min.z)], max: [f(bx.max.x), f(bx.max.y), f(bx.max.z)], ground: f(H(c.position.x, c.position.z)) }; });
  const lit = S.street.userData.meshes.lit; const cam = S.world.camera;
  return { lots, fenceH, roadH, props, day01: S.world.day01, litMat: lit ? lit.material.type + ' #' + lit.material.color.getHexString() : null, near: cam.near, far: cam.far, fov: cam.fov, cost: S.cost, mode: S.mode, P0: [S.walker.P.x, S.walker.P.z], yaw: S.walker.st.yaw, intro: S.walker.st.intro, hold: S.walker.st.hold, ad: { look: S.world.ad.look, snap: S.world.ad.snap, sat: S.world.ad.sat }, gone: S.gone.map(h => [f(h.x), f(h.z), f(h.w), f(h.d || 0)]),
    btns: [...document.querySelectorAll('button')].map(b => b.textContent), helpTxt: (document.querySelector('#help')?.textContent || '').slice(0, 200) }; });
// ---- real key walks ----
const fps = async ms => p.evaluate(ms => new Promise(r => { let n = 0; const t = performance.now(); const k = () => { n++; performance.now() - t < ms ? requestAnimationFrame(k) : r(+(n / ((performance.now() - t) / 1000)).toFixed(1)); }; requestAnimationFrame(k); }), ms);
async function walk(label, x, z, yaw, keys, ms) {
  await p.evaluate(([x, z, yaw]) => { const w = window.ST.walker; w.teleport(x, z); w.st.yaw = w.st.heading = yaw; w.st.hold = false; }, [x, z, yaw]); await p.waitForTimeout(250);
  const a = await p.evaluate(() => [window.ST.walker.P.x, window.ST.walker.P.z]);
  for (const k of keys) await p.keyboard.down(k); const f = await fps(ms); for (const k of keys) await p.keyboard.up(k); await p.waitForTimeout(100);
  const e = await p.evaluate(() => [window.ST.walker.P.x, window.ST.walker.P.z, window.ST.walker.st.yaw]);
  return { label, from: a.map(v => +v.toFixed(3)), to: e.map(v => +v.toFixed(3)), fps: f };
}
const ZC = -9.5, ZN = ZC - 1.15, ZS = ZC + 1.15, N = Math.PI, So = 0, Ea = Math.PI / 2;
R.walks = [];
R.walks.push(await walk('east along road from start, W 3s', 8.7, ZC + .1, Ea, ['KeyW'], 3000));
R.walks.push(await walk('into N2 front wall (window side)', 10.5, ZN + .4, N, ['KeyW'], 1500));
R.walks.push(await walk('into N1 porch door', 9.81, ZN + .5, N, ['ArrowUp'], 1500));
R.walks.push(await walk('into fence N1-N2 (no gate)', 10.15, ZN + .4, N, ['KeyW'], 1500));
R.walks.push(await walk('through gate N2-N3 (x 11.2) north 3s', 11.2, ZN + .4, N, ['KeyW'], 3000));
R.walks.push(await walk('gate N4-N5 (x 13.52) with barrels', 13.52, ZN + .5, N, ['KeyW'], 2000));
R.walks.push(await walk('lamp N at 9.9 from the road', 9.9, ZC - .5, N, ['KeyW'], 1500));
R.walks.push(await walk('bench N3 from the road', 11.59, ZN + .6, N, ['KeyW'], 1500));
R.walks.push(await walk('into S2 front wall', 11.9, ZS - .4, So, ['KeyW'], 1500));
R.walks.push(await walk('through gate S (x between S2,S3 12.315) south 3s', 12.315, ZS - .4, So, ['KeyW'], 3000));
R.walks.push(await walk('slide W+D along N row from x 10.4', 10.4, ZN + .3, N, ['KeyW', 'KeyD'], 3000));
R.walks.push(await walk('stool at S4 door', 13.73, ZS - .5, So, ['KeyW'], 1500));
R.walks.push(await walk('ladder at N8', 17.85, ZN + .5, N, ['KeyW'], 1500));
R.walks.push(await walk('east past the street end 4s', 18.6, ZC, Ea, ['KeyW'], 4000));
// ---- free-space grid by teleport (the same collide she walks with) ----
R.grid = await p.evaluate(() => { const w = window.ST.walker, rows = [], x0 = 8.4, x1 = 20.4, z0 = -12.2, z1 = -6.8, st = .02;
  for (let z = z0; z <= z1 + 1e-9; z += st) { let s = ''; for (let x = x0; x <= x1 + 1e-9; x += st) { w.teleport(x, z); s += (Math.abs(w.P.x - x) + Math.abs(w.P.z - z) < 1e-6) ? '.' : '#'; } rows.push(s); }
  w.teleport(8.7, -9.4); return { x0, z0, st, rows }; });
// ---- toggles ----
const state = () => p.evaluate(() => ({ mode: window.ST.mode, streetVis: window.ST.street.visible, propsVis: window.ST.props.visible, look: window.ST.world.ad.look, snap: window.ST.world.ad.snap, sat: window.ST.world.ad.sat, btns: [...document.querySelectorAll('button')].map(b => b.textContent) }));
R.tog = { start: await state() };
await p.keyboard.press('KeyN'); await p.waitForTimeout(400); R.tog.N1 = await state();
R.tog.oldModeCollide = await p.evaluate(() => { const w = window.ST.walker, S = window.ST; const t = (x, z) => { w.teleport(x, z); return Math.abs(w.P.x - x) + Math.abs(w.P.z - z) < 1e-6 ? 'free' : 'blocked'; };
  return { insideNewN2: t(10.67, S.ZN - .4), goneOld: S.gone.map(h => [+h.x.toFixed(2), +h.z.toFixed(2), t(h.x - Math.sin(h.ry) * (h.d || .8) / 2, h.z - Math.cos(h.ry) * (h.d || .8) / 2)]) }; });
R.fpsOld = await fps(2000);
await p.keyboard.press('KeyN'); await p.waitForTimeout(400); R.tog.N2 = await state();
await p.keyboard.press('KeyP'); await p.waitForTimeout(400); R.tog.P1 = await state(); R.fpsPhoto = await fps(2000);
await p.keyboard.press('KeyP'); await p.waitForTimeout(400); R.tog.P2 = await state();
await p.keyboard.press('KeyC'); await p.waitForTimeout(400); R.tog.C1 = await state();
await p.keyboard.press('KeyP'); await p.keyboard.press('KeyP'); await p.waitForTimeout(400); R.tog.C1_PP = await state();
await p.keyboard.press('KeyC'); await p.waitForTimeout(400); R.tog.C2 = await state();
await p.keyboard.down('KeyN'); await p.keyboard.down('KeyN'); await p.keyboard.down('KeyN'); await p.keyboard.up('KeyN'); await p.waitForTimeout(300); R.tog.heldN = await state();
if ((await state()).mode !== 'new') await p.keyboard.press('KeyN');
// ---- fps from above and at the street middle ----
R.fps = {};
await p.evaluate(() => { const w = window.ST.walker; w.teleport(14, -9.5); w.st.yaw = w.st.heading = Math.PI / 2; }); await p.waitForTimeout(600);
R.fps.mid = [await fps(2000), await fps(2000), await fps(2000)];
await p.evaluate(() => window.ST.at([14.3, 4.2, -5.2], [14.3, 0, -9.6], 55)); await p.waitForTimeout(400);
R.fps.above = [await fps(2000), await fps(2000)];
R.info = await p.evaluate(() => { const i = window.ST.world.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; });
R.logs = logs;
const g = R.grid; delete R.grid; fs.writeFileSync(OUT + '/grid.json', JSON.stringify(g)); fs.writeFileSync(OUT + '/probe.json', JSON.stringify(R, null, 1));
console.log(JSON.stringify(R)); await b.close();
