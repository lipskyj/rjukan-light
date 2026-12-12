// ?from=<step id>: opens the game at that step and checks the step's own screen is the one showing.
// node tools/from-check.mjs [url]  (headless, muted) → qa-m1/from_<id>.png + a line per step
import { chromium } from 'playwright';
import fs from 'node:fs';
const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const C = JSON.parse(fs.readFileSync('content/rjukan.content.json', 'utf8'));
const step = id => C.parts.flatMap(p => p.steps).find(s => s.id === id);
const head = t => t.split('{')[0].replace(/<[^>]+>/g, '').trim();
// what must be on screen when the jump lands
const expect = {
  'p1.welcome': ['#dock p', step('p1.welcome').text],
  'p1.lamp-predict': ['#askQ', step('p1.lamp-predict').text],
  'p1.connect': ['#task p', head(step('p1.connect').text)],
  'p2.kross': ['#sheet h2', step('p2.kross').title],
  'p2.ride': ['#task p', step('p2.ride').text],
  'p3.aim-three': ['#task p', step('p3.aim-three').text],
  'p3.angle': ['#sheet h2', step('p3.angle').text],
  'p4.orders': ['#dock p', step('p4.orders').orders[0].line],
  'p4.finale': ['#dock p', step('p4.finale').text],
};
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let pass = 0; const rows = [];
for (const [id, [sel, want]] of Object.entries(expect)) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
  const t0 = Date.now();
  await p.goto(URL + '?from=' + id);
  const ok = await p.waitForFunction(([sel, want]) => { const e = document.querySelector(sel); if (!e) return false; for (let x = e; x; x = x.parentElement) if (x.hidden) return false; return e.textContent.trim().startsWith(want); }, [sel, want], { timeout: 45000 }).then(() => true).catch(() => false);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  await p.waitForTimeout(700); await p.screenshot({ path: `qa-m1/from_${id}.png` });
  const ffOff = await p.evaluate(() => !document.querySelector('#cover:not([hidden])'));
  if (ok && !errs.length && ffOff) pass++;
  rows.push(`${ok && !errs.length ? 'PASS' : 'FAIL'}  ${id}  landed in ${secs}s  ${sel} starts with "${want.slice(0, 40)}"${errs.length ? '  ERR ' + errs.join(' | ') : ''}`);
  await ctx.close();
}
await b.close();
const out = rows.join('\n') + `\nFROM: ${pass}/${Object.keys(expect).length} pass`;
console.log(out); fs.writeFileSync('qa-m1/from.txt', out);
