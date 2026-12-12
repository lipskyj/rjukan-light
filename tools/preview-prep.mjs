// Prepares a built dist/ for the private preview Artifact (https://claude.ai/artifact/GrHLaNetEjNDX1iK8W3gai).
//   node tools/preview-prep.mjs <dist dir> <out dir>
// - copies dist without storyboard/ (not needed by the open valley)
// - defaults location.search to ?open=1&intro=0 in the js (the Artifact page has no query string)
// - renames every .glb to .glb.wasm (the Artifact store refuses .glb) on disk, in the js and in models/lib/manifest.json
// - turns index.html into a page body (the Artifact service adds the html skeleton)
// Then publish out/index.html with `files` = every other file, in batches under 255 files.
import fs from 'fs'; import path from 'path';
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('usage: node tools/preview-prep.mjs <dist> <out>'); process.exit(1); }
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true, filter: s => !path.relative(src, s).split(path.sep).includes('storyboard') });
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
let glb = 0, js = 0;
for (const f of walk(out)) {
  if (f.endsWith('.glb')) { fs.renameSync(f, f + '.wasm'); glb++; continue; }
  if (f.endsWith('.js') && f.includes(path.sep + 'assets' + path.sep)) {
    let t = fs.readFileSync(f, 'utf8'), t0 = t;
    t = t.replace(/(?<![\w.$])location\.search(?![\w$])/g, `(location.search||"${process.env.SEARCH || '?open=1&intro=0'}")`);   // SEARCH=?open=1&intro=0&hub=1 for the square hub preview
    t = t.replace(/\.glb(?![\w.])/g, '.glb.wasm');
    if (t !== t0) { fs.writeFileSync(f, t); js++; }
  }
}
for (const m of walk(out).filter(f => f.endsWith('manifest.json') && f.includes('models'))) fs.writeFileSync(m, fs.readFileSync(m, 'utf8').replace(/\.glb(?![\w.])/g, '.glb.wasm'));
const ix = path.join(out, 'index.html');
let h = fs.readFileSync(ix, 'utf8');
h = h.replace(/<!doctype[^>]*>/i, '').replace(/<\/?html(\s[^>]*)?>/gi, '').replace(/<\/?head(\s[^>]*)?>/gi, '').replace(/<\/?body(\s[^>]*)?>/gi, '')   // whole tag names only: <head must not eat <header.replace(/<meta charset[^>]*>/i, '').replace(/<meta name="viewport"[^>]*>/i, '');
const head = '<meta name="claude:viewport-fit-sides" content="cover">\n<script>document.documentElement.lang="he";document.documentElement.dir="rtl";</script>\n<style>:root{direction:rtl;padding:0 !important}body{margin:0;background:#17365e}</style>\n';
h = h.trim().replace(/(<title>[^<]*<\/title>\n?)/, '$1' + head);
fs.writeFileSync(ix, h + '\n');
const files = walk(out).filter(f => f !== ix).map(f => path.relative(out, f).split(path.sep).join('/'));
fs.writeFileSync(path.join(path.dirname(out), path.basename(out) + '-files.json'), JSON.stringify(files, null, 1));
console.log(`glb renamed ${glb}, js patched ${js}, files besides the page ${files.length}`);
