// node tools/r7-atlas.mjs -> public/img/look/spruce-atlas.webp (3 cells of 384x512: spruce a, c, b; trimmed, bottom-centred)
// and public/img/look/mirror-*.webp (the R03 mirror cut-outs, trimmed, 512 high). Source: assets-in/handoff-2026-11-24/generated/
import sharp from 'sharp';
import { mkdirSync } from 'fs';
const SRC = 'assets-in/handoff-2026-11-24/generated/', OUT = 'public/img/look/'; mkdirSync(OUT, { recursive: true });
const CW = 384, CH = 512, cells = ['R01_spruce_a', 'R01_spruce_c', 'R01_spruce_b'];
const parts = [];
for (const [i, n] of cells.entries()) {
  const t = await sharp(SRC + n + '.png').ensureAlpha().trim({ threshold: 10 }).toBuffer({ resolveWithObject: true });
  const k = Math.min(CW / t.info.width, CH / t.info.height), w = Math.round(t.info.width * k), h = Math.round(t.info.height * k);
  const img = await sharp(t.data).resize(w, h).png().toBuffer();
  parts.push({ input: img, left: i * CW + Math.round((CW - w) / 2), top: CH - h });
  console.log(n, t.info.width, t.info.height, '->', w, h);
}
await sharp({ create: { width: CW * 3, height: CH, channels: 4, background: { r: 30, g: 45, b: 38, alpha: 0 } } }).composite(parts).webp({ quality: 82, alphaQuality: 90 }).toFile(OUT + 'spruce-atlas.webp');
for (const n of ['front', 'front_left', 'front_right', 'side', 'back']) {
  const t = await sharp(SRC + 'R03_mirror_' + n + '.png').ensureAlpha().trim({ threshold: 10 }).toBuffer({ resolveWithObject: true });
  await sharp(t.data).resize({ height: 512 }).webp({ quality: 85, alphaQuality: 90 }).toFile(OUT + 'mirror-' + n + '.webp');
  console.log('mirror', n, t.info.width, t.info.height);
}
