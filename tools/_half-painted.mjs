import sharp from 'sharp'; import fs from 'node:fs';
const d = 'look/ab-painted/raw'; fs.mkdirSync('look/ab-painted/half', { recursive: true });
for (const f of fs.readdirSync(d)) await sharp(`${d}/${f}`).resize(683).png().toFile(`look/ab-painted/half/${f}`);
console.log('half done');
