// Storyboard editor QA with real taps at phone size (headless Chrome, muted). node tools/sb-qa.mjs [base url]
// Checks: real screens load, edit in cards shows in script and back, add a block from the list, reorder, checks catch
// a missing right answer, undo, and "▶ נגן מכאן" plays the board's change in the game (?draft=1) while the normal game does not.
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = (process.argv[2] || 'http://127.0.0.1:5195/').replace(/\/?$/, '/');
const out = [], shots = process.env.SHOTS || 'qa-m2'; fs.mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
// card counts come from the content file, so the test keeps up when steps are added (e.g. the films)
const CONTENT = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8')), N = CONTENT.parts.map(p => p.steps.length);
// expected game texts come from the content too, so a team edit applied by "החל" doesn't break the test
const step = id => CONTENT.parts.flatMap(p => p.steps).find(s => s.id === id), start = t => String(t).replace(/<[^>]+>/g, '').split(/[\s!?.,]/)[0];
const ok = (c, t) => { out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`); c ? pass++ : fail++; };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
// a computer screen (Jonatan: "we are not building for phone"); taps still work for touch laptops
const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, hasTouch: true });
const errs = []; ctx.on('page', pg => { pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/404|api\/board/.test(m.text())) errs.push(m.text()); }); });
const p = await ctx.newPage();
await p.goto(BASE + 'storyboard/?view=cards'); await p.evaluate(() => localStorage.clear()); await p.reload();
await p.waitForSelector('.card'); await p.waitForTimeout(800);
const tap = sel => p.locator(sel).first().tap();
const sum = id => p.locator(`.card[data-id="${id}"] .sum`).innerText();

// 1. the board: part 1, real screens
ok(await p.locator('.card').count() === N[0], `part 1 shows ${N[0]} cards (${await p.locator('.card').count()})`);
for (let y = 0; y < 4000; y += 600) { await p.mouse.wheel(0, 600); await p.waitForTimeout(120); }   // card images load as you scroll
await p.waitForTimeout(600); await p.evaluate(() => scrollTo(0, 0));
const imgs = await p.evaluate(() => [...document.querySelectorAll('.card img')].filter(i => i.complete && i.naturalWidth).length);
ok(imgs >= N[0] - 2, `real screenshots on the cards: ${imgs}/${N[0]}`);
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll at 1366 px');
await p.screenshot({ path: `${shots}/1-cards.png` });

// 2. edit a line in the cards view
await tap('.card[data-id="p1.welcome"] [data-open]');
const ta = p.locator('.card[data-id="p1.welcome"] textarea').first();
await ta.fill('שלום מהלוח! השעה שתיים בצהריים, ותראו כמה חשוך.');
await p.waitForTimeout(300);
ok((await sum('p1.welcome')).includes('שלום מהלוח'), 'edited line shows on its card');
ok(await p.locator('.card[data-id="p1.welcome"] .mark.changed').count() === 1, 'card marked "שונה · כבר בטיוטה"');
await p.screenshot({ path: `${shots}/2-edit.png` });

// 3. change the right answer of the lamp prediction to option א
await tap('.card[data-id="p1.welcome"] [data-open]');
await tap('.card[data-id="p1.lamp-predict"] [data-open]');
await p.locator('.card[data-id="p1.lamp-predict"] input[type=radio]').nth(0).tap();
await p.waitForTimeout(300);
ok(await p.evaluate(() => SB.board.parts[0].steps.find(s => s.id === 'p1.lamp-predict').right) === 0, 'right answer changed to א by a tap');

// 4. script view shows the same board; edit there, see it in cards
await tap('#vScript'); await p.waitForTimeout(300);
ok((await p.locator('.sl[data-sid="p1.welcome"]').innerText()).includes('שלום מהלוח'), 'script view shows the card edit');
const dots = p.locator('.sl[data-sid="p1.lamp-predict"] .dot');
ok(await dots.nth(0).getAttribute('aria-pressed') === 'true', 'script view shows א as the right answer');
const ed = p.locator('.sl[data-sid="p1.no-sun"] .ed').first();
await ed.tap(); await p.keyboard.press('End'); await p.keyboard.type(' ממש!');
await p.waitForTimeout(300);
await p.screenshot({ path: `${shots}/3-script.png` });
await tap('#vCards'); await p.waitForTimeout(300);
ok((await sum('p1.no-sun')).includes('ממש!'), 'script edit shows on the card');

// 5. add a block from the list, right after the welcome
await p.locator('[data-add="1"]').tap(); await p.waitForTimeout(400);
ok(await p.locator('.pal button').count() === 9, `the list offers 9 kinds of blocks, incl. a blank team idea (${await p.locator('.pal button').count()})`);
await p.screenshot({ path: `${shots}/4-palette.png` });
await tap('.pal [data-pick="say-ingrid"]'); await p.waitForTimeout(600);
const newCard = p.locator('.card').nth(1);
const newId = await newCard.getAttribute('data-id');
ok(/^p1\.new-/.test(newId), `new block inserted in place (${newId})`);
await newCard.locator('textarea').first().fill('גם אני כאן! תחפשו איתי.');
await p.waitForTimeout(300);
ok(await newCard.locator('.mark.new').count() === 1, 'new block marked "חדש · אחרי החל"');
await p.screenshot({ path: `${shots}/5-new-block.png` });

// 6. reorder: move "p1.found-all" up one
const before = await p.evaluate(() => SB.board.parts[0].steps.map(s => s.id).indexOf('p1.found-all'));
await tap(`.card[data-id="p1.found-all"] [data-up]`); await p.waitForTimeout(500);
const after = await p.evaluate(() => SB.board.parts[0].steps.map(s => s.id).indexOf('p1.found-all'));
ok(after === before - 1, 'reorder with ▲ moved the card');
ok(await p.locator('.card[data-id="p1.found-all"] .mark.moved, .card .mark.moved').count() >= 1, 'a moved card is marked "הוזז · אחרי החל"');

// 7. checks catch a question with no right answer and no text, then undo removes it
await p.locator('[data-add="3"]').tap(); await p.waitForTimeout(300); await tap('.pal [data-pick="ask"]'); await p.waitForTimeout(500);
ok(/לתקן/.test(await p.locator('#checks').innerText()), `checks flag the empty question ("${await p.locator('#checks').innerText()}")`);
await tap('#checks'); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/6-checks.png` }); await p.keyboard.press('Escape');
await tap('#undo'); await p.waitForTimeout(400);
ok(!(await p.evaluate(() => SB.board.parts[0].steps.some(s => s.type === 'ask' && s.isNew))), 'undo removed the empty question');
// put the reorder back so the draft play below follows the real order
await tap(`.card[data-id="p1.found-all"] [data-down]`); await p.waitForTimeout(300);

// 8. ▶ play from here, in the draft
const [g] = await Promise.all([ctx.waitForEvent('page'), p.locator('.card[data-id="p1.welcome"] [data-open]').tap().then(() => p.locator('[data-play="p1.welcome"]').tap())]);
await g.waitForFunction(() => window.RJ && RJ.step === 'p1.welcome' && !RJ.ff, null, { timeout: 30000 });
await g.waitForTimeout(900);
ok((await g.locator('#dock p').innerText()).startsWith('שלום מהלוח'), 'draft game plays the edited line');
ok(await g.locator('.draftTag').isVisible(), 'draft game shows the "טיוטה" label');
ok(g.url().includes('from=p1.welcome') && g.url().includes('draft=1'), 'opened at ?from=p1.welcome&draft=1');
await g.screenshot({ path: `${shots}/7-draft-play.png` }); await g.close();
// the new right answer counts in the draft: predict א, flip the switch → "צדקתם!"
const g2 = await ctx.newPage(); await g2.goto(BASE + '?from=p1.lamp-predict&draft=1');
await g2.waitForSelector('#ask:not([hidden]) .opt', { timeout: 30000 }); await g2.waitForTimeout(600);
await g2.locator('#ask .opt').nth(0).tap(); await g2.waitForSelector('#lampSw', { timeout: 10000 }); await g2.waitForTimeout(500); await g2.locator('#lampSw').tap();
await g2.waitForSelector('#dock:not([hidden])', { timeout: 10000 }); await g2.waitForTimeout(500);
ok((await g2.locator('#dock p').innerText()).startsWith(start(step('p1.lamp-seen').right.text)), 'draft: answering א now gets the "right" line (the board\'s right answer)');
await g2.screenshot({ path: `${shots}/8-draft-right.png` }); await g2.close();
// the normal game ignores the board
const g3 = await ctx.newPage(); await g3.goto(BASE + '?from=p1.welcome');
await g3.waitForFunction(() => window.RJ && RJ.step === 'p1.welcome' && !RJ.ff, null, { timeout: 30000 }); await g3.waitForTimeout(700);
ok((await g3.locator('#dock p').innerText()).startsWith(start(step('p1.welcome').text)), 'the normal game (no draft) is unchanged');
ok(!(await g3.locator('.draftTag').count()), 'no draft label in the normal game');
await g3.close();

// 9. the board survives a reload (saved in this browser)
await p.reload(); await p.waitForSelector('.card');
ok((await sum('p1.welcome')).includes('שלום מהלוח') && await p.locator(`.card[data-id="${newId}"]`).count() === 1, 'board kept after reload');
// 10. other parts open too
await tap('[data-part="3"]'); await p.waitForTimeout(400);
ok(await p.locator('.card').count() === N[2], `part 3 shows ${N[2]} cards (${await p.locator('.card').count()})`);
await p.screenshot({ path: `${shots}/9-part3.png` });
// 10b. frame view (מסגרת): edit the cover question and see it in the draft game
await tap('#vFrame'); await p.waitForTimeout(400);
const groups = await p.locator('.fg').count();
ok(groups >= 15, `frame view lists the frame texts in ${groups} groups`);
await p.locator('.uf[data-k="cover.q"] textarea, .uf[data-k="cover.q"] input').first().fill('איך מביאים שמש לעיר בצל? (טיוטה)'); await p.waitForTimeout(300);
ok(await p.locator('.uf[data-k="cover.q"] .mark.changed').count() === 1, 'edited frame text marked "שונה · כבר בטיוטה"');
await p.screenshot({ path: `${shots}/11-frame.png` });
const [g4] = await Promise.all([ctx.waitForEvent('page'), p.locator('#playFrame').tap()]);
await g4.waitForSelector('#cover:not([hidden])', { timeout: 30000 }); await g4.waitForTimeout(800);
ok((await g4.locator('#cover .q').innerText()).includes('(טיוטה)'), 'draft game cover shows the edited frame text');
await g4.screenshot({ path: `${shots}/12-frame-draft.png` }); await g4.close();
// 11. dark mode renders
await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(200); await p.screenshot({ path: `${shots}/10-dark.png` });

ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close();
const txt = out.join('\n') + `\nEDITOR QA: ${pass}/${pass + fail} pass`;
console.log(txt); fs.writeFileSync(`${shots}/sb-qa.txt`, txt);
