// probe (painted street build, 2026-12-02): which houses stand along the street north of the square, east of it
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto('http://127.0.0.1:5628/street.html?shot=1'); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 30000 });
const r = await p.evaluate(() => { const w = window.ST.world, f = v => +v.toFixed(2);
  const inR = (x, z) => x > -26 && x < 26 && z > -14.5 && z < -4.5;
  return { ring: w.ringHouses.filter(h => inR(h.x, h.z)).map(h => [f(h.x), f(h.z), f(h.ry), h.kind, f(h.w)]),
    town: w.houseAt.filter(([x, z]) => inR(x, z)).map(a => a.map(f)), H: [[8, -9.5], [14, -9.5], [20, -9.5], [-14, -9.5]].map(([x, z]) => f(window.ST.H(x, z))) }; });
console.log(JSON.stringify(r)); await b.close();
