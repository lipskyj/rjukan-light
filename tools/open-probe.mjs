// node tools/open-probe.mjs → two measurements for the open valley: (1) which spots near the south crest stand in the sun through a
// December day (the ridge place must), (2) how long the first clock moves hold the page (frame gaps). Headless, muted.
import { chromium } from 'playwright';
const BASE = process.env.URL || 'http://127.0.0.1:5190/';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto(BASE + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open, null, { timeout: 60000 }); await p.waitForTimeout(5000);
const ridge = await p.evaluate(() => {
  const { H, isLit, sunAngles, sunDir, THREE } = RJ.open.world, hours = [10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14], days = [335, 355, 15], out = [], v = new THREE.Vector3();
  const score = (x, z) => { let n = 0; for (const d of days) for (const h of hours) { const a = sunAngles(d, h); if (a.el > 0 && isLit(v.set(x, H(x, z) + .12, z), sunDir(a), 1)) n++; } return n; };
  for (let z = 120; z <= 133; z += .5) for (let x = -10; x <= 10; x += 1) out.push([score(x, z), x, z, +H(x, z).toFixed(1)]);
  out.sort((a, b) => b[0] - a[0] || Math.abs(a[1]) + Math.abs(a[2] - 126) - Math.abs(b[1]) - Math.abs(b[2] - 126));
  const cur = RJ.open.PLACES.ridge;
  return { best: out.slice(0, 6), max: days.length * hours.length, current: [score(cur.x, cur.z), cur.x, cur.z], sunUp: days.map(d => hours.filter(h => sunAngles(d, h).el > 0).length) };
});
console.log('ridge spots [lit count, x, z, height]:', JSON.stringify(ridge));
// frame gaps around the first clock moves (real key presses on the hour slider)
await p.evaluate(() => { window.__gaps = []; let last = performance.now(); const f = () => { const n = performance.now(); window.__gaps.push(n - last); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const worst = async label => { await p.waitForTimeout(1500); const g = await p.evaluate(() => { const m = Math.max(...window.__gaps); window.__gaps.length = 0; return m; }); console.log(`${label}: longest frame gap ${g.toFixed(0)} ms`); };
await worst('idle');
await p.locator('#oHr').focus(); await p.keyboard.press('ArrowUp'); await worst('1st hour move');
await p.keyboard.press('ArrowUp'); await worst('2nd hour move');
await p.locator('#oMon').focus(); await p.keyboard.press('ArrowDown'); await worst('1st month move');
await p.keyboard.press('Home'); await worst('month to January'); await p.keyboard.press('End'); await worst('month to mid-December');
await p.locator('#oHr').focus(); await p.keyboard.press('Home'); await worst('hour to 8:00 (night)'); await p.keyboard.press('End'); await worst('hour to 16:00');
await b.close();
