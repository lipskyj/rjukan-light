// node tools/open-run-check.mjs → Ingrid's run cycle in the open valley: holds a key for each direction and samples which picture she
// shows every 40 ms. Passes when each direction alternates its two run frames at a steady pace and she stands still again after.
// Saves close-ups to qa-open/run_<view>_<n>.png. Headless, muted.
import { chromium } from 'playwright';
const BASE = process.env.URL || 'http://127.0.0.1:5190/';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(BASE + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open, null, { timeout: 60000 }); await p.waitForTimeout(3500);
let bad = 0; const ok = (c, s) => { console.log((c ? 'PASS ' : 'FAIL ') + s); if (!c) bad++; };
const clip = async name => { const s = await p.evaluate(() => { const w = RJ.G.world, P = RJ.open.walker.P, v = new RJ.open.world.THREE.Vector3(P.x, RJ.open.world.H(P.x, P.z) + .1, P.z).project(w.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; }); await p.screenshot({ path: `qa-open/${name}.png`, clip: { x: Math.max(0, s.x - 90), y: Math.max(0, s.y - 120), width: 180, height: 200 } }); };
for (const [key, want] of [['KeyW', 'back'], ['KeyD', 'side'], ['KeyS', 'front'], ['KeyA', 'side']]) {
  await p.evaluate(() => { const o = RJ.open; o.walker.teleport(0, 2.5); o.walker.st.yaw = o.walker.st.heading = Math.PI; o.walker.st.lastDrag = 1e9; }); await p.waitForTimeout(300);   // lastDrag far in the future: the camera does not swing round, so the view stays the one under test
  await p.keyboard.down(key); const seen = []; const t0 = Date.now(); let shots = 0;
  while (Date.now() - t0 < 1800) { const v = await p.evaluate(() => RJ.open.walker.view); seen.push(v); if (shots < 2 && seen.length > 6 && v.endsWith('run' + (shots + 1))) { await clip(`run_${want}_${key}_${++shots}`); } await p.waitForTimeout(40); }
  await p.keyboard.up(key); await p.waitForTimeout(450); const after = await p.evaluate(() => RJ.open.walker.view);
  const run = seen.slice(4), kinds = [...new Set(run)], swaps = run.filter((v, i) => i && v !== run[i - 1]).length, perSec = swaps / ((run.length * (1800 / seen.length)) / 1000);
  ok(kinds.length === 2 && kinds.every(k => k.startsWith(want + '-run')), `${key}: shows ${kinds.join(' and ')} (wanted the two "${want}" run frames)`);
  ok(perSec > 2 && perSec < 9, `${key}: the frame changes ${perSec.toFixed(1)} times a second`);
  ok(!after.includes('run'), `${key} released: she stands still ("${after}")`);
}
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors', bad ? `· ${bad} FAILED` : '· all passed'); await b.close();
