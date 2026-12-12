import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const c = await b.newContext(); await c.addInitScript(() => { try { localStorage.setItem('rjukan-open-v1', '{"test":1}'); } catch {} });
const p = await c.newPage(); const logs = [];
p.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') logs.push(m.type() + ' ' + m.text()); });
await p.goto('http://127.0.0.1:5627/street.html?shot=1'); await p.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 30000 });
const n0 = await p.evaluate(() => window.ST.world.solidsN); await p.waitForTimeout(3000);
console.log(JSON.stringify({ ls: await p.evaluate(() => localStorage.getItem('rjukan-open-v1')), ready: await p.evaluate(() => document.body.dataset.ready), solidsAtReady: n0, solidsAfter3s: await p.evaluate(() => window.ST.world.solidsN), logs }));
await b.close();
