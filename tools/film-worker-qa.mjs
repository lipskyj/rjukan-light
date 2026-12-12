// The film worker, end to end, against a LOCAL copy of the board server with an in-memory store (the team's store is never touched).
// node tools/film-worker-qa.mjs
// A test version v1 edits film 1: new words in shot 1, shot "vemork" deleted, shots "find" and "sort" swapped, a note on "moon".
// Checks: the worker rebuilds film 1 once (length = the kept shots), uploads it, marks it ready with "notes: Claude", serves it with
// byte ranges, does not build it again on the next run; a film with only a note is marked "waiting for Claude"; frames → qa-filmworker/.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync, spawn } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'qa-filmworker'); fs.mkdirSync(OUT, { recursive: true });
const out = []; let pass = 0, fail = 0; const ok = (c, t) => { out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`); c ? pass++ : fail++; };
// the local board server runs as its own process (tools/board-local.mjs) (port 5347: 5311 is taken by the Caesarea chat's server)
const srv = spawn(process.execPath, [path.join(ROOT, 'tools/board-local.mjs'), '5347'], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const TEAM = 'rjt-4e83aac022', api = (q, o = {}) => fetch('http://127.0.0.1:5347/api/board' + q, { ...o, headers: { 'x-team': TEAM, 'content-type': 'application/json', ...(o.headers || {}) } });
// the test version
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/rjukan.content.json'), 'utf8')), F = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/storyboard/films.json'), 'utf8'));
const board = JSON.parse(JSON.stringify(C)); board.game = 'rjukan'; board.from = { steps: {}, parts: [], ui: {} };
const f1 = board.parts[0].steps.find(s => s.id === 'p1.film'), cut = F['films/film1.mp4'].shots.map(x => ({ id: x.id, lines: [...x.lines], note: '' }));
cut[0].lines[1] = 'שתיים בצהריים, וחשוך כמו בלילה!';
cut.find(c => c.id === 'vemork').del = true;
const iF = cut.findIndex(c => c.id === 'find'); [cut[iF], cut[iF + 1]] = [cut[iF + 1], cut[iF]];
cut.find(c => c.id === 'moon').note = 'להחליף לתמונה אמיתית של הירח';
f1.cut = cut;
const f2 = board.parts[1].steps.find(s => s.id === 'p2.film'); f2.cut = F['films/film2.mp4'].shots.map(x => ({ id: x.id, lines: [...x.lines], note: '' })); f2.cut[0].note = 'רק הערה';
ok((await api('?op=version', { method: 'POST', body: JSON.stringify({ board, name: 'בדיקת סרט', note: '', basedOn: 0, changes: {} }) })).ok, 'test version v1 saved on the local server');

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/film-worker.json'), 'utf8')); cfg.site = 'http://127.0.0.1:5347';
const cfgPath = path.join(os.tmpdir(), 'film-worker-qa.json'); fs.writeFileSync(cfgPath, JSON.stringify(cfg));
const run = () => execFileSync(process.execPath, [path.join(ROOT, 'tools/film-worker.mjs')], { env: { ...process.env, FILMWORKER_CFG: cfgPath }, encoding: 'utf8', timeout: 25 * 60e3 });
try { fs.rmSync(path.join(os.tmpdir(), 'rjukan-film-worker.lock'), { force: true }); } catch {}
const t0 = Date.now(); const log1 = run(); fs.writeFileSync(path.join(OUT, 'run1.log'), log1);
const v1 = await (await api('?op=version&n=1')).json();
const keptDur = F['films/film1.mp4'].shots.filter(x => x.id !== 'vemork').reduce((a, x) => a + x.dur, 0);
ok(v1.films?.film1?.state === 'ready', `film 1 rebuilt and marked ready in ${Math.round((Date.now() - t0) / 1000)} s (${v1.films?.film1?.state})`);
ok(/Claude/.test(v1.films?.film1?.msg || ''), 'its note is left for Claude: "' + (v1.films?.film1?.msg || '') + '"');
ok(v1.films?.film2?.state === 'manual', 'film 2 (only a note) is marked "waiting for Claude"');
const r = await fetch('http://127.0.0.1:5347/api/board?op=filmfile&n=1&f=film1'), mp4 = path.join(OUT, 'v1-film1.mp4');
fs.writeFileSync(mp4, Buffer.from(await r.arrayBuffer()));
const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4]).toString().trim();
ok(r.ok && Math.abs(dur - keptDur) < 1.5, `the server plays it: ${dur.toFixed(1)} s (kept shots ${keptDur} s, the original is ${F['films/film1.mp4'].len} s)`);
const rr = await fetch('http://127.0.0.1:5347/api/board?op=filmfile&n=1&f=film1', { headers: { range: 'bytes=100-199' } });
ok(rr.status === 206 && (await rr.arrayBuffer()).byteLength === 100, 'byte ranges work (the video can seek)');
// frames: shot 1 with the new words, and the order (find/sort swapped) for a look
const at = { 'shot1-new-words': 3.6, 'shot2-now-sort': 5 + 3.5, 'shot3-now-find': 5 + 7 + 3 };
for (const [n, t] of Object.entries(at)) execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(t), '-i', mp4, '-frames:v', '1', '-vf', 'scale=960:-2', path.join(OUT, n + '.jpg')]);
ok(fs.existsSync(path.join(OUT, 'shot1-new-words.jpg')), 'frames saved for a look (qa-filmworker/*.jpg)');
const log2 = run(); fs.writeFileSync(path.join(OUT, 'run2.log'), log2);
ok(!/build/.test(log2), 'the next run builds nothing (the same edit is never built twice)');
ok((await fetch('http://127.0.0.1:5347/api/board?op=filmfile&n=1&f=film1', { method: 'POST', body: 'x' })).status === 401, 'uploading a film needs the team code');
srv.kill();
const txt = out.join('\n') + `\nFILM WORKER QA: ${pass}/${pass + fail}`; console.log(txt); fs.writeFileSync(path.join(OUT, 'film-worker-qa.txt'), txt);
