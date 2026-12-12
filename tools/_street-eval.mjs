import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto('http://127.0.0.1:5628/streetbuild.html?shot=1'); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 40000 }); await p.waitForTimeout(3000);
console.log(JSON.stringify(await p.evaluate(process.argv[2]), null, 1)); await b.close();
