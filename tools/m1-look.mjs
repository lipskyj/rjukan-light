// side by side for the most-changed screenshot pairs: before | after | where pixels differ (red)
import sharp from 'sharp';
import fs from 'node:fs';
const all = JSON.parse(fs.readFileSync('qa-m1/pixel-diff.json', 'utf8')), F = process.argv[3] ? new RegExp(process.argv[3]) : null;
const rows = (F ? all.filter(r => F.test(r.pair)) : all).slice(0, +(process.argv[2] || 4));
const tiles = [];
for (const r of rows) {
  const [a, b] = r.pair.split(' ↔ ');
  const [x, y] = await Promise.all([a, b].map(f => sharp('qa-m1/' + f).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  const { width: w, height: h } = x.info, d = Buffer.alloc(w * h * 3);
  for (let k = 0; k < x.data.length; k += 3) { const m = Math.max(...[0, 1, 2].map(c => Math.abs(x.data[k + c] - y.data[k + c]))); if (m > 40) { d[k] = 255; d[k + 1] = 40; d[k + 2] = 40; } else { const g = x.data[k] * .25; d[k] = d[k + 1] = d[k + 2] = g; } }
  const diff = await sharp(d, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  for (const [i, buf] of [await sharp('qa-m1/' + a).png().toBuffer(), await sharp('qa-m1/' + b).png().toBuffer(), diff].entries()) tiles.push({ input: await sharp(buf).resize(195).toBuffer(), left: i * 200, top: tiles.length / 3 * 0 });
}
const W = 600, H = 422 * rows.length;
const comp = rows.flatMap((_, ri) => tiles.slice(ri * 3, ri * 3 + 3).map((t, i) => ({ input: t.input, left: i * 200, top: ri * 427 })));
await sharp({ create: { width: W, height: H + 5 * rows.length, channels: 3, background: '#ffffff' } }).composite(comp).png().toFile('qa-m1/look.png');
console.log(rows.map(r => r.pair).join('\n'));
