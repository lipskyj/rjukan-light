// Proof that moving the frame texts into content changed nothing a player sees.
// Opens the "before" and "after" builds side by side (headless, muted, phone size) and compares the visible text and the
// screen-reader names of: the cover, every intro scene, every step's first screen (?from=<id>, incl. the instrument panels),
// the bar, the journal, the teacher panel and the ending. node tools/ui-compare.mjs <beforeURL> <afterURL>
import { chromium } from 'playwright';
import fs from 'node:fs';
const [A, B] = process.argv.slice(2);
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8'));
const ids = C.parts.flatMap(p => p.steps.map(s => s.id));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const grab = () => {
  const vis = e => { for (let x = e; x; x = x.parentElement) if (x.hidden) return false; return true; };
  const out = {};
  for (const sel of ['#cover', '#intro', '#bar', '#task', '#tools', '#dock', '#ask', '#sheet', '#handover', '#end', '#toast', '#fiction', '#pins']) {
    const e = document.querySelector(sel); if (!e || !vis(e)) continue;
    out[sel] = e.innerText.replace(/\s+/g, ' ').trim() + ' | aria: ' + [...e.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')).join(' / ') + ' | alt: ' + [...e.querySelectorAll('img[alt]')].map(x => x.alt).join(' / ');
  }
  out.title = document.title; return out;
};
async function snap(base, how) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  try { const r = await how(p, base); return { ...r, errs }; } finally { await ctx.close(); }
}
const cases = [];
// cover + the four intro scenes (+ the html texts of every scene, shown or not)
cases.push(['cover', async (p, u) => { await p.goto(u); await p.waitForSelector('#cover:not([hidden])'); await p.waitForTimeout(1500); return { s: await p.evaluate(grab), all: await p.evaluate(() => document.body.innerText.length + ':' + [...document.querySelectorAll('#intro .sc, #end, #credits, #nogl')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' || ')) }; }]);
for (let i = 0; i < 4; i++) cases.push(['intro' + i, async (p, u) => { await p.goto(u); await p.waitForSelector('#coverGo'); await p.waitForTimeout(800); await p.locator('#coverGo').tap(); await p.waitForTimeout(700); for (let k = 0; k < i; k++) { await p.locator('#introNext').tap(); await p.waitForTimeout(700); } await p.waitForTimeout(1600); return { s: await p.evaluate(grab) }; }]);
// every step's first screen
for (const id of ids) cases.push([id, async (p, u) => { await p.goto(u + '?from=' + id); const ok = await p.waitForFunction(id => window.RJ && RJ.step === id && !RJ.ff, id, { timeout: 30000 }).then(() => true).catch(() => false); await p.waitForTimeout(1200); return { ok, s: await p.evaluate(grab) }; }]);
// journal, teacher, ending
cases.push(['journal', async (p, u) => { await p.goto(u + '?from=p1.welcome'); await p.waitForFunction(() => window.RJ && RJ.step === 'p1.welcome' && !RJ.ff, null, { timeout: 30000 }); await p.waitForTimeout(600); await p.locator('#journalBtn').tap(); await p.waitForTimeout(600); return { s: await p.evaluate(grab) }; }]);
cases.push(['teacher', async (p, u) => { await p.goto(u + '#teacher'); await p.waitForTimeout(2000); return { s: await p.evaluate(grab) }; }]);
cases.push(['ending', async (p, u) => { await p.goto(u + '?from=p4.finale'); await p.waitForFunction(() => window.RJ && RJ.step === 'p4.finale' && !RJ.ff, null, { timeout: 30000 }); await p.waitForTimeout(900); await p.locator('#dock .btn.primary').tap(); await p.waitForSelector('#end:not([hidden])', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500); return { s: await p.evaluate(grab) }; }]);

const rows = []; let same = 0, diff = 0, errsAll = [];
for (const [name, how] of cases) {
  const [x, y] = [await snap(A, how), await snap(B, how)];
  errsAll.push(...x.errs.map(e => 'before ' + name + ': ' + e), ...y.errs.map(e => 'after ' + name + ': ' + e));
  const ja = JSON.stringify([x.s, x.all]), jb = JSON.stringify([y.s, y.all]);
  if (ja === jb) same++; else { diff++; const keys = Object.keys({ ...x.s, ...y.s }).filter(k => JSON.stringify(x.s?.[k]) !== JSON.stringify(y.s?.[k])); rows.push(`DIFF ${name}: ${keys.join(', ') || 'all'}\n   before: ${JSON.stringify(keys.map(k => x.s?.[k])).slice(0, 400)}\n   after:  ${JSON.stringify(keys.map(k => y.s?.[k])).slice(0, 400)}`); }
}
await b.close();
const txt = `${rows.join('\n')}\nUI COMPARE: ${same}/${same + diff} screens identical` + (errsAll.length ? `\nERRORS:\n${[...new Set(errsAll)].join('\n')}` : '\nno page errors');
console.log(txt); fs.mkdirSync('qa-ui', { recursive: true }); fs.writeFileSync('qa-ui/ui-compare.txt', txt);
