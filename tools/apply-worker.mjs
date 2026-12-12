// "שליחה ל־Claude (החל)" made automatic: picks up the team's apply request, applies the board to the game, builds a copy,
// tests it and publishes it as a PREVIEW deploy (a draft URL: the live site does not change). The editor shows the result.
// Run by a Windows scheduled task every few minutes (only while this PC is on): node tools/apply-worker.mjs [--once-even-if-done]
// --dry: reads the request and the board, applies and builds and tests the copy, but writes nothing (no status, no content, no deploy).
//
// What it applies by itself: every field the team changed in a screen that already exists (texts, answers, right answer,
// who/pose, hints…), the part titles and the frame texts (content.ui). "Changed" = differs from the game version the board
// was copied from (board.from, see src/follow.js), so the game's own later changes are never reverted.
// What waits for Claude: new screens, moved or deleted screens and "בקשה ל־Claude" blocks (they need code in src/parts.js).
// Those are listed in the result, and the preview is still made from the rest.
//
// Writes: content/rjukan.content.json in this folder (the team's changes, so the next live deploy carries them),
// a build copy in C:/Dev/rjukan-apply/work (never this folder's dist/ or deploy-site/), a draft deploy, and the request status.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { getStore } from '@netlify/blobs';
import { changedKeys, PART_KEYS } from '../src/follow.js';

const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const HOME = 'C:/Dev/rjukan-apply', WORK = HOME + '/work', LOCK = HOME + '/worker.lock', LOG = HOME + '/worker.log';
const SITE_ID = '88ddc5a4-7dce-4849-bf80-4d32458b2124', SITE = 'https://spontaneous-daifuku-fac1fc.netlify.app';
const NODE = process.execPath, NETLIFY = 'C:/Users/USER/AMIT-Tools/netlify-cli/node_modules/.bin/netlify.cmd';
const NOTES = 'C:/Users/User/AppData/Roaming/Claude/side-session-notes/local_abd01b54-78e7-4d29-a1ab-4a6588271b61/apply-log.md';
const PORT = 5207, DRY = process.argv.includes('--dry');
fs.mkdirSync(HOME, { recursive: true });
// a field the game already has as the team wants it (e.g. Claude applied it by hand) is not a change
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const log = (...a) => { const l = `${new Date().toISOString()} ${a.join(' ')}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };

// ---------- one worker at a time ----------
if (fs.existsSync(LOCK) && Date.now() - fs.statSync(LOCK).mtimeMs < 45 * 60e3) process.exit(0);
fs.writeFileSync(LOCK, String(process.pid));
const unlock = () => { try { fs.rmSync(LOCK); } catch {} };

const token = Object.values(JSON.parse(fs.readFileSync(process.env.APPDATA + '/netlify/Config/config.json', 'utf8')).users)[0].auth.token;
const store = getStore({ name: 'rjukan-board', siteID: SITE_ID, token, consistency: 'strong' });

let req;
try {
  req = await store.get('apply/request', { type: 'json' });
  if (!req || (req.status !== 'new' && !process.argv.includes('--once-even-if-done') && !DRY)) { unlock(); process.exit(0); }
  await run();
} catch (e) {
  log('FAILED', e.stack || e);
  await status({ status: 'failed', step: 'error', error: String(e.message || e).slice(0, 400), doneAt: new Date().toISOString() }).catch(() => {});
  note(`FAILED ${req?.at}: ${String(e.message || e).slice(0, 200)}`);
} finally { unlock(); }

// writes onto the request only while it is still the same request (a newer one waits for the next run)
async function status(patch) {
  if (DRY) { Object.assign(req, patch); log('[dry] status', JSON.stringify(patch).slice(0, 200)); return; }
  const cur = await store.get('apply/request', { type: 'json' });
  Object.assign(req, patch);
  if (cur && cur.at === req.at) await store.setJSON('apply/request', Object.assign(cur, patch));
  await store.setJSON('apply/log/' + req.at, req);
}
function note(line) { if (DRY) return log('[dry] note', line); try { const old = fs.existsSync(NOTES) ? fs.readFileSync(NOTES, 'utf8') : '# Apply worker log (newest first)\n'; const [h, ...rest] = old.split('\n'); fs.writeFileSync(NOTES, [h, `- ${new Date().toISOString().slice(0, 16)} ${line}`, ...rest].join('\n')); } catch {} }

async function run() {
  log('picked up request', req.at);
  await status({ status: 'working', step: 'מחילים את השינויים', startedAt: new Date().toISOString() });

  // ---------- 1. apply the board to the game's content ----------
  const cur = await store.get('board/current', { type: 'json' });
  const B = cur?.board; if (!B?.parts) throw new Error('no team board on the server');
  if (!B.from) throw new Error('the board has no version stamp (board.from): open the editor once and send again');
  const CF = SRC + '/content/rjukan.content.json', raw = fs.readFileSync(CF, 'utf8'), C = JSON.parse(raw);
  const IDX = new Map(C.parts.flatMap(p => p.steps.map(s => [s.id, s])));
  const applied = [], waits = [];
  for (const bp of B.parts) {
    const cp = C.parts[bp.n - 1]; if (!cp) continue;
    for (const k of changedKeys(bp, cp, B.from.parts?.[bp.n - 1] || {}, PART_KEYS)) if (bp[k] !== undefined && !same(bp[k], cp[k])) { cp[k] = bp[k]; applied.push(`part ${bp.n} ${k}`); }
    for (const s of bp.steps) {
      if (s.isNew) { waits.push(`מסך חדש: ${s.type === 'request' ? 'בקשה' : s.type} (${s.id})`); continue; }
      if (s.deleted) { waits.push(`מחיקה: ${s.id}`); continue; }
      const c = IDX.get(s.id), w = B.from.steps?.[s.id]; if (!c || !w) continue;
      for (const k of changedKeys(s, c, w)) { if (k === 'type' || same(s[k], c[k])) continue; if (s[k] === undefined) delete c[k]; else c[k] = s[k]; applied.push(`${s.id} ${k}`); }
    }
    const order = bp.steps.filter(s => !s.isNew && !s.deleted).map(s => s.id), was = cp.steps.map(s => s.id).filter(id => order.includes(id));
    if (order.join() !== was.join()) waits.push(`סדר המסכים בחלק ${bp.n}`);
  }
  if (B.from.ui && B.ui) for (const k of changedKeys(B.ui, C.ui || {}, B.from.ui)) if (B.ui[k] !== undefined && !same(B.ui[k], C.ui[k])) { C.ui[k] = B.ui[k]; applied.push(`ui ${k}`); }
  // same layout as the file had (2-space JSON, its line endings), so only the changed lines differ
  const nl = raw.includes('\r\n') ? '\r\n' : '\n', newContent = applied.length ? JSON.stringify(C, null, 2).replace(/\n/g, nl) + (/\r?\n$/.test(raw) ? nl : '') : null;
  if (newContent && !DRY) fs.writeFileSync(CF, newContent);
  log('applied', applied.length, 'fields; waiting for Claude:', waits.length);
  if (!applied.length) {   // nothing new for the game (e.g. Claude already applied it by hand): no build, no deploy
    await status({ status: 'done', step: 'מוכן', applied, waits, nothing: true, doneAt: new Date().toISOString() });
    note(`DONE ${req.at}: nothing to apply` + (waits.length ? ` · WAITS: ${waits.join('; ')}` : ''));
    return;
  }
  await status({ step: 'בונים גרסה', applied, waits });

  // ---------- 2. build a copy (never this folder's dist/ or deploy-site/) ----------
  for (const d of ['src', 'content', 'public', 'storyboard', 'netlify', 'tools', 'dist', 'deploy-site', 'qa-out', 'qa-apply']) fs.rmSync(`${WORK}/${d}`, { recursive: true, force: true });
  fs.mkdirSync(WORK + '/deploy-site', { recursive: true });
  for (const d of ['src', 'content', 'public', 'storyboard', 'netlify', 'tools']) fs.cpSync(`${SRC}/${d}`, `${WORK}/${d}`, { recursive: true });
  for (const f of ['index.html', 'vite.config.js', 'package.json']) fs.copyFileSync(`${SRC}/${f}`, `${WORK}/${f}`);
  fs.copyFileSync(`${SRC}/deploy-site/index.html`, `${WORK}/deploy-site/index.html`);
  if (DRY && newContent) fs.writeFileSync(`${WORK}/content/rjukan.content.json`, newContent);   // dry: the change goes only into the copy
  if (!fs.existsSync(WORK + '/node_modules')) fs.symlinkSync(SRC + '/node_modules', WORK + '/node_modules', 'junction');
  fs.mkdirSync(WORK + '/qa-out', { recursive: true });
  sh('build', [NODE, 'node_modules/vite/bin/vite.js', 'build']);
  sh('deploy-prep', [NODE, 'tools/deploy-prep.mjs']);

  // ---------- 3. test the copy ----------
  await status({ step: 'בודקים את הגרסה' });
  const srv = spawn(NODE, ['tools/serve.mjs', 'deploy-site', String(PORT)], { cwd: WORK, stdio: 'ignore' });
  const url = `http://127.0.0.1:${PORT}/Rjukan/`;
  const checks = [];
  try {
    await new Promise(r => setTimeout(r, 1500));
    const play = sh('play', [NODE, 'tools/play.mjs', '1920', '1080'], { URL: url, NOSHOT: '1', TAG: 'apply' }, 25 * 60e3);
    const end = /END reached=true .*parts done=\[true,true,true,true\]/.test(play), clean = /no errors\s*$/.test(play.trim());
    checks.push(`play ${end && clean ? 'END ✓' : 'FAIL'}`);
    const kit = sh('kit-qa', [NODE, 'tools/kit-qa.mjs', url], {}, 10 * 60e3), km = kit.match(/KIT QA: (\d+)\/(\d+)/);
    checks.push(`kit ${km ? km[1] + '/' + km[2] : 'FAIL'}`);
    const sb = sh('sb-qa', [NODE, 'tools/sb-qa.mjs', url], { SHOTS: 'qa-apply' }, 10 * 60e3), sm = sb.match(/EDITOR QA: (\d+)\/(\d+)/);
    checks.push(`editor ${sm ? sm[1] + '/' + sm[2] : 'FAIL'}`);
    const bad = !(end && clean) || !km || km[1] !== km[2] || !sm || sm[1] !== sm[2];
    if (bad) throw new Error('בדיקות נכשלו: ' + checks.join(' · ') + (end && clean ? '' : ' | ' + play.split('\n').filter(l => /END|ERR|CONSOLE/.test(l)).slice(-3).join(' / ')));
  } finally { srv.kill(); }
  log('checks', checks.join(' · '));

  // ---------- 4. publish as a preview (draft deploy: live does not change) ----------
  if (DRY) { log('[dry] DONE without deploy:', applied.length, 'fields,', waits.length, 'waits,', checks.join(' · ')); return; }
  await status({ step: 'מעלים גרסת תצוגה', checks });
  const alias = 'team-' + req.at.replace(/[-:T]/g, '').slice(0, 12);
  const out = sh('preview deploy', [NETLIFY, 'deploy', '--dir', 'deploy-site', '--functions', 'netlify/functions', '--site', SITE_ID, '--alias', alias, '--message', `team-apply-${alias}`, '--json'], {}, 10 * 60e3);
  const j = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
  const base = (j.deploy_url || `https://${alias}--spontaneous-daifuku-fac1fc.netlify.app`).replace(/\/$/, '');
  const ok = await fetch(base + '/Rjukan/').then(r => r.ok).catch(() => false);
  if (!ok) throw new Error('the preview did not open: ' + base);
  await status({ status: 'done', step: 'מוכן', preview: base + '/Rjukan/', previewEditor: base + '/Rjukan/storyboard/', doneAt: new Date().toISOString() });
  log('DONE', base);
  note(`DONE ${req.at}: ${applied.length} fields applied, ${waits.length} wait for Claude, ${checks.join(' · ')}, preview ${base}/Rjukan/ (live unchanged)` + (waits.length ? ` · WAITS: ${waits.join('; ')}` : ''));
}

// runs a step in the build copy; throws with its last lines if it fails
function sh(name, cmd, env = {}, timeout = 15 * 60e3) {
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: WORK, env: { ...process.env, ...env, PATH: path.dirname(NODE) + path.delimiter + process.env.PATH }, encoding: 'utf8', timeout, shell: cmd[0].endsWith('.cmd'), maxBuffer: 64 << 20 });
  const out = (r.stdout || '') + (r.stderr || '');
  fs.appendFileSync(LOG, `--- ${name} (exit ${r.status})\n${out.slice(-3000)}\n`);
  if (r.status !== 0) throw new Error(`${name} failed: ${out.trim().split('\n').slice(-3).join(' / ').slice(0, 300)}`);
  return out;
}
