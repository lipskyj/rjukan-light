// Plays the whole game with real input (clicks, taps, keys) in headless Chrome, muted. node tools/play.mjs [w h] → qa-m1/<tag>_*.png + a log.
// WRONG=1 answers every prediction with the first option (to test the "you were wrong" paths). RM=1 = reduced motion.
import { chromium } from 'playwright';
const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), URL = process.env.URL || 'http://127.0.0.1:5182/', tag = process.env.TAG || `play${W}`;
const mobile = W < 700;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
const p = await ctx.newPage();
const errs = [], log = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
const t0 = Date.now(), L = s => { log.push(`${((Date.now() - t0) / 1000).toFixed(0)}s ${s}`); };
let shotN = 0; const shot = async n => { if (process.env.NOSHOT) return; await p.screenshot({ path: `qa-m1/${tag}_${String(++shotN).padStart(2, '0')}_${n}.png` }); };
const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; for (let x = e; x; x = x.parentElement) if (x.hidden) return false; return true; }, s);
const tap = async sel => { const el = p.locator(sel).first(); if (mobile) await el.tap(); else await el.click(); };
await p.goto(URL); await p.waitForTimeout(2000); await shot('cover');
await tap('#coverGo'); await p.waitForTimeout(800);
for (let i = 0; i < 3; i++) { await shot('intro' + i); await tap('#introNext'); await p.waitForTimeout(700); }
await shot('intro3'); await tap('#introGo');
let lastTask = '', guard = 0, done = false;
const seen = new Set();
while (!done && guard++ < 1500) {
  await p.waitForTimeout(250);
  if (await p.evaluate(() => !document.querySelector('#end').hidden)) { done = true; break; }
  const st = await p.evaluate(() => ({
    ask: !document.querySelector('#ask').hidden, sheet: !document.querySelector('#sheet').hidden, dock: !document.querySelector('#dock').hidden,
    ho: !document.querySelector('#handover').hidden, task: document.querySelector('#task').hidden ? '' : document.querySelector('#task p').textContent,
    q: document.querySelector('#askQ')?.textContent || '', sheetKind: document.querySelector('#sheet .box')?.className || '', sheetT: document.querySelector('#sheet h2')?.textContent || '', dockText: document.querySelector('#dock p')?.textContent || '',
    part: RJ.st.cur }));
  const key = JSON.stringify([st.part, st.ask && st.q, st.sheet && st.sheetT, st.dock && st.dockText, st.task.slice(0, 40), st.ho]);
  if (!seen.has(key)) { seen.add(key); await p.waitForTimeout(450); await shot(`p${st.part}`); L(`p${st.part} ${st.ask ? 'ASK ' + st.q : st.sheet ? 'SHEET ' + st.sheetT : st.dock ? 'SAY ' + st.dockText : st.ho ? 'HANDOVER' : 'TASK ' + st.task}`); }
  if (st.ho) { await tap('#hoGo'); await p.waitForTimeout(3500);
    const before = await p.evaluate(() => RJ.G.cam.cam.quaternion.toArray());
    if (!mobile) { await p.mouse.move(W / 2, Hh / 2 - 100); await p.mouse.down(); await p.mouse.move(W / 2 + 160, Hh / 2 - 100, { steps: 8 }); await p.mouse.up(); }
    else { await p.touchscreen.tap(W / 2, 200); }
    await p.waitForTimeout(400);
    const after = await p.evaluate(() => RJ.G.cam.cam.quaternion.toArray());
    L(`drag check part ${await p.evaluate(() => RJ.st.cur)}: camera turned=${before.some((v, i) => Math.abs(v - after[i]) > 1e-3)}`);
    continue; }
  if (st.ask) {
    const n = await p.locator('#ask .opt').count();
    const pick = process.env.WRONG === '1' ? 0 : await p.evaluate(q => /שלט/.test(q) ? 1 : /חורף/.test(q) ? 0 : /להתכופף/.test(q) ? 1 : /מעלה אחת/.test(q) ? 2 : /שעה/.test(q) ? 1 : /גביש/.test(q) ? 1 : /אור כחול/.test(q) ? 2 : 0, st.q);
    await tap(`#ask .opt >> nth=${Math.min(pick, n - 1)}`); await p.waitForTimeout(900); continue;
  }
  if (st.sheet) {
    if (st.sheetKind.includes('sort')) { const pl = process.env.WRONG === '1' ? ['src', 'refl', 'src', 'src', 'refl', 'src'] : ['src', 'src', 'src', 'refl', 'refl', 'refl']; for (const [i, v] of pl.entries()) await tap(`#sheet .sortl li >> nth=${i} >> button[data-v=${v}]`); await tap('#sortGo'); }
    else if (st.sheetKind.includes('feel')) await tap('#sheet .face >> nth=2');
    else if (st.sheetKind.includes('angle')) { await tap(`#sheet .opt >> nth=${process.env.WRONG === '1' ? 0 : 1}`); await p.waitForTimeout(1800); }
    else await tap('#sheet .acts .btn');
    await p.waitForTimeout(400); continue;
  }
  if (st.dock) { await tap('#dock .btn.primary'); await p.waitForTimeout(300); continue; }
  const T = st.task;
  if (/מצאו 6/.test(T)) { // look around with the arrow keys, then tap each light where it is on screen
    const left = await p.evaluate(() => Object.keys(RJ.G.qa.T).filter(k => !RJ.G.qa.found.has(k)));
    const id = left[0]; if (!id) continue;
    for (let k = 0; k < 160; k++) {
      const s = await p.evaluate(id => { const G = RJ.G, c = G.cam, P = G.qa.T[id].pos(), d = P.clone().sub(c.pos); const yaw = Math.atan2(d.x, d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); const dy = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)), dp = pitch - c.pitch; return { dy, dp, sc: G.world.toScreen(P) }; }, id);
      if (Math.abs(s.dy) < .12 && Math.abs(s.dp) < .12 && !s.sc.behind) { await p.waitForTimeout(150); if (mobile) await p.touchscreen.tap(s.sc.x, s.sc.y); else await p.mouse.click(s.sc.x, s.sc.y); break; }
      await p.keyboard.press(Math.abs(s.dy) >= .12 ? (s.dy > 0 ? 'ArrowLeft' : 'ArrowRight') : (s.dp > 0 ? 'ArrowUp' : 'ArrowDown'));
    }
    await p.waitForTimeout(400); continue;
  }
  if (await vis('#lampSw')) { await tap('#lampSw'); await p.waitForTimeout(1500); continue; }
  if (/מאיפה מגיע/.test(T)) {
    const want = process.env.WRONG === '1' && !seen.has('wrongsrc' + T) ? (seen.add('wrongsrc' + T), 'לפיד') : /שלט/.test(T) ? 'פנס רחוב' : 'השמש';
    const key = { 'פנס רחוב': 'lamp', 'השמש': 'sun', 'לפיד': 'torch' }[want];
    for (let k = 0; k < 160; k++) { // turn toward the source like a kid dragging
      const s = await p.evaluate(key => { const G = RJ.G, c = G.cam, P = G.qa.srcs[key].pos(), d = P.clone().sub(c.pos); const yaw = Math.atan2(d.x, d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); const sc = G.world.toScreen(P), el = G.world.renderer.domElement; return { dy: Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)), dp: pitch - c.pitch, on: !sc.behind && sc.x > 40 && sc.x < el.clientWidth - 40 && sc.y > 150 && sc.y < el.clientHeight - 40 }; }, key);
      if (s.on) break;
      await p.keyboard.press(Math.abs(s.dy) >= .1 ? (s.dy > 0 ? 'ArrowLeft' : 'ArrowRight') : (s.dp > 0 ? 'ArrowUp' : 'ArrowDown'));
    }
    await p.waitForTimeout(200);
    const loc = p.locator('.pin.choose', { hasText: want }).first(); const bb = await loc.locator('span').boundingBox();
    if (!bb) { L('!! source pin not visible: ' + want); await shot('nopin'); break; }
    if (mobile) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); else await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await p.waitForFunction(T => (document.querySelector('#task p')?.textContent || '') !== T || !document.querySelector('#dock').hidden, T, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1700); continue;
  }
  if (/מספטמבר עד דצמבר/.test(T)) { await p.focus('#mon'); for (let i = 0; i < 6; i++) { await p.keyboard.press('ArrowUp'); await p.waitForTimeout(250); } await shot('dec'); continue; }
  if (await vis('#rayGo')) { await tap('#rayGo'); await p.waitForTimeout(2600); await shot('ray'); continue; }
  if (/זה החודש/.test(T)) { const fl = await p.evaluate(() => RJ.G.qa_firstLit); await p.focus('#mon'); const v = await p.evaluate(() => +document.querySelector('#mon').value); for (let i = v; i < fl; i++) { await p.keyboard.press('ArrowUp'); await p.waitForTimeout(150); } await shot('march'); await tap('#thisM'); await p.waitForTimeout(500); continue; }
  if (await vis('#sunNow')) { const f = await p.evaluate(() => RJ.G.qa.rideFirst); await p.waitForFunction(f => RJ.G.qa.ride.t >= f + .02, f, { timeout: 30000 }); await shot('ride'); await tap('#sunNow'); await p.waitForTimeout(400); await p.waitForFunction(() => document.querySelector('#tools').hidden, null, { timeout: 30000 }); continue; }
  if (await vis('#oneDeg')) { await tap('#oneDeg'); await p.waitForTimeout(1800); continue; }
  if (/השעון עד 13:00/.test(T)) { await p.focus('#hr'); for (let i = 0; i < 12; i++) { await p.keyboard.press('ArrowUp'); await p.waitForTimeout(120); } await p.waitForTimeout(600); await shot('clock'); continue; }
  if (/כוונו/.test(T)) { // compute the needed presses and press the real arrow buttons
    const multi = /מראה 1/.test(T);
    for (const mi of (multi ? [0, 2] : [1])) {
      if (multi) await tap(`.mtabs button[data-m="${mi}"]`);
      for (let round = 0; round < 5; round++) {
        if (!(await vis('#tools')) || await vis('#dock')) break;
        const need = await p.evaluate(mi => { const W = RJ.G.world, M = W.mirrors[mi], c = { pos: M.pos, tilt: 0, turn: 0 }; W.aimAt(c, M.pos.clone().set(0, .05, 0)); return { dt: c.tilt - M.tilt, du: c.turn - M.turn, d: M.hit ? Math.hypot(M.hit.x, M.hit.z) : 99 }; }, mi);
        if (need.d < .8) break;
        const nt = Math.round(need.dt / .1), nu = Math.round(need.du / .16);
        if (!nt && !nu) break;
        const press = async (a, d, n) => { for (let i = 0; i < n; i++) { if (!(await vis('#tools')) || await vis('#dock')) return; const l = p.locator(`.arr[data-a=${a}][data-d="${d}"]`); if (mobile) await l.tap(); else await l.click(); } };
        await press('tilt', nt > 0 ? 1 : -1, Math.abs(nt)); await press('turn', nu > 0 ? 1 : -1, Math.abs(nu));
        await p.waitForTimeout(200);
      }
    }
    await p.waitForTimeout(700); await shot('aimed'); continue;
  }
  if (await vis('#hang')) { await tap('#hang'); await p.waitForTimeout(3200); await shot('rainbow'); continue; }
  if (/בחרו פנס כחול/.test(T)) { await tap('.lt[data-l=blue]'); await p.waitForTimeout(1500); await shot('blue'); continue; }
  if (/זה מה שביקשת/.test(T)) { const l = /ירוק/.test(T) ? 'green' : 'red'; await tap(`.lt[data-l=${l}]`); await p.waitForTimeout(900); await shot('order'); await tap('#okL'); await p.waitForTimeout(900); continue; }
  if (T && T !== lastTask) L('?? no action for task: ' + T);
  lastTask = T;
}
await p.waitForTimeout(1500); await shot('end');
const jr = await p.evaluate(() => [...document.querySelectorAll('#end .jr article.has')].length);
L(`END reached=${done} journal=${jr}/4 parts done=${await p.evaluate(() => JSON.stringify(RJ.st.done))} loops=${guard}`);
console.log(log.join('\n')); console.log(errs.join('\n') || 'no errors'); await b.close();
