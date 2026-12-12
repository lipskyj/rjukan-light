// The tuner as ONE page for an Artifact: TUNER=1 vite build → dist-tuner, then everything the 3D world loads by path
// (the baked textures, the ChatGPT house fronts and villagers, the lamp model) goes inside as base64, served through window.RJ_ASSET.
// TUNER=1 SINGLE=1 npx vite build && node tools/pack-tuner.mjs qa-out/rjukan-tuner.html
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), D = path.join(ROOT, 'dist-tuner');
const h = fs.readFileSync(path.join(D, 'tuner.html'), 'utf8');
const js = fs.readdirSync(path.join(D, 'assets')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(D, 'assets', f), 'utf8')).join('\n');
const world = fs.readFileSync(path.join(ROOT, 'src', 'world.js'), 'utf8');
const used = new Set([...world.matchAll(/(img\/v02\/[a-z-]+\.webp|models\/[a-z_]+\.glb)/g)].map(m => m[1]));
for (const p of ['mother', 'sled', 'worker', 'girl']) used.add(`img/v02/${p}.webp`); // villagers (built from a name list)
for (const f of fs.readdirSync(path.join(ROOT, 'public', 'img', '3d'))) used.add('img/3d/' + f);
const MIME = { '.webp': 'image/webp', '.glb': 'model/gltf-binary' }, A = {};
for (const k of used) A[k] = [MIME[path.extname(k)], fs.readFileSync(path.join(ROOT, 'public', k)).toString('base64')];
const shim = `window.RJ_ASSET = (() => { const A = JSON.parse(document.getElementById('rj-assets').textContent), U = {};
  return u => { let k = String(u); if (k.startsWith('./')) k = k.slice(2); if (U[k]) return U[k]; const a = A[k]; if (!a) return u;
    const bin = atob(a[1]), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return (U[k] = URL.createObjectURL(new Blob([b], { type: a[0] }))); }; })();`;
const head = h.match(/<head>([\s\S]*?)<\/head>/)[1].replace(/<meta charset[^>]*>\s*/, '').replace(/<meta name="viewport"[^>]*>\s*/, '').replace(/<script[^>]*><\/script>/g, '');
const body = h.match(/<body>([\s\S]*?)<\/body>/)[1].replace(/<script type="module"[^>]*><\/script>/, '');
const page = `${head.trim()}\n${body.trim()}\n<script type="application/json" id="rj-assets">${JSON.stringify(A)}</script>\n<script>${shim}</script>\n<script type="module">${js.replace(/<\/script/gi, '<\/script')}</script>\n`;
const out = process.argv[2]; fs.writeFileSync(out, page); console.log('wrote', out, (page.length / 1e6).toFixed(2), 'MB,', used.size, 'files inside');
