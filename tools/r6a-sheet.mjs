// node tools/r6a-sheet.mjs out.png a.png b.png c.png d.png → a 2x2 sheet at half size (for looking, not for judging)
import sharp from 'sharp';
const [out, ...ins] = process.argv.slice(2); const tw = 683, th = 384;
const tiles = await Promise.all(ins.map(f => sharp(f).resize(tw, th).toBuffer()));
const cols = 2, rows = Math.ceil(tiles.length / cols);
await sharp({ create: { width: tw * cols, height: th * rows, channels: 3, background: '#000' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * tw, top: Math.floor(i / cols) * th }))).png().toFile(out);
console.log(out);
