// screenshot the part-4 flag step on any base URL: node tools/flag-view.mjs <base> <tag>
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:5199/Rjukan/', tag = process.argv[3] || 'flag';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
for (const [w, h] of [[1366, 768], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(base + '?from=' + (process.env.STEP || 'p4.orders') + '#p4'); await p.waitForTimeout(7000);
  await p.evaluate(() => RJ.G.world.alive(4)); await p.waitForTimeout(800);
  await p.screenshot({ path: `qa-out/${tag}_${w}.png` }); await p.close();
}
await b.close();
