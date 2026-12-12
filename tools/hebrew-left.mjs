// Lists Hebrew text that still lives in code (not in content/rjukan.content.json). node tools/hebrew-left.mjs [file…]
import fs from 'node:fs';
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['src/parts.js', 'src/ui.js', 'src/main.js', 'index.html', 'src/world.js', 'src/troll.js'];
const json = JSON.stringify(JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8')));
const RUN = /[֐-׿][֐-׿\s,.!?:;"׳״־…–\-0-9()]*[֐-׿.!?…:)"]/g;
let total = 0;
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  const lines = fs.readFileSync(f, 'utf8').split('\n'); const hits = [];
  lines.forEach((l, i) => { if (/^\s*\/\//.test(l)) return; for (const r of l.match(RUN) || []) if (!json.includes(r)) hits.push(`${i + 1}: ${r}`); });
  total += hits.length; console.log(`== ${f}: ${hits.length}`); if (process.env.V) hits.forEach(h => console.log('  ' + h));
}
console.log('TOTAL in code, not in content:', total);
