// Untouched board fields follow the game. node tools/follow-qa.mjs [base url]
// Makes a board as if it was saved from an OLDER game (some texts, a ui text and a field differ from today's content),
// with two team edits on top. Then checks the editor and the draft game: old untouched fields show today's game,
// the team's edits stay (also where the game changed the same field), and a board saved before board.from keeps everything.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { fromOf } from '../src/follow.js';
const BASE = (process.argv[2] || 'http://127.0.0.1:5204/').replace(/\/?$/, '/');
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8'));
const st = (c, id) => c.parts.flatMap(p => p.steps).find(s => s.id === id);
// the older game: three steps and one ui text were different, one step had an extra button
const OLD = structuredClone(C);
st(OLD, 'p1.no-sun').text = 'טקסט ישן של המשחק';
st(OLD, 'p1.no-sun').button = 'כפתור ישן';
st(OLD, 'p1.welcome').text = 'ברוכים ישן';
st(OLD, 'p1.lamp-predict').right = 2;
OLD.ui['cover.q'] = 'שאלה ישנה?';
OLD.parts[0].title = 'כותרת ישנה';
// the team's board, copied from the older game, with edits: p1.welcome (the game changed it too), p1.lamp-predict's answer, ui cover.go
const board = Object.assign(structuredClone(OLD), { savedAt: '2026-10-01T00:00:00Z', from: fromOf(OLD) });
st(board, 'p1.welcome').text = 'עריכת הצוות';
st(board, 'p1.lamp-predict').right = 0;
board.ui['cover.go'] = 'יוצאים עם הצוות';
const legacy = structuredClone(board); delete legacy.from;   // a board saved before board.from

const out = []; let pass = 0, fail = 0; const ok = (c, t) => { out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`); c ? pass++ : fail++; };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = [];
async function withBoard(bd) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(v => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rjukan-board-v1', v); sessionStorage.setItem('seeded', '1'); } } catch {} }, JSON.stringify(bd));
  ctx.on('page', p => p.on('pageerror', e => errs.push(e.message)));
  return ctx;
}
const game = async (ctx, id) => { const p = await ctx.newPage(); await p.goto(BASE + `?from=${id}&draft=1`); await p.waitForFunction(id => window.RJ && RJ.step === id && !RJ.ff, id, { timeout: 30000 }); await p.waitForTimeout(800); return p; };

// 1. the draft game, straight from the stale board (the editor was never opened)
{ const ctx = await withBoard(board);
  let g = await game(ctx, 'p1.no-sun');
  ok((await g.locator('#dock p').innerText()).startsWith(st(C, 'p1.no-sun').text.slice(0, 12)), 'draft game: an untouched old text shows today\'s game text');
  await g.close(); g = await game(ctx, 'p1.welcome');
  ok((await g.locator('#dock p').innerText()).startsWith('עריכת הצוות'), 'draft game: the team\'s edit plays (even though the game changed that line too)');
  await g.close();
  const c = await ctx.newPage(); await c.goto(BASE + '?draft=1'); await c.waitForSelector('#cover:not([hidden])', { timeout: 30000 }); await c.waitForTimeout(600);
  ok((await c.locator('#cover .q').innerText()) === C.ui['cover.q'].replace(/<[^>]+>/g, ''), `draft cover: untouched old frame text follows the game ("${await c.locator('#cover .q').innerText()}")`);
  await ctx.close(); }

// 2. the editor refreshes the board
{ const ctx = await withBoard(board); const p = await ctx.newPage(); await p.goto(BASE + 'storyboard/?view=cards'); await p.waitForSelector('.card'); await p.waitForTimeout(800);
  const B = await p.evaluate(() => SB.board), s = id => st(B, id);
  ok(s('p1.no-sun').text === st(C, 'p1.no-sun').text, 'editor: untouched old text now matches the game');
  ok(!('button' in s('p1.no-sun')), 'editor: a field the game dropped is gone');
  ok(s('p1.welcome').text === 'עריכת הצוות', 'editor: the team\'s text edit is kept');
  ok(s('p1.lamp-predict').right === 0, 'editor: the team\'s right-answer edit is kept');
  ok(B.ui['cover.q'] === C.ui['cover.q'] && B.ui['cover.go'] === 'יוצאים עם הצוות', 'editor: frame texts: untouched follows, team edit kept');
  ok(B.parts[0].title === C.parts[0].title, 'editor: an untouched part title follows the game');
  ok(await p.locator('.card[data-id="p1.no-sun"] .mark.changed').count() === 0, 'editor: the refreshed card is not marked "changed"');
  ok(await p.locator('.card[data-id="p1.welcome"] .mark.changed').count() === 1, 'editor: the team\'s card is still marked "changed"');
  ok(JSON.stringify(B.from) === JSON.stringify(fromOf(C)), 'editor: the board now remembers today\'s game');
  // and the saved board plays right in the game
  const g = await game(ctx, 'p1.no-sun'); ok((await g.locator('#dock p').innerText()).startsWith(st(C, 'p1.no-sun').text.slice(0, 12)), 'draft game opened next to the editor: today\'s text');
  await ctx.close(); }

// 3. a board saved before this change keeps every text it has (nothing is lost), and gets board.from
{ const ctx = await withBoard(legacy); const p = await ctx.newPage(); await p.goto(BASE + 'storyboard/?view=cards'); await p.waitForSelector('.card'); await p.waitForTimeout(800);
  const B = await p.evaluate(() => SB.board), s = id => st(B, id);
  ok(s('p1.welcome').text === 'עריכת הצוות' && s('p1.no-sun').text === 'טקסט ישן של המשחק', 'old-style board: all its texts kept (it can\'t tell edits from old copies)');
  ok(!!B.from, 'old-style board: gets board.from, so it follows the game from now on');
  await ctx.close(); }

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await b.close();
const txt = out.join('\n') + `\nFOLLOW QA: ${pass}/${pass + fail} pass`;
console.log(txt); fs.mkdirSync('qa-follow', { recursive: true }); fs.writeFileSync('qa-follow/follow-qa.txt', txt);
