// Blocks the team ADDED in the storyboard play in the game (Jonatan, 2026-10-29: "I don't see the new added question").
// node tools/added-qa.mjs <base url of /Rjukan/>   (headless, muted; the board is put in the browser, nothing is saved anywhere)
// Checks, in the draft (?draft=1): a new question at the very start of part 1 comes before the first film; a new Stein line right
// after p1.welcome comes next; a "what we saw" block after the new question says the right/wrong line for the answer given;
// a new story card and "aha" play; an idea block and a request never show; the official game shows none of them;
// "▶ נגן מכאן" on a new block starts the game at that block.
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = (process.argv[2] || 'http://127.0.0.1:5199/Rjukan/').replace(/\/?$/, '/');
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8'));
// the lines are read from the content (2026-11-03: Nitzan's wording replaced the welcome and no-sun lines)
const TXT = id => C.parts.flatMap(p => p.steps).find(s => s.id === id).text.slice(0, 14), WEL = TXT('p1.welcome'), NOSUN = TXT('p1.no-sun');
const out = []; let pass = 0, fail = 0; const ok = (c, t) => { out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`); c ? pass++ : fail++; };
// a board = the game + added blocks (as the editor makes them)
const board = JSON.parse(JSON.stringify(C)); board.game = 'rjukan';
const P1 = board.parts[0].steps, at = id => P1.findIndex(s => s.id === id);
P1.splice(0, 0, { id: 'p1.new-q', isNew: true, type: 'ask', text: 'READY?', options: ['SI', 'NO'], right: 0 },
  { id: 'p1.new-r', isNew: true, type: 'say', who: 'stein', tag: 'מה ראינו', after: 'p1.new-q', right: { pose: 'cheer', text: 'צדקתם: מוכנים!' }, wrong: { pose: 'think', text: 'לא נורא, יוצאים בכל זאת.' } });
P1.splice(at('p1.welcome') + 1, 0, { id: 'p1.new-say', isNew: true, type: 'say', who: 'ingrid', pose: 'point', text: 'אינגריד: שלום מהצוות!' },
  { id: 'p1.new-note', isNew: true, type: 'note', text: 'רעיון: לא אמור להופיע' },
  { id: 'p1.new-req', isNew: true, type: 'request', text: 'בקשה: לא אמורה להופיע' },
  { id: 'p1.new-sheet', isNew: true, type: 'sheet', kind: 'idea', title: 'כרטיס חדש', body: ['פסקה מהצוות'], btn: 'המשך' },
  { id: 'p1.new-idea', isNew: true, type: 'idea', text: 'גילינו משהו חדש' });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = [];
const page = async () => { const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'storyboard/?view=cards'); await p.evaluate(B => localStorage.setItem('rjukan-board-v1', JSON.stringify(B)), board); return p; };
// what is on screen now: the question, a speech line, a card
const screen = p => p.evaluate(() => {
  const vis = s => { const e = document.querySelector(s); if (!e) return false; for (let x = e; x; x = x.parentElement) if (x.hidden) return false; return true; };
  return { step: window.RJ?.step, ask: vis('#ask') ? document.querySelector('#askQ').textContent : '', dock: vis('#dock') ? document.querySelector('#dock p').textContent : '',
    sheet: vis('#sheet') ? (document.querySelector('#sheet h2')?.textContent || '') : '', video: vis('#sheet video') };
});
// press on through the start of part 1 and list what shows, in order
async function walk(p, n = 14, pick = 1) {
  const seen = [];
  for (let i = 0; i < n; i++) {
    await p.waitForTimeout(700); const s = await screen(p);
    if (s.ask) { seen.push('ASK ' + s.ask); await p.locator('#ask .opt').nth(Math.min(pick, (await p.locator('#ask .opt').count()) - 1)).click(); await p.waitForTimeout(900); continue; }
    if (s.video) { seen.push('FILM ' + s.sheet); await p.locator('#sheet .btn.primary').click(); continue; }
    if (s.sheet) { seen.push('CARD ' + s.sheet); await p.locator('#sheet .btn').first().click(); continue; }
    if (s.dock) { seen.push('SAY ' + s.dock); await p.locator('#dock .btn.primary').click(); continue; }
    if (s.step === 'p1.find') { seen.push('TASK p1.find'); break; }
    if (process.env.DBG) console.log('idle', JSON.stringify(s), await p.evaluate(() => document.querySelector('#sheet')?.outerHTML.slice(0, 300)));
  }
  return seen;
}
const startGame = async (p, q) => { await p.goto(BASE + q); await p.waitForTimeout(2500); await p.locator('#coverGo').click(); await p.waitForTimeout(800);
  for (let i = 0; i < 3; i++) { await p.locator('#introNext').click(); await p.waitForTimeout(600); } await p.locator('#introGo').click(); };

// 1. the draft: the team's blocks, in order (answer "NO" = wrong, to see the wrong line)
const p = await page(); await startGame(p, '?draft=1');
const seen = await walk(p, 30, 1); fs.mkdirSync('qa-added', { recursive: true }); fs.writeFileSync('qa-added/draft-order.txt', seen.join('\n'));
const idx = t => seen.findIndex(x => x.includes(t));
ok(idx('ASK READY?') === 0, 'the new question "READY?" is the first thing in part 1 (' + seen[0] + ')');
ok(idx('לא נורא, יוצאים בכל זאת') === 1, 'the "what we saw" block after it gives the wrong-answer line (answered NO)');
ok(idx('FILM') > 1, 'then the films play as before');
const w = idx(WEL);
ok(w > 0 && seen[w + 1]?.includes('שלום מהצוות'), 'the new Ingrid line plays right after p1.welcome');
ok(seen[w + 2]?.startsWith('CARD כרטיס חדש') && seen[w + 3]?.startsWith('CARD גילינו משהו חדש'), 'the new story card and the new "aha" follow, in board order');
ok(!seen.some(x => /לא אמור/.test(x)), 'the idea block and the request to Claude never show in the game');
ok(seen.some(x => x.includes(NOSUN)), 'the game goes on with its own next step (p1.no-sun)');
// 2. answering YES gives the right-answer line
const p2 = await page(); await startGame(p2, '?draft=1'); const s2 = await walk(p2, 3, 0);
ok(s2[1]?.includes('צדקתם: מוכנים!'), 'answering "SI" (the right answer) gives the right-answer line');
// 3. the official game shows none of it
const p3 = await page(); await startGame(p3, ''); const s3 = await walk(p3, 6, 0);
ok(!s3.some(x => /READY|שלום מהצוות/.test(x)) && s3[0]?.startsWith('FILM'), 'the official game is unchanged (starts with the film, no added blocks)');
// 4. "▶ נגן מכאן" on a new block starts at it
const p4 = await page(); await p4.reload(); await p4.waitForSelector('.card[data-id="p1.new-say"]');
await p4.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
await p4.locator('.card[data-id="p1.new-say"] [data-open]').click(); await p4.locator('.card[data-id="p1.new-say"] [data-play]').click(); await p4.waitForTimeout(600);
const u = await p4.evaluate(() => window.__opened[0] || '');
ok(/from=p1\.new-say/.test(u), '"▶ נגן מכאן" on a new block opens the game at that block (' + u + ')');
ok(/כבר בטיוטה/.test(await p4.locator('.card[data-id="p1.new-say"] .mark').innerText()), 'the new block is marked "חדש · כבר בטיוטה"');
const g = await p4.context().newPage(); g.on('pageerror', e => errs.push(e.message)); await g.goto(BASE + u.replace(/^\.\.\//, ''));
await g.waitForFunction(() => window.RJ && RJ.step === 'p1.new-say' && !RJ.ff, null, { timeout: 40000 }); await g.waitForTimeout(800);
ok((await g.locator('#dock p').innerText()).includes('שלום מהצוות'), 'the game stops at the new block and shows it');
// 5. moves and deletes (2026-10-29: "moves + deletes"): a deleted film and line don't show, a moved film and story card play
//    where the team put them (and not in their old place), a moved 3D activity stays where the code runs it
const B2 = JSON.parse(JSON.stringify(C)); B2.game = 'rjukan';
{ const L = B2.parts[0].steps, ix = id => L.findIndex(x => x.id === id), take = id => L.splice(ix(id), 1)[0];
  L.find(x => x.id === 'p1.prologue').deleted = true; L.find(x => x.id === 'p1.no-sun').deleted = true;
  const op = take('p1.opener'); L.splice(ix('p1.welcome') + 1, 0, op);           // the "what if" film now after the welcome line
  const vm = take('p1.vemork'); L.splice(ix('p1.welcome') + 2, 0, vm); }         // the real-story card right after it
const p5 = await page(); await p5.evaluate(B => localStorage.setItem('rjukan-board-v1', JSON.stringify(B)), B2); await startGame(p5, '?draft=1');
const s5 = await walk(p5, 14, 0); fs.writeFileSync('qa-added/moves-order.txt', s5.join(String.fromCharCode(10)));
const vmT = C.parts[0].steps.find(x => x.id === 'p1.vemork').title;
ok(!s5.some(x => x.includes('העיר בצל')), 'a deleted film (p1.prologue) does not play');
ok(s5[0]?.startsWith('SAY ' + WEL) && s5[1]?.startsWith('FILM') && s5[2] === 'CARD ' + vmT, 'a moved film and a moved story card play right after the welcome line, in board order: ' + s5.slice(0, 3).join(' | '));
ok(!s5.some(x => x.includes(NOSUN)) && s5.includes('TASK p1.find'), 'a deleted line (p1.no-sun) does not show; the game goes on to the 3D activity');
const ed = await page(); await ed.evaluate(B => localStorage.setItem('rjukan-board-v1', JSON.stringify(B)), B2); await ed.reload(); await ed.waitForSelector('.card[data-id="p1.opener"]');
const mk = async id => ed.locator(`.card[data-id="${id}"] .mark`).innerText().catch(() => '');
ok(/הוזז · כבר בטיוטה/.test(await mk('p1.opener')) && /יימחק · כבר בטיוטה/.test(await mk('p1.prologue')), 'the editor marks them "הוזז / יימחק · כבר בטיוטה"');
// 6. a team version plays its own rebuilt film once the film worker made it (a made-up version 77, answered in the browser)
if (fs.existsSync('qa-filmworker/v1-film1.mp4')) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const g6 = await ctx.newPage(); g6.on('pageerror', e => errs.push(e.message));
  const v77 = { n: 77, name: 'סרט חדש', board: JSON.parse(JSON.stringify(C)), films: { film1: { state: 'ready', h: 'abc' } } }; v77.board.game = 'rjukan';
  const mp4 = fs.readFileSync('qa-filmworker/v1-film1.mp4');
  await ctx.route('**/api/board?op=version&n=77', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v77) }));
  await ctx.route('**/api/board?op=filmfile*', r => r.fulfill({ status: 200, contentType: 'video/mp4', body: mp4 }));
  await g6.goto(BASE + '?v=77&from=p1.film'); await g6.waitForFunction(() => window.RJ && RJ.step === 'p1.film', null, { timeout: 60000 }); await g6.waitForTimeout(1500);
  const vv = await g6.evaluate(() => new Promise(r => { const v = document.querySelector('#sheet video'); if (!v) return r(null); const go = () => r({ src: v.currentSrc, d: v.duration }); v.readyState >= 1 ? go() : v.addEventListener('loadedmetadata', go, { once: true }); setTimeout(() => r({ src: v.currentSrc, d: v.duration }), 8000); }));
  ok(/op=filmfile&n=77&f=film1/.test(vv?.src || '') && Math.abs((vv?.d || 0) - 35) < 1, `team version 77 plays its rebuilt film 1 (${(vv?.d || 0).toFixed(1)} s, the game's is 41 s)`);
  await g6.goto(BASE + '?from=p1.film'); await g6.waitForFunction(() => window.RJ && RJ.step === 'p1.film', null, { timeout: 60000 }); await g6.waitForTimeout(1000);
  ok((await g6.evaluate(() => document.querySelector('#sheet video')?.currentSrc || '')).endsWith('/films/film1.mp4') && (await g6.evaluate(() => document.querySelector('#sheet video')?.currentSrc || '')), 'the official game still plays its own film 1');
  await ctx.close();
}
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await b.close();
const txt = out.join('\n') + `\nADDED BLOCKS QA: ${pass}/${pass + fail}`; console.log(txt); fs.writeFileSync('qa-added/added-qa.txt', txt);
