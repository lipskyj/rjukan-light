// offline stills of the Motion film through the player's own #tools entry (no network)
import { chromium } from 'playwright'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [dir, times, out] = process.argv.slice(2);
const KIND = { '.css': 'css', '.html': 'html', '.js': 'js', '.json': 'json', '.txt': 'text' };
const files = { title: 'film', script: fs.readFileSync(path.join(dir, 'cut.js'), 'utf8'), modules: fs.readdirSync(path.join(dir, 'modules')).map(n => ({ name: n, kind: KIND[path.extname(n)], text: fs.readFileSync(path.join(dir, 'modules', n), 'utf8') })), assets: [] };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--host-resolver-rules=MAP * ^NOTFOUND'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(pathToFileURL(path.resolve(dir, 'index.html')).href + '#tools');
await p.waitForFunction(() => typeof window.__animation === 'object', null, { timeout: 30000 });
const res = await p.evaluate(f => window.__animation.load(f), files);
if (res.error) { console.log('LOAD ERROR', JSON.stringify(res.error).slice(0, 500)); process.exit(1); }
console.log(JSON.stringify(res.meta).slice(0, 300));
fs.mkdirSync(out, { recursive: true });
for (const t of times.split(',').map(Number)) { const url = await p.evaluate(tt => window.__animation.frame(tt, { scale: 0.5 }), t); fs.writeFileSync(path.join(out, 't_' + t.toFixed(2).padStart(5, '0') + '.png'), Buffer.from(url.split(',')[1], 'base64')); }
for (const l of await p.evaluate(() => window.__animation.consoleLog())) if (l.level !== 'log') console.log('runner', l.level, String(l.text).slice(0, 300));
console.log('score', JSON.stringify(await p.evaluate(() => window.__animation.scoreReport?.())).slice(0, 400));
await b.close();
