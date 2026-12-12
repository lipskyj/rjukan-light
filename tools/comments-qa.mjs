// The team comment channel, end to end, against an IN-MEMORY copy of the board store (the live store is never touched).
// The editor's /api/board calls are answered by netlify/functions/board.mjs's own handle(); Claude's side is tools/comments.mjs.
// node tools/comments-qa.mjs [base url]  (headless, muted, a computer screen)
import { chromium } from 'playwright';
import fs from 'node:fs';
import { handle, config } from '../netlify/functions/board.mjs';
import { replyComment, listComments, needsClaude } from './comments.mjs';
const BASE = (process.argv[2] || 'http://127.0.0.1:5204/').replace(/\/?$/, '/'), TEAM = 'rjt-4e83aac022';
const mem = new Map();
const store = {
  get: async (k, o) => (mem.has(k) ? (o?.type === 'json' ? JSON.parse(mem.get(k)) : mem.get(k)) : null),
  setJSON: async (k, v) => { mem.set(k, JSON.stringify(v)); }, delete: async k => { mem.delete(k); },
  list: async ({ prefix }) => ({ blobs: [...mem.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }),
};
const api = async route => {
  const r = route.request(), res = await handle(new Request(r.url(), { method: r.method(), headers: r.headers(), body: ['GET', 'HEAD'].includes(r.method()) ? undefined : r.postData() }), store);
  await route.fulfill({ status: res.status, headers: { 'content-type': 'application/json' }, body: await res.text() });
};
const out = []; let pass = 0, fail = 0; const ok = (c, t) => { out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`); c ? pass++ : fail++; };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const errs = [];
const fresh = async (vw = 1366) => { const ctx = await b.newContext({ viewport: { width: vw, height: 768 } }); await ctx.route('**/api/board**', api); ctx.on('page', p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); }); }); return ctx; };
const comments = async () => (await listComments(store));
fs.mkdirSync('qa-comments', { recursive: true });

// 1. a team member writes a comment on the p1.find card
const A = await fresh(), p = await A.newPage();
await p.goto(BASE + 'storyboard/?view=cards#t=' + TEAM); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.card'); await p.waitForTimeout(800);
ok(await p.locator('.card[data-id="p1.find"] [data-cmt="p1.find"]').count() === 1, 'every card has a 💬 button (p1.find)');
await p.locator('[data-cmt="p1.find"]').click(); await p.waitForSelector('#sheet:not([hidden]) #cText');
ok(/הערות על המסך/.test(await p.locator('#sheet h2').innerText()), 'the 💬 opens "הערות על המסך"');
await p.fill('#cName', 'ניצן'); await p.fill('#cText', 'אחרי לחיצה על "רמז" אותו רמז קופץ שוב כשהזמן עובר. <img src=x onerror="window.HACK=1">');
await p.locator('#cmtSend').click(); await p.waitForSelector('#sheet .cm', { timeout: 10000 });
let cs = await comments();
ok(cs.length === 1 && cs[0].on === 'p1.find' && cs[0].by === 'ניצן' && cs[0].status === 'open' && cs[0].part === 1, 'the comment is stored: on p1.find, by ניצן, part 1, open');
ok(!(await p.evaluate(() => window.HACK)) && (await p.locator('#sheet .ctext').innerText()).includes('<img'), 'comment text is shown as text, never as HTML');
ok(/Claude עוד לא ענה/.test(await p.locator('#sheet .cm').innerText()), 'before Claude answers, the thread says so');
ok((await p.locator('[data-cmt="p1.find"] i').innerText()) === '1', 'the card\'s 💬 now shows 1');
await p.screenshot({ path: 'qa-comments/1-thread-new.png' });
// a team reply in the thread
await p.fill(`#cr-${cs[0].id}`, 'גם אצלי זה קרה'); await p.locator(`[data-creply="${cs[0].id}"]`).click(); await p.waitForTimeout(500);
cs = await comments(); ok(cs[0].replies.length === 1 && cs[0].replies[0].by === 'ניצן' && !cs[0].replies[0].claude, 'a team reply is stored under the comment, by the saved name');
await p.locator('#sheet [data-close]').last().click(); await p.waitForTimeout(300);

// 2. a general comment from the header
await p.locator('.gcmt').click(); await p.waitForSelector('#sheet:not([hidden]) #cText');
ok(/הערות כלליות על המשחק/.test(await p.locator('#sheet h2').innerText()) && !(await p.locator('#cName').count()), 'general comment: the name is remembered, not asked again');
await p.fill('#cText', 'לשנות את שם הטרול מסטיין לת\'ור, בכל המשחק.'); await p.locator('#cmtSend').click(); await p.waitForTimeout(600);
cs = await comments(); ok(cs.length === 2 && cs.some(c => c.on === null), 'the general comment is stored with no card');
await p.locator('#sheet [data-close]').last().click();

// 3. Claude's side: list what waits, answer with a status, who does it and a preview
const waiting = cs.filter(needsClaude); ok(waiting.length === 2, `tools/comments.mjs lists both as waiting for Claude (${waiting.length})`);
const find = cs.find(c => c.on === 'p1.find'), gen = cs.find(c => !c.on);
await replyComment(store, find.id, { text: 'תיקנתי: מי שכבר לחץ "רמז" לא יקבל אותו שוב מהטיימר.', status: 'done', doer: 'claude', how: 'זה תזמון בתוך המשחק.', v: 4 });
await replyComment(store, gen.id, { text: 'את השם בכרטיסים אפשר לשנות לבד; בסרטים צריך הקלטה חדשה. העברתי ליונתן.', status: 'wait', doer: 'both', how: 'מסגרת ← שמות הדמויות.' });
let bad = ''; try { await replyComment(store, gen.id, { status: 'done' }); } catch (e) { bad = e.message; }
ok(/needs --v or --url/.test(bad), 'Claude can\'t mark "done" without a preview link');
try { await replyComment(store, gen.id, { url: 'https://evil.example.com/x' }); bad = ''; } catch (e) { bad = e.message; }
ok(/Netlify preview/.test(bad), 'a preview link must be a preview of this site');
ok((await comments()).filter(needsClaude).length === 0, 'after Claude answers, nothing waits');

// 4. the team sees Claude's answer (another browser, after reload)
const B2 = await fresh(), q = await B2.newPage();
await q.goto(BASE + 'storyboard/?view=cards#t=' + TEAM); await q.waitForSelector('.card'); await q.waitForTimeout(1000);
await q.locator('[data-cmt="p1.find"]').click(); await q.waitForSelector('#sheet .cm');
const th = await q.locator('#sheet .cm').innerText();
ok(/תיקנתי/.test(th) && /Claude/.test(th) && !/Claude עוד לא ענה/.test(th), 'the thread shows Claude\'s reply');
ok(/בוצע בגרסת תצוגה/.test(th) && /מי שה?עושה|מי עושה: Claude/.test(th), 'status "בוצע בגרסת תצוגה" and "מי עושה: Claude"');
ok((await q.locator('#sheet .cm a.lnk').getAttribute('href')) === '../?v=4', 'the preview link plays team version v4');
ok(!(await q.locator('#sheet [data-st]').count()), 'there are no status buttons for the team');
await q.screenshot({ path: 'qa-comments/2-thread-claude.png' });
await q.locator('#sheet [data-close]').last().click();

// 5. the inbox tab with filters
await q.locator('#vComments').click(); await q.waitForSelector('.crow');
ok((await q.locator('#nCmt').innerText()) === '1', 'the 💬 הערות tab counts what is not done (1)');
ok(await q.locator('.crow').count() === 2, 'the inbox lists both comments');
await q.locator('[data-cf="st:wait"]').click(); ok(await q.locator('.crow').count() === 1 && /ת'ור/.test(await q.locator('.crow').innerText()), 'filter "ממתין ליונתן" shows the Thor comment');
await q.locator('[data-cf="st:all"]').click(); await q.locator('[data-cf="doer:self"]').click(); ok(await q.locator('.crow').count() === 1, 'filter "אתם, כאן בעורך" shows the part-you comment');
await q.locator('[data-cf="doer:all"]').click(); await q.locator('[data-cf="scope:card"]').click(); ok(await q.locator('.crow').count() === 1, 'filter "על מסך" shows the card comment');
await q.locator('[data-cf="scope:all"]').click(); await q.screenshot({ path: 'qa-comments/3-inbox.png' });
await q.locator('.crow').first().click(); await q.waitForSelector('#sheet:not([hidden]) .cm');
ok(await q.locator('#sheet .cm').count() >= 1, 'a row in the inbox opens its thread');
ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll at 1366');

// 6. without the team code: no comments shown, none written
const C3 = await fresh(), r = await C3.newPage();
await r.goto(BASE + 'storyboard/?view=cards'); await r.evaluate(() => localStorage.clear()); await r.reload(); await r.waitForSelector('.card'); await r.waitForTimeout(500);
await r.locator('[data-cmt="p1.find"]').click(); await r.waitForSelector('#sheet:not([hidden])');
ok(/בלי קוד צוות/.test(await r.locator('#sheet').innerText()) && !(await r.locator('#cText').count()), 'without the team link: a clear message, no comment box');
const call = (url, o = {}) => handle(new Request('https://x.test/api/board' + url, o), store);
ok((await call('?op=comments')).status === 401, 'reading comments needs the team code');
ok((await call('?op=comment', { method: 'POST', body: JSON.stringify({ text: 'x' }) })).status === 401, 'writing a comment needs the team code');
ok(config?.path === '/api/board', `board.mjs still routes /api/board (${config?.path})`);

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await b.close();
const txt = out.join('\n') + `\nCOMMENTS QA: ${pass}/${pass + fail}`;
console.log(txt); fs.writeFileSync('qa-comments/comments-qa.txt', txt);
