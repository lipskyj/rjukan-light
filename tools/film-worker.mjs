// The film worker (Jonatan, 2026-10-29: "film changes" automatic). Runs on Jonatan's PC every few minutes (Task Scheduler,
// tools/film-worker-install.cmd). For every team version whose film cards were edited in the storyboard's film editor:
//   changed words on screen, deleted shots, a new shot order → it rebuilds that film from its Motion source and uploads it;
//   the version then plays its own film (/api/board?op=filmfile). Notes and new shots → marked "waiting for Claude".
// The same edit is never built twice (its plan fingerprint is stored with the film's state).
// node tools/film-worker.mjs [--once-version N] [--dry]   ·  settings: tools/film-worker.json  ·  log: tools/film-worker.log
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
// long builds run without blocking node, so its open connections to the site stay healthy (a blocked minute broke the upload)
const sh = async (cmd, a, o = {}) => (await promisify(execFile)(cmd, a, { maxBuffer: 64 << 20, ...o })).stdout.toString();
import { cutPlan, planHash } from '../src/filmcut.js';
const ROOT = path.resolve(import.meta.dirname, '..');
const CFG = JSON.parse(fs.readFileSync(process.env.FILMWORKER_CFG || path.join(ROOT, 'tools', 'film-worker.json'), 'utf8'));
// CFG: { site, team, src (docs/films with <film>_src), player (Motion player dir), assets ({film: dir with the film's assets}), fonts, exportJs }
const LOG = path.join(ROOT, 'tools', 'film-worker.log'), LOCK = path.join(os.tmpdir(), 'rjukan-film-worker.lock');
const log = (...a) => { const l = new Date().toISOString().slice(0, 19) + ' ' + a.join(' '); fs.appendFileSync(LOG, l + '\n'); console.log(l); };
const args = process.argv.slice(2), DRY = args.includes('--dry'), ONLY = +(args[args.indexOf('--once-version') + 1] || 0) || 0;
const FILMS = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'storyboard', 'films.json'), 'utf8'));

// one worker at a time (a build takes a minute or two; a stale lock older than 30 minutes is ignored)
try { const st = fs.statSync(LOCK); if (Date.now() - st.mtimeMs < 30 * 60e3) process.exit(0); } catch {}
fs.writeFileSync(LOCK, String(process.pid));
const api = (q, o = {}) => fetch(CFG.site + '/api/board' + q, { ...o, headers: { 'x-team': CFG.team, ...(o.headers || {}) } });
const state = (n, f, body) => DRY ? log('DRY state', n, f, JSON.stringify(body)) : api(`?op=filmstate&n=${n}&f=${f}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// file by file: fs.cpSync crashes node on the Google Drive (H:) folder
function copyDir(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const e of fs.readdirSync(a, { withFileTypes: true })) e.isDirectory() ? copyDir(path.join(a, e.name), path.join(b, e.name)) : fs.writeFileSync(path.join(b, e.name), fs.readFileSync(path.join(a, e.name)));
}
// the film's source with the edit applied, in a fresh folder; returns { dir, missed } (lines that could not be found in the source)
function applyPlan(film, plan) {
  const from = path.join(CFG.src, film + '_src'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rjfilm-' + film + '-'));
  for (const sub of ['modules', 'assets']) if (fs.existsSync(path.join(from, sub))) copyDir(path.join(from, sub), path.join(dir, sub));
  fs.writeFileSync(path.join(dir, 'cut.js'), fs.readFileSync(path.join(from, 'cut.js')));
  const missed = [];
  for (const l of plan.lines) {
    const fjs = path.join(dir, 'modules', `scene-${l.shot}.js`); let js = fs.existsSync(fjs) ? fs.readFileSync(fjs, 'utf8') : '';
    // the words sit in the scene as typed, in an HTML string or a quoted option; replace that exact text once
    const forms = [l.from, l.from.replace(/'/g, "\\'"), l.from.replace(/ /g, '&nbsp;')], esc = t => t.replace(/'/g, "\\'").replace(/</g, '&lt;');
    const hit = forms.find(t => js.includes(t));
    if (!hit) { missed.push(l); continue; }
    js = js.replace(hit, () => (hit === forms[1] ? esc(l.to) : l.to.replace(/</g, '&lt;'))); fs.writeFileSync(fjs, js);
  }
  // shot order and deleted shots: the film plays its scenes in scenes.json order
  const sj = path.join(dir, 'modules', 'scenes.json'), S = JSON.parse(fs.readFileSync(sj, 'utf8'));
  const keep = (plan.order.length ? plan.order : S.scenes.map(x => x.id)).filter(id => !plan.drop.includes(id));
  S.scenes = keep.map(id => S.scenes.find(x => x.id === id)).filter(Boolean);
  fs.writeFileSync(sj, JSON.stringify(S));
  return { dir, missed, dur: S.scenes.reduce((a, x) => a + x.dur, 0) };
}

try {
  const index = await (await api('?op=versions')).json();
  for (const meta of index) {
    if (ONLY && meta.n !== ONLY) continue;
    const v = await (await api(`?op=version&n=${meta.n}`)).json();
    for (const st of v.board.parts.flatMap(p => p.steps).filter(x => x.type === 'film' && x.cut)) {
      const film = path.basename(st.src || '', '.mp4'), F = FILMS[st.src]; if (!F) continue;
      const plan = cutPlan(st.cut, F), h = plan.auto ? planHash(plan.key) : 'manual', now = v.films?.[film];
      if (now && now.h === h && ['ready', 'manual'].includes(now.state)) continue;          // already done
      if (!plan.auto) { if (plan.manual.length) { await state(v.n, film, { state: 'manual', h, msg: 'הערות ושוטים חדשים' }); log('v' + v.n, film, 'manual only'); } continue; }
      log('v' + v.n, film, 'build', JSON.stringify({ lines: plan.lines.length, drop: plan.drop, order: plan.order.length ? plan.order : 'same' }));
      await state(v.n, film, { state: 'building', h });
      try {
        const { dir, missed, dur } = applyPlan(film, plan);
        if (missed.length) log('v' + v.n, film, 'lines not found in the source (left for Claude):', missed.map(m => m.shot + ':' + m.from).join(' | '));
        const raw = path.join(dir, film + '-raw.mp4'), out = path.join(dir, film + '.mp4');
        if (DRY) { log('DRY would export', dir, '→', out); continue; }
        await sh(process.execPath, [CFG.exportJs, CFG.player, dir, raw, '720', '30'], { env: { ...process.env, FONTS: CFG.fonts }, timeout: 20 * 60e3 });
        // the player's export is ~18 MB; the game's films are 720p H.264 ~0.7 Mb/s + AAC 96k (3-4 MB), which also fits the upload
        await sh(CFG.ffmpeg || 'ffmpeg', ['-y', '-v', 'error', '-i', raw, '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '26', '-maxrate', '1100k', '-bufsize', '2200k',
          '-c:a', 'aac', '-b:a', '96k', '-ar', '48000', '-movflags', '+faststart', out], { timeout: 10 * 60e3 });
        const got = +(await sh(CFG.ffprobe || 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out])).trim();
        if (!(Math.abs(got - dur) < 1.5)) throw new Error(`length ${got}s, expected ${dur}s`);
        const buf = fs.readFileSync(out), msg = [plan.manual.length ? 'ההערות: Claude' : '', missed.length ? `${missed.length} שורות: Claude` : ''].filter(Boolean).join(' · ');
        const r = await api(`?op=filmfile&n=${v.n}&f=${film}&h=${h}&msg=${encodeURIComponent(msg)}`, { method: 'POST', headers: { 'content-type': 'video/mp4' }, body: buf });
        if (!r.ok) throw new Error('upload ' + r.status);
        log('v' + v.n, film, 'ready', (buf.length / 1e6).toFixed(1) + ' MB', got.toFixed(1) + ' s', msg);
        fs.rmSync(dir, { recursive: true, force: true });
      } catch (e) { log('v' + v.n, film, 'ERROR', e.message.slice(0, 300)); await state(v.n, film, { state: 'error', h, msg: e.message.slice(0, 120) }); }
    }
  }
} catch (e) { log('worker ERROR', e.message); }
finally { fs.rmSync(LOCK, { force: true }); fs.writeFileSync(path.join(ROOT, 'tools', 'film-worker.last'), new Date().toISOString() + ' ran against ' + CFG.site + '\n'); }   // proof the schedule runs
