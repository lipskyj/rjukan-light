// dist-single → one self-contained page for the Artifact (the host adds the html/head/body skeleton).
// SINGLE=1 npx vite build && node tools/pack.mjs <out.html>
import fs from 'node:fs'; import path from 'node:path';
const D = path.resolve(import.meta.dirname, '..', 'dist-single'); let h = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
h = h.replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+)"><\/script>/, (_, f) => '');
const js = fs.readdirSync(path.join(D, 'assets')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(D, 'assets', f), 'utf8')).join('\n');
const css = fs.readdirSync(path.join(D, 'assets')).filter(f => f.endsWith('.css')).map(f => fs.readFileSync(path.join(D, 'assets', f), 'utf8')).join('\n');
h = h.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/[^"]+\.css">/, '');
const head = h.match(/<head>([\s\S]*?)<\/head>/)[1].replace(/<meta charset[^>]*>\s*/, '').replace(/<meta name="viewport"[^>]*>\s*/, '');
const body = h.match(/<body>([\s\S]*?)<\/body>/)[1].replace(/<script type="module"[^>]*><\/script>/, '');
const title = head.match(/<title>.*?<\/title>/)[0];
const page = `${title}\n<script>document.documentElement.lang="he";document.documentElement.dir="rtl";</script>\n${head.replace(title, '').trim()}\n<style>${css}</style>\n${body.trim()}\n<script type="module">${js.replace(/<\/script/g, '<\/script')}</script>\n`;
const out = process.argv[2]; fs.writeFileSync(out, page); console.log('wrote', out, (page.length / 1e6).toFixed(2), 'MB');
