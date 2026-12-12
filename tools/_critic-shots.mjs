// critic break-it pass (2026-12-02): stills from chosen cameras, headless and muted; output to the scratchpad only.
import { chromium } from 'playwright';
const OUT = process.argv[2], SET = JSON.parse(process.argv[3]);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto('http://127.0.0.1:5630/streetbuild.html?shot=1'); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 150000 });
await p.waitForFunction(() => window.ST.propsSolid, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
await p.evaluate(() => window.ST.walker.teleport(20.2, -9.5));
for (const [name, pos, tgt, fov] of SET) { await p.evaluate(([pos, tgt, fov]) => window.ST.at(pos, tgt, fov), [pos, tgt, fov]); await p.waitForTimeout(700); await p.screenshot({ path: OUT + '/' + name + '.jpg', type: 'jpeg', quality: 90 }); }
await b.close(); console.log('ok', SET.length);
