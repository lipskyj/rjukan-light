import sharp from 'sharp';
const jobs = [['vemork1911', 'vemork', 760], ['kross', 'kross', 760], ['eyde1910', 'eyde', 520], ['shadow2019', 'shadow', 900]];
for (const [src, out, w] of jobs) { const i = await sharp(`raw/${src}.jpg`).resize({ width: w }).webp({ quality: 74 }).toFile(`src/img/${out}.webp`); console.log(out, i.width, i.height, i.size); }
