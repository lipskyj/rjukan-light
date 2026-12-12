// node tools/r7c-pair.mjs <out.png> <a.png> <b.png> [left top width height] [scale] : two crops of the same region stacked (a on top) for a quick look
import sharp from 'sharp';
const [,, out, a, b, l = 0, t = 0, w = 1366, h = 768, s = 1] = process.argv, W = Math.round(w * s), Hh = Math.round(h * s);
const crop = f => sharp(f).extract({ left: +l, top: +t, width: +w, height: +h }).resize(W, Hh).toBuffer();
await sharp({ create: { width: W, height: Hh * 2 + 6, channels: 3, background: '#f0f' } }).composite([{ input: await crop(a), top: 0, left: 0 }, { input: await crop(b), top: Hh + 6, left: 0 }]).png().toFile(out);
