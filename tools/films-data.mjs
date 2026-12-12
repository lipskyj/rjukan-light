// The storyboard's film editor data: for every film in the game, its shots (from the Motion source in the project's
// docs/films/<film>_src/modules: scenes.json + scene-<id>.js), each with its start time, length, and the Hebrew lines it shows,
// plus one still per shot (ffmpeg, from the MP4 the game plays). Writes public/storyboard/films.json + public/storyboard/films/*.jpg.
// node tools/films-data.mjs   (run again after a film is rebuilt)
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const SRC = 'H:/האחסון שלי/AMIT-Work/Projects/2026-Rjukan-Light/docs/films';
const FILMS = ['prologue', 'open1', 'open2', 'open3', 'open4', 'film1', 'film2', 'film3', 'film4'];
const HE = /[\u0590-\u05FF]/;
fs.mkdirSync('public/storyboard/films', { recursive: true });
const out = {};
for (const f of FILMS) {
  const dir = `${SRC}/${f}_src/modules`, S = JSON.parse(fs.readFileSync(`${dir}/scenes.json`, 'utf8'));
  const mp4 = `public/films/${f}.mp4`;
  const len = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4]).toString().trim();
  let at = 0; const shots = [];
  for (const sc of S.scenes) {
    const js = fs.existsSync(`${dir}/scene-${sc.id}.js`) ? fs.readFileSync(`${dir}/scene-${sc.id}.js`, 'utf8') : '';
    // the words on screen: Hebrew text between tags, or in quoted strings (labels set from JS).
    // An apostrophe inside a word (ת'ור, 2026-11-03) and an escaped \' in a JS string are part of the words, not their end.
    const lines = [...new Set([...js.matchAll(/>((?:[^<>'`]|(?<=\p{L}|\\)'(?=\p{L}))+)</gu), ...js.matchAll(/\b(?:label|text|t|tag|line|sub|credit|title|cap)\s*:\s*'((?:[^'\\]|\\.)+)'/g)]
      .map(m => m[1].replace(/\\'/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()).filter(t => HE.test(t)))];
    const still = `${f}-${sc.id}.jpg`, mid = Math.min(len - 0.1, at + sc.dur * 0.6);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', mid.toFixed(2), '-i', mp4, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '5', `public/storyboard/films/${still}`]);
    shots.push({ id: sc.id, name: sc.name, desc: sc.desc || '', at: +at.toFixed(2), dur: sc.dur, lines, still });
    at += sc.dur;
  }
  out[`films/${f}.mp4`] = { film: f, len: +len.toFixed(2), look: S.look || '', shots };
  console.log(f, 'len', len.toFixed(1), 'scenes', at.toFixed(1), shots.map(s => `${s.id}:${s.lines.length}`).join(' '));
}
fs.writeFileSync('public/storyboard/films.json', JSON.stringify(out));
