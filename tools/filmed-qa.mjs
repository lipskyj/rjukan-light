// The storyboard's film editor and edition bar, with real clicks (headless, muted), against an IN-MEMORY board store.
// node tools/filmed-qa.mjs [base url of /Rjukan/]
// Checks: the edition bar on every view (name, ＋ גרסה חדשה, ▶ play all), a film card opens the film editor (video, timeline,
// one row per shot with its still and words), a shot click seeks the video, editing words / a note / moving / deleting /
// adding a shot marks the film "הסרט ייבנה לבד", the change survives a reload, is counted on the start page, and goes into a
// saved team version; "לבטל את כל השינויים בסרט" clears it; the draft game still plays the film.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { handle } from '../netlify/functions/board.mjs';
const BASE = (process.argv[2] || 'http://127.0.0.1:5199/Rjukan/').replace(/\/?$/, '/'), TEAM = 'rjt-4e83aac022';
const FILMS = JSON.parse(fs.readFileSync('public/storyboard/films.json', 'utf8')), F1 = FILMS['films/film1.mp4'];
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
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } }); await ctx.route('**/api/board**', api);
ctx.on('page', p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); }); });
fs.mkdirSync('qa-filmed', { recursive: true });
const p = await ctx.newPage();
await p.goto(BASE + 'storyboard/#t=' + TEAM); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(1200);

// 1. the edition bar, on the start page and on the cards
const bar = async () => p.locator('#edition').innerText();
ok(/עורכים עכשיו/.test(await bar()) && await p.locator('#edition [data-newv="0"]').isVisible() && await p.locator('#playAll').isVisible(), 'the start page shows the edition bar: name, "＋ גרסה חדשה", "▶ לשחק בכל המשחק"');
await p.locator('#vCards').click(); await p.waitForSelector('.card');
ok(await p.locator('#edition [data-newv="0"]').isVisible() && await p.locator('#apply').isVisible() && await p.locator('#playPart').isVisible(), 'on the cards: "＋ גרסה חדשה", "שמירה כגרסה חדשה" and "▶ לשחק בחלק" are all visible');
await p.locator('#vScript').click(); await p.waitForTimeout(300);
ok(await p.locator('#edition [data-newv="0"]').isVisible(), 'the edition bar stays on the script view');
await p.locator('#vCards').click(); await p.waitForSelector('.card');
await p.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });   // don't start the 3D game in this tab's process
await p.locator('#playAll').click(); const opened = await p.evaluate(() => window.__opened[0] || '');
ok(opened === '../?draft=1', '"▶ לשחק בכל המשחק עם השינויים" opens the whole draft game (' + opened + ')');

// 2. the film editor on p1.film
await p.locator('.card[data-id="p1.film"] [data-open]').click(); await p.waitForSelector('.card[data-id="p1.film"] .fed video');
const rows = await p.locator('.card[data-id="p1.film"] .shot').count();
ok(rows === F1.shots.length, `the film editor lists the ${F1.shots.length} shots of film 1 (${rows})`);
ok(await p.locator('.card[data-id="p1.film"] .tl .seg').count() === F1.shots.length, 'the timeline has one segment per shot');
const vsrc = await p.locator('#vid-p1\\.film').evaluate(v => v.currentSrc);
const meta = await p.locator('#vid-p1\\.film').evaluate(v => new Promise(r => v.readyState >= 1 ? r(v.duration) : v.addEventListener('loadedmetadata', () => r(v.duration), { once: true })));
ok(/films\/film1\.mp4$/.test(vsrc) && Math.abs(meta - F1.len) < 0.6, `the film plays in the card (${vsrc.replace(/^.*\/Rjukan\//, '')}, ${meta.toFixed(1)} s)`);
for (const im of await p.locator('.card[data-id="p1.film"] .sth img').all()) { await im.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
const imgsOk = (await p.locator('.card[data-id="p1.film"] .sth img').evaluateAll(a => a.map(i => i.naturalWidth))).every(x => x > 0);
ok(imgsOk, 'every shot shows its still');
const firstLines = await p.locator('.card[data-id="p1.film"] .shot').first().locator('input.ln').evaluateAll(a => a.map(i => i.value));
ok(JSON.stringify(firstLines) === JSON.stringify(F1.shots[0].lines), 'shot 1 shows the words on screen: ' + firstLines.join(' / '));
const sw = F1.shots.findIndex(x => x.id === 'switch');
await p.locator(`.card[data-id="p1.film"] .shot[data-shot="switch"] .sth`).click(); await p.waitForTimeout(900);
const t = await p.locator('#vid-p1\\.film').evaluate(v => v.currentTime);
ok(t >= F1.shots[sw].at && t < F1.shots[sw].at + F1.shots[sw].dur, `a shot's still jumps the video to that shot (${t.toFixed(1)} s, shot ${sw + 1} starts ${F1.shots[sw].at} s)`);
ok(await p.waitForFunction(() => document.querySelector('.card[data-id="p1.film"] .shot[data-shot="switch"]')?.classList.contains('now'), null, { timeout: 4000 }).then(() => true, () => false), 'the shot playing now is highlighted');
await p.screenshot({ path: 'qa-filmed/1-film-editor.png' });

// 3. edit: words, a note, move, delete, add
await p.locator('.card[data-id="p1.film"] .shot[data-shot="dark"] input.ln').nth(1).fill('שתיים בצהריים, וחשוך כמו בלילה.');
await p.locator('#sn-moon').fill('להחליף את התמונה של הירח בתמונה אמיתית'); await p.waitForTimeout(300);
ok(/הסרט ייבנה לבד/.test(await p.locator('.card[data-id="p1.film"] .mark').innerText().catch(() => '')), 'editing a line marks the film card "הסרט ייבנה לבד אחרי השמירה כגרסה"');
await p.locator('.card[data-id="p1.film"] [data-shotmv="1"][data-sid="find"]').click(); await p.waitForTimeout(200);
await p.locator('.card[data-id="p1.film"] [data-shotdel="p1.film"][data-sid="vemork"]').click(); await p.waitForTimeout(200);
await p.locator('.card[data-id="p1.film"] [data-shotadd="p1.film"][data-after="next"]').click(); await p.waitForTimeout(300);
await p.locator('.card[data-id="p1.film"] .shot.new textarea').fill('סטיין מנופף לשלום מול ההר'); await p.waitForTimeout(400);
const cut = await p.evaluate(() => SB.board.parts[0].steps.find(s => s.id === 'p1.film').cut);
ok(cut?.[0].lines[1] === 'שתיים בצהריים, וחשוך כמו בלילה.' && cut.find(c => c.id === 'moon').note.includes('הירח'), 'the board keeps the new line and the note');
ok(cut?.[1].id === 'sort' && cut[2].id === 'find', 'moving a shot down changes the order');
ok(cut?.find(c => c.id === 'vemork')?.del === true && /יימחק/.test(await p.locator('.shot[data-shot="vemork"]').innerText()), 'deleting a shot marks it "יימחק" (it stays listed, can be restored)');
ok(cut?.at(-1).isNew && cut.at(-1).note === 'סטיין מנופף לשלום מול ההר', '"＋ שוט חדש כאן" adds a blank shot with what to show');
await p.screenshot({ path: 'qa-filmed/2-edited.png' });
await p.locator('.card[data-id="p1.film"]').screenshot({ path: 'qa-filmed/2b-card.png' });

// 4. it persists, is counted, and goes into a version
await p.reload(); await p.waitForTimeout(1200); await p.locator('#vCards').click(); await p.waitForSelector('.card[data-id="p1.film"] .mark.film');
ok(true, 'after a reload the film card is still marked as a film change');
ok(/סרט אחד ישתנה/.test(await bar()), 'the edition bar counts it: ' + (await bar()).replace(/\s+/g, ' ').slice(0, 90));
await p.locator('#vHome').click(); await p.waitForTimeout(400);
ok(/סרט אחד ישתנה/.test(await p.locator('.hcard.mine').innerText()), 'the start page counts it: "סרט אחד ישתנה"');
await p.locator('#homeSave').click(); await p.waitForSelector('#vName');
ok(/ייבנו מחדש לבד/.test(await p.locator('#sheet').innerText()) && /עוד לא מתנגנים/.test(await p.locator('#sheet').innerText()), 'the save sheet says the film is rebuilt by itself and the note waits for Claude');
await p.locator('#vName').fill('סרט 1 עם שוט חדש'); await p.locator('#saveVersion').click(); await p.waitForSelector('#sheet h2:has-text("v1")', { timeout: 10000 });
const v1 = JSON.parse(mem.get('versions/v1') || 'null');
ok(v1?.board.parts[0].steps.find(s => s.id === 'p1.film').cut?.length === F1.shots.length + 1 && v1.changes.film === 1, 'the saved team version v1 carries the film changes (changes.film = 1)');
await p.locator('[data-home]').first().click(); await p.waitForTimeout(500);
ok(/עוד לא מתנגנים/.test(await p.locator('#ver1').innerText()), 'v1 on the start page says part of it (the film note) waits for Claude');

// 5. undo all film changes; the draft still plays the film
await p.locator('#vCards').click(); await p.locator('.card[data-id="p1.film"] [data-open]').click(); await p.waitForSelector('[data-cutreset="p1.film"]');
await p.locator('[data-cutreset="p1.film"]').click(); await p.waitForTimeout(300);
ok(await p.evaluate(() => !SB.board.parts[0].steps.find(s => s.id === 'p1.film').cut) && !(await p.locator('.card[data-id="p1.film"] .mark').count()), '"לבטל את כל השינויים בסרט" brings the film back as it is');
const g = await ctx.newPage(); await g.goto(BASE + '?from=p1.film&draft=1');
await g.waitForFunction(() => window.RJ && RJ.step === 'p1.film', null, { timeout: 40000 }); await g.waitForTimeout(1500);
ok(await g.locator('#sheet video').count() === 1, 'the draft game still plays film 1 at p1.film'); await g.close();
// 6. "⬇ להוריד את המשחק" (2026-10-29): the official game, the board and a team version download as ONE offline .html file
fs.mkdirSync('qa-filmed/dl', { recursive: true });
const grab = async loc => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), loc.click()]); const to = 'qa-filmed/dl/' + d.suggestedFilename(); await d.saveAs(to); return { name: d.suggestedFilename(), to, html: fs.readFileSync(to, 'utf8') }; };
const slot = h => { const a = '<script id="rj-board" type="application/json">', i = h.indexOf(a); return i < 0 ? undefined : JSON.parse(h.slice(i + a.length, h.indexOf('</' + 'script>', i))); };
const fileUrl = (rel, q) => pathToFileURL(path.resolve(rel)).href + q;
await p.locator('.card[data-id="p1.welcome"] [data-open]').click(); await p.locator('.card[data-id="p1.welcome"] textarea').first().fill('שלום מהקובץ'); await p.waitForTimeout(400);
ok(!(await p.locator('text=⬇ JSON').count()), 'no "⬇ JSON" buttons are left');
const dB = await grab(p.locator('#dlGame'));
ok(dB.name.endsWith('.html') && dB.html.length > 30e6 && slot(dB.html)?.board.parts[0].steps.find(s => s.id === 'p1.welcome').text === 'שלום מהקובץ', `the edition bar's "⬇ להוריד את המשחק" gives one game file with the team's changes (${dB.name}, ${(dB.html.length / 1e6).toFixed(0)} MB)`);
await p.locator('#vHome').click(); await p.waitForSelector('.hcard.official a[download]');
const dO = await grab(p.locator('.hcard.official a[download]'));
ok(slot(dO.html) === null && dO.html.length > 30e6, `the official card downloads the official game (${dO.name}, empty board slot)`);
await p.waitForSelector('#ver1 [data-dlv="1"]');
const dV = await grab(p.locator('#ver1 [data-dlv="1"]'));
ok(slot(dV.html)?.meta?.n === 1 && slot(dV.html)?.board.parts[0].steps.find(s => s.id === 'p1.film').cut?.length === F1.shots.length + 1, `a team version downloads as that version's game (${dV.name})`);
// open the downloaded draft from disk with NO network: it plays the team's line, with the films and the fonts inside
{ const o = await b.newContext({ viewport: { width: 1366, height: 768 } }); const refused = []; await o.route(/^https?:/, r => { refused.push(r.request().url()); r.abort(); });
  const g2 = await o.newPage(); const e2 = []; g2.on('pageerror', e => e2.push(e.message));
  await g2.goto(fileUrl(dB.to, '?from=p1.welcome'));
  await g2.waitForFunction(() => window.RJ && RJ.step === 'p1.welcome' && !RJ.ff, null, { timeout: 60000 }); await g2.waitForTimeout(900);
  ok((await g2.locator('#dock p').innerText()).startsWith('שלום מהקובץ'), 'the downloaded draft, opened from disk with no internet, plays the team line');
  ok(/טיוטה/.test(await g2.locator('.draftTag').innerText().catch(() => '')), 'it says it is a draft in the corner');
  // with every http(s) request refused, a font that loads can only come from inside the file
  ok(await g2.evaluate(async () => (await document.fonts.load('24px "Secular One"', 'שמש')).some(f => f.status === 'loaded') && (await document.fonts.load('700 18px "Assistant"', 'שמש')).length > 0), 'the title and text fonts are inside the file');
  await g2.goto(fileUrl(dV.to, '?from=p1.film'));
  await g2.waitForFunction(() => window.RJ && RJ.step === 'p1.film', null, { timeout: 60000 }); await g2.waitForTimeout(800);
  const vt = await g2.evaluate(() => new Promise(r => { const v = document.querySelector('#sheet video'); if (!v) return r(-1); v.muted = true; v.play().catch(() => {}); setTimeout(() => r(v.currentTime), 2500); }));
  ok(vt > 1, `the film plays from inside the file (${vt.toFixed(1)} s after 2.5 s)`);
  ok(/גרסת צוות v1/.test(await g2.locator('.draftTag').innerText().catch(() => '')), 'the downloaded team version says "גרסת צוות v1"');
  ok(!refused.length && !e2.length, 'no network asked for, no page errors' + (refused.length ? ': ' + refused.slice(0, 3).join(' ') : '') + (e2.length ? ' | ' + e2.slice(0, 2).join(' ') : ''));
  await o.close(); }
// other films have data too
for (const [src, f] of Object.entries(FILMS)) ok(f.shots.length >= 1 && f.shots.every(s => fs.existsSync('public/storyboard/films/' + s.still)), `${src}: ${f.shots.length} shots with stills`);

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await b.close();
const txt = out.join('\n') + `\nFILM EDITOR QA: ${pass}/${pass + fail}`;
console.log(txt); fs.writeFileSync('qa-filmed/filmed-qa.txt', txt);
