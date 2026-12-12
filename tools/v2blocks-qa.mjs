// The editor's v2 blocks (experiment, group, idea-input, meter-intro) on a board that holds v2 part 1's real steps.
// Seeds the board with track A's v2 mock content (C:/Dev/rjukan-v2-mock/content/v2-part1.json, read only) as extra steps in part 1,
// opens the cards, edits nested fields (guess options, guess match, why's right answer, action lines, lux), and checks v1 is unharmed.
// node tools/v2blocks-qa.mjs [base url]  (headless, muted, computer screen)
import { chromium } from 'playwright';
import fs from 'node:fs';
import { fromOf } from '../src/follow.js';
const BASE = (process.argv[2] || 'http://127.0.0.1:5204/').replace(/\/?$/, '/');
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8')), V2 = JSON.parse(fs.readFileSync('C:/Dev/rjukan-v2-mock/content/v2-part1.json', 'utf8'));
const ids = ['p0.idea', 'p1.lux', 'p1.explore', 'p1.x-candle'];
const board = Object.assign(structuredClone(C), { savedAt: '2026-11-05T00:00:00Z', from: fromOf(C) });
board.parts[0].steps.splice(1, 0, ...ids.map(id => ({ id, ...V2.steps[id] })));
const out = []; let pass = 0, fail = 0; const ok = (c, t) => { out.push(`${c ? 'PASS' : 'FAIL'}  ${t}`); c ? pass++ : fail++; };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] }), errs = [];
const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.addInitScript(v => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rjukan-board-v1', v); sessionStorage.setItem('seeded', '1'); } } catch {} }, JSON.stringify(board));
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + 'storyboard/?view=cards', { timeout: 90000 }); await p.waitForSelector('.card[data-id="p1.x-candle"]'); await p.waitForTimeout(600);
const sum = id => p.locator(`.card[data-id="${id}"] .sum`).innerText(), type = id => p.locator(`.card[data-id="${id}"] .type`).innerText();
ok((await type('p1.x-candle')) === 'התנסות' && /נר/.test(await sum('p1.x-candle')), 'an experiment card: type "התנסות", shows its label');
ok((await type('p1.explore')) === 'התנסויות בכל סדר' && /7 התנסויות, בכל סדר/.test(await sum('p1.explore')), 'a group card: "7 התנסויות, בכל סדר"');
ok((await type('p0.idea')) === 'הרעיון הראשון שלי' && (await type('p1.lux')) === 'מד האור', 'idea-input and meter-intro cards have Hebrew names');
// open the experiment and edit nested fields
await p.locator('.card[data-id="p1.x-candle"] [data-open]').click(); await p.waitForTimeout(400);
const card = p.locator('.card[data-id="p1.x-candle"]'), txt = await card.innerText();
ok(/השערה: מה יקרה\?/.test(txt) && /הפעולה \(הרמז\)/.test(txt) && /מדידה בלוקס/.test(txt) && /למה\?/.test(txt), 'the experiment shows its parts: guess, action, lux, why');
ok(/מה רואים לפני/.test(txt) && !/אחרי איזו שאלה/.test(txt), 'action.after is "מה רואים אחרי", not the old "after which question" picker');
await card.locator('input[data-path*="guess"][data-path*="options"]').first().fill('הנר ימשיך להאיר (נערך)'); await p.waitForTimeout(300);
await card.locator('input[data-mpath]').nth(1).check(); await p.waitForTimeout(300);
await card.locator('input[data-rpath]').nth(2).check(); await p.waitForTimeout(300);
await card.locator('input[data-path*="lux"][data-path*="before"]').fill('50'); await p.waitForTimeout(300);
const s = await p.evaluate(() => SB.board.parts[0].steps.find(x => x.id === 'p1.x-candle'));
ok(s.guess.options[0] === 'הנר ימשיך להאיר (נערך)', 'editing a guess option writes guess.options[0]');
ok(JSON.stringify(s.guess.match) === '[0,1]', `ticking "מתאימה לתוצאה" writes guess.match (${JSON.stringify(s.guess.match)})`);
ok(s.why.right === 2 && s.right === undefined, 'the why radio sets why.right, not a top-level right');
ok(s.lux.before === 50, 'lux.before is edited as a number');
await p.screenshot({ path: 'qa-comments/v2-experiment.png', fullPage: false });
// meter-intro: the scale rows are editable
await p.locator('.card[data-id="p1.x-candle"] [data-open]').click(); await p.locator('.card[data-id="p1.lux"] [data-open]').click(); await p.waitForTimeout(300);
ok(/סרגל ההשוואה/.test(await p.locator('.card[data-id="p1.lux"]').innerText()), 'meter-intro shows its comparison scale');
// v1 unharmed: a v1 ask still picks its right answer at the top level
await p.locator('.card[data-id="p1.lux"] [data-open]').click(); await p.locator('.card[data-id="p1.lamp-predict"] [data-open]').click(); await p.waitForTimeout(300);
await p.locator('.card[data-id="p1.lamp-predict"] input[type=radio]').nth(0).check(); await p.waitForTimeout(300);
ok(await p.evaluate(() => SB.board.parts[0].steps.find(x => x.id === 'p1.lamp-predict').right) === 0, 'v1: the lamp question\'s right answer still works');
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(out.join('\n') + `\nV2 BLOCKS QA: ${pass}/${pass + fail}`);
