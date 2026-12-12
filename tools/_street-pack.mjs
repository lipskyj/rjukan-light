// one-off: copy the built street page and only the files it loads into the Drive project folder for the Artifact; .glb → .glb.wasm (artifacts
// do not serve .glb) with the names rewritten in the chunks; the stills next to it
import fs from 'node:fs'; import path from 'node:path';
const OUT = process.argv[2], list = JSON.parse(fs.readFileSync('look/street-build/built-files.json', 'utf8'));
fs.mkdirSync(OUT, { recursive: true }); let n = 0, bytes = 0;
for (const f of ['streetbuild.html', ...list]) {
  const src = 'dist-street/' + f, dst = path.join(OUT, f.endsWith('.glb') ? f + '.wasm' : f); fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (f.endsWith('.js')) fs.writeFileSync(dst, fs.readFileSync(src, 'utf8').replace(/\.glb`/g, '.glb.wasm`').replace(/\.glb(['"])/g, '.glb.wasm$1'));
  else fs.copyFileSync(src, dst); n++; bytes += fs.statSync(dst).size;
}
fs.mkdirSync(path.join(OUT, 'stills'), { recursive: true });
for (const s of fs.readdirSync('look/street-build/stills')) fs.copyFileSync('look/street-build/stills/' + s, path.join(OUT, 'stills', s));
console.log(n, 'files', (bytes / 1e6).toFixed(1), 'MB');
