// node tools/r7b-ab.mjs : blind pairs for the slice-2 A/B (qa/r7b/ab/pNN.png: picture 1 on top, 2 below; key in qa/r7b/ab-key.txt)
import sharp from 'sharp'; import fs from 'node:fs';
const steps = { A: ['before', 'A', 'bcde'], B: ['A', 'AB', 'ce'], C: ['AB', 'ABC', 'cdf'], D: ['ABC', 'ABCD', 'hbf'], E: ['ABCD', 'after', 'gc'] };
let n = 0, rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(Date.now() % 100000 + 7); const key = [];
for (const [st, [o, nw, views]] of Object.entries(steps)) for (const v of views) {
  const flip = rnd() < .5, top = flip ? nw : o, bot = flip ? o : nw, id = 'p' + String(++n).padStart(2, '0');
  const [a, b] = await Promise.all([top, bot].map(t => sharp(`qa/r7b/${v}-${t}.png`).resize(1000, 562).toBuffer()));
  await sharp({ create: { width: 1000, height: 1130, channels: 3, background: '#fff' } }).composite([{ input: a, top: 0, left: 0 }, { input: b, top: 568, left: 0 }]).png().toFile(`qa/r7b/ab/${id}.png`);
  key.push(`${id} step ${st} view ${v}: new is ${flip ? 1 : 2} (top=${top}, bottom=${bot})`);
}
fs.writeFileSync('qa/r7b/ab-key.txt', key.join('\n') + '\n'); console.log(n, 'pairs');
