// The game as ONE file that plays offline (Jonatan, 2026-10-29: "downloadable … the game itself", "one file, opens offline").
// Everything goes inside: the code, the pictures, the lamp model, the 9 films, the fonts and the review kit.
// The file has a slot for a board: empty = the official game; the storyboard's "⬇ להוריד את המשחק" fills it with the
// team's board (or a team version) before the download, so the file plays that version.
// Run AFTER `npx vite build` (it writes into dist/): node tools/offline.mjs → dist/offline/rjukan-offline.html
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'dist-single');
execSync('npx vite build', { cwd: ROOT, env: { ...process.env, SINGLE: '1' }, stdio: 'ignore' });
const h = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
const js = fs.readdirSync(path.join(D, 'assets')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(D, 'assets', f), 'utf8'));
if (js.length !== 1) throw new Error('expected one JS bundle in dist-single, got ' + js.length);
const css = fs.readdirSync(path.join(D, 'assets')).filter(f => f.endsWith('.css')).map(f => fs.readFileSync(path.join(D, 'assets', f), 'utf8')).join('\n');
const safe = s => s.replace(/<\/script/gi, '<\\/script');

// fonts: Google's CSS with every woff2 inlined, so the titles and text look the same with no internet
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const fontHref = h.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)[1].replace(/&amp;/g, '&');
let fonts = await (await fetch(fontHref, { headers: { 'user-agent': UA } })).text();
// every gstatic link, not only *.woff2: on 2026-11-02 Google once served Assistant as /l/font?kit=…, which slipped through
for (const u of [...new Set(fonts.match(/https:\/\/fonts\.gstatic\.com\/[^)'"\s]+/g) || [])]) {
  const r = await fetch(u), b = Buffer.from(await r.arrayBuffer()), type = (r.headers.get('content-type') || 'font/woff2').split(';')[0];
  fonts = fonts.split(u).join(`data:${type};base64,` + b.toString('base64'));
}
if (/fonts\.gstatic\.com/.test(fonts)) throw new Error('a font link is still outside the offline file');

// the files the game loads by path at run time: pictures, the lamp model, the films
const ASSETS = {};
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4' };
for (const dir of ['img', 'models', 'films']) for (const f of fs.readdirSync(path.join(ROOT, 'public', dir), { recursive: true })) {
  const full = path.join(ROOT, 'public', dir, f), ext = path.extname(f).toLowerCase();
  if (!MIME[ext] || fs.statSync(full).isDirectory()) continue;
  ASSETS[dir + '/' + f.split(path.sep).join('/')] = [MIME[ext], fs.readFileSync(full).toString('base64')];
}
// RJ_ASSET(path) → a blob: URL for a packed file (made the first time it is asked for), or the path itself
const shim = `window.RJ_ASSET = (() => { const A = JSON.parse(document.getElementById('rj-assets').textContent), U = {};
  return u => { const k = String(u).replace(/^\\.\\//, ''); if (U[k]) return U[k]; const a = A[k]; if (!a) return u;
    const bin = atob(a[1]), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    A[k] = null; return (U[k] = URL.createObjectURL(new Blob([b], { type: a[0] }))); }; })();
  try { window.RJ_OFFLINE = JSON.parse(document.getElementById('rj-board').textContent); } catch { window.RJ_OFFLINE = null; }`;

const kit = fs.readFileSync(path.join(ROOT, 'public', 'reviewkit.js'), 'utf8');
const head = h.match(/<head>([\s\S]*?)<\/head>/)[1]
  .replace(/<link rel="preconnect"[^>]*>/g, '').replace(/<link href="https:\/\/fonts\.googleapis[^>]*>/, '')
  .replace(/<script src="reviewkit\.js"><\/script>/, '').replace(/<script type="module"[^>]*><\/script>/, '').replace(/<link rel="stylesheet"[^>]*>/g, '');
const body = h.match(/<body>([\s\S]*?)<\/body>/)[1].replace(/<script type="module"[^>]*><\/script>/, '');
const page = `<!doctype html>
<html lang="he" dir="rtl">
<head>
${head.trim()}
<style>${fonts}</style>
<style>${css}</style>
<script id="rj-board" type="application/json">null</script>
<script id="rj-assets" type="application/json">${JSON.stringify(Object.fromEntries(Object.entries(ASSETS)))}</script>
<script>${safe(shim)}</script>
<script>${safe(kit)}</script>
</head>
<body>
${body.trim()}
<script type="module">${safe(js[0])}</script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT, 'dist', 'offline'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist', 'offline', 'rjukan-offline.html'), page);
console.log('offline game:', (page.length / 1e6).toFixed(1), 'MB ·', Object.keys(ASSETS).length, 'files inside ·', Object.keys(ASSETS).filter(k => k.endsWith('.mp4')).length, 'films');
