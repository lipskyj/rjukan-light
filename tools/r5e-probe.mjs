// Round 5, slice 6: a quick look (headless, muted) at the rooms and the valley model: screenshots into qa/r5e/probe-*.png, console errors.
// URL=http://127.0.0.1:5223/ node tools/r5e-probe.mjs [w h]
import { chromium } from 'playwright';
import fs from 'fs';
const URL = process.env.URL || 'http://127.0.0.1:5223/', W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768);
fs.mkdirSync('qa/r5e', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: W, height: Hh } })).newPage(), errs = [];
p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
const O = (f, a) => p.evaluate(f, a);
await p.goto(URL + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 60000 }); await p.waitForTimeout(1500);
await p.locator('#sheet [data-act="start"]').click(); await p.waitForTimeout(2500);
const what = process.argv[4] || 'all';
await p.screenshot({ path: 'qa/r5e/probe-start.png' });
if (what === 'all' || what === 'rooms') {
  await O(() => RJ.open.day.rooms.enter('ws')); await p.waitForTimeout(2500); await p.screenshot({ path: 'qa/r5e/probe-ws.png' });
  await O(() => document.querySelector('#rOk')?.click()); await p.waitForTimeout(300);
  await p.locator('#rSt_model').click(); await p.waitForTimeout(1500); await p.screenshot({ path: 'qa/r5e/probe-model.png' });
  console.log(JSON.stringify(await O(() => RJ.open.day.rooms.model.read())));
  await O(() => RJ.open.day.rooms.leave()); await O(() => RJ.open.day.rooms.enter('cafe')); await p.waitForTimeout(2500); await p.screenshot({ path: 'qa/r5e/probe-cafe.png' });
  await O(() => RJ.open.day.rooms.leave());
}
console.log(errs.join('\n') || 'no errors'); await b.close();
