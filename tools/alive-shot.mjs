import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:5199/Rjukan/#p1'); await p.waitForTimeout(3500);
for (const n of [0, 4]) {
  await p.evaluate(n => { const W = RJ.G.world, c = RJ.G.cam; RJ.go = null; c.stop(); c.mode = 'look'; c.pos.set(3.2, .2, 5.5); c.yaw = Math.PI * .92; c.pitch = .05; W.setSun(335, 12.5); W.alive(n); document.querySelectorAll('#dock,#task,#sheet,#ask').forEach(e => e.hidden = true); }, n);
  await p.waitForTimeout(1200); await p.screenshot({ path: `qa-out/alive_${n}.png` });
}
await b.close();
