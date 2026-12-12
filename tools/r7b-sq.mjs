// node tools/r7b-sq.mjs out cols cell files... : square-cell contact sheet with index numbers
import sharp from 'sharp';
const [out, cols, cw, ...fs] = process.argv.slice(2); const C = +cols, W = +cw;
const tiles = await Promise.all(fs.map(async (f, i) => sharp(await sharp(f).resize(W, W, { fit: 'contain', background: '#000' }).png().toBuffer()).composite([{ input: Buffer.from(`<svg width="${W}" height="40"><rect width="60" height="40" fill="#000"/><text x="8" y="30" font-size="28" fill="#ff0">${i}</text></svg>`), left: 0, top: 0 }]).png().toBuffer()));
await sharp({ create: { width: C * W, height: Math.ceil(fs.length / C) * W, channels: 3, background: '#000' } }).composite(tiles.map((b, i) => ({ input: b, left: (i % C) * W, top: Math.floor(i / C) * W }))).png().toFile(out); console.log('ok');
