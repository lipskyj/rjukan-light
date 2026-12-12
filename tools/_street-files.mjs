// one-off: load the BUILT street page (vite preview on 5629), Ingrid walks the street, list every file it fetches (for the artifact publish)
import { chromium } from 'playwright'; import fs from 'node:fs';
const PAGE = process.env.URL || 'http://127.0.0.1:5629/streetbuild.html';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const files = new Set(), errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
await p.route('**/*', route => { const u = new URL(route.request().url()); if (u.host.startsWith('127.0.0.1')) files.add(decodeURIComponent(u.pathname)); route.continue(); });
await p.goto(PAGE + '?auto=1');
await p.waitForFunction(() => document.body.dataset.ready === '1' && window.ST?.propsSolid, null, { timeout: 120000 });
for (let i = 0; i < 30; i++) { await p.waitForTimeout(1000); if (await p.evaluate(() => document.body.dataset.walked)) break; }
await p.keyboard.press('KeyC'); await p.keyboard.press('KeyP'); await p.keyboard.press('KeyN'); await p.waitForTimeout(1500);
const list = [...files].filter(f => !/streetbuild\.html$/.test(f) && f !== '/favicon.ico').map(f => f.replace(/^\//, ''));
if (process.env.LIST) fs.writeFileSync(process.env.LIST, JSON.stringify(list, null, 1));
console.log(JSON.stringify({ files: list.length, walked: await p.evaluate(() => !!document.body.dataset.walked), props: await p.evaluate(() => window.ST.props.children.length), errors: errs }));
await b.close();
