// node tools/r7c-tex.mjs : round 7 slice 3 pictures from the owner's GPT pictures (assets-in/handoff-2026-11-24/generated) -> public/img/look/*.webp
// R27 sunlit slope; R26 power station front / back / side (crops of the wall below the roof line: no sky) + a window-glow mask each;
// R28 one riveted pipe segment (collar to collar, turned so the pipe runs along x); the row-house atlas from the R15 wall crops.
import sharp from 'sharp';
const G = 'assets-in/handoff-2026-11-24/generated/', O = 'public/img/look/';
const say = (n, r) => console.log(n, r.width, r.height, (r.size / 1024).toFixed(0) + ' KB');
say('slope-sunlit', await sharp(G + 'R27_slope_sunlit.png').resize(1024, 1024).webp({ quality: 82 }).toFile(O + 'slope-sunlit.webp'));
// the lit windows only (warm and bright), everything else black: the emissive map
const glow = async (buf, w, h, out) => { const { data, info } = await sharp(buf).resize(w, h).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) { const r = data[i], g = data[i + 1], b = data[i + 2], k = Math.max(0, Math.min(1, ((r - b) - 70) / 60)) * Math.max(0, Math.min(1, (r - 150) / 60)); data[i] *= k; data[i + 1] *= k; data[i + 2] *= k; }
  say(out, await sharp(data, { raw: info }).webp({ quality: 80 }).toFile(O + out + '.webp')); };
for (const [src, out, [l, t, r, b], w, h] of [['front', 'vemork-front', [400, 102, 1272, 305], 1024, 256], ['back', 'vemork-back', [400, 100, 1272, 292], 1024, 256], ['side', 'vemork-side', [688, 112, 985, 275], 512, 288]]) {
  const buf = await sharp(G + `R26_powerstation_${src}.png`).extract({ left: l, top: t, width: r - l, height: b - t }).toBuffer();
  say(out, await sharp(buf).resize(w, h).webp({ quality: 84 }).toFile(O + out + '.webp')); await glow(buf, w / 2, h / 2, out + '-glow');
}
// one pipe segment between two collars, centre strip (the shaded rims cut off), pipe axis along x
say('pipe', await sharp(await sharp(G + 'R28_pipes.png').extract({ left: 190, top: 440, width: 180, height: 360 }).flatten({ background: '#6c7076' }).toBuffer()).rotate(90).resize(512, 256).webp({ quality: 84 }).toFile(O + 'pipe.webp'));
// row houses: 3 kinds x (long wall = the back picture, gable end = the side picture's lower part), cells 512 x 320, atlas 1024 x 960
const cells = [];
for (const [i, k, sideTop] of [[0, 'redcottage', 128], [1, 'residence', 220], [2, 'whitecottage', 128]]) {
  cells.push({ input: await sharp(`${O}walls/${k}_back.webp`).resize(512, 320).toBuffer(), left: 0, top: i * 320 });
  const m = await sharp(`${O}walls/${k}_side.webp`).metadata();
  cells.push({ input: await sharp(`${O}walls/${k}_side.webp`).extract({ left: 0, top: sideTop, width: 512, height: m.height - sideTop }).resize(512, 320).toBuffer(), left: 512, top: i * 320 });
}
say('town-atlas', await sharp({ create: { width: 1024, height: 960, channels: 3, background: '#888' } }).composite(cells).webp({ quality: 82 }).toFile(O + 'town-atlas.webp'));
