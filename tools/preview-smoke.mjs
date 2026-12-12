// Smoke test of a preview-prep output: serves it with the Artifact-style html skeleton, headless and muted, and reports errors.
//   node tools/preview-smoke.mjs <prepped dir> <shot.png> wrap
import http from 'http'; import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright';
const root = process.argv[2], wrap = process.argv[4] === 'wrap', qs = process.argv[5] || '', port = 5299;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4', '.md': 'text/markdown' };
const skel = b => `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"></head><body>${b}</body></html>`;
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { console.log('404', p); r.writeHead(404); return r.end(); } let d = fs.readFileSync(f); if (p === '/index.html' && wrap) d = skel(d.toString()); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }).listen(port);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.stack.split('\n').slice(0, 3).join(' | '))); p.on('console', m => m.type() === 'error' && errs.push(m.text() + ' @' + JSON.stringify(m.location())));
await p.goto(`http://127.0.0.1:${port}/${qs}`); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 40000 }).catch(e => errs.push('no RJ.open.day'));
await p.waitForTimeout(4000); await p.screenshot({ path: process.argv[3] });
console.log('errors', errs.slice(0, 6)); await b.close(); srv.close();
