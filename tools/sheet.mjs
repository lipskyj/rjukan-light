// node tools/sheet.mjs <round dir> → <dir>-sheet.jpg (8 views, 2 columns) for a quick look
import sharp from 'sharp';
const d = process.argv[2], f = ['1-overview', '2-closeup', '3-low', '5-mirrors', '6-heliostat', '7-vemork', 'p-square', '4-wireframe'];
const ims = await Promise.all(f.map(n => sharp(`${d}/${n}.png`).resize(683, 384).toBuffer()));
await sharp({ create: { width: 1366, height: 1536, channels: 3, background: '#000' } }).composite(ims.map((b, i) => ({ input: b, left: (i % 2) * 683, top: Math.floor(i / 2) * 384 }))).jpeg({ quality: 80 }).toFile(`${d}-sheet.jpg`);
