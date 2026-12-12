// node tools/r7-birch.mjs -> public/img/look/birch-atlas.webp (2 cells of 384x512: birch a thin, b wide; trimmed, bottom-centred)
import sharp from 'sharp';
const SRC = 'assets-in/handoff-2026-11-24/generated/', CW = 384, CH = 512, parts = [];
for (const [i, n] of ['R02_birch_a', 'R02_birch_b'].entries()) {
  const t = await sharp(SRC + n + '.png').ensureAlpha().trim({ threshold: 10 }).toBuffer({ resolveWithObject: true });
  const k = Math.min(CW / t.info.width, CH / t.info.height), w = Math.round(t.info.width * k), h = Math.round(t.info.height * k);
  parts.push({ input: await sharp(t.data).resize(w, h).png().toBuffer(), left: i * CW + Math.round((CW - w) / 2), top: CH - h });
  console.log(n, t.info.width, t.info.height, '->', w, h);
}
await sharp({ create: { width: CW * 2, height: CH, channels: 4, background: { r: 60, g: 60, b: 60, alpha: 0 } } }).composite(parts).webp({ quality: 85, alphaQuality: 95 }).toFile('public/img/look/birch-atlas.webp');
