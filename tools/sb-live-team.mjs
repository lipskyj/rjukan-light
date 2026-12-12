// Live team flow: open the team link, edit one line, check the team store has it, then reset the store to the game's content.
import { chromium } from 'playwright';
import fs from 'node:fs';
const SITE = 'https://spontaneous-daifuku-fac1fc.netlify.app', TEAM = 'rjt-4e83aac022';
const api = (q = '', o = {}) => fetch(SITE + '/api/board' + q, { ...o, headers: { 'x-team': TEAM, 'content-type': 'application/json', ...(o.headers || {}) } });
const out = []; const ok = (c, t) => out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`${SITE}/Rjukan/storyboard/?view=cards#t=${TEAM}`); await p.waitForSelector('.card'); await p.waitForTimeout(1500);
ok(/מחובר ללוח הצוות/.test(await p.locator('#save').innerText()), `team link connects ("${await p.locator('#save').innerText()}")`);
await p.locator('.card[data-id="p1.no-sun"] [data-open]').tap();
await p.locator('.card[data-id="p1.no-sun"] textarea').first().fill('בדיקת צוות: השמש לא מגיעה לכיכר כבר חודשיים.');
await p.waitForTimeout(2500);
ok(/נשמר לצוות/.test(await p.locator('#save').innerText()), `edit saved to the team ("${await p.locator('#save').innerText()}")`);
const cur = await (await api()).json();
ok(cur.board.parts[0].steps.find(s => s.id === 'p1.no-sun').text.startsWith('בדיקת צוות'), 'the team store holds the edit');
// a second phone (fresh browser) gets the team's board
const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p2 = await ctx2.newPage();
await p2.goto(`${SITE}/Rjukan/storyboard/?view=cards#t=${TEAM}`); await p2.waitForSelector('.card'); await p2.waitForTimeout(2000);
ok((await p2.locator('.card[data-id="p1.no-sun"] .sum').innerText()).includes('בדיקת צוות'), 'a second phone opens the same board');
const hist = await (await api('?op=history')).json();
ok(Array.isArray(hist) && hist.length >= 1, `history kept (${hist.length})`);
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
fs.writeFileSync('qa-m2/live-board-before-reset.json', JSON.stringify(cur, null, 1));
// reset: the team starts from the game's real content
const base = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8')); base.savedAt = new Date().toISOString();
const r = await api('', { method: 'PUT', body: JSON.stringify({ board: base }) });
const after = await (await api()).json();
ok(r.ok && after.board.parts[0].steps.find(s => s.id === 'p1.no-sun').text.startsWith('השמש לא מגיעה'), 'team store reset to the game content');
const txt = out.join('\n'); console.log(txt); fs.writeFileSync('qa-m2/live-team.txt', txt);
