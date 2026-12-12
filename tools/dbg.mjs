import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.argv[2] || 1366), height: +(process.argv[3] || 768) } });
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:5182/#p4'); await p.waitForTimeout(3000);
await p.click('#dock .btn.primary'); await p.waitForTimeout(500); await p.click('#ask .opt >> nth=1'); await p.waitForTimeout(1200); await p.click('#hang'); await p.waitForTimeout(3500);
await p.screenshot({ path: 'qa-out/dbg_rainbow.png' }); await b.close();
