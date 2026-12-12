// The open valley's check (docs/open-world-plan.md, slice 1). Run through play.mjs:  OPEN=1 node tools/play.mjs [w h]
// Real input only (keys, mouse, touch): walks with the keyboard or the joystick, turns the camera by dragging, moves the clock,
// taps every place on the radar and waits for Ingrid to walk there, taps the snow, reloads (the save), and checks that the linear
// game still opens as before. Headless and muted. Screenshots → qa-out/<tag>_*.png.
const STOP_DAYS = [1, 15, 32, 46, 60, 74, 91, 105, 121, 135, 152, 166, 182, 196, 213, 227, 244, 258, 274, 288, 305, 319, 335, 349];
export async function playOpen({ p, ctx, W, Hh, URL, mobile, L, shot }) {
  const base = URL.split('?')[0].split('#')[0], bad = [], ok = (c, s) => { L(`${c ? 'PASS' : 'FAIL'} ${s}`); if (!c) bad.push(s); };
  const cdp = mobile ? await ctx.newCDPSession(p) : null;
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
  const tapAt = async (x, y) => { if (mobile) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
  const drag = async (x0, y0, x1, y1, hold = 0) => {
    if (mobile) { await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= 6; i++) { await touch('touchMove', [[x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6]]); await p.waitForTimeout(30); } await p.waitForTimeout(hold); await touch('touchEnd', []); }
    else { await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 8 }); await p.waitForTimeout(hold); await p.mouse.up(); }
  };
  const O = f => p.evaluate(f);
  const state = () => O(() => { const o = RJ.open, w = o.walker; return { x: w.P.x, z: w.P.z, yaw: w.st.yaw, heading: w.st.heading, dist: w.st.dist, way: w.st.way && { ...w.st.way }, at: o.S.at, visited: [...o.S.visited], day: o.S.day, hour: o.S.hour, moves: o.S.clockMoves, view: w.view, f: w.st.f, inside: o.inside(w.P.x, w.P.z), wDay: RJ.G.world.day, wHour: RJ.G.world.hour }; });
  const fps = (ms = 1500) => p.evaluate(ms => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < ms ? requestAnimationFrame(f) : r(Math.round(n / (performance.now() - t0) * 1000)); }; requestAnimationFrame(f); }), ms);
  const txt = s => p.evaluate(s => { const e = document.querySelector(s); return e && !e.hidden ? e.textContent.trim() : ''; }, s);
  const turned = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));

  // ---- start: a fresh open valley ----
  await p.goto(base + '?open=1&fresh=1'); await p.waitForFunction(() => window.RJ?.open, null, { timeout: 30000 });
  await p.waitForFunction(() => RJ.open.walker.st.intro === 0, null, { timeout: 15000 }); await p.waitForTimeout(700);
  await shot('open-start');
  const hud = await O(() => ({ cover: document.querySelector('#cover').hidden, bar: document.querySelector('#bar').hidden, open: !!document.querySelector('#open'), stick: getComputedStyle(document.querySelector('#oStick')).display, hint: document.querySelector('#oHint').textContent, low: RJ.G.world.low }));
  ok(hud.cover && hud.bar && hud.open, `open mode on: cover hidden, journey bar hidden, HUD there (low tier=${hud.low})`);
  ok(mobile ? hud.stick === 'block' : hud.stick === 'none', `joystick ${mobile ? 'shown on touch' : 'hidden on a PC'} (display ${hud.stick})`);
  ok(hud.hint.length > 10, `how-to card: "${hud.hint}"`);
  const s0 = await state(); L(`start at ${s0.x.toFixed(1)},${s0.z.toFixed(1)} day ${s0.day} hour ${s0.hour}`);

  // ---- free walking ----
  if (mobile) {
    const r = await p.locator('#oStick').boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    await drag(cx, cy, cx, cy - 44, 1300);
    let s = await state(); ok(s.dist - s0.dist > 1, `joystick up: walked ${(s.dist - s0.dist).toFixed(1)} units, view "${s.view}"`);
    const h0 = s.heading; await drag(cx, cy, cx + 44, cy, 700); s = await state(); ok(turned(h0, s.heading) > .5, `joystick right: she turned (${h0.toFixed(2)} → ${s.heading.toFixed(2)}), view "${s.view}"`);
  } else {
    await p.keyboard.down('KeyW'); await p.waitForTimeout(1300); await p.keyboard.up('KeyW');
    let s = await state(); ok(s.dist - s0.dist > 1, `W key: walked ${(s.dist - s0.dist).toFixed(1)} units, view "${s.view}"`);
    const h0 = s.heading; await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(700); await p.keyboard.up('ArrowLeft'); s = await state();
    ok(turned(h0, s.heading) > .5, `left arrow: she turned (${h0.toFixed(2)} → ${s.heading.toFixed(2)}), view "${s.view}"`);
    const d0 = s.dist; await p.keyboard.down('KeyS'); await p.keyboard.down('KeyD'); await p.waitForTimeout(500); await p.keyboard.up('KeyS'); await p.keyboard.up('KeyD'); s = await state(); ok(s.dist > d0 + .3, `S + D together: walked ${(s.dist - d0).toFixed(1)} units, view "${s.view}"`);
  }
  await p.waitForTimeout(400); { const h = await txt('#oHint'); ok(h && h !== hud.hint, `after the first steps the card changes to the radar tip: "${h}"`); }
  // ---- a drag turns the camera ----
  { const a = await state(); await drag(W / 2, Hh * .45, W / 2 + 150, Hh * .45 + 20); await p.waitForTimeout(250); const b = await state(); ok(Math.abs(b.yaw - a.yaw) > .2 && Math.hypot(b.x - a.x, b.z - a.z) < .05, `drag: the camera turned ${(b.yaw - a.yaw).toFixed(2)} rad, Ingrid stayed where she was`); }
  await shot('open-walked');

  // ---- the clock ----
  const setRange = async (sel, want) => {   // tap the track where the value sits (the page is right-to-left: the lowest value is on the right); on a PC the keys finish the job
    const el = p.locator(sel), bb = await el.boundingBox(), { min, max, rtl } = await el.evaluate(e => ({ min: +e.min, max: +e.max, rtl: getComputedStyle(e).direction === 'rtl' }));
    const fr = (want - min) / (max - min);
    await tapAt(bb.x + 10 + (bb.width - 20) * (rtl ? 1 - fr : fr), bb.y + bb.height / 2);
    if (!mobile) { await el.focus(); for (let i = 0; i < 40; i++) { const v = await el.evaluate(e => +e.value); if (v === want) break; await p.keyboard.press(v < want ? 'ArrowUp' : 'ArrowDown'); } await el.evaluate(e => e.blur()); }
    await p.waitForTimeout(350); return el.evaluate(e => +e.value);
  };
  const sqLit = () => O(() => document.querySelector('#oSq').classList.contains('sun'));
  const c0 = await state();
  ok(!(await sqLit()), `1 December 12:00: the chip says "${await txt('#oSq')}", and "${await txt('#oHere')}"`);
  const june = await setRange('#oMon', 11); let c1 = await state();
  ok(c1.day !== c0.day && c1.wDay === c1.day && c1.moves > c0.moves, `month slider → stop ${june} "${await txt('#oMonV')}": day ${c0.day} → ${c1.day}, the world's sun follows (W.day ${c1.wDay}), clockMoves ${c0.moves} → ${c1.moves}`);
  ok(await sqLit(), `"${await txt('#oMonV')}" at 12:00: the chip says "${await txt('#oSq')}", and "${await txt('#oHere')}"`); await shot('open-june');
  await setRange('#oHr', 8); c1 = await state();
  ok(c1.wHour === c1.hour && c1.hour < 12, `hour slider → ${await txt('#oHrV')} (W.hour ${c1.wHour})`);
  await setRange('#oMon', 22); ok(!(await sqLit()) && !(await txt('#oHere')), `"${await txt('#oMonV')}" ${await txt('#oHrV')}: "${await txt('#oSq')}", and no here-chip`);
  await shot('open-dec-early');
  await setRange('#oHr', 12);
  // the physics is the game's own: which half-month stops have the square in the sun at noon
  const lit = await p.evaluate(days => { const out = []; for (const d of days) { RJ.open.clock.set(d, 12); out.push(document.querySelector('#oSq').classList.contains('sun') ? 1 : 0); } RJ.open.clock.set(335, 12); return out.join(''); }, STOP_DAYS);
  L(`square in the sun at noon, by half-month stop from 1 January: ${lit} (first lit stop: ${await p.evaluate(i => RJ.open.clock.name(i), lit.indexOf('1'))})`);
  ok(/^0{3,6}1+0+$/.test(lit), 'the square is lit at noon only from spring to autumn (the ridge shadow, as in part 2)');

  // ---- the radar: every place, in an order that is not the story's ----
  const order = ['square', 'school', 'home', 'vemork', 'mirror', 'cable', 'ridge'], times = {}; let insideN = 0, walkFps = 0;
  for (const [i, id] of order.entries()) {
    const bl = (await O(() => RJ.open.blips)).find(b => b.id === id); await tapAt(bl.x, bl.y); await p.waitForTimeout(250);
    let s = await state(); const going = await txt('#oGoing');
    ok(s.way?.id === id || s.at === id, `radar tap on "${id}"${bl.rim ? ' (blip on the rim)' : ''}: waypoint set, top line "${going}"`);
    const t0 = Date.now(); let moved = false;
    while (Date.now() - t0 < 75000) {
      await p.waitForTimeout(500); s = await state(); if (s.inside) insideN++;
      if (i === 3 && !moved && Date.now() - t0 > 3000) { moved = true; const m0 = s.moves; await setRange('#oHr', 13); const s2 = await state(); ok(s2.moves > m0 && !!s2.way, `the clock moves while she walks (hour ${s2.hour}), and she keeps walking`); await setRange('#oHr', 12); walkFps = await fps(1000); }
      if (s.at === id && !s.way) break;
    }
    times[id] = +((Date.now() - t0) / 1000).toFixed(0);
    ok(s.at === id, `arrived at "${id}" in ${times[id]} s: top line "${await txt('#oWhere')}", visited ${s.visited.length}/7`);
    if (id === 'ridge') { await p.waitForTimeout(700); ok(await O(() => document.querySelector('#oHere').classList.contains('sun')) && !(await sqLit()), `on the ridge on 1 December at 12:00 she stands in the sun ("${await txt('#oHere')}") while the square is in the shade ("${await txt('#oSq')}")`); }
    await p.waitForTimeout(800); await shot('open-at-' + id);
  }
  ok(insideN === 0, `she was never inside a house on the way (samples inside: ${insideN})`);
  ok(Math.max(...Object.values(times)) <= 45, `no walk took longer than 45 s: ${JSON.stringify(times)}`);
  L(`fps while walking out of town: ${walkFps}`);
  // ---- a tap on the snow, and steering by hand cancels it ----
  {
    const bl = (await O(() => RJ.open.blips)).find(b => b.id === 'square'); await tapAt(bl.x, bl.y);
    await p.waitForFunction(() => RJ.open.S.at === 'square' && !RJ.open.walker.st.way, null, { timeout: 90000 }); await p.waitForTimeout(600);
    await tapAt(W * .5, Hh * .5); await p.waitForTimeout(300); let s = await state(); ok(!!s.way && !s.way.id, `tap on the snow: she walks to that spot (${s.way ? s.way.x.toFixed(1) + ',' + s.way.z.toFixed(1) : '-'})`);
    await p.waitForTimeout(500);
    if (mobile) { const r = await p.locator('#oStick').boundingBox(); await drag(r.x + r.width / 2, r.y + r.height / 2, r.x + r.width / 2 - 40, r.y + r.height / 2, 300); } else { await p.keyboard.down('KeyA'); await p.waitForTimeout(300); await p.keyboard.up('KeyA'); }
    s = await state(); ok(!s.way, 'steering by hand cancels the waypoint');
  }
  await p.waitForTimeout(500);
  L(`fps standing in the town, open mode: ${await fps(2000)} (low tier=${hud.low}, quality step=${await O(() => RJ.G.world.quality || 0)})`);
  // ---- the save ----
  const before = await state(); await p.waitForTimeout(800);
  await p.goto(base + '?open=1'); await p.waitForFunction(() => window.RJ?.open, null, { timeout: 30000 }); await p.waitForTimeout(1500);
  const after = await state();
  ok(after.visited.length === 7 && Math.hypot(after.x - before.x, after.z - before.z) < .5 && after.day === before.day && after.hour === before.hour && after.moves === before.moves, `reload keeps the save: ${after.visited.length} places, the same spot (${after.x.toFixed(1)},${after.z.toFixed(1)}), day ${after.day}, hour ${after.hour}, clockMoves ${after.moves}`);
  const keys = await O(() => Object.keys(JSON.parse(localStorage.getItem('rjukan-open-v1'))).sort().join(','));
  ok(keys === 'act,at,clockMoves,day,done,guessed,hour,ideas,measured,pos,visited', `saved under rjukan-open-v1: ${keys}`);
  await shot('open-reload');
  // ---- the linear game is still the default ----
  await p.goto(base); await p.waitForTimeout(2500);
  const lin = await O(() => ({ cover: !document.querySelector('#cover').hidden, open: !!document.querySelector('#open'), api: !!window.RJ?.open, cls: document.body.classList.contains('is-open'), mode: RJ.G.cam.mode }));
  ok(lin.cover && !lin.open && !lin.api && !lin.cls && lin.mode === 'orbit', `without ?open=1 the cover opens as before, with no open HUD (camera mode "${lin.mode}")`);
  await shot('linear-cover');
  L(`OPEN RESULT: ${bad.length ? 'FAIL (' + bad.length + '): ' + bad.join(' | ') : 'all checks passed'}`);
}
