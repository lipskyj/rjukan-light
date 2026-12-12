// Nitzan note 4 (2026-11-02): in "find the 6 lights" the timed nudge never repeats a hint the player just saw.
// node tools/nudge-qa.mjs [base url]: opens p1.find, opens the hint, waits two nudge intervals, checks every toast (headless, muted)
import { chromium } from 'playwright';
const BASE = (process.argv[2] || 'http://127.0.0.1:5414/').replace(/\/?$/, '/');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '?from=p1.find'); await p.waitForTimeout(6000);
const toasts = []; await p.exposeFunction('onToast', t => toasts.push({ t, at: Date.now() }));
await p.evaluate(() => new MutationObserver(() => { const e = document.querySelector('#toast'); if (e && !e.hidden && e.textContent) window.onToast(e.textContent); }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }));
const F = await p.evaluate(() => ({ hint: document.querySelector('#task .hint') ? 1 : 0 }));
const t0 = Date.now(); await p.click('#task .hint'); await p.waitForTimeout(1500);
const hintText = toasts[0]?.t || ''; await p.waitForTimeout(95000);
const after = toasts.filter(x => x.at - t0 > 3000).map(x => x.t).filter((t, i, a) => t !== a[i - 1]), uniq = [...new Set(after)]; /* one toast fires several mutations: collapse repeats in a row */
const ok = [hintText !== '', after.length >= 1, after.every(t => t !== hintText), uniq.length === after.length];
console.log('hint shown:', hintText); console.log('nudges after it:', JSON.stringify(uniq));
console.log((ok.every(Boolean) ? 'PASS' : 'FAIL') + '  nudges are new clues, never the hint just seen, never repeated', errs.length ? errs : '· no page errors');
await b.close();
