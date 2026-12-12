// Round 8: blind pairs old (frozen5) / new (frozen6), random order and sides; the key goes to argv[2], outside the critic's folder
import sharp from 'sharp'; import fs from 'fs'; import crypto from 'crypto';
const D = 'C:/Dev/_rjukan-frozen6/qa/critic6/', O = D + 'blind/', KEY = process.argv[2];
fs.mkdirSync(O, { recursive: true });
const V = ['v01-square-0900','v02-peaks-from-square','v03-aim-before','v04-aim-after-hit','v05-square-lit-ground','v06-ledge-thor-card','v07-cellar-bench-hit','v08-top-station','v09-workshop-door','v10-square-1450','v11-first-screen','v12-first-view','v13-journal','x-ingrid-in-light','x-after-hit','x-mirror-ledge'];
const order = V.map(v => [crypto.randomInt(1e9), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]); const key = {};
for (let i = 0; i < order.length; i++) { const v = order[i], n = i + 1, flip = crypto.randomInt(2) === 1;
  const L = D + (flip ? 's6/' : 's5/') + v + '.png', R = D + (flip ? 's5/' : 's6/') + v + '.png';
  await sharp({ create: { width: 1366, height: 1544, channels: 3, background: '#ff00ff' } }).composite([{ input: L, left: 0, top: 0 }, { input: R, left: 0, top: 776 }]).jpeg({ quality: 86 }).toFile(O + `pair-${String(n).padStart(2, '0')}.jpg`);
  key[n] = { view: v, top: flip ? 'new' : 'old', bottom: flip ? 'old' : 'new' }; }
fs.writeFileSync(KEY, JSON.stringify(key, null, 1)); console.log(order.length, 'pairs');
