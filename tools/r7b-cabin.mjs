// node tools/r7b-cabin.mjs : the red body of the owner's cable-car cabin (R12_cabin_side, without the hanger and roof) -> public/img/look/cabin-side.webp
import sharp from 'sharp';
const f = 'assets-in/handoff-2026-11-24/generated/R12_cabin_side.png', { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true });
const W = info.width, C = info.channels; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0, ay0 = 1e9, ay1 = 0;
for (let y = 0; y < info.height; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * C, r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
  if (a > 200) { ay0 = Math.min(ay0, y); ay1 = Math.max(ay1, y); }
  if (a > 200 && r > 110 && g < 70 && b < 70) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
console.log('red bbox', x0, y0, x1, y1, 'alpha rows', ay0, ay1);
await sharp(f).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).resize(512, 384, { fit: 'fill' }).flatten({ background: '#7a2418' }).webp({ quality: 85 }).toFile('public/img/look/cabin-side.webp');
console.log('ok');
