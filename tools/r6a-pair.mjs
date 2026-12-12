// node tools/r6a-pair.mjs <item> view1,view2[,view3] → qa/r6a/blind/<item>-A.png and -B.png (old/new in a random order, views stacked)
// and the key in qa/r6a/blind/<item>-key.txt (which side is new). For the blind judge, who sees only A and B.
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'fs';
const [item, views] = process.argv.slice(2), V = views.split(','), D = 'qa/r6a', O = D + '/blind'; mkdirSync(O, { recursive: true });
const w = V.length > 2 ? 1024 : 1366, h = Math.round(w * 768 / 1366);
const side = async tag => { const B = await Promise.all(V.map(v => sharp(`${D}/${v}-${tag}.png`).resize(w, h).toBuffer()));
  return sharp({ create: { width: w, height: h * V.length + 8 * (V.length - 1), channels: 3, background: '#111' } }).composite(B.map((b, i) => ({ input: b, left: 0, top: i * (h + 8) }))).png(); };
const newIsA = Math.random() < .5;
await (await side(newIsA ? 'new' : 'old')).toFile(`${O}/${item}-A.png`);
await (await side(newIsA ? 'old' : 'new')).toFile(`${O}/${item}-B.png`);
writeFileSync(`${O}/${item}-key.txt`, `new is ${newIsA ? 'A' : 'B'}\n`);
console.log(item, 'done');
