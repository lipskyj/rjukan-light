// Team versions, end to end, against an IN-MEMORY copy of the board store (the live board is never touched).
// The page's /api/board calls are answered by netlify/functions/board.mjs's own handle() with a fake store.
// node tools/versions-qa.mjs [base url]  (headless, muted)
// Checks: save the board as v1 in the editor, play ?v=1 (the team's text) while the official game stays as it is, the
// versions page lists it, "edit from v1" opens it in a fresh browser, save v2 (based on v1), play ?v=2 (v1's change + v2's),
// an unknown version plays the official game, and the API keeps creating team-only while listing/playing is public.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { handle, config } from '../netlify/functions/board.mjs';
const BASE = (process.argv[2] || 'http://127.0.0.1:5204/').replace(/\/?$/, '/'), TEAM = 'rjt-4e83aac022';
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8')), st = id => C.parts.flatMap(p => p.steps).find(s => s.id === id);
const plain = t => String(t).replace(/<[^>]+>/g, '');
// the fake Netlify Blobs store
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
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = [];
const fresh = async () => { const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); await ctx.route('**/api/board**', api); ctx.on('page', p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); }); }); return ctx; };
const dock = async (ctx, q, id) => { const g = await ctx.newPage(); await g.goto(BASE + q); await g.waitForFunction(id => window.RJ && RJ.step === id && !RJ.ff, id, { timeout: 40000 }); await g.waitForTimeout(900); const t = await g.locator('#dock p').innerText(); const tag = await g.locator('.draftTag').innerText().catch(() => ''); await g.close(); return { t, tag }; };
fs.mkdirSync('qa-versions', { recursive: true });

// 1. the editor: change a line, save as v1
const A = await fresh(), p = await A.newPage();
await p.goto(BASE + 'storyboard/?view=cards#t=' + TEAM); await p.evaluate(() => localStorage.clear()); await p.reload();
await p.waitForSelector('.card'); await p.waitForTimeout(800);
await p.locator('.card[data-id="p1.welcome"] [data-open]').click();
await p.locator('.card[data-id="p1.welcome"] textarea').first().fill('גרסה 1: ברוכים הבאים לריוקן של הצוות!'); await p.waitForTimeout(400);
await p.locator('#apply').click(); await p.waitForTimeout(400);
ok(/שמירה כגרסה חדשה/.test(await p.locator('#sheet h2').innerText()), 'the send button opens "שמירה כגרסה חדשה"');
ok(/המשחק הרשמי של התלמידים לא משתנה/.test(await p.locator('#sheet').innerText()), 'the sheet says the official game does not change');
await p.locator('#vName').fill('ברכה חדשה'); await p.locator('#vNote').fill('שינינו את משפט הפתיחה');
await p.screenshot({ path: 'qa-versions/1-save-sheet.png' });
await p.locator('#saveVersion').click(); await p.waitForSelector('#sheet h2:has-text("v1")', { timeout: 10000 });
ok(/נשמרה גרסה v1/.test(await p.locator('#sheet h2').innerText()), 'saved: "נשמרה גרסה v1"');
ok((await p.locator('#sheet a.btn').first().getAttribute('href')) === '../?v=1', 'the sheet links to ../?v=1');
await p.screenshot({ path: 'qa-versions/2-saved.png' });
const v1 = JSON.parse(mem.get('versions/v1') || 'null');
ok(v1 && v1.name === 'ברכה חדשה' && v1.basedOn === 0 && !!v1.board?.from, 'the store holds v1 (name, based on the official game, version stamp)');

// 2. play v1; the official game is unchanged
const P1 = await dock(A, '?v=1&from=p1.welcome', 'p1.welcome');
ok(P1.t.startsWith('גרסה 1: ברוכים'), `?v=1 plays the team's line ("${P1.t.slice(0, 30)}")`);
ok(/v1/.test(P1.tag), `?v=1 shows its label ("${P1.tag}")`);
const P0 = await dock(A, '?from=p1.welcome', 'p1.welcome');
ok(P0.t.startsWith(plain(st('p1.welcome').text).slice(0, 12)) && !P0.tag, 'the official game is unchanged and has no label');

// 3. the editor's start page (בית) lists the official game and v1
const vp = await A.newPage(); await vp.goto(BASE + 'storyboard/'); await vp.waitForSelector('#home .ver', { timeout: 10000 }); await vp.waitForTimeout(600);
ok(await vp.locator('#vHome').getAttribute('aria-selected') === 'true', 'the editor opens on its start page (בית)');
ok(await vp.locator('#homeSave').count() === 1, 'the start page offers "שמירה כגרסה חדשה" for the board');
ok(await vp.locator('.hcard.official').isVisible() && (await vp.locator('.hcard.official a.btn').first().getAttribute('href')) === '../', 'the start page shows the official game (plays ../)');
ok(await vp.locator('#home .ver').count() === 1 && /ברכה חדשה/.test(await vp.locator('#ver1').innerText()), 'v1 listed with its name');
ok((await vp.locator('#ver1 a.btn').getAttribute('href')) === '../?v=1' && await vp.locator('#ver1 [data-loadv="1"]').count() === 1, 'v1 has Play (?v=1) and "עריכה מהגרסה"');
await vp.screenshot({ path: 'qa-versions/3-home-v1.png', fullPage: true });

// 4. edit from v1 in a fresh browser (another team member), from the start page, save v2
const B2 = await fresh(), q = await B2.newPage();
await q.goto(BASE + 'storyboard/#t=' + TEAM); await q.waitForSelector('#ver1 [data-loadv="1"]', { timeout: 10000 }); await q.waitForTimeout(400);
await q.locator('#ver1 [data-loadv="1"]').click(); await q.waitForSelector('#sheet:not([hidden]) #loadVersion', { timeout: 10000 });
ok(/לערוך מגרסה v1/.test(await q.locator('#sheet h2').innerText()), 'edit from v1 asks first ("לערוך מגרסה v1?")');
await q.screenshot({ path: 'qa-versions/4-load-ask.png' });
await q.locator('#loadVersion').click(); await q.waitForSelector('.card'); await q.waitForTimeout(600);
ok((await q.locator('.card[data-id="p1.welcome"] .sum').innerText()).includes('גרסה 1: ברוכים'), 'the board now holds v1\'s line');
ok(await q.evaluate(() => SB.board.basedOn) === 1, 'the board knows it is based on v1');
await q.locator('.card[data-id="p1.no-sun"] [data-open]').click();
await q.locator('.card[data-id="p1.no-sun"] textarea').first().fill('גרסה 2: השמש לא מגיעה, אבל יש לנו רעיון.'); await q.waitForTimeout(400);
await q.locator('#apply').click(); await q.waitForTimeout(300);
ok(/מבוססת על גרסה v1/.test(await q.locator('#sheet').innerText()), 'the save sheet says "מבוססת על גרסה v1"');
await q.locator('#vName').fill('רעיון בחלק 1'); await q.locator('#saveVersion').click(); await q.waitForSelector('#sheet h2:has-text("v2")', { timeout: 10000 });
const v2 = JSON.parse(mem.get('versions/v2') || 'null');
ok(v2 && v2.basedOn === 1, 'v2 saved, based on v1');
ok(await q.evaluate(() => SB.board.basedOn) === 2, 'after saving, the board continues from v2');
const P2a = await dock(B2, '?v=2&from=p1.welcome', 'p1.welcome'), P2b = await dock(B2, '?v=2&from=p1.no-sun', 'p1.no-sun');
ok(P2a.t.startsWith('גרסה 1: ברוכים') && P2b.t.startsWith('גרסה 2: השמש'), '?v=2 plays v1\'s change and v2\'s change');
const P1again = await dock(B2, '?v=1&from=p1.no-sun', 'p1.no-sun');
ok(P1again.t.startsWith(plain(st('p1.no-sun').text).slice(0, 12)), 'v1 is unchanged by v2 (its p1.no-sun is still the official line)');
await vp.reload(); await vp.waitForSelector('#ver2'); await vp.waitForTimeout(500);
ok((await vp.locator('#home .ver').first().getAttribute('id')) === 'ver2' && /מבוססת על v1/.test(await vp.locator('#ver2').innerText()), 'the start page lists v2 first, "מבוססת על v1"');
await vp.screenshot({ path: 'qa-versions/5-home-v2.png', fullPage: true });
// the ?load=N link still works (e.g. a link sent in chat)
const q2 = await B2.newPage(); await q2.goto(BASE + 'storyboard/?load=2#t=' + TEAM); await q2.waitForSelector('#sheet:not([hidden]) #loadVersion', { timeout: 10000 });
ok(/לערוך מגרסה v2/.test(await q2.locator('#sheet h2').innerText()), 'a ?load=2 link asks "לערוך מגרסה v2?"'); await q2.close();
// a blank team idea block: saved with the version, never played
await q.locator('#sheet [data-close]').click(); await q.waitForTimeout(300);   // "להמשיך לערוך" after saving v2
await q.locator('[data-add="2"]').click(); await q.waitForTimeout(300); await q.locator('.pal [data-pick="note"]').click(); await q.waitForTimeout(400);
const noteId = await q.evaluate(() => SB.board.parts[0].steps.find(s => s.type === 'note')?.id);
await q.locator(`.card[data-id="${noteId}"] textarea`).first().fill('רעיון: שסטיין ישאל את הילדים מה הם רואים בחלון'); await q.waitForTimeout(400);
ok(/רעיון של הצוות/.test(await q.locator(`.card[data-id="${noteId}"] .mark`).innerText()), 'a blank idea block shows "רעיון של הצוות" on its card');
await q.screenshot({ path: 'qa-versions/7-idea-block.png' });
await q.locator('#apply').click(); await q.waitForTimeout(300); await q.locator('#vName').fill('עם רעיון'); await q.locator('#saveVersion').click(); await q.waitForSelector('#sheet h2:has-text("v3")', { timeout: 10000 });
const v3 = JSON.parse(mem.get('versions/v3') || 'null');
ok(v3?.board.parts[0].steps.some(s => s.type === 'note' && /שסטיין ישאל/.test(s.text)), 'v3 keeps the idea block');
const P3 = await dock(B2, '?v=3&from=p1.no-sun', 'p1.no-sun');
ok(P3.t.startsWith('גרסה 2: השמש'), '?v=3 plays normally around the idea block (the game skips it)');

const call = (url, o = {}) => handle(new Request('https://x.test/api/board' + url, o), store);
// 4b. rename a version and the board; start a new version (Jonatan, 2026-10-28)
const R = await fresh(), r = await R.newPage();
await r.goto(BASE + 'storyboard/#t=' + TEAM); await r.waitForSelector('#ver1 [data-renv="1"]', { timeout: 10000 }); await r.waitForTimeout(400);
const v1board = JSON.stringify(JSON.parse(mem.get('versions/v1')).board);
await r.locator('#ver1 [data-renv="1"]').click(); await r.waitForSelector('#sheet:not([hidden]) #rnName');
await r.locator('#rnName').fill('שם חדש לגרסה 1'); await r.locator('#rnNote').fill('הסבר חדש'); await r.locator('#renameSave').click();
await r.waitForFunction(() => /שם חדש לגרסה 1/.test(document.querySelector('#ver1 h3')?.textContent || ''), null, { timeout: 10000 });
const rv1 = JSON.parse(mem.get('versions/v1')), ri = JSON.parse(mem.get('versions/index')).find(m => m.n === 1);
ok(rv1.name === 'שם חדש לגרסה 1' && ri.name === 'שם חדש לגרסה 1' && ri.note === 'הסבר חדש', 'renaming v1 changes its name and note on the server and on the start page');
ok(JSON.stringify(rv1.board) === v1board && rv1.at === JSON.parse(mem.get('versions/index')).find(m => m.n === 1).at, 'renaming leaves the version itself (its board) as it was');
await r.screenshot({ path: 'qa-versions/8-renamed.png' });
await r.locator('.hcard.mine [data-newv="0"]').click(); await r.waitForSelector('#sheet:not([hidden]) #nvName');
await r.locator('#nvName').fill('מתחילים מחדש'); await r.locator('#nvFrom').selectOption('0'); await r.locator('#newStart').click(); await r.waitForSelector('.card'); await r.waitForTimeout(500);
const nb = await r.evaluate(() => ({ name: SB.board.draftName, basedOn: SB.board.basedOn, t: SB.board.parts[0].steps.find(s => s.id === 'p1.welcome').text }));
ok(nb.name === 'מתחילים מחדש' && !nb.basedOn && nb.t === st('p1.welcome').text, '"＋ גרסה חדשה" from the official game starts a clean board with the new name');
await r.locator('#vHome').click(); await r.waitForSelector('.hcard.mine h2.dname', { state: 'visible' });
ok(/מתחילים מחדש/.test(await r.locator('.hcard.mine h2').innerText()), 'the start page shows the new board by its name');
await r.screenshot({ path: 'qa-versions/9-new-board.png' });
await r.locator('.hcard.mine [data-renv="0"]').click(); await r.locator('#rnName').fill('שם אחר ללוח'); await r.locator('#renameSave').click(); await r.waitForTimeout(300);
ok(/שם אחר ללוח/.test(await r.locator('.hcard.mine h2').innerText()), 'the board being edited can be renamed');
await r.waitForSelector('[data-newv="0"]'); await r.locator('.hcard.mine [data-newv="0"]').click(); await r.waitForSelector('#nvFrom');
await r.locator('#nvFrom').selectOption('1'); await r.locator('#newStart').click(); await r.waitForSelector('.card'); await r.waitForTimeout(500);
const nb1 = await r.evaluate(() => ({ basedOn: SB.board.basedOn, t: SB.board.parts[0].steps.find(s => s.id === 'p1.welcome').text }));
ok(nb1.basedOn === 1 && /גרסה 1: ברוכים/.test(nb1.t), '"＋ גרסה חדשה" from v1 starts from the texts of v1, based on v1');
await r.locator('#apply').click(); await r.waitForTimeout(300);
ok((await r.locator('#vName').inputValue()) === '', 'a new board started without a name opens the save sheet with an empty name');
await R.close();
const rn = (n, h = {}) => call('?op=rename', { method: 'POST', headers: h, body: JSON.stringify({ n, name: 'x' }) });
ok((await rn(1)).status === 401 && (await rn(99, { 'x-team': TEAM })).status === 404, 'renaming needs the team code, and an unknown version is refused');

// 5. an unknown version plays the official game; the API rules
const P99 = await dock(B2, '?v=99&from=p1.welcome', 'p1.welcome');
ok(P99.t.startsWith(plain(st('p1.welcome').text).slice(0, 12)) && !P99.tag, 'an unknown ?v=99 plays the official game, no label');
ok((await call('?op=versions')).status === 200 && (await call('?op=version&n=1')).status === 200, 'listing and playing need no team code');
ok((await call('?op=version', { method: 'POST', body: JSON.stringify({ board: v1.board }) })).status === 401, 'creating a version without the team code is refused');
ok((await call('')).status === 401, 'reading the working board without the team code is refused');

// the function must answer at /api/board on Netlify (without this line it only answers at /.netlify/functions/board, and the editor can't save)
ok(config?.path === '/api/board', `board.mjs routes /api/board (config.path = ${config?.path})`);
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
await b.close();
const txt = out.join('\n') + `\nVERSIONS QA: ${pass}/${pass + fail}`;
console.log(txt); fs.writeFileSync('qa-versions/versions-qa.txt', txt);
