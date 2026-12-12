// node tools/r6a-px.mjs img.png x,y,w,h [x,y,w,h ...] → mean sRGB of each box (for checking tones by script)
import sharp from 'sharp';
const [f, ...boxes] = process.argv.slice(2);
for (const b of boxes) { const [x, y, w, h] = b.split(',').map(Number); const { data, info } = await sharp(f).extract({ left: x, top: y, width: w, height: h }).raw().toBuffer({ resolveWithObject: true });
  const s = [0, 0, 0]; for (let i = 0; i < data.length; i += info.channels) for (let c = 0; c < 3; c++) s[c] += data[i + c]; const n = data.length / info.channels; console.log(b, s.map(v => Math.round(v / n)).join(' ')); }
