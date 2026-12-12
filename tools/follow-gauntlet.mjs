// Evidence for the blind A/B of the board fix. node tools/follow-gauntlet.mjs <base url> <out dir>
// Seeds the same board as follow-qa (saved from an older game, two team edits) and records what an editor and a
// draft player see: the editor's cards, the frame tab, and the draft game at an untouched step and at the team's step.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { fromOf } from '../src/follow.js';
const [URL0, OUT] = process.argv.slice(2); const BASE = URL0.replace(/\/?$/, '/'); fs.mkdirSync(OUT, { recursive: true });
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8'));
const st = (c, id) => c.parts.flatMap(p => p.steps).find(s => s.id === id);
const OLD = structuredClone(C);
st(OLD, 'p1.no-sun').text = 'השמש לא מגיעה לכיכר. (נוסח ישן של המשחק)';
OLD.ui['cover.q'] = 'איך מביאים אור לעיר? (נוסח ישן של המשחק)';
const board = Object.assign(structuredClone(OLD), { savedAt: '2026-10-01T00:00:00Z', from: fromOf(OLD) });
st(board, 'p1.welcome').text = 'שלום! אני שטיין. כאן תמיד חשוך בחורף. (עריכת הצוות)';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
await ctx.addInitScript(v => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('rjukan-board-v1', v); sessionStorage.setItem('seeded', '1'); } } catch {} }, JSON.stringify(board));
const facts = {};
const p = await ctx.newPage(); await p.goto(BASE + 'storyboard/?view=cards'); await p.waitForSelector('.card'); await p.waitForTimeout(900);
await p.locator('.card[data-id="p1.no-sun"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
await p.screenshot({ path: `${OUT}/1-editor-cards.png` });
facts.editorCards = await p.evaluate(() => ['p1.welcome', 'p1.no-sun'].map(id => { const c = document.querySelector(`.card[data-id="${id}"]`); return id + ': ' + c.querySelector('.sum').innerText + (c.querySelector('.mark') ? '  [mark: ' + c.querySelector('.mark').innerText + ']' : '  [no mark]'); }));
await p.locator('#vFrame').tap(); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/2-editor-frame.png` });
facts.editorFrame = await p.evaluate(() => { const e = document.querySelector('.uf[data-k="cover.q"]'); return (e.querySelector('textarea,input').value) + (e.querySelector('.mark') ? '  [mark: ' + e.querySelector('.mark').innerText + ']' : '  [no mark]'); });
for (const [n, id] of [[3, 'p1.no-sun'], [4, 'p1.welcome']]) {
  const g = await ctx.newPage(); await g.goto(BASE + `?from=${id}&draft=1`); await g.waitForFunction(id => window.RJ && RJ.step === id && !RJ.ff, id, { timeout: 30000 }); await g.waitForTimeout(900);
  await g.screenshot({ path: `${OUT}/${n}-draft-${id}.png` }); facts['draft ' + id] = await g.locator('#dock p').innerText(); await g.close();
}
const c = await ctx.newPage(); await c.goto(BASE + '?draft=1'); await c.waitForSelector('#cover:not([hidden])', { timeout: 30000 }); await c.waitForTimeout(900);
await c.screenshot({ path: `${OUT}/5-draft-cover.png` }); facts['draft cover question'] = await c.locator('#cover .q').innerText();
facts.gameNow = { 'p1.no-sun': st(C, 'p1.no-sun').text, 'cover.q': C.ui['cover.q'] };
await b.close();
fs.writeFileSync(`${OUT}/facts.json`, JSON.stringify(facts, null, 1)); console.log(JSON.stringify(facts, null, 1));
