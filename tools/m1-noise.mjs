// noise floor: two runs of the SAME old build (base vs basew) on screens where both paths are still identical,
// next to old vs new (base vs m1) on the same screens. If the two numbers match, the remaining pixel change is 3D randomness.
import sharp from 'sharp'; import fs from 'node:fs';
const pct = async (a, b) => { const [x, y] = await Promise.all([a, b].map(f => sharp('qa-m1/' + f).removeAlpha().raw().toBuffer())); let c = 0; for (let k = 0; k < x.length; k += 3) if (Math.max(Math.abs(x[k] - y[k]), Math.abs(x[k + 1] - y[k + 1]), Math.abs(x[k + 2] - y[k + 2])) > 40) c++; return 100 * c / (x.length / 3); };
const names = fs.readdirSync('qa-m1').filter(f => /^base_\d+/.test(f)).sort().slice(0, +(process.argv[2] || 16)).map(f => f.slice(4));
let s1 = 0, s2 = 0; const rows = [];
for (const n of names) { const a = await pct('base' + n, 'basew' + n), b = await pct('base' + n, 'm1' + n); s1 += a; s2 += b; rows.push(`${n.padEnd(16)} old-vs-old ${a.toFixed(2)}%   old-vs-new ${b.toFixed(2)}%`); }
rows.push(`MEAN over ${names.length} screens: old-vs-old ${(s1 / names.length).toFixed(2)}%   old-vs-new ${(s2 / names.length).toFixed(2)}%`);
console.log(rows.join('\n')); fs.writeFileSync('qa-m1/noise.txt', rows.join('\n'));
