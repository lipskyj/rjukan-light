// node tools/r7b-tex.mjs : round 7 slice 2 surfaces from the owner's GPT pictures (assets-in/handoff-2026-11-24/generated) -> public/img/look/*.webp
import sharp from 'sharp';
const G = 'assets-in/handoff-2026-11-24/generated/', O = 'public/img/look/';
const jobs = [['R17_slope_forest', 'slope-forest', 1024, 1024], ['R17_slope_rock', 'slope-rock', 1024, 1024], ['R16_snow_clean', 'snow-clean', 1024, 1024], ['R16_snow_tracks', 'snow-tracks', 1024, 1024], ['R18_sky', 'sky', 2048, 1024, 92]];
for (const [i, o, w, h, q = 82] of jobs) { const r = await sharp(G + i + '.png').resize(w, h).webp({ quality: q }).toFile(O + o + '.webp'); console.log(o, r.width, r.height, (r.size / 1024).toFixed(0) + ' KB'); }
