// node tools/r7c-ab.mjs : blind pairs for the slice-3 A/B, one item at a time against the build before it (all slice-3 items off):
// qa/r7c/ab/pNN.png (picture 1 on top, 2 below; random order); key in qa/r7c/ab-key.txt. ITEMS=1,2 limits the items.
import sharp from 'sharp'; import fs from 'node:fs';
const V = { 1: 'bcd', 2: 'bcr', 3: 'bsq', 4: 'bcd', 5: 'dv', 6: 'bce', 7: 'g', 8: 'sf', 9: 'cd' }, only = process.env.ITEMS?.split(',');
let n = 0; const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(Date.now() % 100000 + 11), key = [];
for (const [k, views] of Object.entries(V)) { if (only && !only.includes(k)) continue; for (const v of views) {
  const nw = `only${k}`, flip = rnd() < .5, top = flip ? nw : 'before', bot = flip ? 'before' : nw, id = 'p' + String(++n).padStart(2, '0');
  const [a, b] = await Promise.all([top, bot].map(t => sharp(`qa/r7c/${v}-${t}.png`).resize(1000, 562).toBuffer()));
  await sharp({ create: { width: 1000, height: 1130, channels: 3, background: '#fff' } }).composite([{ input: a, top: 0, left: 0 }, { input: b, top: 568, left: 0 }]).png().toFile(`qa/r7c/ab/${id}.png`);
  key.push(`${id} item ${k} view ${v}: new is ${flip ? 1 : 2} (top=${top}, bottom=${bot})`);
} }
fs.writeFileSync('qa/r7c/ab-key.txt', key.join('\n') + '\n'); console.log(n, 'pairs');
