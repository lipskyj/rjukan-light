import sharp from 'sharp'; import fs from 'node:fs';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync('look/ab-painted/raw')) await sharp(`look/ab-painted/raw/${f}`).webp({ quality: 82 }).toFile(`${out}/${f.replace('.png', '.webp')}`);
console.log(fs.readdirSync(out).map(f => f + ' ' + fs.statSync(`${out}/${f}`).size).join('\n'));
