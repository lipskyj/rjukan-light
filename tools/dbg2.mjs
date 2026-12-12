import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => console.log('CONSOLE', m.type(), m.text().slice(0, 300)));
await p.goto(process.argv[2]); await p.waitForTimeout(3000);
console.log(await p.evaluate(() => ({ cover: document.querySelector('#cover')?.hidden, rj: typeof window.RJ, scripts: document.scripts.length })));
await b.close();
