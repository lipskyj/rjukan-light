import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text()));
await p.goto('http://127.0.0.1:5199/Rjukan/#p1'); await p.waitForTimeout(4000);
const views = [['north', [0.5, .2, 3.5], Math.PI * .97, .08, 12.5], ['station', [40, 9, -6], Math.PI * 1.0, -.25, 12.5], ['grandpa', [3.3, .2, -0.4], Math.PI * 1.15, .0, 14]];
for (const [n, pos, yaw, pitch, hr] of views) {
  await p.evaluate(([pos, yaw, pitch, hr]) => { const W = RJ.G.world, c = RJ.G.cam; c.stop(); c.mode = 'look'; c.pos.set(...pos); c.yaw = yaw; c.pitch = pitch; W.setSun(335, hr); W.alive(4); document.querySelectorAll('#dock,#task,#sheet,#ask,#tools').forEach(e => e.hidden = true); }, [pos, yaw, pitch, hr]);
  await p.waitForTimeout(1500); await p.screenshot({ path: `qa-out/facade_${n}.png` });
}
await b.close();
