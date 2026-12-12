// node tools/bake-tex.mjs [url] → public/img/3d/<key>.webp: paints the code textures of src/tex3d.js once (look.html?bake) and saves them,
// so the game loads small pictures instead of painting for ~20 s. Run it again after changing a generator in tex3d.js.
import { chromium } from 'playwright'; import fs from 'node:fs'; import sharp from 'sharp';
const URL = process.argv[2] || 'http://127.0.0.1:5414/look.html?bake', OUT = 'public/img/3d';
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const p = await b.newPage(); await p.goto(URL, { timeout: 180000 });
const imgs = await p.evaluate(() => Object.fromEntries(Object.entries(window.LOOK.bakeAll()).map(([k, c]) => [k, c.toDataURL('image/png')])));
for (const [k, u] of Object.entries(imgs)) {
  const png = Buffer.from(u.split(',')[1], 'base64'), alpha = k === 'plaza';
  await sharp(png).webp(alpha ? { quality: 86, alphaQuality: 90 } : { quality: 84 }).toFile(`${OUT}/${k}.webp`);
  console.log(k, (fs.statSync(`${OUT}/${k}.webp`).size / 1024).toFixed(0), 'KB');
}
await b.close();
