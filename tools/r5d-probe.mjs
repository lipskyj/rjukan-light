// Round 5, slice 7: a quick look at the two rooms and the model on a static build (headless, muted): what the light rule says and a
// screenshot of each state. URL=http://127.0.0.1:5232/ node tools/r5d-probe.mjs   (OUT=folder for the pictures, default the scratch folder)
import { chromium } from 'playwright';
import fs from 'fs';
const URL = process.env.URL || 'http://127.0.0.1:5232/', OUT = process.env.OUT || 'qa/r5f-b/probe/'; fs.mkdirSync(OUT, { recursive: true });
const W = +(process.env.W || 1366), Hh = +(process.env.H || 768);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: W, height: Hh } })).newPage();
p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text().slice(0, 200)); });
const O = (f, a) => p.evaluate(f, a), shot = n => p.screenshot({ path: OUT + n + '.png' });
await p.goto(URL + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 30000 });
await p.waitForTimeout(1500); await p.click('#sheet [data-act="start"]'); await p.waitForFunction(() => RJ.open.day.S.at === 'home' && !RJ.open.day.busy, null, { timeout: 20000 });
await O(() => RJ.open.day.dev.set({ S: { bag: ['mirror', 'torch'], loc: { mirror: 'bag', torch: 'bag' } } }));
const R = () => O(() => RJ.open.day.rooms.read());
for (const id of (process.env.IDS || 'ws,cafe,model').split(',')) {
  if (id === 'model') {
    await O(() => RJ.open.day.rooms.enter('ws')); await p.waitForTimeout(1500); await p.click('#rSt_model'); await p.waitForTimeout(2500);
    console.log('model', JSON.stringify(await O(() => { const r = RJ.open.day.rooms.model.read(); delete r.pred; return r; })));
    const c = await O(() => { const r = document.querySelector('#rCanvas').getBoundingClientRect(), m = RJ.open.day.rooms.model, pt = m.points(); return { sq: m.toScreen(pt.sq, r), sqE: m.toScreen([pt.sq[0] + pt.R_SQ, pt.sq[1], pt.sq[2]], r) }; });
    console.log('model square on screen', JSON.stringify(c), 'ring radius px', Math.hypot(c.sqE.x - c.sq.x, c.sqE.y - c.sq.y).toFixed(1));
    await shot('model-start');
    const a = await O(() => RJ.open.day.rooms.model.solution()); await O(a => RJ.open.day.rooms.model.dev({ yaw: a.yaw, tilt: a.tilt, path: true }), a); await p.waitForTimeout(500);
    const pp = await O(() => { const r = document.querySelector('#rCanvas').getBoundingClientRect(), m = RJ.open.day.rooms.model, pt = m.points(); if (!pt.patch) return null; const c = m.toScreen(pt.patch, r), e = m.toScreen([pt.patch[0] + pt.patchR, pt.patch[1], pt.patch[2]], r), f = m.toScreen([pt.patch[0], pt.patch[1], pt.patch[2] + pt.patchR], r); return { c, rx: Math.hypot(e.x - c.x, e.y - c.y), rz: Math.hypot(f.x - c.x, f.y - c.y) }; });
    console.log('model patch on screen', JSON.stringify(pp)); await shot('model-solved');
    await O(() => RJ.open.day.rooms.leave()); continue;
  }
  await O(id => RJ.open.day.rooms.enter(id), id); await p.waitForTimeout(2500);
  if (await p.$('#rOk')) { await p.click('#rOk'); await p.waitForTimeout(200); }
  console.log(id, 'start', JSON.stringify(await R()));
  await O(() => RJ.open.day.rooms.dev({ path: true, lamp: true })); await p.waitForTimeout(400); await shot(id + '-start-path');
  const a = await O(id => RJ.open.day.rooms.solution(id), id); console.log(id, 'solution', JSON.stringify(a));
  if (id === 'ws') await O(a => RJ.open.day.rooms.dev({ yaw: a.yaw, tilt: a.tilt, path: true }), a);
  else await O(a => RJ.open.day.rooms.dev({ place: a.place, mark: a.at, lamp: true }), a);
  await p.waitForTimeout(600); console.log(id, 'solved', JSON.stringify(await R())); await shot(id + '-solved');
  await O(() => RJ.open.day.rooms.leave()); await p.waitForTimeout(300);
}
await b.close();
