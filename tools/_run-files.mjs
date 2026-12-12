// one-off: play the BUILT run page (vite preview on 5624) on autopilot and list every file it fetches, for the artifact publish
import { chromium } from 'playwright'; import fs from 'node:fs';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const files = new Set(), errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.route('**/*', route => { const u = new URL(route.request().url()); if (u.host.startsWith('127.0.0.1')) files.add(decodeURIComponent(u.pathname)); route.continue(); });
await p.goto('http://127.0.0.1:5624/run.html?auto=1&ride=8');
for (let i = 0; i < 80; i++) { await p.waitForTimeout(1000); if (await p.evaluate(() => document.body.dataset.done)) break; }
const list = [...files].filter(f => f !== '/run.html' && f !== '/favicon.ico').map(f => f.replace(/^\//, ''));
fs.writeFileSync('look/run-qa/built-files.json', JSON.stringify(list, null, 1));
console.log('files', list.length, 'phase', await p.evaluate(() => window.RUN.phase), errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors');
await b.close();
