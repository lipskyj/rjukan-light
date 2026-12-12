// node tools/r7b-face.mjs : the heliostat's mirror face (the bright sky in R03_mirror_front) -> public/img/look/mirror-face.webp
import sharp from 'sharp';
const f = 'assets-in/handoff-2026-11-24/generated/R03_mirror_front.png', { data, info } = await sharp(f).raw().toBuffer({ resolveWithObject: true });
let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; const W = info.width, C = info.channels;
for (let y = 0; y < info.height; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * C, r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
  if (a > 200 && b > r + 35 && b > 150) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
console.log('face bbox', x0, y0, x1, y1);
const m = Math.round((x1 - x0) * .03);
await sharp(f).extract({ left: x0 + m, top: y0 + m, width: x1 - x0 - 2 * m, height: y1 - y0 - 2 * m }).resize(512, 512, { fit: 'fill' }).removeAlpha().webp({ quality: 85 }).toFile('public/img/look/mirror-face.webp');
console.log('ok');
