// Team versions follow items the game replaced (2026-11-02: the cat's eyes replaced the torch; Nitzan's v3 had changed p1.find.items).
// node tools/version-find-qa.mjs <base url of /Rjukan/> [versions, default 2,3]   (headless, muted; reads the versions, writes nothing)
// Checks for each version: p1.find has exactly the official items (cat's eyes, no torch), every item has a clue (no raw "{clue}"),
// the team's own wording for an item is kept, and the find task can be finished (all six found, the game moves on to the sort).
import { chromium } from 'playwright';
import fs from 'node:fs';
import { fp } from '../src/follow.js';
const BASE = (process.argv[2] || 'http://127.0.0.1:5414/').replace(/\/?$/, '/'), VS = (process.argv[3] || '2,3').split(',').map(Number);
const OFF = JSON.parse(fs.readFileSync(new URL('../content/rjukan.content.json', import.meta.url), 'utf8')).parts[0].steps.find(s => s.id === 'p1.find').items;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (c, t) => { console.log((c ? 'PASS  ' : 'FAIL  ') + t); c ? pass++ : fail++; };
for (const v of VS) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const meta = await (await fetch(BASE.replace(/Rjukan\/$/, '') + 'api/board?op=version&n=' + v)).json().catch(() => null);
  const teamItems = meta?.board?.parts?.[0]?.steps?.find(s => s.id === 'p1.find')?.items || {};
  await p.goto(BASE + `?v=${v}&from=p1.find`); await p.waitForTimeout(9000);
  const T = await p.evaluate(() => Object.fromEntries(Object.entries(RJ.G.qa?.T || {}).map(([k, x]) => [k, { label: x.label, say: x.say, clue: x.clue, src: x.src }])));
  ok(JSON.stringify(Object.keys(T)) === JSON.stringify(Object.keys(OFF)), `v${v}: the items are the official ones (${Object.keys(T).join(', ')})`);
  ok(Object.values(T).every(x => x.clue && !/\{clue\}/.test(x.clue)), `v${v}: every item has a clue (no raw {clue} in the nudge)`);
  // board.from holds a fingerprint per field of the game as it was when the team saved: the items field is the team's own only if it differs
  const changed = !!meta?.board?.from && fp(teamItems) !== meta.board.from.steps?.['p1.find']?.items;
  const want = k => changed && teamItems[k]?.say ? teamItems[k].say : OFF[k].say, kept = Object.keys(OFF).every(k => T[k]?.say === want(k));
  ok(kept, `v${v}: each item shows ${changed ? 'the team wording (they changed the items)' : 'the game wording (they did not change the items)'}`);
  ok(T.cateyes?.src === false && !T.torch, `v${v}: cat's eyes are there (a reflector), the torch is gone`);
  // finish the find with the game's own finder, then the game must move on to the sort
  await p.evaluate(() => Object.keys(RJ.G.qa.T).forEach(id => RJ.G.debugFind(id))); await p.waitForTimeout(2500);
  const step = await p.evaluate(() => RJ.step);
  ok(/p1\.(found-all|sort)/.test(step) || !document.querySelector('#task p')?.textContent?.includes('מתוך'), `v${v}: the find task finishes and the game moves on (now at ${step})`);
  ok(!errs.length, `v${v}: no page errors${errs.length ? ': ' + errs.join(' | ') : ''}`);
  await p.close();
}
console.log(`VERSION FIND QA: ${pass}/${pass + fail}`); await b.close();
