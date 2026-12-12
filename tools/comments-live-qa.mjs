// The comment channel on a real Netlify deploy (a preview): the real function and the real store, which previews share
// with live. Posts ONE test comment through the editor, answers it the way the scheduled Claude check would
// (tools/comments.mjs), checks what the team sees, then deletes it. node tools/comments-live-qa.mjs <base>/Rjukan/
import { chromium } from 'playwright';
import fs from 'node:fs';
import { getStore } from '@netlify/blobs';
import { replyComment, listComments } from './comments.mjs';
const BASE = process.argv[2].replace(/\/?$/, '/'), TEAM = 'rjt-4e83aac022', MARK = 'בדיקת Claude ' + Date.now().toString(36);
const token = Object.values(JSON.parse(fs.readFileSync(process.env.APPDATA + '/netlify/Config/config.json', 'utf8')).users)[0].auth.token;
const store = getStore({ name: 'rjukan-board', siteID: '88ddc5a4-7dce-4849-bf80-4d32458b2124', token, consistency: 'strong' });
const out = []; let pass = 0, fail = 0; const ok = (c, t) => { out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`); c ? pass++ : fail++; };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] }), errs = [];
const page = async () => { const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
let id = null;
try {
  const p = await page();
  await p.goto(BASE + 'storyboard/?view=cards#t=' + TEAM); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.card'); await p.waitForTimeout(1200);
  await p.locator('[data-cmt="p1.welcome"]').click(); await p.waitForSelector('#sheet:not([hidden]) #cText');
  await p.fill('#cName', 'Claude (בדיקה)'); await p.fill('#cText', MARK + ': הערת בדיקה, תימחק מיד.'); await p.locator('#cmtSend').click();
  await p.waitForFunction(m => [...document.querySelectorAll('#sheet .ctext')].some(e => e.textContent.includes(m)), MARK, { timeout: 15000 });
  const mine = (await listComments(store)).find(c => c.text.includes(MARK)); id = mine?.id;
  ok(!!mine && mine.on === 'p1.welcome' && mine.status === 'open', 'posted through the real /api/board: stored on p1.welcome, open');
  await replyComment(store, id, { text: 'בדיקה: Claude עונה כאן.', status: 'done', doer: 'self', how: 'בדיקה בלבד.', url: BASE + '?from=p1.welcome' });
  const q = await page();
  await q.goto(BASE + 'storyboard/?view=cards#t=' + TEAM); await q.waitForSelector('.card'); await q.waitForTimeout(1500);
  await q.locator('[data-cmt="p1.welcome"]').click(); await q.waitForSelector('#sheet .cm');
  const th = await q.locator(`#cm-${id}`).innerText();
  ok(/Claude עונה כאן/.test(th) && /בוצע בגרסת תצוגה/.test(th) && /מי עושה: אתם/.test(th), 'another browser sees Claude\'s reply, the status and "מי עושה"');
  ok((await q.locator(`#cm-${id} a.lnk`).getAttribute('href')) === BASE + '?from=p1.welcome', 'the preview link points at this preview');
  await q.locator('#sheet [data-close]').last().click(); await q.locator('#vComments').click(); await q.waitForSelector('.crow');
  ok((await q.locator('.crow').allInnerTexts()).some(t => t.includes(MARK)), 'the 💬 הערות tab lists it');
  const r = await fetch(BASE.replace(/\/Rjukan\/$/, '') + '/api/board?op=comments');
  ok(r.status === 401, 'reading comments without the team code is refused on the real site');
} finally {
  if (id) { await store.delete('comments/' + id); ok(!(await listComments(store)).some(c => c.id === id), 'the test comment was deleted'); }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  await b.close();
  console.log(out.join('\n') + `\nCOMMENTS LIVE QA: ${pass}/${pass + fail}`);
}
