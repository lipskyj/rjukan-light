// node tools/r7c-grid.mjs <in> <out> [step] : the picture with a labelled pixel grid (for hand-read crop rectangles)
import sharp from 'sharp';
const [,, i, o, st = 50] = process.argv; const m = await sharp(i).metadata(), s = +st; let svg = `<svg width="${m.width}" height="${m.height}" xmlns="http://www.w3.org/2000/svg">`;
for (let x = 0; x < m.width; x += s) svg += `<line x1="${x}" y1="0" x2="${x}" y2="${m.height}" stroke="${x % (s * 4) ? '#f0f8' : '#f00'}" stroke-width="1"/>` + (x % (s * 2) ? '' : `<text x="${x + 2}" y="12" font-size="11" fill="#ff0">${x}</text>`);
for (let y = 0; y < m.height; y += s) svg += `<line x1="0" y1="${y}" x2="${m.width}" y2="${y}" stroke="${y % (s * 4) ? '#f0f8' : '#f00'}" stroke-width="1"/><text x="2" y="${y + 12}" font-size="11" fill="#0ff">${y}</text>`;
await sharp(i).flatten({ background: '#808080' }).composite([{ input: Buffer.from(svg + '</svg>') }]).png().toFile(o);
