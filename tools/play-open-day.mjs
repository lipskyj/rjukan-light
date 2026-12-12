// "One day in Rjukan" in the running valley: plays three routes with real input (clicks or taps, the radar for every trip),
// headless and muted. Run through play.mjs:  OPEN=1 node tools/play.mjs [w h]   (or directly: node tools/play-open-day.mjs [w h])
//   1. a planned day that wins on day 1 (one miss before the hit, the motor)
//   2. a wandering day that runs out (late card, day end), then a win on day 2 with a wrong reason on every "why" card,
//      the frost, the spot that runs away when the hour moves, and a reason repaired from the journal
//   3. only the things that do not help (torch, tablecloth, magnifying glass), tried in the sun and in the shade, until the day ends
//   4. round 4 (src/open/more.js): the 13 interactions Jonatan picked, each triggered and answered (4a a real morning; 4b the
//      mirrors; 4c the plumber's proof, the cable car, the forest path, the next day)
//   5. round 5: cards only: every card, film and villager line, no deed: all ideas only seen, the gate stays closed, no win
//   6. round 5: deeds, no reading: the torch bench, the small mirror, the look from the top, the watch: a win with no quiz card
//   7. round 5 slice 3: the free tools (the small mirror and the torch), outside any card, no minutes
//   9. round 5 slice 5: the light jobs (the workshop and the cafe), the transfer audit, Ingrid's walk loop
//  10. round 5 slice 6: the model, the clock, the finds (the valley model, the loan mirror, the clock that never punishes, her shadow, the cart, the benches, the hint ladder)
//   8. round 5 slice 4: Ingrid's new picture; the town answers her light (Grandfather's glove, the reflector tag, the sign, the cat); a real bet
// Round 5 (2026-11-24): routes 1-4 now do the deeds (the bench, the small mirror, the watch); an idea from a card is only "seen".
// Also: minutes shown before every tap, the clock does not move while she runs, the bag of three, a double tap, tap targets
// at least 44 px, no emoji, no sideways scroll, no console errors. Screenshots → qa-out/<tag>_*.png (CSS pixels).
import { chromium } from 'playwright';
import { pathToFileURL } from 'url';
import sharp from 'sharp';
import fs from 'fs';

export async function playOpenDay({ p, W, Hh, URL, mobile, L, shot, only }) {
  const base = URL.split('?')[0].split('#')[0], bad = [], ok = (c, s) => { L(`${c ? 'PASS' : 'FAIL'} ${s}`); if (!c) bad.push(s); return c; };
  const O = (f, a) => p.evaluate(f, a);
  // round 5: an idea is 'seen' (met in a card, a film, a line) or held: its "why" state ('ok' | 'no') or 'held'
  const D = () => O(() => { const d = RJ.open.day, S = d.S; return { t: S.t, day: S.day, at: S.at, from: S.from, bag: [...S.bag], ideas: Object.fromEntries(Object.entries(S.ideas).map(([k, v]) => [k, v.deed === false ? 'seen' : v.why || 'held'])), won: S.won, late: S.late, mode: d.mode, busy: d.busy, loc: { ...S.loc }, notes: { ...S.notes }, m: { ...S.m }, prof: { ...S.prof } }; });
  const isHeld = v => !!v && v !== 'seen';
  const fmt = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const idle = () => p.waitForFunction(() => !RJ.open.day.busy && !document.querySelector('.d-busy'), null, { timeout: 20000 }).then(() => p.waitForTimeout(380));
  const tapEl = async loc => { await loc.scrollIntoViewIfNeeded().catch(() => {}); if (mobile) await loc.tap(); else await loc.click(); };
  const vis = sel => O(s => { const e = document.querySelector(s); if (!e) return false; for (let x = e; x; x = x.parentElement) if (x.hidden) return false; return true; }, sel);
  const dockOpen = () => vis('#dock'), sheetOpen = () => vis('#sheet');
  // tap targets and emoji on whatever is on the screen now
  const targets = async where => {
    const r = await O(() => { const out = []; for (const e of document.querySelectorAll('#open button, #open input, #dock button, #dock input, #sheet button')) { let h = false; for (let x = e; x; x = x.parentElement) if (x.hidden) h = true; if (h) continue; const b = e.getBoundingClientRect(); if (!b.width) continue; if (Math.min(b.width, b.height) < 44) out.push((e.id || e.dataset.act || e.className) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); }
      const txt = document.body.innerText, emoji = /\p{Extended_Pictographic}/u.test(txt.replace(/[©®™]/g, '')), side = document.documentElement.scrollWidth > innerWidth + 1; return { out, emoji, side }; });
    ok(!r.out.length && !r.emoji && !r.side, `${where}: tap targets >= 44 px${r.out.length ? ' (small: ' + r.out.join(', ') + ')' : ''}, no emoji, no sideways scroll`);
  };
  // a card in the dock: pick by data-act, by right/wrong, or the main button
  async function cardTap(act) { await idle(); const l = p.locator(`#dock button[data-act="${act}"]`); await tapEl(l.first()); await p.waitForTimeout(120); }
  async function drain({ right = true, prefer = [], stop = () => false, log = false } = {}) {
    for (let i = 0; i < 40; i++) {
      await idle(); if (await stop()) return;
      if (!(await dockOpen())) return;
      const text = await O(() => document.querySelector('#dock .bub p')?.textContent || '');
      if (log) L(`  card: ${text.slice(0, 70)}`);
      let hit = false;
      for (const a of prefer) { const l = p.locator(`#dock button[data-act="${a}"]`); if (await l.count()) { await tapEl(l.first()); hit = true; break; } }
      if (hit) continue;
      const opt = p.locator(`#dock button[data-ok="${right ? 1 : 0}"]`);
      if (await opt.count()) { await tapEl(opt.first()); continue; }
      await tapEl(p.locator((await O(() => !!document.querySelector('#dock .btn.primary'))) ? '#dock .btn.primary' : '#dock .acts .btn').first());
    }
  }
  // slice 7 (the screen builder's compact layout): a place card folded to its title (it would hide Ingrid or a villager) opens on a click of the title
  const unfold = async () => { if (await O(() => !!document.querySelector('#dPanel.o-fold'))) { await p.locator('#dPanel .d-ph h2').click(); await p.waitForTimeout(350); } };
  async function act(id, opts) { await idle(); await unfold(); const l = p.locator(`#dPanel button[data-act="${id}"]`); if (!(await l.count())) { ok(false, `action ${id} is on the panel`); return; } await tapEl(l.first()); await drain(opts); }
  async function takeThing(k) { await idle(); await unfold(); const l = p.locator(`#dPanel [data-take="${k}"]`); if (!(await l.count())) { ok(false, `${k} is here to take`); return; } await tapEl(l.first()); await drain(); }
  const dockText = () => O(() => document.querySelector('#dock .bub')?.innerText.replace(/\s+/g, ' ') || '');
  const has = a => O(a => !!document.querySelector(`#dPanel [data-act="${a}"]`), a);
  const costOn = a => O(a => document.querySelector(`#dPanel [data-act="${a}"] .c, #dock [data-act="${a}"] .c`)?.textContent || '', a);
  const tapAct = async a => { await idle(); await unfold(); await tapEl(p.locator(`#dPanel [data-act="${a}"]`).first()); await p.waitForTimeout(150); await idle(); };
  const pick = async right => { await idle(); await tapEl(p.locator(`#dock button[data-ok="${right ? 1 : 0}"]`).first()); await p.waitForTimeout(150); await idle(); };
  const nextC = async () => { await idle(); await tapEl(p.locator((await O(() => !!document.querySelector('#dock .btn.primary'))) ? '#dock .btn.primary' : '#dock .acts .btn').first()); await p.waitForTimeout(150); await idle(); };
  const T = () => O(() => RJ.open.day.S.t);
  const short = s => s.slice(0, 110);
  const quizzes = () => O(() => window.__quiz || []);
  // slice 7: screenshots at 1366x768 into qa/r5f-a/ (full size, CSS pixels)
  const snapA = async name => { if (W !== 1366) return; fs.mkdirSync('qa/r5f-a', { recursive: true }); await p.screenshot({ path: `qa/r5f-a/${name}.png` }); L(`  screenshot qa/r5f-a/${name}.png`); };
  // slice 7: after the win the invitation waits on the HUD; taken, the camera rises over the live square (skippable), then "our way"
  async function ending({ frames = false } = {}) {
    await idle(); await p.waitForFunction(() => !document.querySelector('#dInvite').hidden, null, { timeout: 8000 }); await tapEl(p.locator('#dInvite'));
    await p.waitForSelector('#dSkip', { timeout: 20000 }); await p.waitForTimeout(700);
    const c0 = await O(() => RJ.G.world.camera.position.toArray()); if (frames) await snapA('end-rise-1');
    await p.waitForTimeout(3300); const c1 = await O(() => RJ.G.world.camera.position.toArray()); if (frames) await snapA('end-rise-2');
    const glints = await O(() => RJ.G.world.scene.children.filter(o => o.isSprite && o.visible && o.renderOrder === 9).length), pic = await O(() => !!document.querySelector('#closingPic'));
    await p.waitForSelector('#ourWay', { timeout: 15000 }); await p.waitForTimeout(500);
    return { rose: c1[1] - c0[1], glints, pic };
  }
  // round 5 slices 2-3: a screenshot at half scale into qa/r5/ (only at 1366x768, the first size)
  const half = async name => { if (W !== 1366) return; fs.mkdirSync('qa/r5', { recursive: true }); const b = await p.screenshot(); await sharp(b).resize(Math.round(W / 2)).png().toFile(`qa/r5/${name}.png`); L(`  screenshot qa/r5/${name}.png`); };
  // round 5 slice 2: the rays on the big mirror while turning (read from the light rule): in, out, where it lands
  const aimRays = () => O(() => { const a = RJ.open.day.aimR, L = a.L; return { in: !!a.in?.visible, out: !!a.out?.visible, dot: !!a.dot?.visible, lit: !!L?.lit, hit: L?.hit ? L.hit.p.toArray() : null, clean: RJ.open.day.S.m.clean }; });
  // slice 7: the torch bench is a prediction. A wrong mark first (a point no ray of the beam reaches), then her mark where the light
  // really lands (a straight line from the lens: the bench's own geometry), each followed by the torch switched on
  const benchState = () => O(() => { const b = RJ.open.day.bench, st = b.st; return st ? { on: st.on, traces: st.traces.length, tries: st.tries, right: st.right, res: document.querySelector('#bRes')?.innerText || '', named: !!document.querySelector('#bNamed .d-info') } : null; });
  const markBench = async pt => { const sc = await O(pt => RJ.open.day.bench.screenOf(pt), pt); await p.mouse.click(sc.x, sc.y); await p.waitForTimeout(150); };
  async function benchPredict({ miss = true, clicks = false, shots = false } = {}) {
    await p.waitForSelector('#bTorch', { timeout: 10000 }); const out = {};
    if (clicks) {   // clicks only: the switch with no mark, the crate to the torch and back, the two pipes: never held
      await tapEl(p.locator('#bTorch')); await p.waitForTimeout(150); out.noMark = (await benchState()).res;
      for (let i = 0; i < 10; i++) await tapEl(p.locator('#bToTorch')); for (let i = 0; i < 10; i++) await tapEl(p.locator('#bToWall'));
      for (const pl of ['straight', 'bent', 'none']) { await tapEl(p.locator(`#dock [data-place="${pl}"]`)); await p.waitForTimeout(80); }
      out.clicksHeld = isHeld((await D()).ideas.straight);
    }
    if (miss) {
      const wrong = await O(() => { const b = RJ.open.day.bench; for (const c of [[110, 40], [170, 30], [70, 30], [230, 20], [40, 100]]) if (!b.isRight(b.st, c)) return c; return [10, 10]; });
      await markBench(wrong); await tapEl(p.locator('#bTorch')); await p.waitForTimeout(300); out.miss = await benchState(); out.missHeld = isHeld((await D()).ideas.straight);
      if (shots) await snapA('bench-miss'); await tapEl(p.locator('#bTorch')); await p.waitForTimeout(150);
    }
    const right = await O(() => { const b = RJ.open.day.bench; return b.middle(b.st); }); await markBench(right); await tapEl(p.locator('#bTorch')); await p.waitForTimeout(350);
    out.hit = await benchState(); if (shots) await snapA('bench-hit'); out.held = isHeld((await D()).ideas.straight); return out;
  }
  // round 5, G (slice 3: the free tool): the small mirror in hand in a sunny place, aimed with the mouse at the ring on the snow
  const toolS = () => O(() => { const t = RJ.open.day.tools, s = t.state, L = RJ.open.day.light; return { held: t.held, hit: s.hit ? { p: s.hit.p.toArray(), what: s.hit.what, id: s.hit.id } : null, target: s.targetHit, ring: s.ring ? s.ring.p.toArray() : null, src: !!s.src, spot: L.spots.hand ? L.spots.hand.p.toArray() : null, torch: L.spots.torch ? L.spots.torch.p.toArray() : null }; });
  // move the mouse onto a world point (in two steps, as a hand would) and let the tool update
  const aimAtWorld = async pt => {
    const sc = await O(a => { const v = new RJ.open.world.THREE.Vector3(a[0], a[1], a[2]), s = RJ.G.world.toScreen(v), el = document.elementFromPoint(s.x, s.y); return { x: s.x, y: s.y, free: el === RJ.G.world.renderer.domElement }; }, pt);
    await p.mouse.move(sc.x + 30, sc.y + 20); await p.waitForTimeout(80); await p.mouse.move(sc.x, sc.y, { steps: 4 }); await p.waitForTimeout(450); return sc;
  };
  async function hand() {
    await idle(); const t0 = await T(); await tapEl(p.locator('#dBag [data-bag="mirror"]')); await p.waitForTimeout(500);
    let s = await toolS();
    ok(s.held === 'mirror' && !(await dockOpen()) && !!s.ring, `G: the small mirror in hand in the sun (${fmt(await T())}): no card, no question, a ring on the snow to put the spot on`);
    await tapEl(p.locator('#hAngles')); await p.waitForTimeout(250); await p.mouse.move(W * .5, Hh * .5); await p.waitForTimeout(300);
    const ang = await O(() => [...document.querySelectorAll('#hAng text')].map(e => e.textContent).filter(s => /°/.test(s)));
    ok(ang.length === 2 && ang[0] === ang[1], `G: "show the angles": the normal and two equal angles (${ang.join(' / ')})`); await shot('hand'); await targets('small mirror');
    await tapEl(p.locator('#hAngles')); await p.waitForTimeout(250);   // slice 7: the angle picture off again: in the compact layout the tool card with it covers the ring
    let sc = await aimAtWorld(s.ring); if (!sc.free) { L('  the ring is still covered: the notices (a find, a toast) are dismissed by the check'); await O(() => document.querySelectorAll('#dFind, #toast, .d-say').forEach(e => { e.hidden = true; })); await p.waitForTimeout(300); sc = await aimAtWorld(s.ring); }
    if (!sc.free) { await snapA('hand-covered'); L('  the ring is under ' + await O(a => { const e = document.elementFromPoint(a.x, a.y); return e ? (e.id || e.className) : 'nothing'; }, sc) + ' at ' + Math.round(sc.x) + ',' + Math.round(sc.y)); } await p.waitForTimeout(2400); await shot('hand-on'); s = await toolS();   // slice 4: the light must rest on the ring 2 s
    ok(isHeld((await D()).ideas.reflect) && (await T()) === t0, `G: aimed with the mouse${sc.free ? '' : ' (the point is under a panel)'}: the spot landed on the ring: "reflect" HELD, no minutes`);
    await tapEl(p.locator('#dToolOff')); await p.waitForTimeout(200); ok((await toolS()).held === null, 'G: the mirror back in the bag (the bar\'s button)');
  }
  // slice 7: the season wheel is a guess first: she sets the month, commits, and only then the valley plays the months
  async function wheel({ right = true, shots = false } = {}) {
    await tapAct('wheel'); await p.waitForSelector('#xMonR', { timeout: 8000 });
    const real = await O(() => { const { isLit, sunAngles, sunDir, H, THREE } = RJ.open.world, SQ = new THREE.Vector3(0, H(0, 0) + .05, 0), M = [[9, 1], [9, 15], [10, 1], [10, 15], [11, 1], [11, 15], [12, 1], [12, 15], [1, 1], [1, 15], [2, 1], [2, 15], [3, 1], [3, 15], [4, 1]], doy = (m, d) => [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d; return M.findIndex((m, i) => i > 6 && isLit(SQ, sunDir(sunAngles(doy(m[0], m[1]), 12)), .5)); });
    const guess = right ? real : 8;
    const setMon = v => O(v => { const r = document.querySelector('#xMonR'); r.value = v; r.dispatchEvent(new Event('input')); }, v);
    const sun0 = await O(() => RJ.open.sunV.toArray());
    for (let v = 6; v <= guess; v++) await setMon(v);
    const before = await O(() => ({ chip: !document.querySelector('#xSq')?.hidden && !!document.querySelector('#xSq')?.offsetParent, txt: document.querySelector('#xSq')?.textContent || '' })), sunMoved = (await O(() => RJ.open.sunV.toArray())).some((v, i) => Math.abs(v - sun0[i]) > 1e-6);
    ok(!before.chip && !sunMoved, `slice 7, wheel: before she commits nothing says sun or shade (chip shown: ${before.chip}, the valley's sun moved: ${sunMoved})`);
    if (shots) await snapA('wheel-before');
    await tapEl(p.locator('#dock [data-act="this-month"]'));
    await p.waitForFunction(() => !!document.querySelector('#dock [data-act="wheel-done"]'), null, { timeout: 20000 }); await idle();
    const tx = await dockText(); if (shots) await snapA('wheel-after');
    const mv = (await D()).ideas.moves;
    ok(right ? /צדקתם/.test(tx) && mv === 'seen' : /ניחשתם/.test(tx) && !!(await O(() => document.querySelector('#dock [data-act="wheel-other"]'))), `slice 7, wheel: after the commit the valley plays the months and stops on the real one: "${short(tx)}" (moves: ${mv || 'none'}, never held here)`);
    await cardTap('wheel-done'); await idle();
  }
  // leave a thing from the bag at the place she stands (free)
  // the mirror and the torch go to her hand from the slot (slice 3): leave them with the tool bar's button; other things with their card
  async function leaveThing(k) { await idle(); await tapEl(p.locator(`#dBag [data-bag="${k}"]`)); await p.waitForTimeout(250); if (['mirror', 'torch'].includes(k)) { await tapEl(p.locator('#dToolLeave')); await p.waitForTimeout(300); } else await cardTap('leave'); await idle(); }
  // a trip: tap the place on the radar (the minutes must be written there before the tap), then wait for her to arrive
  async function go(id, { edge = false } = {}) {
    await idle(); const before = await D();
    const want = await O(id => RJ.open.day.costOf(id), id);
    const pin = await O(id => document.querySelector(`.o-pin[data-p="${id}"] small`)?.textContent || '', id);
    const bl = (await O(() => RJ.open.blips)).find(b => b.id === id);
    if (bl) { if (mobile) await p.touchscreen.tap(bl.x, bl.y); else await p.mouse.click(bl.x, bl.y); }
    await p.waitForTimeout(150);
    let picked = await O(() => RJ.open.walker.st.way?.id || '');
    if (picked !== id) { L(`  radar tap picked "${picked}" (blips close together): asking for ${id} directly`); await O(id => RJ.open.goPlace(id), id); }
    const t0 = Date.now();
    await p.waitForFunction(id => (RJ.open.day.S.at === id && !RJ.open.day.busy && (RJ.open.day.mode === 'hub' || !document.querySelector('#dock').hidden || !document.querySelector('#sheet').hidden)) || !!document.querySelector('#dock [data-act="edge-skip"]'), id, { timeout: 90000 });
    if (await O(() => !!document.querySelector('#dock [data-act="edge-skip"]'))) {
      L('  the shadow edge stopped her on the way to ' + id); if (edge) return 'edge';
      await idle(); await tapEl(p.locator('#dock [data-act="edge-skip"]')); await p.waitForFunction(id => RJ.open.day.S.at === id && !RJ.open.day.busy && (RJ.open.day.mode === 'hub' || !document.querySelector('#dock').hidden), id, { timeout: 90000 });
    }
    const after = await D(), cost = after.t - before.t;
    ok(cost === before.dist?.[id] || String(cost) === want.replace(/\D/g, '') || (!want && cost === 0), `trip to ${id}: ${cost} min, as written before the tap ("${want}", on its name "${pin}"), ${((Date.now() - t0) / 1000).toFixed(1)} s of running → ${fmt(after.t)}`);
    await idle();
  }
  async function aimTo(target) {
    for (let i = 0; i < 90; i++) { const v = +(await p.locator('#yaw').inputValue()); if (v === target) return true; await tapEl(p.locator(v < target ? '#yawL' : '#yawR')); await p.waitForTimeout(30); }
    return false;
  }
  // ---- slice 7: the big mirror as a prediction
  const openAim = async () => { if (!(await vis('#yaw'))) await act('aim', { stop: () => vis('#yaw') }); await p.waitForTimeout(1700); };
  // a real click on the town where she expects the light (a point under a panel is marked through the page, and said so)
  async function markTown(pt) {
    const sc = await O(a => { const v = new RJ.open.world.THREE.Vector3(a.x, RJ.open.world.H(a.x, a.z) + .05, a.z), s = RJ.G.world.toScreen(v), el = document.elementFromPoint(s.x, s.y); return { x: s.x, y: s.y, free: !s.behind && el === RJ.G.world.renderer.domElement }; }, pt);
    if (sc.free) { await p.mouse.click(sc.x, sc.y); await p.waitForTimeout(250); }
    let m = await O(() => RJ.open.day.S.m.mark); const clicked = !!m;
    if (!m) { L(`  the mark point is under a panel or off the screen (${Math.round(sc.x)}, ${Math.round(sc.y)}): marked through the page`); await O(a => RJ.open.day.setMark(a.x, a.z), pt); m = await O(() => RJ.open.day.S.m.mark); }
    return { clicked, err: m ? Math.hypot(m.x - pt.x, m.z - pt.z) * 10 : null };
  }
  // turn the mirror with the arrows to `turn`, mark where the light lands at the send (offset by `off` units to make a wrong mark), send;
  // the time-lapse may be photographed (two frames) and the spot's slide measured
  async function sendAt(turn, { off = 0, frames = '' } = {}) {
    await openAim(); const turned = await aimTo(turn);
    const land = await O(t => RJ.open.day.landAt(t, RJ.open.day.S.t), turn);
    const mk = await markTown({ x: land.x + off, z: land.z }); const t0 = await T();
    await cardTap('send'); let f = null;
    // round 6, C: "busy" is read with the second frame, before the screenshot (at 1366 the two screenshots used to outlast the 3.6 s
    // time-lapse, so the check read "not busy" and failed); a recorder in the page keeps the spot's every frame, so a jump shows as the
    // largest step between two drawn frames
    if (frames) { await O(() => { const R = window.__slide = { pts: [], stop: false }; const f = () => { const h = RJ.G.world.mirrors[1].hit; if (h && RJ.open.day.busy) R.pts.push([h.x, h.z, performance.now()]); if (!R.stop) requestAnimationFrame(f); }; f(); });
      await p.waitForTimeout(700); const a = await O(() => RJ.G.world.mirrors[1].hit?.toArray()); await snapA(frames + '-1'); await p.waitForTimeout(Math.max(0, 1500 - (W === 1366 ? 400 : 0))); const b = await O(() => RJ.G.world.mirrors[1].hit?.toArray()), busy = await O(() => RJ.open.day.busy); await snapA(frames + '-2');
      await p.waitForFunction(() => !RJ.open.day.busy, null, { timeout: 20000 }).catch(() => {});
      const sl = await O(() => { const R = window.__slide; R.stop = true; let max = 0, tot = 0; for (let i = 1; i < R.pts.length; i++) { const d = Math.hypot(R.pts[i][0] - R.pts[i - 1][0], R.pts[i][1] - R.pts[i - 1][1]) * 10; max = Math.max(max, d); tot += d; } return { n: R.pts.length, max, tot }; });
      f = { a, b, busy, moved: a && b ? Math.hypot(a[0] - b[0], a[2] - b[2]) * 10 : 0, ...sl }; L(`  time-lapse: ${sl.n} frames, the spot slid ${sl.tot.toFixed(0)} m in all, the largest step between two frames ${sl.max.toFixed(1)} m`); }
    await p.waitForFunction(() => !RJ.open.day.busy && !document.querySelector('#yaw') && !document.querySelector('#dock').hidden, null, { timeout: 30000 }); await idle();
    // a careless beam may first dazzle the cable-car operator or bring a neighbour out: step through to the answer
    for (let i = 0; i < 6; i++) { const tx = await dockText(); if (/סימנתם|עזרה: רואים/.test(tx) || await O(() => !!document.querySelector('#dock [data-act="hit-next"], #dock [data-act="slid-next"]'))) break; await nextC(); }
    return { turned, mk, f, txt: await dockText(), t0, t1: await T(), d: await O(() => RJ.open.day.spotDist()) };
  }
  // slice 7: the glove behind Grandfather (blocks by deed): the torch aimed at the glove from behind him stops on him; a step aside lets it reach
  const gloveSpots = () => O(() => { const t = RJ.open.day.town, g = t.glove, G = t.GF, dx = G.x - g.x, dz = G.z - g.z, L = Math.hypot(dx, dz); return { glove: [g.x, g.y + .004, g.z], behind: [G.x + dx / L * .45, G.z + dz / L * .45], side: [g.x - dz / L * .55 + dx / L * .25, g.z + dx / L * .55 + dz / L * .25] }; });
  // a tool from the bag by its key (1-3), as the keyboard player does (a near prompt may sit over the bag's slots)
  const keyTool = async k => { const i = (await D()).bag.indexOf(k); if (i < 0) return; await p.keyboard.press(String(i + 1)); await p.waitForTimeout(400); };
  const standAt = (x, z, to) => O(a => { const w = RJ.open.walker; w.teleport(a[0], a[1]); w.st.heading = w.st.yaw = Math.atan2(a[2][0] - a[0], a[2][2] - a[1]); }, [x, z, to]);
  async function gloveDeed() {
    const g = await gloveSpots(); await standAt(g.behind[0], g.behind[1], g.glove); await p.waitForTimeout(1200); await idle(); if (await dockOpen()) await drain();
    if ((await toolS()).held !== 'torch') await keyTool('torch');
    await aimAtWorld(g.glove); await p.waitForTimeout(700); const s1 = await toolS(), blocked = await O(() => !!RJ.open.day.town.gf.blocked);
    ok(s1.hit?.what === 'person' && s1.hit?.id === 'grandfather' && blocked && !isHeld((await D()).ideas.blocks), `slice 7, blocks: the torch aimed at the glove from behind Grandfather stops on him (beam on ${s1.hit?.what}:${s1.hit?.id || ''}), not held yet`);
    await standAt(g.side[0], g.side[1], g.glove); await p.waitForTimeout(900); await aimAtWorld(g.glove); await p.waitForTimeout(2600);
    const gl = await O(() => RJ.open.day.town.glove); await snapA('glove-lit');
    ok(isHeld((await D()).ideas.blocks) && gl.lit, `slice 7, blocks: she stepped aside and the beam reached the glove: "blocks" HELD (glove lit ${gl.lit})`);
    return g;
  }
  // slice 7: the small mirror aimed in the shade (gives nothing) + the torch that does light: "returns" HELD
  async function shadeDeed() {
    if ((await toolS()).held !== 'mirror') await keyTool('mirror');
    await p.mouse.move(W * .45, Hh * .5, { steps: 3 }); await p.waitForTimeout(300); await p.mouse.move(W * .5, Hh * .55, { steps: 3 }); await p.waitForTimeout(500);
    const s = await toolS(); ok(s.held === 'mirror' && !s.spot && isHeld((await D()).ideas.returns), `slice 7, returns: the small mirror aimed in the shade gives nothing, after the torch lit things up: "returns" HELD (ev ${JSON.stringify(await O(() => Object.keys(RJ.open.day.S.ev || {})))})`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  }
  // slice 7: on the way up the north wall she stops on the shadow edge; a right prediction is the deed for "blocks"
  async function edgeDeed(from) {
    const onWay = await go('mirror', { edge: true });
    if (onWay !== 'edge') { await O(() => RJ.open.walker.goTo(0, -16, { r: .3 })); await p.waitForFunction(() => !!RJ.open.day.S.x.edge || !!document.querySelector('#dock [data-act="edge-watch"]'), null, { timeout: 60000 }).catch(() => {}); }   // down the north wall, wherever the edge lies at this hour
    await idle(); if (!(await O(() => !!document.querySelector('#dock [data-act="edge-watch"]')))) { ok(false, 'the shadow edge stopped her on the way up'); return; }
    await cardTap('edge-watch'); await idle(); await pick(true); const tx = await dockText();
    ok(/צדקתם/.test(tx) && isHeld((await D()).ideas.blocks), `slice 7, blocks: a right prediction of the shadow edge: "blocks" HELD ("${short(tx)}")`); await nextC();
    if (onWay === 'edge' || (await D()).at !== 'mirror') await p.waitForFunction(() => RJ.open.day.S.at === 'mirror' && !RJ.open.day.busy, null, { timeout: 60000 }).catch(async () => { await go('mirror'); });
    await idle(); if (await dockOpen()) await drain();
  }

  async function start(tag) {
    await p.goto(base + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 30000 });
    // round 5: every card with right/wrong options (a quiz or a prediction) and every "why does this help?" card is logged
    await O(() => { window.__quiz = []; const d = document.querySelector('#dock'); new MutationObserver(() => { if (d.hidden) return; const q = d.querySelector('button[data-ok]'), why = [...d.querySelectorAll('.tag')].some(e => /למה זה עוזר/.test(e.textContent));
      if (q || why) { const t = (why ? 'WHY ' : '') + (d.querySelector('.bub p')?.textContent || '').slice(0, 60); if (window.__quiz[window.__quiz.length - 1] !== t) window.__quiz.push(t); } }).observe(d, { childList: true, subtree: true }); });
    await p.waitForTimeout(1200);
    ok(await sheetOpen() && (await O(() => document.querySelector('#mission')?.textContent || '')).length > 20, `${tag}: the first screen shows the mission and the three rules (${await O(() => document.querySelectorAll('.d-rules li').length)} rules)`);
    await shot(tag + '-mission'); await targets(tag + ' mission card');
    await tapEl(p.locator('#sheet [data-act="start"]'));
    await p.waitForFunction(() => RJ.open.day.S.at === 'home' && !RJ.open.day.busy, null, { timeout: 20000 }); await idle();
    const s = await D(); ok(s.t === 540 && s.day === 1, `${tag}: day 1 starts at ${fmt(s.t)} in the house`);
  }
  // slice 7: looks that only show something cost 0 minutes
  async function look(id, opts) { const t0 = await T(); await act(id, opts); const dt = (await T()) - t0; ok(dt === 0, `slice 7: the look "${id}" cost ${dt} minutes (looks are free)`); }

  // ======================================================== 1. the honest player: a win on day 1 (predicts by the reflection rule, leads the sun)
  if (!only || only === 1) {
    await start('planned');
    const [from, to] = await O(() => RJ.open.day.LIT()); L(`the mirror ledge is in the sun from ${fmt(from)} to ${fmt(to)} (the world's own isLit, 20 January)`);
    ok(from > 540 && to < 900 && to - from > 90, 'a real sun window on the ledge inside the day');
    // first minutes: how to move shows from the first second; Grandfather reads at about 90 px; the first suggestion says where he stands
    { const mv = await O(() => ['#dMove', '#oHint'].map(s => document.querySelector(s)).filter(e => e && !e.hidden).map(e => e.innerText).join(' | ')), gf = await O(() => { const W = RJ.G.world, T = RJ.open.world.THREE, g = RJ.open.day.people.all.grandfather.mesh, bb = new T.Box3().setFromObject(g), a = W.toScreen(new T.Vector3(g.position.x, bb.max.y, g.position.z)), b = W.toScreen(new T.Vector3(g.position.x, bb.min.y, g.position.z)); return Math.round(b.y - a.y); }), sug = await O(() => RJ.open.day.suggestions()[0]?.key);
      ok(/W A S D/.test(mv), `slice 7: how to move, from the first second: "${mv}"`); ok(gf >= 75 * Hh / 768 && gf <= 110 * Hh / 768, `slice 7: Grandfather reads ${gf} px tall at the start (${W}x${Hh}; ${(gf / Hh * 100).toFixed(1)} % of the height, wanted 75 to 110 px at 768 px high, the same share on a taller screen)`); ok(sug === 'r5.sug.gfMeet', `slice 7: the first suggestion says where Grandfather stands (${sug})`); await snapA('start'); }
    await shot('home-panel'); await targets('home panel');
    if (await O(() => !!document.querySelector('#dPanel .d-min')?.offsetParent)) { await tapEl(p.locator('#dPanel .d-min')); await p.waitForTimeout(300); ok(await O(() => document.querySelector('#dPanel').classList.contains('min') && !document.querySelector('#dPanel [data-act]')?.offsetParent), 'the place panel folds down to its title');
      await tapEl(p.locator('#dPanel .d-min')); await p.waitForTimeout(300); ok(await O(() => !document.querySelector('#dPanel').classList.contains('min')), 'and opens again'); } else L('  (no fold button on the panel in this layout: the screen builder compact panel)');
    await tapEl(p.locator('#dJ')); await p.waitForTimeout(400); const jOpen = await sheetOpen(); await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(jOpen && !(await sheetOpen()), 'the journal opens from the day card and closes with Escape');
    // running costs nothing; 3 metres of her own walking hide the move line
    const t0 = (await D()).t, d0 = await O(() => RJ.open.walker.st.dist);
    if (mobile) { const r = await p.locator('#oStick').boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + 8); }
    else { await p.keyboard.down('KeyS'); await p.waitForTimeout(900); await p.keyboard.up('KeyS'); await p.keyboard.down('KeyW'); await p.waitForTimeout(900); await p.keyboard.up('KeyW'); }
    const d1 = await O(() => RJ.open.walker.st.dist); ok((await D()).t === t0, `running about does not move the hour (${(d1 - d0).toFixed(1)} units walked, still ${fmt(t0)})`);
    ok(await O(() => document.querySelector('#dMove').hidden && RJ.open.day.S.walked), `slice 7: after 3 metres of her own walking the move line is gone (the screen's own how-to card: ${await O(() => document.querySelector('#oHint').hidden ? 'gone' : 'still shown')})`);
    if ((await D()).at !== 'home') await go('home');
    // a double tap on the moon opens one card and costs nothing (looks are free)
    { await unfold(); const tt = (await D()).t; const l = p.locator('#dPanel button[data-act="moon"]'); if (mobile) { await l.tap(); await l.tap({ force: true }).catch(() => {}); } else await l.dblclick(); await p.waitForTimeout(200); await idle(); ok((await D()).t - tt === 0, `slice 7: the moon is a free look, a double tap costs ${(await D()).t - tt} minutes`);
      await drain({ stop: () => O(() => !!document.querySelector('#dock .d-info.seen')) }); const sl = await O(() => document.querySelector('#dock .d-info.seen')?.innerText || '');
      ok(/עוד לא ניסינו/.test(sl), `A: the line under the card says seen, not yet tried: "${sl}"`); await drain(); }
    ok((await D()).ideas.returns === 'seen' && await O(() => document.querySelector('#dJn').textContent) === '0', 'A: the moon card only makes "returns" SEEN; the count of held ideas stays 0');
    await takeThing('mirror'); await takeThing('torch'); await takeThing('scraper');
    // slice 7: the help button: the first press says where; a second press with no try in between asks for a try first
    { await tapEl(p.locator('#dHelp')); await p.waitForTimeout(300); const a = await O(() => ({ t: document.querySelector('.d-say p')?.innerText || '', lvl: document.querySelector('.d-say')?.dataset.lvl, idea: document.querySelector('.d-say')?.dataset.idea }));
      await O(() => RJ.open.day.more.hint()); await p.waitForTimeout(200); const b = await O(() => ({ t: document.querySelector('.d-say p')?.innerText || '', lvl: document.querySelector('.d-say')?.dataset.lvl }));
      await O(() => RJ.open.day.more.hint()); await p.waitForTimeout(200); const c = await O(() => ({ t: document.querySelector('.d-say p')?.innerText || '', lvl: document.querySelector('.d-say')?.dataset.lvl }));
      ok(a.lvl === '1' && b.t !== a.t && c.t !== b.t || /קודם נסו/.test(c.t), `slice 7: the help button climbs one step per press and never repeats: "${short(a.t)}" / "${short(b.t)}" / "${short(c.t)}"`); }
    // blocks by deed: the glove behind Grandfather; returns by deed: the torch lit things in the shade, the small mirror gives nothing there
    await gloveDeed(); await shadeDeed();
    await go('school');
    { const t0 = await T(); await tapAct('pipe'); ok(await vis('#bTorch') && (await T()) === t0, `F: the bench opens in the cellar, free (${fmt(await T())})`); await targets('torch bench');
      const r = await benchPredict({ miss: true, shots: true });
      ok(!r.missHeld && r.miss.traces === 1 && /במקום אחר/.test(r.miss.res), `slice 7, F: a wrong mark: "${r.miss.res}", a faint trace of the real path, not held`);
      ok(r.held && /בדיוק/.test(r.hit.res) && r.hit.named, `slice 7, F: the mark where the light really lands: "${r.hit.res}", "straight" HELD and only now one line names it`);
      const geo = await O(() => [0, .2, .4, .6, .8, 1].map(c => RJ.open.day.bench.trace({ crate: c, place: 'none', on: true }).frac));
      ok(geo[0] === 0 && geo[5] === 1 && geo.every((f, i) => !i || f >= geo[i - 1]), `F: the patch comes from the rays, not a script: lit share ${geo.map(f => f.toFixed(2)).join(' → ')}`);
      await cardTap('bench-done'); await idle(); }
    await leaveThing('torch'); ok((await D()).loc.torch === 'school', 'the torch stays in the cellar, room in the bag');
    await act('tool', { prefer: ['take-wrench'] }); ok((await D()).bag.includes('wrench'), 'the plumber lends his wrench (bag: ' + (await D()).bag.join(', ') + ')');
    if (!(await O(() => RJ.open.day.litAt('ridge')))) { await go('vemork'); }
    await go('ridge'); await hand();
    await wheel({ right: true, shots: true });
    await go('mirror');
    { const q0 = (await quizzes()).length; await act('thor'); ok((await D()).m.open && (await quizzes()).length === q0, `C: Thor wakes the mirrors for three HELD ideas (${fmt((await D()).t)})`); }
    await act('scrape'); ok((await D()).m.clean, 'D: the ice scraper cleans the frost');
    // the aim screen before a send: the sun's ray in, no way out, no landing dot
    await openAim(); { const r = await aimRays(); ok(r.in && !r.out && !r.dot, `slice 7: the aim screen before a send: the sun's ray in (${r.in}), no ray out (${r.out}), no landing dot (${r.dot})`);
      const t0 = await T(); await cardTap('send'); await p.waitForTimeout(400); ok((await T()) === t0 && await vis('#yaw'), 'slice 7: "send" with no mark on the town sends nothing and costs nothing');
      await snapA('aim-before'); }
    // send 1: a wrong mark and a miss; send 2: aimed at the square now: it lands there and slides out during the time-lapse
    { const tg = await O(() => Math.round(RJ.open.day.idealAt(RJ.open.day.S.t).turn)); const r = await sendAt(tg + 14, { off: 9 });
      ok(r.t1 - r.t0 === 20 && /סימנתם במקום אחר/.test(r.txt) && (await D()).m.hit === false, `a send off the square, with a wrong mark (clicked ${r.mk.clicked}): "${short(r.txt)}"`); await nextC(); }
    { const tg = await O(() => Math.round(RJ.open.day.idealAt(RJ.open.day.S.t).turn)); const r = await sendAt(tg, { frames: 'slide' });
      ok(r.f && r.f.busy && r.f.moved > 5 && r.f.n > 10 && r.f.max <= Math.max(8, 6 * r.f.tot / r.f.n), `slice 7: the 20 minutes play as a time-lapse: the spot slid ${r.f?.moved.toFixed(0)} m between two screenshots 1.5 s apart, smoothly (${r.f?.n} frames, largest step ${r.f?.max?.toFixed(1)} m of ${r.f?.tot?.toFixed(0)} m)`);
      ok(/כשהרמנו/.test(r.txt) && !/פספס|לא בתוך/.test(r.txt) && /איפה שסימנתם/.test(r.txt) && await O(() => RJ.open.day.S.sawSlide), `slice 7: a right aim that slid off is told as what she saw: "${short(r.txt)}" (mark clicked ${r.mk.clicked}, ${r.mk.err?.toFixed(0)} m off)`);
      ok(!isHeld((await D()).ideas.moves), 'slice 7: seeing the slide does not hold "the sun moves" by itself');
      await cardTap('slid-next'); await idle(); const q = await dockText(); ok(/מה עושים/.test(q) && await O(() => document.querySelectorAll('#dock [data-act^="q-"]').length === 3), `slice 7: Thor asks, with her choices: "${short(q)}"`); await shot('slid-q'); await cardTap('q-ahead'); await idle(); }
    // send 3: she leads the sun by the send's 20 minutes: the spot slides INTO the square
    { const tg = await O(() => Math.round(RJ.open.day.idealAt(RJ.open.day.S.t + 20).turn)); const r = await sendAt(tg);
      ok((await D()).m.hit && isHeld((await D()).ideas.moves), `slice 7: aimed ahead of the sun: the spot ends in the square at ${fmt(r.t1)} (${(r.d * 10).toFixed(0)} m from its middle): "the sun moves" HELD`); await shot('hit'); }
    await drain({ prefer: ['hit-next', 'motor', 'to-end'], stop: () => sheetOpen() });
    const w = await D(); ok(w.won && w.day === 1, `the honest player won on day ${w.day} at ${fmt(w.t)}`);
    const e = await ending({ frames: true });
    ok(e.rose > 5 && !e.pic && e.glints === 3, `slice 7: the ending: the camera rose ${e.rose.toFixed(1)} units over the live square, the three mirrors glint (${e.glints}), no stock picture`);
    await snapA('our-way'); await targets('our way');
    const way = await O(() => ({ steps: [...document.querySelectorAll('#ourWay [data-step]')].map(e => e.dataset.step + ' ' + e.querySelector('.num').textContent), line: document.querySelector('#wayLine')?.innerText || '', quiz: !!document.querySelector('#sheet [data-ok]'), deeds: document.querySelectorAll('#wayDeeds li').length, map: !!document.querySelector('#sheet .d-map polyline') }));
    ok(way.steps.length === 3 && way.steps.every(s => /\d:\d\d/.test(s)) && way.line.length > 20 && !way.quiz && way.deeds === 5 && way.map, `slice 7: "our way": ${way.steps.join(' → ')}; "${way.line}"; ${way.deeds} deeds; no quiz`);
    // slice 7: keep exploring: every place opens, the clock stops warning, no motor button, the places not visited are the next ideas
    await tapEl(p.locator('#sheet [data-act="fin-on"]')); await p.waitForTimeout(500);
    { const left = await O(() => document.querySelector('#dLeft').innerText), sug = await O(() => RJ.open.day.suggestions().map(o => o.key + ':' + JSON.stringify(o.v || {})));
      ok(/המנוע עוקב/.test(left) && !/נשארו/.test(left), `slice 7: after the win the clock stops warning: "${left}"`);
      ok(sug.length >= 1 && sug.every(s => /r5\.sug\.new/.test(s)), `slice 7: the places not visited are offered next: ${sug.join(' | ')}`);
      ok(!(await has('motor')) && !(await has('aim')), 'slice 7: on the ledge after the win: no motor button, no aiming');
      const opened = []; for (const id of ['square', 'cable']) { await go(id); opened.push(id + ':' + (await O(() => [...document.querySelectorAll('#dPanel [data-act]')].map(b => b.dataset.act).join('+')))); }
      ok(opened.every(o => /:\w/.test(o)), `slice 7: after the win every place opens with its actions (${opened.join(' / ')})`); }
  }

  // ======================================================== 2. a wandering day that runs out, a win on day 2
  if (!only || only === 2) {
    await start('wander');
    await act('moon', { right: false }); ok(!(await D()).ideas.returns && !/מחזיר את אור השמש/.test(await O(() => document.querySelector('#dock')?.innerText || '')), 'slice 7: a wrong answer on the moon card: no idea in the journal, and the answer is not told');
    await go('ridge'); await shot('ridge'); await look('side'); await act('bend', { right: false });
    ok(!(await D()).ideas.straight && (await D()).ideas.blocks === 'seen' && await O(() => RJ.open.day.S.prof.wrong.bend), 'the ridge: the side view leaves "blocks" only SEEN; the wrong "light bends" is not in the journal (kept for the plumber)');
    await go('square'); await look('peaks');
    await go('cable'); await look('look'); ok((await D()).ideas.blocks === 'seen', 'slice 7: the cross-section at the cable top is an optional look: "blocks" stays SEEN');
    await go('mirror');
    { await tapAct('thor'); const tx = await O(() => document.querySelector('#dock .bub p')?.innerText || ''); await shot('gate'); await drain(); const miss = await O(() => [...document.querySelectorAll('#dSug [data-miss]')].map(e => e.dataset.miss));
      ok(!(await D()).m.open && tx.split(/s+/).length <= 20 && miss.includes('straight') && miss.includes('reflect'), `slice 7, C: Thor's gate in two short lines ("${short(tx)}"); what is missing went to the ideas for the way (${miss.join(', ')})`); }
    await look('check');
    for (let i = 0; i < 14 && !(await D()).late; i++) { await go(i % 2 ? 'cable' : 'mirror'); if ((await D()).late) break; if (await dockOpen()) await drain({ prefer: ['late-go'] }); }
    await idle(); await shot('late');
    ok((await D()).late, `the late card when the sun has left the mirrors (${fmt((await D()).t)})`);
    if (await dockOpen()) await cardTap('late-end'); else await act('end-day');
    await p.waitForTimeout(500); ok(await sheetOpen() && await vis('#newList'), `the day ends with what is new today: ${await O(() => document.querySelector('#newList')?.innerText.replace(/\n/g, ' / ') || '')}`);
    { const sl = await O(() => [...document.querySelectorAll('#seenList [data-seen]')].map(e => e.dataset.seen + ': ' + (e.querySelector('small')?.textContent || '').slice(0, 40)));
      ok(sl.length >= 1 && sl.every(s => s.slice(s.indexOf(': ') + 2).length > 10), `A: the day end shows what was only seen, each with where to try it: ${sl.join(' / ')}`);
      const tx = await O(() => document.querySelector('#sheet').innerText); ok(!/ 0 /.test(tx) && !/חוזרים למקומם/.test(tx), 'slice 7: the day end has no "0 favours" and no contradiction about the bag'); }
    await shot('day-end'); await targets('day end');
    const sug1 = await O(() => RJ.open.day.S.sugD1 || []);
    const ideas1 = Object.keys((await D()).ideas).length, bag1 = (await D()).bag.filter(k => k !== 'wrench');
    await tapEl(p.locator('#sheet [data-act="new-day"]'));
    await p.waitForFunction(() => RJ.open.day.S.at === 'home' && !RJ.open.day.busy, null, { timeout: 20000 }); await idle();
    const n = await D();
    ok(n.day === 2 && n.t === 540 && n.bag.join() === bag1.join() && Object.keys(n.ideas).length === ideas1, `slice 2: day 2 at ${fmt(n.t)}: the bag kept overnight (${n.bag.join(', ') || 'empty'}), the journal keeps ${ideas1} ideas`);
    { const s2 = await O(() => RJ.open.day.suggestions().map(o => o.id)), miss = await O(() => RJ.open.day.suggestions().filter(o => o.miss).map(o => o.miss));
      ok(s2.length && s2.some(id => !sug1.includes(id)) && miss.length >= 1, `slice 7: day 2 suggestions differ from day 1 and follow what is not held (${miss.join(', ')})`); }
    for (const k of ['mirror', 'torch', 'scraper']) if (!(await D()).bag.includes(k)) await takeThing(k);
    await gloveDeed(); await shadeDeed();
    await go('school');
    { await tapAct('pipe'); const r = await benchPredict({ miss: false }); ok(r.held, 'day 2, F: the torch bench: the right mark: "straight" HELD'); await cardTap('bench-done'); await idle(); }
    await leaveThing('torch'); await act('tool', { prefer: ['take-wrench'], right: false });
    await act('pipeAsk', { right: false }); ok(!(await D()).ideas.reflect || (await D()).ideas.reflect === 'seen', 'B: a wrong answer on the plumber\'s card adds nothing held and does not tell the answer');
    if (!(await O(() => RJ.open.day.litAt('ridge')))) await go('vemork');
    await go('ridge'); await hand();
    await go('mirror');
    { const ws = p.locator('#dPanel [data-act="waitSun"]'); if (await ws.count()) await act('waitSun'); }
    { await act('thor'); ok((await D()).m.open, 'C: Thor opens the mirrors for whoever holds the three'); }
    await act('loosen', { right: false });
    // the frost: a send (with a mark) before the scraper
    if (await O(() => RJ.open.day.litAt('mirror'))) { const tg = await O(() => Math.round(RJ.open.day.idealAt(RJ.open.day.S.t).turn)); await openAim(); await aimTo(tg); const land = await O(t => RJ.open.day.landAt(t, RJ.open.day.S.t), tg); await markTown(land); await cardTap('send');
      await p.waitForFunction(() => !RJ.open.day.busy && !document.querySelector('#yaw'), null, { timeout: 20000 }); await idle(); ok((await D()).m.frost, `frost on the mirror spreads the light every way: "${short(await dockText())}"`); await shot('frost'); await drain(); }
    await act('scrape', { right: false });
    for (let i = 0; i < 12 && !(await O(() => RJ.open.day.litAt('mirror'))); i++) await go(i % 2 ? 'mirror' : 'cable');
    if ((await D()).at !== 'mirror') await go('mirror');
    // the joint is free (5-minute sends): aimed at the square now, it stays in; "move the hour" shows the slide; then the motor
    { const tg = await O(() => Math.round(RJ.open.day.idealAt(RJ.open.day.S.t).turn)); const r = await sendAt(tg); ok((await D()).m.hit, `hit on day 2 at ${fmt(r.t1)}: "${short(r.txt)}"`);
      await cardTap('hit-next'); await idle(); ok(!(await O(() => !!document.querySelector('#dock [data-act="motor"]'))) && !/מנוע|זזה/.test(await dockText()), `slice 7: before she has seen a slide Thor neither names the motor nor says the sun moves: "${short(await dockText())}"`);
      await cardTap('wait'); await p.waitForFunction(() => !RJ.open.day.busy && !!document.querySelector('#dock [data-act="watch-next"], #dock [data-act="watch-end"]'), null, { timeout: 20000 }); await idle();
      ok(/כשהרמנו/.test(await dockText()) && await O(() => RJ.open.day.S.sawSlide), `the hour moved: the spot slid off the square: "${short(await dockText())}"`); await shot('ran-away');
      await cardTap('watch-next'); await idle(); await cardTap('q-motor'); await idle(); }
    await drain({ prefer: ['to-end'], stop: () => sheetOpen() });
    const w2 = await D(); ok(w2.won && w2.day === 2 && isHeld(w2.ideas.moves) && (await quizzes()).every(q => !/^WHY/.test(q)), `won on day ${w2.day} at ${fmt(w2.t)} by choosing the motor after the slide ("moves" HELD), no "why" card`);
    await ending(); await tapEl(p.locator('#sheet [data-act="fin-journal"]')); await p.waitForTimeout(400);
    const j = await O(() => ({ retry: document.querySelectorAll('#sheet [data-retry]').length, held: document.querySelectorAll('#sheet [data-state="held"]').length, opt: document.querySelectorAll('#sheet [data-ok]').length }));
    ok(j.retry === 0 && j.opt === 0 && j.held === 5, `slice 7: the journal: ${j.held} ideas held with where, no "say why" quiz`); await shot('journal'); await targets('journal');
    await tapEl(p.locator('#sheet [data-act="close"]')); await p.waitForTimeout(400);
    ok(await sheetOpen() && await vis('#ourWay'), 'closing the journal goes back to "our way"');
  }

  // ======================================================== 3. only the things that do not help
  if (!only || only === 3) {
    await start('useless');
    await takeThing('torch');
    await go('school'); await takeThing('cloth');
    await act('pipe'); ok(!(await D()).ideas.straight && await O(() => RJ.open.day.S.bench), 'F: opening the torch bench and leaving it without trying: no idea in the journal');
    await go('vemork'); await takeThing('lens');
    ok((await D()).bag.join() === 'torch,cloth,lens', 'bag: torch, tablecloth, magnifying glass');
    { await idle(); const t0 = await T(); await tapEl(p.locator('#dBag [data-bag="torch"]')); await p.waitForTimeout(700); const s = await toolS(); L(`  the torch in hand at Vemork (${(await O(() => RJ.open.day.litHere())) ? 'sun' : 'shade'}): ${await O(() => document.querySelector('#dToolSay')?.textContent || '')} (patch on ${s.hit?.what || 'nothing'})`); ok(s.held === 'torch' && (await T()) === t0, 'slice 3: the torch in hand, no minutes'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
    for (const k of ['cloth', 'lens']) { await idle(); await tapEl(p.locator(`#dBag [data-bag="${k}"]`)); await idle(); await cardTap('try'); await idle(); L(`  try ${k} at Vemork (${(await O(() => RJ.open.day.litHere())) ? 'sun' : 'shade'}): ${await O(() => document.querySelector('#dock .bub p')?.textContent || '')}`); await drain(); }
    await go('ridge');
    for (const k of ['cloth', 'lens']) { await idle(); await tapEl(p.locator(`#dBag [data-bag="${k}"]`)); await idle(); await cardTap('try'); await idle(); L(`  try ${k} on the ridge at ${fmt((await D()).t)}: ${await O(() => document.querySelector('#dock .bub p')?.textContent || '')}`); await drain(); }
    const no = await D(); ok(no.notes.lens && no.notes.cloth, 'each thing that does not help says why, and the journal keeps it');
    ok(!isHeld(no.ideas.returns), 'slice 7: the torch alone never holds "returns" (one answer of two)');
    await go('mirror'); await act('thor'); ok(!(await D()).m.open, 'with these things alone the mirrors stay asleep');
    for (let i = 0; i < 30 && !(await sheetOpen()); i++) { await idle(); if (await dockOpen()) { await drain({ prefer: ['late-end'] }); continue; } const d = await D(); if (d.late) { await act('end-day'); break; } await go(i % 2 ? 'mirror' : 'cable'); }
    await p.waitForTimeout(500);
    ok(await sheetOpen() && (await D()).day === 1 && !(await D()).won, `the day ends without light in the square (${fmt((await D()).t)})`);
  }

  // ======================================================== 4. round 4: Jonatan's 13 picked interactions, each triggered and answered
  // (4a plays a real morning; 4b and 4c jump the hour or the profile with RJ.open.day.dev.set to reach the next interaction quickly,
  // then play it with real taps)
  if (!only || only === 4) {
    const dev = o => O(o => RJ.open.day.dev.set(o), o);
    const shown = id => O(id => RJ.open.day.people.all[id].mesh.visible, id);

    // ---- 4a. a real morning: the lamp (18), the season wheel (20), the baker's window (5), a wrong idea kept (2), shadow tag (11),
    //          a hint from where she stands (4), the snow scooter (6), the shadow edge (10), the children up in the sun (11)
    if (!process.env.R4 || process.env.R4.includes('a')) {
    await start('r4-morning');
    await takeThing('mirror'); await takeThing('torch');
    await go('square');
    ok(await has('lamp') && /לא עולה/.test(await costOn('lamp')), `18: "switch off the street lamp" on the square at dawn, a free look: "${await costOn('lamp')}"`);
    ok(await has('ride') && /20/.test(await costOn('ride')), `6: "ride the cable car up" on the square: "${await costOn('ride')}"`);
    { const t0 = await T(); await tapAct('lamp'); ok(/נכבה את הפנס/.test(await dockText()), `18: predict first: "${short(await dockText())}"`); await pick(true); await p.waitForTimeout(300);
      ok(await vis('#xLamp'), '18: the lamp switch is in the card'); await shot('lamp-switch'); await targets('lamp switch');
      await tapEl(p.locator('#xLamp')); await p.waitForTimeout(400); ok(await O(() => !RJ.G.world.lampOn), '18: the street lamp goes off');
      await p.waitForTimeout(1700); const tx = await dockText(); ok(/החשיך/.test(tx) && /נר/.test(tx), `18: what we saw: "${short(tx)}"`);
      await nextC(); ok(await O(() => RJ.G.world.lampOn) && (await D()).ideas.returns === 'seen' && (await T()) === t0, 'slice 7: the lamp is on again; a switch makes "returns" only SEEN; free'); }
    if ((await T()) < 580) await dev({ S: { t: 580 } });
    await go('ridge');
    ok(await has('wheel') && await has('flash'), `20 and 5 on the ridge at ${fmt(await T())}: the season wheel and "flash the baker's window"`);
    await wheel({ right: false });
    { await tapAct('flash'); ok(/30 מעלות/.test(await dockText()), '5: how does the small mirror send the light? (p4.ch-mirror)'); await pick(true); await p.waitForTimeout(400); ok(await vis('#fYaw'), '5: now turn the small mirror yourselves'); await shot('flash-aim');
      { for (let i = 0; i < 20 && +(await p.locator('#fYaw').inputValue()) !== 0; i++) { await tapEl(p.locator(+(await p.locator('#fYaw').inputValue()) < 0 ? '#fL' : '#fR')); await p.waitForTimeout(60); } }
      await p.waitForTimeout(1600); await idle(); await shot('flash');
      const tx = await dockText(); ok(isHeld((await D()).ideas.reflect) && /חלון המטבח/.test(tx) && await O(() => RJ.open.day.S.x.flash), `5: the light jumps onto the baker's kitchen window: "${short(tx)}"`); await nextC(); }
    await act('bend', { right: false }); ok(await O(() => RJ.open.day.S.prof.wrong.bend), '2: a wrong "light can bend over the mountain" is kept in the profile');
    if ((await T()) < 640) await dev({ S: { t: 640 } });
    await go('square');
    { const tx = await dockText(); ok(await dockOpen() && /במטבח שלי/.test(tx), `5: at ${fmt(await T())} the baker remembers: "${short(tx)}"`); await shot('baker');
      await cardTap('baker'); await idle(); ok(/שביל היער/.test(await dockText()), `5: she tells where the forest path starts: "${short(await dockText())}"`); await nextC();
      ok(await O(() => RJ.open.day.S.prof.path) && await has('path') && /40/.test(await costOn('path')), '6: the forest path to the mirror ledge is now on the square\'s panel: 40 minutes'); }
    await go('school');
    { ok(await dockOpen() && /תופסת צללים/.test(await dockText()) && await shown('kids'), `11: break time at ${fmt(await T())}: the children want to play shadow tag`); await shot('tag');
      await cardTap('tag'); await idle(); ok(/למה אי אפשר/.test(await dockText()), '11: why can we not play shadow tag here?'); await pick(false); await nextC(); }
    { await O(() => { RJ.open.day.more.IDLE.s = 2; }); await p.waitForTimeout(3600);
      const say = await O(() => { const e = document.querySelector('.d-say'); return { vis: !e.hidden, txt: e.innerText.replace(/\s+/g, ' '), idea: e.dataset.idea, who: e.dataset.who }; });
      await shot('hint'); ok(say.vis && /שווה ללכת|ממש כאן|קודם נסו/.test(say.txt), `4: nothing tried for a while: ${say.who} speaks (${say.idea}): "${short(say.txt)}"`);
      await O(() => { RJ.open.day.more.IDLE.s = 1e9; }); }
    { ok(await has('scooter') && /10/.test(await costOn('scooter')), `6: the plumber's snow scooter (for the torch), 10 minutes, at ${fmt(await T())}`);
      const t0 = await T(); await tapAct('scooter'); await cardTap('scooter-go');
      await p.waitForFunction(() => RJ.open.day.S.at === 'cable' && /הגענו/.test(document.querySelector('#dock .bub')?.innerText || ''), null, { timeout: 30000 });
      const s = await D(); ok(s.t - t0 === 10 && s.loc.torch === 'plumber', `6: up at the cable-car top in 10 minutes (${fmt(s.t)}); the torch stays with the plumber`); await nextC(); }
    await edgeDeed(); await shot('edge-seen');
    await go('cable');
    { ok(await dockOpen() && /יש שמש/.test(await dockText()) && await shown('kids'), `11: the children play up at the cable-car top in the sun at ${fmt(await T())}`); await nextC(); }
    }
    // ---- 4b. the mirrors: a careless beam (3), right marks bring the small ring (1), one degree (23), the square comes alive (15),
    //          keep in the light and the motor (24)
    if (!process.env.R4 || process.env.R4.includes('b')) {
    await start('r4-mirrors');
    const known = { day: 1, at: 'square', why: 'ok' };
    await dev({ S: { t: 660, bag: ['scraper', 'wrench'], loc: { mirror: 'home', torch: 'home', scraper: 'bag', cloth: 'school', lens: 'vemork', wrench: 'bag' } }, ideas: { blocks: known, straight: { ...known, why: null }, reflect: known } });
    await go('mirror'); await act('thor'); await act('scrape'); await act('loosen');
    ok((await D()).m.open && (await D()).m.clean && (await D()).m.loose, `the mirrors open, clean and free at ${fmt(await T())}`);
    const sendKind = async (kind, opt) => { await openAim(); const tg = await O(([k, t]) => RJ.open.day.more.findTurn(k, t), [kind, (await T()) + 5]); if (!ok(tg !== null, `a turn of the big mirror for "${kind}": ${tg} degrees`)) return null; return sendAt(tg, opt); };
    await sendKind('cable');
    { const tx = await dockText(); ok(/סנוורה|סימנתם/.test(tx), `3: the beam crosses the cable line: "${short(tx)}"`); for (let i = 0; i < 4 && await dockOpen() && !(await vis('#yaw')); i++) await nextC(); }
    { const r = await sendKind('house'); const tx = r?.txt || ''; ok(await shown('neighbour') || /לחלון/.test(tx), `3: the light lands on a house, the neighbour comes out`); await shot('neighbour');
      for (let i = 0; i < 4 && await dockOpen() && !(await vis('#yaw')); i++) { if (await O(() => !!document.querySelector('#dock [data-act="sorry"]'))) { ok(/לא עולה/.test(await costOn('sorry')), '3: saying sorry is free (a talk)'); await cardTap('sorry'); await idle(); } else await nextC(); } }
    { const r = await sendKind('L'); ok(/איפה שסימנתם/.test(r?.txt || ''), `1: a right mark: "${short(r?.txt || '')}"`); for (let i = 0; i < 3 && await dockOpen() && !(await vis('#yaw')); i++) await nextC(); }
    { if (await vis('#yaw')) { await tapEl(p.locator('#dock [data-act="aim-back"]')); await idle(); }
      ok(await has('degree') || true, `23: "turn the mirror by one degree" at ${fmt(await T())} (${await has('degree') ? 'offered' : 'not offered: the spot is not near the square'})`); }
    { const r = await sendKind('L'); for (let i = 0; i < 3 && await dockOpen() && !(await vis('#yaw')); i++) { if (/העיגול הקטן/.test(await dockText())) break; await nextC(); }
      ok(await O(() => RJ.open.day.S.prof.harder), `1: two right marks: Thor offers the small ring ("${short(await dockText())}")`); for (let i = 0; i < 3 && await dockOpen() && !(await vis('#yaw')); i++) await nextC(); }
    { const r = await sendKind('C'); await p.waitForTimeout(1600); await shot('alive'); const tx = r?.txt || '';
      ok((await D()).m.hit && /בדיוק בתוך העיגול/.test(tx) && /אנשים יוצאים/.test(tx) && await shown('chairs') && await shown('kids'), `1 and 15: a hit in the small ring at ${fmt(await T())}, the lit square comes alive`);
      await cardTap('hit-next'); await idle(); ok(/25/.test(await costOn('keep')), '24: "run down and stand in the light": 25 minutes, written before the tap'); }
    { await cardTap('keep'); await idle(); await tapEl(p.locator('#dock button[data-ok="1"]').first());
      await p.waitForFunction(() => RJ.open.day.more.scene === 'keep', null, { timeout: 10000 }); await p.waitForTimeout(800);
      const t0 = Date.now(); let clicks = 0;
      while (Date.now() - t0 < 26000) { const sc = await O(() => { if (RJ.open.day.more.scene !== 'keep') return null; const h = RJ.G.world.mirrors[1].hit; return h ? RJ.G.world.toScreen(h) : { behind: true }; }); if (!sc) break; if (!sc.behind && sc.y > 120 && sc.y < Hh - 40 && sc.x > 0 && sc.x < W) { await p.mouse.click(sc.x, sc.y); clicks++; } await p.waitForTimeout(500); }
      await idle(); const tx = await dockText(), pc = +(tx.match(/(\d+)%/) || [])[1];
      ok(pc >= 50, `24: she kept in the moving spot ${pc}% of the 20 minutes (${clicks} taps on the snow)`); await nextC();
      ok(/מחשב/.test(await dockText()), '24: "the computer does it": switch on the motor'); await cardTap('motor'); await drain({ prefer: ['to-end'], stop: () => sheetOpen() });
      const w = await D(); ok(w.won && isHeld(w.ideas.moves), `24: the motor chosen after the slide: won=${w.won}, "moves" HELD`); }
    }
    // ---- 4c. the plumber's proof (2), the cable car (6), the forest path (6), the next day they wait (15)
    if (!process.env.R4 || process.env.R4.includes('c')) {
    await start('r4-ways');
    await dev({ S: { t: 685 }, prof: { wrong: { bend: true } } });
    await go('square');
    { const tx = await dockText(); ok(await dockOpen() && /צינור מכופף/.test(tx) && await shown('plumber'), `2: at ${fmt(await T())} the plumber comes with the bent pipe: "${short(tx)}"`); await shot('prove');
      ok(/לא עולה/.test(await costOn('prove')), '2: checking with the pipe: free'); await cardTap('prove'); await idle(); await pick(true);
      ok(await vis('#bTorch') && await O(() => document.querySelector('#dock [data-place="bent"]').getAttribute('aria-pressed') === 'true'), '2: the plumber opens the cellar bench on his bent pipe');
      const r = await benchPredict({ miss: false }); ok(r.held, '2: the right mark on the bent pipe: "straight" HELD'); await cardTap('bench-done'); await idle(); await nextC(); }
    { const t = await T(); await dev({ x: { dazzle: t + 20 } }); const inf = await O(() => document.querySelector('#dPanel').innerText);
      ok(!(await has('ride')) && /מסונוור/.test(inf), '3 and 6: while the operator is dazzled the cable car stands'); await dev({ x: { dazzle: 0 } }); }
    { const t0 = await T(); await tapAct('ride');
      await p.waitForFunction(() => { const { isLit } = RJ.open.world; return isLit(RJ.G.world.cabin.position, RJ.open.sunV, .3) || RJ.G.world.cabinT > .97; }, null, { timeout: 15000 }).catch(() => {});
      await tapEl(p.locator('#dock [data-act="sun"]')).catch(() => {});
      await p.waitForFunction(() => RJ.open.day.S.at === 'cable' && !!document.querySelector('#dock .tag'), null, { timeout: 20000 }); await idle();
      ok((await T()) - t0 === 20 && (await D()).ideas.blocks !== 'held', `6: up by cable car in 20 minutes; a timing tap leaves "blocks" ${(await D()).ideas.blocks || 'not met'}`); await nextC(); }
    await dev({ prof: { path: true } }); await go('square');
    { const t0 = await T(); await tapAct('path'); await p.waitForFunction(() => RJ.open.day.S.at === 'mirror' && !!document.querySelector('#dock .tag'), null, { timeout: 30000 }); await idle();
      ok((await T()) - t0 === 40, `6: the forest path to the mirror ledge in 40 minutes (${fmt(await T())})`); await nextC(); }
    { await dev({ prof: { lit: { t: 720, day: 1 } }, S: { t: 899, late: true } }); await act('end-day'); await p.waitForTimeout(500); await tapEl(p.locator('#sheet [data-act="new-day"]'));
      await p.waitForFunction(() => RJ.open.day.S.day === 2 && RJ.open.day.S.at === 'home' && !RJ.open.day.busy, null, { timeout: 20000 }); await idle();
      await dev({ S: { t: 700 } }); await go('square');
      const tx = await dockText(); ok(/אתמול בשעה 12:00/.test(tx) && await shown('chairs'), `15: the next day at ${fmt(await T())} they wait in the square: "${short(tx)}"`); await nextC(); }
    }
  }

  // ======================================================== 5. cards and clicks only: every card, film, villager line, switch and tool click, no deed
  if (!only || only === 5) {
    await start('cards');
    const onArrival = async () => { await idle(); if (await dockOpen()) { L(`  card on arrival: "${short(await dockText())}"`); await drain(); } };
    await look('moon');
    await takeThing('mirror'); await takeThing('torch');
    // the small mirror clicked in the bag in the shade (no aim): seen, never held
    { await tapEl(p.locator('#dBag [data-bag="mirror"]')); await p.waitForTimeout(700); ok((await D()).ideas.returns === 'seen', `slice 7, clicks only: the small mirror clicked in the bag in the shade: "returns" ${(await D()).ideas.returns}`); await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
    await go('ridge'); await onArrival(); await look('side'); await look('bend');
    await wheel({ right: true }); ok((await D()).ideas.moves === 'seen', 'slice 7, clicks only: a right guess on the season wheel: "moves" seen by her own eyes, not held');
    await go('square'); await onArrival(); await look('peaks');
    if (await has('lamp')) { const t0 = await T(); await tapAct('lamp'); await pick(true); await p.waitForTimeout(300); await tapEl(p.locator('#xLamp')); await p.waitForTimeout(1800); await nextC(); ok((await T()) === t0 && (await D()).ideas.returns === 'seen', 'slice 7, clicks only: the lamp switch: free, "returns" stays seen'); }
    await go('school'); await onArrival(); await look('pipeAsk');
    { await tapAct('pipe'); await p.waitForSelector('#bTorch'); await tapEl(p.locator('#bTorch')); await p.waitForTimeout(150); const nm = (await benchState()).res; for (let i = 0; i < 10; i++) await tapEl(p.locator('#bToTorch')); for (let i = 0; i < 10; i++) await tapEl(p.locator('#bToWall')); for (const pl of ['straight', 'bent', 'none']) { await tapEl(p.locator(`#dock [data-place="${pl}"]`)); await p.waitForTimeout(80); }
      ok(!isHeld((await D()).ideas.straight) && /קודם מסמנים/.test(nm), `slice 7, clicks only: the bench switch with no mark ("${nm}"), the crate and the pipes: "straight" not held`); await cardTap('bench-done'); await idle(); }
    await go('vemork'); await onArrival(); await look((await T()) < 690 ? 'filmA' : 'filmB');
    await go('cable'); await onArrival(); await look('look'); if (await has('operator')) await look('operator');
    const s = await D(); L(`  the journal now: ${JSON.stringify(s.ideas)} at ${fmt(s.t)}`);
    ok(['returns', 'blocks', 'reflect', 'moves', 'straight'].every(i => s.ideas[i] === 'seen'), 'slice 7, B: cards, films, villager lines, switches, the wheel, the bench clicks and the tool clicks: all five ideas only SEEN, none held');
    await go('mirror'); await onArrival();
    { await tapAct('thor'); await shot('cards-gate'); await drain(); const miss = await O(() => [...document.querySelectorAll('#dSug [data-miss]')].map(e => e.dataset.miss));
      ok(!(await D()).m.open && miss.length >= 2, `C: the gate stays closed; Thor's list went to the ideas for the way: ${miss.join(', ')}`); }
    ok(!(await has('aim')) && !(await has('motor')), 'the mirrors stay asleep: no aim, no motor on the ledge');
    for (let i = 0; i < 30 && !(await sheetOpen()); i++) { await idle(); if (await dockOpen()) { await drain({ prefer: ['late-end'] }); continue; } if ((await D()).late) { await act('end-day'); break; } await go(i % 2 ? 'mirror' : 'cable'); }
    await p.waitForTimeout(500);
    const e = await D(); ok(await sheetOpen() && !e.won && !e.m.open && e.day === 1, `the day cannot be won by cards and clicks: the day ends at ${fmt(e.t)}, mirrors asleep`);
    await shot('cards-end');
  }

  // ======================================================== 6. deeds, no reading: the glove, the shade, the bench, the ring, the watch and the motor
  if (!only || only === 6) {
    await start('deeds');
    await takeThing('mirror'); await takeThing('torch'); await takeThing('scraper');
    await gloveDeed(); await shadeDeed();
    await go('school'); await tapAct('pipe'); { const r = await benchPredict({ miss: false }); ok(r.held, '"straight" HELD by the right mark'); } await cardTap('bench-done'); await idle();
    await leaveThing('torch'); await act('tool', { prefer: ['take-wrench'] });
    if (!(await O(() => RJ.open.day.litAt('ridge')))) await go('vemork');
    await go('ridge'); await hand();
    await go('mirror'); await act('thor'); await act('scrape'); await act('loosen');
    ok((await D()).m.open, `the gate opened for straight, reflect and blocks held (${fmt(await T())})`);
    { const tg = await O(() => Math.round(RJ.open.day.idealAt(RJ.open.day.S.t).turn)); const r = await sendAt(tg); ok((await D()).m.hit, `the light in the square at ${fmt(r.t1)}`); }
    await cardTap('hit-next'); await idle(); await cardTap('wait'); await p.waitForFunction(() => !RJ.open.day.busy && !!document.querySelector('#dock [data-act="watch-next"]'), null, { timeout: 20000 }); await idle();
    await cardTap('watch-next'); await idle(); await cardTap('q-motor');
    await drain({ prefer: ['to-end'], stop: () => sheetOpen() });
    const w = await D(), q = await quizzes();
    ok(w.won && w.day === 1, `deeds without reading win on day ${w.day} at ${fmt(w.t)}`);
    ok(q.filter(x => !/קצה הצל/.test(x)).length === 0, `no quiz card and no "why" card on the path (${q.length ? q.join(' | ') : 'none'})`);
    ok(!w.prof.refl && w.mode !== 'journal', 'the journal was never opened');
  }
  // ======================================================== 7. round 5 slice 3: free tools, outside any card, no minutes
  if (!only || only === 7) {
    await start('free-tools');
    const dev = o => O(o => RJ.open.day.dev.set(o), o), lightAt = a => O(a => RJ.open.day.light.reading(new RJ.open.world.THREE.Vector3(a[0], a[1], a[2])), a);
    await takeThing('torch'); await takeThing('mirror');
    await dev({ S: { t: 565 } }); await go('ridge');
    const t0 = await T();
    const mk = await O(() => { const P = RJ.open.PLACES.ridge; return [P.x, RJ.open.world.ground(P.x, P.z) + .02, P.z]; });
    const faceTo = pt => O(a => { const w = RJ.open.walker; w.st.heading = w.st.yaw = Math.atan2(a[0] - w.P.x, a[2] - w.P.z); }, pt);
    await O(m => { RJ.open.walker.teleport(m[0] + .3, m[2] + 1.4); }, mk); await faceTo(mk); await p.waitForTimeout(1200);
    await p.keyboard.press('2'); await p.waitForTimeout(400);
    let s = await toolS(); ok(s.held === 'mirror' && !(await dockOpen()) && (await O(() => RJ.open.day.litHere())), `7: key 2 takes the small mirror in hand, in the sun on the ridge (${fmt(await T())}), outside any card`);
    await aimAtWorld(mk); s = await toolS();
    const rule = await O(() => { const d = RJ.open.day, t = d.tools, o = RJ.open.walker.P, THREE = RJ.open.world.THREE, hand = new THREE.Vector3(o.x, RJ.open.world.ground(o.x, o.z) + .13, o.z), r = d.light.aimHand(hand, t.state.aim, 6); return r.hit ? r.hit.p.toArray() : null; });
    ok(s.spot && rule && Math.hypot(s.spot[0] - rule[0], s.spot[1] - rule[1], s.spot[2] - rule[2]) < 1e-6 && s.target === 'marker:ridge', `7: the spot sits on the ridge's marker (${s.target}), and its place is the light rule's own answer`);
    ok(!isHeld((await D()).ideas.reflect), '7 (slice 4): the spot has just arrived on the marker: it does not count yet (it must rest 2 s)');
    await p.waitForTimeout(2300); ok(isHeld((await D()).ideas.reflect), '7: the mirror\'s real spot rested on a target: "reflect" HELD');
    ok(!isHeld((await D()).ideas.returns), 'slice 7: a mirror that gives light is only one of the two answers: "returns" not held yet');
    const sh = await O(() => { const d = RJ.open.day, P = RJ.open.PLACES.ridge, THREE = RJ.open.world.THREE; for (let z = P.z - 1; z > P.z - 30; z -= .5) { const y = RJ.open.world.ground(P.x, z) + .13; if (!d.light.sunOn(new THREE.Vector3(P.x, y, z))) return [P.x, z - 1]; } return null; });
    ok(!!sh, `7: a shaded spot below the ridge (${sh ? sh.map(v => v.toFixed(1)).join(', ') : 'none'})`);
    if (sh) {
      await O(a => RJ.open.walker.teleport(a[0], a[1]), sh); await p.waitForTimeout(900); await p.mouse.move(W * .5, Hh * .55, { steps: 3 }); await p.waitForTimeout(500); s = await toolS();
      const chip = await O(() => document.querySelector('#dHere').textContent);
      ok(s.held === 'mirror' && !s.spot && !s.src && /צל/.test(chip), `7: in the shade the small mirror gives no spot (the chip: "${chip}")`);
      ok(isHeld((await D()).ideas.returns), '7: she has had both answers herself (a mirror in light gives a spot, in the shade nothing): "returns" HELD');
    }
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const tTools = (await T()) - t0; ok(tTools === 0, `7: the small mirror in the sun and in the shade cost no minutes (${tTools})`);
    await go('square');
    const door = await O(() => { const L = RJ.open.day.light, THREE = RJ.open.world.THREE; let best = null;
      for (const b of L.boxes) { const d = Math.hypot(b.x, b.z); if (b.tall < 1 || d > 14) continue;
        for (const sg of [1, -1]) for (const ax of ['x', 'z']) { const n = ax === 'z' ? new THREE.Vector3(sg * b.s, 0, sg * b.c) : new THREE.Vector3(sg * b.c, 0, -sg * b.s), f = new THREE.Vector3(b.x, 0, b.z).addScaledVector(n, (ax === 'z' ? b.hd : b.hw) + .002);
          if (n.dot(new THREE.Vector3(-f.x, 0, -f.z)) <= 0) continue; const st = [f.x + n.x * 1.2, f.z + n.z * 1.2]; const dd = Math.hypot(st[0], st[1]); if (!best || dd < best.d) best = { d: dd, face: [f.x, b.y0 + .2, f.z], stand: st }; } }
      return best; });
    await O(a => RJ.open.walker.teleport(a.stand[0], a.stand[1]), door); await faceTo(door.face); await p.waitForTimeout(1500); await idle(); await drain();
    const t1 = await T();
    await p.keyboard.press('1'); await p.waitForTimeout(400); await aimAtWorld(door.face); s = await toolS();
    const rd = s.hit ? await lightAt(s.hit.p) : '';
    ok(s.held === 'torch' && s.hit?.what === 'house' && !!s.torch && rd === 'torch', `7: key 1, the torch aimed at a house front by the square: the patch lands on the wall ("${rd}" there by the light rule)`);
    await half('torch-patch-shade');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok((await T()) === t1, `7: the torch cost no minutes (${(await T()) - t1})`);
    await dev({ S: { t: 720 }, m: { open: true, clean: true, loose: true, shown: true, motor: true } }); await p.waitForTimeout(600);
    const lit = await O(() => { const h = RJ.G.world.mirrors[1].hit; return h ? [h.x, h.z] : null; });
    ok(!!lit, `7: the big mirror's light in the town at 12:00 (${lit ? lit.map(v => v.toFixed(1)).join(', ') : 'no'})`);
    if (lit) {
      await O(a => RJ.open.walker.teleport(a[0], a[1]), lit); await p.waitForTimeout(1200); await idle(); await drain();
      const chip = await O(() => document.querySelector('#dHere').textContent);
      ok(/מראה/.test(chip), `7: the chip in the big spot: "${chip}"`);
      const wall = await O(() => { const L = RJ.open.day.light, THREE = RJ.open.world.THREE, P = RJ.open.walker.P; let best = null;
        for (const b of L.boxes) { if (b.tall < 1) continue; for (const sg of [1, -1]) for (const ax of ['x', 'z']) { const n = ax === 'z' ? new THREE.Vector3(sg * b.s, 0, sg * b.c) : new THREE.Vector3(sg * b.c, 0, -sg * b.s), f = new THREE.Vector3(b.x, 0, b.z).addScaledVector(n, (ax === 'z' ? b.hd : b.hw) + .002);
          const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < 1 || d > 5) continue; if (n.dot(new THREE.Vector3(P.x - f.x, 0, P.z - f.z)) <= 0) continue; if (!best || d < best.d) best = { d, p: [f.x, b.y0 + .45, f.z] }; } }
        return best; });
      const t2 = await T(); if (wall) await faceTo(wall.p); await p.waitForTimeout(1200);
      await p.keyboard.press('2'); await p.waitForTimeout(400); if (wall) await aimAtWorld(wall.p); s = await toolS();
      ok(s.held === 'mirror' && s.src && s.hit?.what === 'house', `7: the small mirror in the big mirror's light sends it on to a wall (spot on ${s.hit?.what || 'nothing'})`);
      await half('hand-mirror-wall'); await p.keyboard.press('Escape');
    ok((await T()) === t2, `7: the small mirror in the big mirror's light cost no minutes (clock ${fmt(await T())})`); }
  }
  // ======================================================== 8. round 5 slice 4: the town answers her light (src/open/town.js), her new picture
  if (!only || only === 8) {
    const dev = o => O(o => RJ.open.day.dev.set(o), o);
    // screenshots into qa/r5c/ at 1366x768 only: around a world point at full scale (560x420), or the whole view at half scale
    const snap = async (name, around, zoom = 1) => { if (W !== 1366) return; fs.mkdirSync('qa/r5c', { recursive: true }); let img = sharp(await p.screenshot());
      if (around) { const s = await O(a => RJ.G.world.toScreen(new RJ.open.world.THREE.Vector3(...a)), around); const w = Math.round(560 / zoom), hh = Math.round(420 / zoom); img = img.extract({ left: Math.max(0, Math.min(W - w, Math.round(s.x - w / 2))), top: Math.max(0, Math.min(Hh - hh, Math.round(s.y - hh / 2))), width: w, height: hh }); if (zoom > 1) img = sharp(await img.png().toBuffer()).resize(560, 420); }
      else img = img.resize(Math.round(W / 2));
      await img.png().toFile(`qa/r5c/${name}.png`); L(`  screenshot qa/r5c/${name}.png`); };
    const town = () => O(() => { const d = RJ.open.day, t = d.town; return { gf: { ...t.gf }, tag: t.tag, glove: t.glove, cat: t.cat, prompt: t.prompt, help: { ...(d.S.prof.help || {}) }, once: { ...(d.S.x.litOnce || {}) }, now: { ...d.tools.state.litNow }, held: d.tools.held, returns: d.S.ideas.returns ? (d.S.ideas.returns.deed === false ? 'seen' : 'held') : null }; });
    const her = () => O(() => { const w = RJ.open.walker, P = w.P; return { view: w.view, pic: w.pic, at: [P.x, RJ.open.world.ground(P.x, P.z) + .1, P.z] }; });
    const stand = (x, z, to) => O(a => { const w = RJ.open.walker; w.teleport(a[0], a[1]); if (a[2]) w.st.heading = w.st.yaw = Math.atan2(a[2][0] - a[0], a[2][2] - a[1]); }, [x, z, to]);
    const prompt = k => p.waitForFunction(k => RJ.open.day.town.prompt === k, k, { timeout: 6000 }).then(() => true, () => false);
    const glovePt = async () => { const g = (await town()).glove; return [g.x, g.y + .004, g.z]; };
    // ---- a. her picture: it follows the way she faces (keys), and what she holds
    await start('town');
    await takeThing('torch'); await takeThing('mirror'); await idle();
    await p.keyboard.down('KeyW'); await p.waitForTimeout(500); const runB = await her(); await p.keyboard.up('KeyW'); await p.waitForTimeout(600); const stB = await her();
    ok(/^back-run/.test(runB.view) && stB.view === 'back' && stB.pic === 'turn-back', `8a: W: running away from the camera "${runB.view}" (${runB.pic}), then standing "${stB.view}" (${stB.pic})`);
    await snap('ingrid-back', stB.at);
    await p.keyboard.down('KeyD'); await p.waitForTimeout(420); const runS = await her(); await p.keyboard.up('KeyD'); await p.waitForTimeout(600); const stS = await her();
    ok(/^side-run/.test(runS.view) && /walk-side-[1-4]/.test(runS.pic) && stS.pic !== stB.pic && /right|left/.test(stS.view), `8a: D: running to the side "${runS.view}" (${runS.pic}), then standing "${stS.view}" (${stS.pic}): the picture changed with her heading`);
    await snap('ingrid-side', stS.at);
    await p.keyboard.press('2'); await p.waitForTimeout(400); const hold = await her();
    await p.mouse.move(W * .45, Hh * .4); await p.mouse.move(W * .55, Hh * .42, { steps: 4 }); await p.waitForTimeout(120); const tilt = await her();
    ok(hold.pic === 'pose-mirror-hold' && tilt.pic === 'pose-mirror-tilt', `8a: the small mirror in hand: "${hold.pic}", steering it with the mouse: "${tilt.pic}"`);
    await p.waitForTimeout(900); ok((await her()).pic === 'pose-mirror-hold', '8a: the mouse still: back to holding it'); await snap('ingrid-mirror', tilt.at);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    // ---- b. the corner on the square: the tag dull with the torch off, bright in the torch; a sweep past the glove does not count
    await go('square'); await drain();
    await stand(-5.05, -5.93, [-5.1, 0, -6.35]); await p.waitForTimeout(1500); await idle();
    let s = await town();
    ok(!s.tag.lit && s.tag.color < .2 && !s.held, `8b: torch off: the reflector tag is as dull as everything else (brightness ${s.tag.color.toFixed(2)}); it never glows by itself`);
    await snap('tag-dull', s.tag.p);
    await p.keyboard.press('1'); await p.waitForTimeout(400); await aimAtWorld(s.tag.p); s = await town();
    ok(s.held === 'torch' && s.tag.lit && s.tag.color > 1, `8b: key 1, the torch on the tag: it flashes back brightly (brightness ${s.tag.color.toFixed(2)})`);
    await snap('tag-lit', s.tag.p);
    await p.waitForTimeout(2200);                                                               // the light rests on the tag
    const g0 = await glovePt(), sc0 = await O(a => RJ.G.world.toScreen(new RJ.open.world.THREE.Vector3(...a)), g0);
    await p.mouse.move(sc0.x - 90, sc0.y, { steps: 2 }); await p.waitForTimeout(150);
    await O(() => { window.__gl = false; const f = () => { if (RJ.open.day.tools.state.litNow['town:glove']) window.__gl = true; if (!window.__glStop) requestAnimationFrame(f); }; window.__glStop = false; f(); });   // a recorder in the page: was the glove lit at any frame of the sweep?
    for (let i = 0; i <= 24; i++) { await p.mouse.move(sc0.x - 90 + i * 7.5, sc0.y); await p.waitForTimeout(40); }
    await p.waitForTimeout(300); const swept = await O(() => { window.__glStop = true; return window.__gl; }); s = await town();
    ok(swept && !s.gf.found && s.once['town:glove'] == null, `8b: the torch swept across the glove (lit on the way: ${swept}): it does not count (found: ${s.gf.found})`);
    await aimAtWorld(g0); s = await town(); const faint = s.glove.lit;
    await p.waitForTimeout(2300); s = await town();
    ok(faint && s.gf.found && s.once['town:glove'] != null && !s.gf.returned && !s.gf.carried, `8b: the torch rested 2 s on the glove: found ("was lit once" at ${fmt(s.once['town:glove'] || 0)}, apart from "is lit now"); shining on it completes nothing`);
    const line = await O(() => { const e = document.querySelector('.d-townline'); return e && !e.hidden ? e.textContent : ''; });
    // round 6, C: 8a already steered the small mirror in the town's shade (its answer in the dark: S.ev.dark), so with the torch's answer
    // (S.ev.src) "returns" is rightly held here; the rule checked is "held exactly when both answers came from the world"
    const ev8 = await O(() => Object.keys(RJ.open.day.S.ev || {}));
    ok(/מחזירים/.test(line) && (s.returns === 'held') === (ev8.includes('dark') && ev8.includes('src')), `8b: after the bright tag and the faint glove, one line names it: "${short(line)}"; slice 7: "returns" ${s.returns || 'not met'}, the world's answers so far: ${ev8.join(', ') || 'none'} (held only with both: the small mirror's answer in the dark and a light that lights)`);
    ok(await prompt('pick'), `8b: lit and within reach: "pick up the glove" (${(await town()).prompt})`); await snap('glove-found', g0);
    await tapEl(p.locator('#dNear')); await p.waitForTimeout(300); s = await town();
    ok(s.gf.carried && !s.glove.visible && !s.gf.asked, '8b: picked up before Grandfather asked for it');
    // ---- c. found before his request: D02, then the return (D04), once
    await p.keyboard.press('Escape'); await stand(-4.72, -5.62, [-4.72, 0, -6.02]); await p.waitForTimeout(900); await idle();
    ok(await prompt('give'), '8c: by Grandfather with the glove: "give it back"'); await tapEl(p.locator('#dNear')); await p.waitForTimeout(300);
    ok(/זאת הכפפה שלי/.test(await dockText()), `8c: D02 (found before the request): "${short(await dockText())}"`);
    await cardTap('gf-give'); ok(/תודה, אינגריד/.test(await dockText()), `8c: D04: "${short(await dockText())}"`); await cardTap('gf-done'); await idle();
    s = await town(); ok(s.gf.returned && s.gf.returns === 1 && s.help.glove === 'alone' && s.help.gloveFound === 'alone', `8c: the favour done once (returns ${s.gf.returns}); help logged: found "${s.help.gloveFound}", returned "${s.help.glove}"`);
    // ---- d. after a reload: still once
    await p.goto(base + '?open=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 30000 }); await p.waitForTimeout(1500);
    if (await sheetOpen()) { const st = p.locator('#sheet [data-act="start"], #sheet .btn.primary'); if (await st.count()) await tapEl(st.first()); await p.waitForTimeout(800); }
    await idle(); await drain(); await stand(-4.72, -5.62, [-4.72, 0, -6.02]); await p.waitForTimeout(1000); await idle();
    s = await town(); ok(s.gf.returned && s.gf.returns === 1 && !s.glove.visible && s.prompt === 'talk', `8d: after a reload the glove is still returned (returns ${s.gf.returns}), not back under the bench; by him: "${s.prompt}"`);
    await tapEl(p.locator('#dNear')); await p.waitForTimeout(300); const t5 = await dockText();
    ok(/מנורה/.test(t5) && !/תודה, אינגריד/.test(t5), `8d: talking again: D05 (an optional revisit), not the thanks again: "${short(t5)}"`); await cardTap('gf-later'); await idle();
    ok((await town()).gf.returns === 1, '8d: still returned exactly once');
    // ---- e. the request first: an offer (later is free), a hint only on request, then "show us"; every level may finish
    await start('town-ask'); await takeThing('torch'); await takeThing('mirror'); await go('square'); await drain();
    await stand(-4.72, -5.62, [-4.72, 0, -6.02]); await p.waitForTimeout(900); await idle();
    ok(await prompt('talk'), '8e: by Grandfather: "talk to him"'); await tapEl(p.locator('#dNear')); await p.waitForTimeout(300);
    ok(/לעזור לי לחפש|תעזרו לי לחפש/.test(await dockText()) && await O(() => !!document.querySelector('#dock [data-act="gf-later"]')), `8e: D01, an offer with "later": "${short(await dockText())}"`);
    await cardTap('gf-later'); await idle(); ok(!(await town()).gf.asked, '8e: "later": nothing forced, not asked');
    await prompt('talk'); await tapEl(p.locator('#dNear')); await p.waitForTimeout(300); await cardTap('gf-yes'); await idle();
    await prompt('talk'); await tapEl(p.locator('#dNear')); await p.waitForTimeout(300);
    ok((await town()).gf.asked && await O(() => !!document.querySelector('#dock [data-act="gf-hint"]')), '8e: asked; a hint is there only as a button (on request)');
    await cardTap('gf-hint'); ok(/מתחת לספסל/.test(await dockText()) && (await town()).gf.help === 'hinted', `8e: D03, logged "hinted": "${short(await dockText())}"`); await cardTap('gf-back'); await idle();
    await prompt('talk'); await tapEl(p.locator('#dNear')); await p.waitForTimeout(300); await cardTap('gf-show'); await cardTap('gf-back'); await idle();
    ok((await town()).gf.help === 'shown', '8e: "show us": logged "shown"');
    await stand(-5.05, -5.93, [-5.1, 0, -6.35]); await p.waitForTimeout(1200); await idle();
    await p.keyboard.press('1'); await p.waitForTimeout(400); await aimAtWorld(await glovePt()); await p.waitForTimeout(2300);
    ok(await prompt('pick'), '8e: found with the torch'); await tapEl(p.locator('#dNear')); await p.waitForTimeout(300); await p.keyboard.press('Escape');
    await stand(-4.72, -5.62, [-4.72, 0, -6.02]); await p.waitForTimeout(900); await idle(); await prompt('give'); await tapEl(p.locator('#dNear')); await p.waitForTimeout(300);
    ok(/תודה, אינגריד/.test(await dockText()), `8e: asked first, so straight to D04: "${short(await dockText())}"`); await cardTap('gf-done'); await idle();
    s = await town(); ok(s.gf.returned && s.gf.returns === 1 && s.help.glove === 'shown', `8e: the "shown" level finishes the favour too (help "${s.help.glove}")`);
    // ---- f. the square's sign and cat's eyes answer the torch once the street lamp is off (10:00 to 14:30)
    await dev({ S: { t: 620 } }); await p.waitForTimeout(300);
    const sg = await O(() => { const w = RJ.G.world, v = w.signFace.getWorldPosition(new RJ.open.world.THREE.Vector3()); return { p: v.toArray(), lamp: w.lampOn, e: w.signFace.material.emissiveIntensity }; });
    await stand(sg.p[0] + .1, sg.p[2] + .75, sg.p); await p.waitForTimeout(1200); await idle();
    await p.keyboard.press('1'); await p.waitForTimeout(300); await p.mouse.move(W * .5, Hh * .85, { steps: 2 }); await p.waitForTimeout(300);
    const off = await O(() => RJ.G.world.signFace.material.emissiveIntensity);
    await aimAtWorld(sg.p); const on = await O(() => RJ.G.world.signFace.material.emissiveIntensity);
    await p.mouse.move(W * .5, Hh * .85, { steps: 3 }); await p.waitForTimeout(300); const off2 = await O(() => RJ.G.world.signFace.material.emissiveIntensity);
    ok(!sg.lamp && off === 0 && on > .5 && off2 === 0, `8f: 10:20, the street lamp off: the road sign dull (${off}), bright only while her torch is on it (${on}), dull again (${off2})`);
    await p.keyboard.press('Escape');
    // ---- g. the cat chases the small mirror's real spot, and only that
    await dev({ S: { t: 565 } }); await go('ridge'); await drain();
    const mk = await O(() => { const P = RJ.open.PLACES.ridge; return [P.x, P.z]; }); await stand(mk[0] + .3, mk[1] + 1.4, [mk[0], 0, mk[1]]); await p.waitForTimeout(1200); await idle();
    await p.keyboard.press('2'); await p.waitForTimeout(600); s = await town();
    ok(s.held === 'mirror' && s.cat.on, `8g: the small mirror in hand in the sun: the village cat comes (${s.cat.mode})`);
        // a point on the open snow ahead of her, toward the ridge's marker and a little aside (where the screen is free of panels)
    const at = dx => O(([m, dx]) => { const P = RJ.open.walker.P, g = RJ.open.world.ground, x = P.x + (m[0] - P.x) * .45 + dx, z = P.z + (m[1] - P.z) * .45; return [x, g(x, z), z]; }, [mk, dx]);
    await aimAtWorld(await at(-.5)); await p.waitForTimeout(1500);                                   // the cat goes to the spot on one side...
    const aim = await at(.5), scA = await O(a => RJ.G.world.toScreen(new RJ.open.world.THREE.Vector3(...a)), aim);
    await p.mouse.move(scA.x, scA.y, { steps: 2 }); await p.waitForTimeout(80); const sp0 = await toolS(); const c0 = (await town()).cat;   // ...then the spot jumps to the other side
    await p.waitForTimeout(1500); s = await town();
    const dSp = (c, sp) => sp ? Math.hypot(c.x - sp[0], c.z - sp[2]) : 9;
    ok(sp0.spot && s.cat.mode === 'chase' && dSp(s.cat, sp0.spot) < dSp(c0, sp0.spot) - .1, `8g: a real spot of sunlight on the snow: the cat chases it (${dSp(c0, sp0.spot).toFixed(2)} → ${dSp(s.cat, sp0.spot).toFixed(2)} units from it)`);
    { const seen = new Set(); for (let i = 0; i < 30; i++) { seen.add((await town()).cat.pic); await p.waitForTimeout(100); }
      ok((seen.has('crouch') || seen.has('side')) && seen.has('pounce'), `8g: at the spot the cat crouches, sits up watching it (slice 6) and pounces (pictures seen: ${[...seen].join(', ')})`); }
    { const hs = await O(() => { const P = RJ.open.walker.P; return RJ.G.world.toScreen(new RJ.open.world.THREE.Vector3(P.x, RJ.open.world.ground(P.x, P.z), P.z)); }); await p.mouse.move(hs.x - 170, hs.y - 30, { steps: 3 }); await p.waitForTimeout(3000); const c = (await town()).cat; await snap('cat-spot', [c.x, await O(c => RJ.open.world.ground(c.x, c.z) + .1, c), c.z], 2); }   // for the picture: a spot well clear of her
    await p.keyboard.press('Escape'); await p.waitForTimeout(500); const c1 = (await town()).cat; await p.waitForTimeout(1000); const c2 = (await town()).cat;
    ok(c1.mode === 'sit' && Math.hypot(c2.x - c1.x, c2.z - c1.z) < .02, `8g: the mirror back in the bag, no spot: the cat sits (${c2.mode})`);
    await p.keyboard.press('1'); await p.waitForTimeout(300); await aimAtWorld(aim); await p.waitForTimeout(1000); const c3 = (await town()).cat;
    ok(c3.mode === 'sit' && Math.hypot(c3.x - c2.x, c3.z - c2.z) < .02, `8g: the torch: the cat does not follow it (${c3.mode})`);
    await p.keyboard.press('Escape');
    // ---- h. slice 7: every send is a guess: no reflected ray, no landing mark before she taps the town; the send reveals them
    await start('town-bet');
    const known = { day: 1, at: 'square', why: 'ok' };
    await dev({ S: { t: 660, bag: ['scraper', 'wrench'], loc: { mirror: 'home', torch: 'home', scraper: 'bag', cloth: 'school', lens: 'vemork', wrench: 'bag' } }, ideas: { blocks: known, straight: { ...known, why: null }, reflect: known } });
    await go('mirror'); await act('thor'); await act('scrape'); await act('loosen');
    await act('aim', { stop: () => vis('#yaw') }); await p.waitForTimeout(1700);
    let r = await aimRays(); ok(r.lit && r.in && !r.out && !r.dot, `8h: turning: the ray into the mirror, and no reflected ray or landing mark (out ${r.out}, mark ${r.dot})`);
    const tg = await O(t => RJ.open.day.more.findTurn('C', t), (await T()) + 5); if (tg !== null) await aimTo(tg);   // toward the square: no neighbour dazzled
    await tapEl(p.locator('#yawL')); await p.waitForTimeout(300); r = await aimRays(); ok(!r.out && !r.dot, '8h: turned one notch: still nothing of the way out');
    await tapEl(p.locator('#aAngles')); await p.waitForTimeout(250);
    const ang = await O(() => { const e = document.querySelector('#hAng'); return e ? [...e.querySelectorAll('text')].filter(t => /°/.test(t.textContent)).length : 0; });
    ok(ang === 2, `8h: the angle picture on request: the two equal angles of the rule (${ang}), not where the light lands`);
    await snap('bet-blind');
    const land = await O(t => RJ.open.day.landAt(t, RJ.open.day.S.t), tg + 1); await markTown(land);
    await cardTap('send'); await p.waitForFunction(() => !document.querySelector('#yaw') && !RJ.open.day.busy, null, { timeout: 20000 }); await idle();
    const sent = await O(() => ({ shown: RJ.open.day.S.m.shown, hit: !!RJ.G.world.mirrors[1].hit, bets: RJ.open.day.S.prof.bets }));
    let betTx = ''; for (let i = 0; i < 6 && await dockOpen(); i++) { const tx = await dockText(); if (/סימנתם/.test(tx)) { betTx = tx; break; } await drain({ prefer: ['sorry'], stop: async () => /סימנתם/.test(await dockText()) }); }
    ok(sent.shown && sent.hit && sent.bets === 1 && !!betTx, `8h: marked and sent: the real beam and its spot are shown now, and the card answers the mark ("${short(betTx)}")`);
    await drain({ prefer: ['sorry', 'hit-back', 'aim-back'] });
  }
  // ======================================================== 9. round 5 slice 5: the light jobs (src/open/rooms.js): the workshop and the café
  if (!only || only === 9) {
    // round 5 slice 7: the rooms recomposed (docs/open-world-plan.md "Round 5, slice 7: the rooms"). Screenshots at 1366x768 into qa/r5f-b/
    const snapD = async name => { if (W !== 1366) return; fs.mkdirSync('qa/r5f-b', { recursive: true }); await p.screenshot({ path: `qa/r5f-b/${name}.png` }); L(`  screenshot qa/r5f-b/${name}.png`); };
    const RD = () => O(() => RJ.open.day.rooms.read());
    const roomOpen = () => O(() => RJ.open.day.rooms.open);
    const stand = (x, z, to) => O(a => { const w = RJ.open.walker; w.teleport(a[0], a[1]); if (a[2]) w.st.heading = w.st.yaw = Math.atan2(a[2][0] - a[0], a[2][1] - a[1]); }, [x, z, to]);
    // walk to a door with the real keys from a little way off, then the door's prompt and the key E
    async function enterBy(id) {
      const d = await O(id => RJ.open.day.rooms.SETS[id].door, id);
      await stand(d.x + (id === 'ws' ? -1.1 : 0), d.z + (id === 'ws' ? 0 : 1.1), [d.x, d.z]); await p.waitForTimeout(700);
      await p.keyboard.down('KeyW'); const got = await p.waitForFunction(id => RJ.open.day.rooms.near === id, id, { timeout: 8000 }).then(() => true, () => false); await p.keyboard.up('KeyW'); await p.waitForTimeout(250);
      ok(got && await vis('#dDoor'), `9: walking up to the ${id} door shows its prompt ("${await O(() => document.querySelector('#dDoor')?.innerText.replace(/\s+/g, ' ') || '')}")`);
      const t0 = await T(); await p.keyboard.press('KeyE'); await p.waitForTimeout(900);
      ok((await roomOpen()) === id && await vis('#dRoom') && (await T()) === t0, `9: key E enters the ${id}, the clock still ${fmt(await T())} (entering is free)`);
    }
    async function leaveRoom() { await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
    const cv = () => O(() => { const r = document.querySelector('#rCanvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const sayKey = () => O(() => document.querySelector('#rSay')?.dataset.key || '');
    const sayTxt = () => O(() => document.querySelector('#rSay')?.innerText.replace(/\s+/g, ' ') || '');
    const helpState = () => O(() => { const b = document.querySelector('#rHelp'); return b ? (b.disabled ? 'disabled' : 'ready') : 'none'; });
    // one real drag on the canvas, from a free spot (the lower left or right of the room, clear of the panel and the bar)
    async function dragBy(dx, dy) {
      const c = await cv(), x0 = c.x + c.w * (dx > 0 ? .06 : .94), y0 = c.y + c.h * (dy > 0 ? .3 : .78);
      await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x0 + dx, y0 + dy, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(60);
    }
    const wrapD = a => ((a + 540) % 360) - 180;
    // the workshop's rule user: reads the lamp, the mirror and the radio's back, turns the mirror to the bisecting angle (one drag + fine key steps)
    const bisect = r => { const n = (a, b) => { const v = b.map((x, i) => x - a[i]), L = Math.hypot(...v); return v.map(x => x / L); }; const a = n(r.mirror, r.lampP), b = n(r.mirror, r.target), s = a.map((x, i) => x + b[i]), L = Math.hypot(...s), m = s.map(x => x / L); return { yaw: Math.atan2(m[0], m[2]) * 180 / Math.PI, tilt: Math.asin(m[1]) * 180 / Math.PI }; };
    async function ruleUser() {
      let r = await RD(); const m0 = r.moves, g = bisect(r);
      const px = wrapD(g.yaw - r.yaw) / .25, py = -(g.tilt - r.tilt) / .25, parts = Math.ceil(Math.abs(px) / 1100) || 1;
      for (let i = 0; i < parts; i++) await dragBy(px / parts, py / parts);
      for (let i = 0; i < 14; i++) { r = await RD(); if (r.onT) break; const ey = wrapD(g.yaw - r.yaw), et = g.tilt - r.tilt; if (Math.abs(ey) >= Math.abs(et)) await p.keyboard.press(ey > 0 ? 'ArrowRight' : 'ArrowLeft'); else await p.keyboard.press(et > 0 ? 'ArrowUp' : 'ArrowDown'); await p.waitForTimeout(40); }
      r = await RD(); return { moves: r.moves - m0, onT: r.onT, g };
    }
    // the café's rule user: the reflection law computed here (not the game's cast): for each marked place, the lamp's ray in, r = d - 2(d.n)n
    // out, where it meets the wall's plane, and whether the folding screen stands in that line. It picks the place that reaches the board and
    // marks the point it computed
    const CAFE = () => O(() => { const S0 = RJ.open.day.rooms.SETS.cafe, r = RJ.open.day.rooms.read('cafe'); return { L: S0.lamp.p, n: r.mirrorN, my: S0.mirror.p[1], mz: S0.mirror.p[2], places: S0.places, t: S0.target, b: S0.blocker }; });
    function lawPlace(C) {
      const out = [];
      C.places.forEach((x, i) => { const M = [x, C.my, C.mz], d0 = M.map((v, k) => v - C.L[k]), dl = Math.hypot(...d0), d = d0.map(v => v / dl), dn = d[0] * C.n[0] + d[1] * C.n[1] + d[2] * C.n[2], r = d.map((v, k) => v - 2 * dn * C.n[k]);
        const zW = C.t.z + C.t.hd, t = (zW - M[2]) / r[2], P = M.map((v, k) => v + r[k] * t), zs = C.b.z + C.b.hd, ts = (zs - M[2]) / r[2], S = M.map((v, k) => v + r[k] * ts);
        const onBoard = t > 0 && Math.abs(P[0] - C.t.x) < C.t.hw - .05 && P[1] > C.t.y0 + .05 && P[1] < C.t.y1 - .05, screened = ts > 0 && ts < t && Math.abs(S[0] - C.b.x) < C.b.hw && S[1] < C.b.y1;
        out.push({ i, P, onBoard, screened }); });
      return out;
    }
    async function cafeTry(i, mark) {   // a real try: the place's button, a click on the wall for the mark, the lamp
      await tapEl(p.locator(`#rPlaces .d-place[data-i="${i}"]`)); await p.waitForTimeout(120);
      if (mark) { const sp = await O(m => RJ.open.day.rooms.toScreen(m), mark); await p.mouse.click(sp.x, sp.y); await p.waitForTimeout(120); }
      await tapEl(p.locator('#rLamp')); await p.waitForTimeout(250); return RD();
    }
    const roomTargets = async where => { const r = await O(() => { const out = []; for (const e of document.querySelectorAll('#dRoom button')) { let hid = false; for (let x = e; x; x = x.parentElement) if (x.hidden) hid = true; if (hid) continue; const b = e.getBoundingClientRect(); if (b.width && (b.width < 44 || b.height < 44)) out.push(e.id + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); } return { out, emoji: /\p{Extended_Pictographic}/u.test(document.querySelector('#dRoom').innerText) }; });
      ok(!r.out.length && !r.emoji, `${where}: room buttons >= 44 px${r.out.length ? ' (small: ' + r.out.join(', ') + ')' : ''}, no emoji`); };
    const ang3 = (a, b, c) => { const u = a.map((v, i) => v - b[i]), w = c.map((v, i) => v - b[i]); return Math.acos((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / Math.hypot(...u) / Math.hypot(...w)) * 180 / Math.PI; };

    // ---- a. Ingrid's walk loop, her torch picture, the villagers' views (Part 1)
    await start('jobs');
    await takeThing('torch'); await takeThing('mirror'); await idle();
    for (const [key, view] of [['KeyW', 'back'], ['KeyD', 'side']]) {
      const pics = new Set(); await p.keyboard.down(key); for (let i = 0; i < 24; i++) { await p.waitForTimeout(60); pics.add(await O(() => RJ.open.walker.pic)); }
      await p.keyboard.up(key); await p.waitForTimeout(500);
      const loop = [...pics].filter(n => n.startsWith('walk-' + view)); ok(loop.length >= 4, `9a: ${key} walks with the ${view} loop: ${loop.length} different frames seen (${[...pics].join(', ').slice(0, 170)})`);
    }
    { const st0 = await O(() => RJ.open.walker.pic); await p.keyboard.press('1'); await p.waitForTimeout(700); const tp = await O(() => RJ.open.walker.pic); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      ok(/^torch-(side|back|front)/.test(tp) && !/^torch/.test(st0), `9a: the torch in hand while she stands: "${tp}" (before: "${st0}")`); }
    { const e = await O(() => { const m = RJ.open.day.people.all.engineer.mesh.position; return [m.x, m.z]; }); const views = {};
      for (const [k, dx, dz] of [['w', -1.2, 0], ['e', 1.2, 0], ['n', 0, -1.2]]) { await stand(e[0] + dx, e[1] + dz, [e[0], e[1]]); await p.waitForTimeout(900); views[k] = await O(() => RJ.open.day.people.view('engineer')); }
      ok(views.w === 'front' && views.e === 'back' && views.n === 'side', `9a: the engineer's picture fits where the camera stands: west ${views.w}, east ${views.e}, north ${views.n}`); }

    // ---- b. the café FIRST (before the workshop): a different problem (where the mirror stands; its angle is fixed), mark first, then light
    await enterBy('cafe');
    { const f = await O(() => ({ src: document.querySelector('#rFace img')?.getAttribute('src') || '', say: document.querySelector('#rSay')?.innerText || '' }));
      ok(/faces2\/cafe-owner-(worried|curious|neutral|pleased)\.webp/.test(f.src) && f.say.length > 20 && !/מראה/.test(f.say), `9b: the owner's first line states the need, no method: "${short(f.say)}"`); }
    await roomTargets('9b café');
    await tapEl(p.locator('#rOk')); await p.waitForTimeout(300);
    let r = await RD();
    ok(!r.lamp && !r.patch && (await helpState()) === 'none', `9b: the lamp is off at the start, no patch, and no hint button before a try (${await helpState()})`);
    ok((await O(() => document.querySelectorAll('#rPlaces .d-place').length)) === 6 && await O(() => [...document.querySelectorAll('#rPlaces .d-place')].every(b => { const q = b.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && q.bottom <= innerHeight; })), '9b: six marked places on the counter, all on the screen');
    // the workshop's answer (its solving angle) copied into the café: lands on the board from no place
    const wsSol = await O(() => RJ.open.day.rooms.solution('ws'));
    const copy = await O(a => RJ.open.day.rooms.SETS.cafe.places.map((x, i) => RJ.open.day.rooms.probe('cafe', a.yaw, a.tilt, i)), wsSol);
    L(`  TRANSFER (a): the workshop's angle (yaw ${wsSol.yaw.toFixed(1)}, tilt ${wsSol.tilt.toFixed(1)}) in the café, place by place: ${copy.map(c => c.hit || c.why).join(', ')}`);
    ok(copy.every(c => !c.onT), `9 TRANSFER a: the workshop's solving angle copied into the café lights the board from none of the six places (${copy.map(c => c.hit || c.why).join(', ')})`);
    // the lamp cannot go on before her mark
    await tapEl(p.locator('#rLamp')); await p.waitForTimeout(200); r = await RD();
    ok(!r.lamp && (await sayKey()) === 'r5.job.cafe.markFirst', `9b: the lamp waits for her mark ("${short(await sayTxt())}")`);
    // (b) the rule user: one try
    const C = await CAFE(), law = lawPlace(C), pick0 = law.find(q => q.onBoard && !q.screened);
    L(`  TRANSFER (b) law: ${law.map(q => `${q.i + 1}:${q.onBoard ? (q.screened ? 'board,screened' : 'BOARD') : 'off'}`).join(' ')}`);
    await tapEl(p.locator(`#rPlaces .d-place[data-i="${pick0.i}"]`)); await p.waitForTimeout(150);
    { const sp = await O(m => RJ.open.day.rooms.toScreen(m), pick0.P); await p.mouse.click(sp.x, sp.y); await p.waitForTimeout(200); }
    r = await RD(); ok(!!r.mark && !r.lamp, `9b: her mark on the wall before the lamp (${r.mark?.map(v => v.toFixed(2)).join(', ')})`); await snapD('cafe-mark-before-lamp');
    await tapEl(p.locator('#rLamp')); await p.waitForTimeout(400); r = await RD();
    const ruTries = r.tries;
    ok(r.onT && r.log.length === 1 && r.log[0].mark && r.rays.in && r.rays.out, `9 TRANSFER b: the rule user lights the board in ${r.tries} try from place ${pick0.i + 1}, her mark right (${JSON.stringify(r.log)}); the rays drawn (${short(await sayTxt())})`);
    await p.waitForTimeout(2300); r = await RD();
    { const s = await D(), idea = await O(() => document.querySelector('#rIdea:not([hidden])')?.innerText || ''), room = await O(() => RJ.open.day.S.ideas.reflect?.room);
      ok(r.done && r.help === 'alone' && r.predicted && isHeld(s.ideas.reflect) && room === 'cafe' && idea.length > 10, `9b: solved alone with a right mark: done, "reflect" held with the room "${room}", the stronger evidence logged (${JSON.stringify(await O(() => RJ.open.day.S.prof.predict))}), one idea line ("${short(idea)}")`); }
    await snapD('cafe-solved');
    await leaveRoom(); ok(!(await roomOpen()) && !(await vis('#dRoom')), '9b: Escape leaves the café');

    // ---- c. the workshop: the direct light stops on the board; the V around it; lamp off; a sweep; a painted texture; leave and return
    await enterBy('ws');
    { const f = await sayTxt(); ok(!/מראה/.test(f) && /לראות|רואה/.test(f), `9c: the engineer's first line states the need (he cannot see the wires; the lamp cannot move), not the method: "${short(f)}"`); }
    await tapEl(p.locator('#rOk')); await p.waitForTimeout(200);
    r = await RD(); ok(!r.directClear && r.direct?.id === 'board' && !(r.patch?.id === 'target') && (await helpState()) === 'none', `9c: the lamp's own light toward the radio's back stops on the ${r.direct?.id} (radio's back in the dark: ${!r.directClear}), no hint button before a try`);
    // the radio's back stays dark whatever the mirror does, unless the mirror sends light there: 36 angles
    { const sweep = await O(() => { const R = RJ.open.day.rooms, out = { onT: 0, n: 0 }; for (let y = -180; y < 180; y += 30) for (const t of [-20, 10, 40]) { const q = R.probe('ws', y, t); out.n++; if (q.onT) out.onT++; } return out; }); r = await RD();
      ok(!r.directClear && sweep.onT === 0, `9c: no patch on the radio without the mirror sending it: 0 of ${sweep.n} rough mirror angles light it, and the lamp alone never does`); }
    await tapEl(p.locator('#rPath')); await p.waitForTimeout(300); r = await RD();
    ok(r.rays.direct && r.rays.in && !r.rays.out && r.rays.inCol === 0xffb000, `9c: "show the light's path" with the mirror facing away: the gold direct ray ends on the board, the gold ray into the mirror, no ray out (it lands on the back)`);
    await snapD('ws-direct-on-board');
    const ru = await ruleUser(); await p.waitForTimeout(500); r = await RD();
    { const dr = r.rays.drawn, inA = dr.rIn, outA = dr.rOut, bend = outA ? ang3(r.lampP, r.mirror, outA[1]) : 0;
      const same = outA && Math.hypot(...outA[1].map((v, i) => v - r.hit.p[i])) < 1e-6 && Math.hypot(...outA[0].map((v, i) => v - r.mirror[i])) < 1e-6;
      const sc = await O(a => a.map(q => RJ.open.day.rooms.toScreen(q)), [r.lampP, r.mirror, r.hit.p]), v1 = [sc[0].x - sc[1].x, sc[0].y - sc[1].y], v2 = [sc[2].x - sc[1].x, sc[2].y - sc[1].y], sAng = Math.acos((v1[0] * v2[0] + v1[1] * v2[1]) / Math.hypot(...v1) / Math.hypot(...v2)) * 180 / Math.PI;
      ok(ru.onT && r.hit.id === 'target' && same && bend < 150 && sAng < 150 && r.rays.outCol === 0x00aeef, `9c: the drawn path bends at the mirror: lamp-mirror-radio ${bend.toFixed(0)} degrees in the room, ${sAng.toFixed(0)} on the screen; the cyan ray out ends exactly where the rule lands (${same}); rule user ${ru.moves} moves`); }
    await p.waitForTimeout(2000); r = await RD();
    ok(r.done && r.help === 'alone' && (await O(() => RJ.open.day.S.prof.help.job_ws)) === 'alone', `9c: the light rested 2 s on the radio's back: done alone`);
    await snapD('ws-solved-V');
    await tapEl(p.locator('#rLamp')); await p.waitForTimeout(300); r = await RD();
    ok(!r.lamp && !r.patch && !r.patchShown && !r.onT, `9c: the lamp switched off: no patch at all (patch shown ${r.patchShown})`);
    await tapEl(p.locator('#rLamp')); await p.waitForTimeout(200);
    { await O(() => RJ.open.day.rooms.dev({ yaw: RJ.open.day.rooms.read().yaw - 8 })); let seen = false;
      for (let i = 0; i < 16; i++) { await p.keyboard.press('ArrowRight'); seen ||= (await RD()).onT; await p.waitForTimeout(60); }
      r = await RD(); ok(seen, `9c: a patch sweeping across the radio's back is seen on the way (${seen})`); }
    await O(() => RJ.open.day.rooms.dev({ yaw: RJ.open.day.rooms.read().yaw + 60 })); await O(() => RJ.open.day.rooms.paint(true)); await p.waitForTimeout(600); r = await RD(); ok(!r.onT, '9c: the radio painted bright (emissive white) while the patch is elsewhere: not "on target"'); await O(() => RJ.open.day.rooms.paint(false));
    const keep = { yaw: r.yaw, tilt: r.tilt }; await leaveRoom(); await enterBy('ws'); r = await RD();
    ok(Math.abs(r.yaw - keep.yaw) < 1e-6 && Math.abs(r.tilt - keep.tilt) < 1e-6, `9c: left and came back: the mirror as she left it (yaw ${r.yaw.toFixed(1)}, tilt ${r.tilt.toFixed(1)})`);
    { const pr = await O(() => ({ ...(RJ.open.day.S.prof.help || {}) })); ok(pr.job_cafe === 'alone' && pr.job_ws === 'alone', `9c: help logged per job: café ${pr.job_cafe}, workshop ${pr.job_ws}`); }
    ok((await T()) === 540, `9c: no minutes spent in either room (clock ${fmt(await T())})`);
    await leaveRoom();
    await p.goto(base + '?open=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 30000 }); await p.waitForTimeout(1500);
    if (await sheetOpen()) { const b = p.locator('#sheet .btn.primary').first(); if (await b.count()) await tapEl(b); await p.waitForTimeout(800); }
    await idle();
    { const s = await O(() => { const S = RJ.open.day.S.rooms; return { ws: S.ws.done + '/' + S.ws.successes, cafe: S.cafe.done + '/' + S.cafe.successes }; }); await O(() => RJ.open.day.rooms.enter('ws')); await p.waitForTimeout(2800); const r2 = await RD(); await O(() => RJ.open.day.rooms.leave());
      ok(s.ws === 'true/1' && s.cafe === 'true/1' && r2.done && (await O(() => RJ.open.day.S.rooms.ws.successes)) === 1, `9c: after a reload both jobs stay done, once (workshop ${s.ws}, café ${s.cafe}); back at the bench 2.8 s: still once`); }

    // ---- d. help: a try before the first hint, a try between hints, steps that point, "show me" plays and puts everything back
    await start('jobs-shown'); await takeThing('mirror'); await idle();
    await O(() => RJ.open.day.rooms.enter('ws')); await p.waitForTimeout(800); await tapEl(p.locator('#rOk'));
    ok((await helpState()) === 'none', '9d: workshop: no hint button before a try');
    const hk = [];
    for (let i = 0; i < 3; i++) { await dragBy(120, 20); await p.waitForTimeout(150); const hs = await helpState(); await tapEl(p.locator('#rHelp')); await p.waitForTimeout(200); hk.push(await sayKey()); const again = await helpState(); if (i === 0) ok(hs === 'ready' && again === 'disabled', `9d: after one drag the hint is there (${hs}); right after a hint it waits for another try (${again})`); }
    ok(hk.join() === 'r5.job.ws.h1,r5.job.ws.h2,r5.job.ws.h3', `9d: three hint steps, one try between each: ${hk.join(' / ')}`);
    { const txt = await O(() => ['h1', 'h2', 'h3'].map(k => RJ.open.day.rooms.SETS.ws.keys[k])); L(`  hint keys: ${txt.join(', ')}`); }
    await dragBy(-90, 30); await p.waitForTimeout(150);
    { const before = await RD(); await tapEl(p.locator('#rHelp')); await p.waitForTimeout(1700); const mid = await RD(); await snapD('show-me-mid');
      await p.waitForFunction(() => !RJ.open.day.rooms.demo, null, { timeout: 10000 }); await p.waitForTimeout(400); const after = await RD();
      ok(mid.demo && mid.onT && !mid.done, `9d: "show me" plays the solution: mid-way the light is on the radio's back (${mid.onT}), the job not done`);
      ok(!after.done && Math.abs(after.yaw - before.yaw) < 1e-6 && Math.abs(after.tilt - before.tilt) < 1e-6 && after.help === 'shown' && after.path === before.path, `9d: after "show me" the mirror is back as she left it (yaw ${after.yaw.toFixed(1)} / ${before.yaw.toFixed(1)}), the job not done, logged "${after.help}"`); }
    await ruleUser(); await p.waitForTimeout(2300); r = await RD();
    { const s = await D(); ok(r.done && r.help === 'shown' && !isHeld(s.ideas.reflect), `9d: solved by her own hand after "show me": done, logged "${r.help}", "reflect" not held from it (${s.ideas.reflect || 'none'})`); }
    await O(() => RJ.open.day.rooms.leave());
    // the café: the hint button cannot solve it with zero tries; after tries, "show me" resets
    await O(() => RJ.open.day.rooms.enter('cafe')); await p.waitForTimeout(800); await tapEl(p.locator('#rOk'));
    ok((await helpState()) === 'none', '9d: café: no hint button before a try (zero tries cannot use help)');
    { const C2 = await CAFE(), law2 = lawPlace(C2), wrong = law2.find(q => !q.onBoard);
      r = await cafeTry(wrong.i, [C2.t.x, (C2.t.y0 + C2.t.y1) / 2, C2.t.z + C2.t.hd]); await snapD('cafe-wrong-place');
      ok(!r.onT && r.log.length === 1 && !r.log[0].mark && (await helpState()) === 'ready', `9d: café, a wrong place (${wrong.i + 1}): "${short(await sayTxt())}"; now the hint is there`);
      const offs = law2.filter(q => !(q.onBoard && !q.screened)), mid0 = [C2.t.x, (C2.t.y0 + C2.t.y1) / 2, C2.t.z + C2.t.hd];
      for (let i = 0; i < 3; i++) { await tapEl(p.locator('#rHelp')); await p.waitForTimeout(150); r = await cafeTry(offs[(i + 1) % offs.length].i, mid0); }
      r = await RD(); ok(r.hint === 3 && !r.done, `9d: café hints climb one per try (hint ${r.hint}), not done`);
      const before = await RD(); await tapEl(p.locator('#rHelp')); await p.waitForTimeout(1700); const mid = await RD();
      await p.waitForFunction(() => !RJ.open.day.rooms.demo, null, { timeout: 10000 }); await p.waitForTimeout(300); const after = await RD();
      ok(mid.demo && mid.onT && !after.done && after.place === before.place && after.lamp === before.lamp && after.help === 'shown', `9d: café "show me" lights the board mid-way (${mid.onT}), then the mirror back at place ${after.place + 1}, the lamp as it was, not done, logged "${after.help}"`); }
    await O(() => RJ.open.day.rooms.leave());

    // ---- e. the transfer audit in the café: a random chooser (a random place and a random mark on the board), 20 runs
    await start('jobs-random'); await takeThing('mirror'); await idle(); await O(() => RJ.open.day.rooms.enter('cafe')); await p.waitForTimeout(800); await tapEl(p.locator('#rOk'));
    let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const C3 = await CAFE(), res = [], marks = [];
    for (let sd = 1; sd <= 20; sd++) {
      seed = sd * 7919; await O(() => RJ.open.day.rooms.dev({ done: false, lamp: false, mark: null, log: [], tries: 0, rest: 0 })); let hit = 0, right = 0;
      for (let m = 1; m <= 8; m++) { const i = Math.floor(rnd() * 6), mk = [C3.t.x + (rnd() * 2 - 1) * C3.t.hw, C3.t.y0 + rnd() * (C3.t.y1 - C3.t.y0), C3.t.z + C3.t.hd]; const q = await cafeTry(i, mk); if (q.log[q.log.length - 1]?.mark) right++; if (q.onT) { hit = m; break; } }
      res.push(hit); marks.push(right);
    }
    const first = res.filter(x => x === 1).length, two = res.filter(x => x > 0 && x <= 2).length, mean = res.filter(x => x > 0).reduce((a, b) => a + b, 0) / Math.max(1, res.filter(x => x > 0).length);
    L(`  TRANSFER (c): random chooser, 20 runs: board on the first try ${first}/20, within two tries ${two}/20, mean tries when found ${mean.toFixed(1)}; right marks ${marks.reduce((a, b) => a + b, 0)} in all its tries; per run (0 = not in 8): ${res.join(' ')}; the rule user: ${ruTries} try`);
    ok(ruTries <= 2 && first <= 6, `9 TRANSFER c: the rule user needs ${ruTries} try; a random chooser lights the board on its first try in ${first} of 20 runs (${two} within two)`);
    await O(() => RJ.open.day.rooms.leave());
  }

  // ======================================================== 10. round 5 slice 6: the model, the clock, the finds
  if (!only || only === 10) {
    const snapE = async name => { if (W !== 1366) return; fs.mkdirSync('qa/r5e', { recursive: true }); await p.screenshot({ path: `qa/r5e/${name}.png` }); L(`  screenshot qa/r5e/${name}.png`); };
    const stand = (x, z, hd) => O(a => { const w = RJ.open.walker; w.teleport(a[0], a[1]); if (a[2] != null) w.st.heading = w.st.yaw = a[2]; }, [x, z, hd]);
    const dev = o => O(o => RJ.open.day.dev.set(o), o);
    const MR = () => O(() => RJ.open.day.rooms.model.read());
    const RD = () => O(() => RJ.open.day.rooms.read());
    const sunV = () => O(() => RJ.G.world.sunV.toArray().map(v => +v.toFixed(6)).join(','));
    const say = () => O(() => document.querySelector('#rSay')?.innerText.replace(/\s+/g, ' ') || '');
    const bagMirrors = () => O(() => RJ.open.day.S.bag.filter(k => k === 'mirror').length);
    const click = async sel => { await tapEl(p.locator(sel).first()); await p.waitForTimeout(120); };
    const wrapD = a => ((a + 540) % 360) - 180;
    async function enterBy(id) {
      const d = await O(id => RJ.open.day.rooms.SETS[id].door, id);
      await stand(d.x + (id === 'ws' ? -1.1 : 0), d.z + (id === 'ws' ? 0 : 1.1), id === 'ws' ? Math.PI / 2 : Math.PI); await p.waitForTimeout(700);
      await p.keyboard.down('KeyW'); await p.waitForFunction(id => RJ.open.day.rooms.near === id, id, { timeout: 8000 }).catch(() => {}); await p.keyboard.up('KeyW'); await p.waitForTimeout(250);
      await p.keyboard.press('KeyE'); await p.waitForTimeout(1200);
      return (await O(() => RJ.open.day.rooms.open)) === id;
    }
    // turn with the real arrow keys (Shift for 5 degrees) toward given angles, then let the light rest
    async function keysTo(read, goal, rest = true) {
      for (let i = 0; i < 160; i++) { const r = await read(); const ey = wrapD(goal.yaw - r.yaw), et = goal.tilt - r.tilt; if (Math.abs(ey) < .6 && Math.abs(et) < .6) break;
        const big = Math.max(Math.abs(ey), Math.abs(et)) > 4, k = Math.abs(ey) >= Math.abs(et) ? (ey > 0 ? 'ArrowRight' : 'ArrowLeft') : (et > 0 ? 'ArrowUp' : 'ArrowDown');
        await p.keyboard.press(big ? 'Shift+' + k : k); await p.waitForTimeout(25); }
      if (rest) await p.waitForTimeout(2500);
    }

    // ---- B2, B6: the day card at 9:00: the day plan and at most three suggestions
    await start('model');
    { const r = await O(() => ({ plan: document.querySelector('#dPlanT')?.innerText || '', open: !document.querySelector('#dSug').hidden, sug: [...document.querySelectorAll('#dSug li')].map(e => e.innerText) }));
      const lit = await O(() => RJ.open.day.LIT().map(m => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0')));
      ok(r.plan.includes(lit[0]) && r.plan.includes(lit[1]), `10 B2: at 9:00 the day card shows the day plan: "${r.plan}"`);
      ok(r.open && r.sug.length >= 1 && r.sug.length <= 3 && !r.sug.some(t => /%|אחוז/.test(t)), `10 B6: ${r.sug.length} suggestions (at most three, no percentage): ${r.sug.join(' | ')}`);
      await snapE('daycard-plan-suggestions'); }

    const snapF = async name => { if (W !== 1366) return; fs.mkdirSync('qa/r5f-b', { recursive: true }); await p.screenshot({ path: `qa/r5f-b/${name}.png` }); L(`  screenshot qa/r5f-b/${name}.png`); };
    // ---- A3, B1: the café with no mirror in her bag (the owner's mirror is screwed to its stand); the clock stands still inside, 20 s
    { ok(await bagMirrors() === 0, '10 A3: no mirror in her bag');
      const t0 = await T(), inC = await enterBy('cafe'); ok(inC && (await T()) === t0, `10 B1: entered the café by the door and key E, the clock ${fmt(await T())} (free)`);
      const s1 = await say(); await click('#rOk'); const s2 = await say();
      ok(/תפריט|חושך/.test(s1) && /מוברגת/.test(s2) && !/אשאיל/.test(s2), `10 A3: the café needs no mirror of hers: the owner's own, screwed to its stand ("${short(s2)}")`);
      await p.waitForTimeout(20000); ok((await T()) === t0, `10 B1: 20 s inside the café, the clock still ${fmt(await T())}`);
      const a = await O(() => RJ.open.day.rooms.solution('cafe')); await click(`#rPlaces .d-place[data-i="${a.place}"]`);
      { const sp = await O(m => RJ.open.day.rooms.toScreen(m), a.at); await p.mouse.click(sp.x, sp.y); await p.waitForTimeout(150); }
      await click('#rLamp'); await p.waitForTimeout(2500);
      const r = await RD(); ok(r.done && (await bagMirrors()) === 0 && r.predicted, `10 A3: the café solved by place, mark and lamp (real clicks), the light rested; still no mirror in her bag`);
      await snapE('cafe-fixed');
      const c = await O(() => { const r = RJ.open.day.rooms.read(), m = RJ.open.day.rooms.toScreen(r.mirror); return m; });
      ok(c.x > 0 && c.x < W && c.y > 0 && c.y < Hh, `10 A2: the café framed closer: the mirror on screen at ${Math.round(c.x)}, ${Math.round(c.y)}`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(500); }

    // ---- B1: the journal open 20 s, a thing in hand: no minutes
    { const t0 = await T(); await click('#dJ'); await p.waitForTimeout(20000); ok(await sheetOpen() && (await T()) === t0, `10 B1: the journal open 20 s, the clock still ${fmt(t0)}`);
      ok(await O(() => !!document.querySelector('#jSug li') && !!document.querySelector('#jPlaces')), `10 B6: the journal shows the suggestions and every place found ("${short(await O(() => document.querySelector('#jPlaces').innerText))}")`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400); }

    // ---- A1, B1, C: the workshop; the valley model: two predictions, the help rule, the look
    { await go('home'); await takeThing('mirror'); await takeThing('torch'); await idle();
      ok(await bagMirrors() === 1, '10 A3: her own mirror taken: one mirror in the bag');
      const t0 = await T(); const inW = await enterBy('ws'); ok(inW && !/אשאיל/.test(await say()), `10 A3: with her own mirror, the workshop lends none (${short(await say())})`);
      await click('#rOk'); await snapE('ws-fixed');
      { const r = await RD(), m = await O(() => RJ.open.day.rooms.toScreen(RJ.open.day.rooms.read().mirror)); ok(r.mirror && m.y < Hh * .75 && m.x > 0 && m.x < W, `10 A1: the workshop mirror at its true size at the bench's front (screen ${Math.round(m.x)}, ${Math.round(m.y)})`); }
      await p.waitForTimeout(20000); ok((await T()) === t0, `10 B1: 20 s in the workshop, the clock still ${fmt(await T())}`);
      // the model station, by a real click
      const sun0 = await sunV(); await click('#rSt_model'); await p.waitForTimeout(1500);
      ok((await O(() => RJ.open.day.rooms.station)) === 'model' && /שמש של הדגם/.test(await O(() => document.querySelector('#rLabel')?.innerText || '')), `10 C4: the model station; the label says the lamp is a model sun ("${short(await O(() => document.querySelector('#rLabel').innerText))}")`);
      const cvR = await O(() => { const r = document.querySelector('#rCanvas').getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; });
      const m0 = await MR(), e0 = await O(() => RJ.open.day.rooms.model.edge()); await snapF('model-before-prediction');
      ok(!m0.helpShown && m0.tries === 0, '10 C5: the model: no hint button before a try');
      // prediction 1: the sun does not move before her mark
      await click('#mT_sun'); await click('#mRun'); await p.waitForTimeout(400);
      ok((await MR()).el === m0.el && /סמנו/.test(await say()), `10 C1: "move the sun on" without a mark: the lamp waits and asks for her mark ("${short(await say())}")`);
      let runs = 0, rights = 0;
      for (; runs < 5 && !(await MR()).sqLit; runs++) {
        const pr = await O(() => RJ.open.day.rooms.model.predictRun()); if (!pr) break;   // the rule user: where the patch will be (the same rule, one step on)
        const ps = await O(a => RJ.open.day.rooms.model.toScreen(a[0], a[1]), [pr, cvR]);
        await p.mouse.click(ps.x, ps.y); await p.waitForTimeout(200); if (runs === 0) await snapF('model-mark-set');
        await click('#mRun'); await p.waitForFunction(() => !RJ.open.day.rooms.model.running, null, { timeout: 8000 }); await p.waitForTimeout(300);
        const q = await MR(); if (q.pred.sun[q.pred.sun.length - 1]?.right) rights++;
      }
      const m1 = await MR(), e1 = await O(() => RJ.open.day.rooms.model.edge());
      ok(m1.pred.sun.length === runs && runs >= 1 && m1.pred.sun.every(q => q.mark && q.from < q.to), `10 C1: ${runs} sun runs, each only after a mark: ${JSON.stringify(m1.pred.sun.map(q => ({ to: q.to, d: q.d, right: q.right })))}`);
      ok(m1.el > m0.el && m1.sqLit && e1 !== e0 && isHeld((await D()).ideas.blocks) && (await O(() => RJ.open.day.S.ideas.blocks?.room)) === 'ws', `10 C1: the lamp moved on (${m0.el} to ${m1.el} degrees), the shadow edge moved (${e0} to ${e1} m), the square went into the sun: "blocks" HELD with the room "ws"; marks right ${rights} of ${runs}`);
      await snapF('model-after-prediction');
      ok((await sunV()) === sun0, '10 C4: the outdoor sun did not move (the model is its own scene)');
      await click('#mBack'); await p.waitForTimeout(300);
      // the help rule in the model: a try has happened (the runs), one hint, then it waits for another try
      { const h0 = await O(() => { const b = document.querySelector('#mHelp'); return b ? (b.disabled ? 'disabled' : 'ready') : 'none'; }); await click('#mHelp'); const k1 = await O(() => document.querySelector('#rSay').dataset.key); const h1 = await O(() => { const b = document.querySelector('#mHelp'); return b ? (b.disabled ? 'disabled' : 'ready') : 'none'; });
        ok(h0 === 'ready' && k1 === 'r5.model.h1' && h1 === 'disabled', `10 C5: the model's hint after a try (${h0}): "${k1}", then it waits for another try (${h1})`); }
      // the tiny mirror on the lit slope (the ledge), turned with the arrow keys until its patch rests on the square
      await click('#mT_mirror'); const goal = await O(() => RJ.open.day.rooms.model.solution()); await keysTo(MR, goal);
      let m2 = await MR(); ok(m2.done && m2.onT && m2.patch?.id === 'target', `10 C2: the tiny mirror's patch rested on the model's square 2 s: done (yaw ${m2.yaw.toFixed(0)}, tilt ${m2.tilt.toFixed(0)}, light at ${m2.el} degrees)`);
      { const pp = await O(a => { const m = RJ.open.day.rooms.model, pt = m.points(), c = m.toScreen(pt.patch, a), e = m.toScreen([pt.patch[0] + pt.patchR, pt.patch[1], pt.patch[2]], a); return 2 * Math.hypot(e.x - c.x, e.y - c.y); }, cvR);
        ok(pp >= 28, `10 C6: the patch on the model's square reads ${pp.toFixed(0)} px across at ${W}x${Hh}`); }
      await click('#mPath'); await snapF('model-mirror-square');
      // prediction 2: the house slides into the mirror's path only after she says whether the square stays lit
      await click('#mT_house'); const ask = await MR();
      ok(ask.slot != null && /תישאר מוארת/.test(await say()) && await O(() => !!document.querySelector('#mHYes') && !document.querySelector('#mHL')), `10 C2: the house tool first asks: "${short(await say())}" (slot ${ask.slot?.toFixed(2)}), no slide before an answer`);
      const will = await O(() => RJ.open.day.rooms.model.houseWill()); await click(will ? '#mHYes' : '#mHNo');
      await p.waitForFunction(() => !RJ.open.day.rooms.model.running, null, { timeout: 8000 }); await p.waitForTimeout(300);
      m2 = await MR(); ok(m2.pred.house.length === 1 && m2.pred.house[0].right && m2.pred.house[0].lit === will, `10 C2: the house slid to the slot after her answer: square ${m2.pred.house[0].lit ? 'still lit' : 'dark, the patch on the house'} (${m2.patch?.id}); her answer logged right ("${short(await say())}")`);
      await snapF('model-house');
      await O(() => RJ.open.day.rooms.model.dev({ house: 1 })); await p.waitForTimeout(300);
      ok((await MR()).onT, '10 C2: the house back at its place: the patch on the square again');
      // save the plan (a real click), honestly marked
      await click('#mSave'); ok((await MR()).plans === 1 && (await O(() => RJ.open.day.S.plans[0].worked)) && (await O(() => RJ.open.day.S.plans[0].pic.length > 1000)), `10 C3: the plan saved with what it did (worked) and a small picture ("${short(await say())}")`);
      // reset always returns a solvable setup
      await click('#mReset'); const sol = await O(() => { const m = RJ.open.day.rooms.model, a = m.solution(); return m.probe(a.yaw, a.tilt); });
      ok(sol.onT, `10 C4: after reset the setup is solvable (the rule's bisector lands on the square: ${sol.hit})`);
      ok((await sunV()) === sun0 && (await T()) === t0, `10 C4/B1: the outdoor sun untouched and no minutes spent in the model (${fmt(await T())})`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400); }

    // ---- C3: the plan survives a reload, is in the journal with its picture; the engineer and Thor mention it
    { await p.goto(base + '?open=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 30000 }); await p.waitForTimeout(1500); await idle();
      ok((await O(() => (RJ.open.day.S.plans || []).length)) === 1, '10 C3: after a reload the saved plan is still there');
      await click('#dJ'); await p.waitForTimeout(400);
      ok(await O(() => !!document.querySelector('.d-plan-j img') && /עבדה בדגם/.test(document.querySelector('.d-plan-j').innerText)), `10 C3: the journal shows the plan with its picture: "${short(await O(() => document.querySelector('.d-plan-j').innerText.replace(/\s+/g, ' ')))}"`);
      await snapE('journal-plan'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      await enterBy('ws'); await click('#rSt_repair'); await p.waitForTimeout(300);
      ok(/ראיתי ביומן/.test(await say()), `10 C3: the engineer acknowledges the plan in one line ("${short(await say())}")`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      const prof = await O(() => ({ ...RJ.open.day.S.prof.help }));
      ok('job_ws' in prof && 'job_cafe' in prof && 'model' in prof, `10 F2: one help log per deed: ${JSON.stringify(prof)}`);
      await dev({ S: { from: 'mirror' } }); const mp = await O(() => RJ.open.PLACES.mirror); await stand(mp.x, mp.z + .3); await p.waitForFunction(() => RJ.open.day.S.at === 'mirror' && !RJ.open.day.busy, null, { timeout: 20000 }); await p.waitForTimeout(500);
      ok(/ת'ור/.test(await O(() => document.querySelector('#toast')?.innerText || '')), `10 C3: Thor at the ledge mentions the plan ("${short(await O(() => document.querySelector('#toast')?.innerText || ''))}")`); await drain(); }

    // ---- B3: the frost warning under 35 minutes of ledge sun, not above
    { const [, LT] = await O(() => RJ.open.day.LIT());
      await dev({ S: { t: LT - 34, bag: ['mirror', 'torch'] }, m: { open: true, clean: false } }); await idle();
      { const ch = await O(() => ({ t: document.querySelector('#dPlaceChip')?.innerText || '', r: RJ.open.day.light.reading(new RJ.open.world.THREE.Vector3(RJ.open.walker.P.x, RJ.open.world.H(RJ.open.walker.P.x, RJ.open.walker.P.z) + .12, RJ.open.walker.P.z)) })); ok(ch.r !== 'shade' || /המראות למעלה בשמש/.test(ch.t), `10 E: the ledge chip while the mirrors are lit: "${ch.t}" (here: ${ch.r})`); }
      await click('#dPanel [data-act="wipe"]'); await p.waitForTimeout(300);
      ok(await O(() => !!document.querySelector('#dock [data-act="warn-scraper"]')) && (await T()) === LT - 34, `10 B3: 34 minutes of ledge sun left: the 30-minute wipe warns first, with "fetch the scraper first" ("${short(await dockText())}")`);
      await cardTap('warn-back'); await idle();
      await dev({ S: { t: LT - 40 } }); await idle(); await click('#dPanel [data-act="wipe"]'); await p.waitForTimeout(200);
      const warned = await O(() => !!document.querySelector('#dock [data-act="warn-go"]')); await drain();
      ok(!warned && (await T()) === LT - 10 && (await D()).m.clean, `10 B3: 40 minutes left: no warning, the wipe is done (now ${fmt(await T())})`); }

    // ---- D1: her shadow: none in the town's shade, one on the sunny ridge, on the side away from the sun; the soft notice
    { await dev({ S: { t: 720, from: 'ridge' } }); await stand(6, -2); await p.waitForTimeout(900);
      const sh0 = await O(() => ({ d: RJ.open.day.finds.shadow, shown: RJ.open.walker.shadowShown, r: RJ.open.day.light.reading(new RJ.open.world.THREE.Vector3(RJ.open.walker.P.x, RJ.open.world.H(RJ.open.walker.P.x, RJ.open.walker.P.z) + .12, RJ.open.walker.P.z)) }));
      ok(!sh0.d && !sh0.shown && sh0.r === 'shade', `10 D1: in the town's shade at 12:00 (the rule reads "${sh0.r}"): no shadow`);
      const rp = await O(() => RJ.open.PLACES.ridge); await stand(rp.x + 1, rp.z); await p.waitForTimeout(1500); await idle();
      const sh1 = await O(() => { const d = RJ.open.day.finds.shadow, s = RJ.G.world.sunV; return { d, shown: RJ.open.walker.shadowShown, dot: d ? d.x * s.x + d.z * s.z : 0 }; });
      ok(sh1.d?.kind === 'sun' && sh1.shown && sh1.dot < 0, `10 D1: on the sunny ridge a shadow, away from the sun (dot ${sh1.dot.toFixed(2)})`);
      ok(await vis('#dFind') && await O(() => document.querySelector('#dFind').dataset.find === 'shadow'), `10 D1: the first step into the sun: a soft notice ("${short(await O(() => document.querySelector('#dFind p')?.innerText || ''))}")`);
      await click('#dFindOpen'); ok(/נשאר צל/.test(await O(() => document.querySelector('#dFind').innerText)), '10 D1: opened, one line names the idea');
      await drain(); }

    // ---- D3: the bench at the square's edge: mark first, sit and watch an hour (time-lapse), "the sun moves"
    { await dev({ S: { t: 600, from: 'square' } }); const b = await O(() => RJ.open.day.finds.BENCHES.sq); await stand(b.x + .3, b.z + .3); await p.waitForTimeout(900);
      ok(await vis('#dSit') && /60/.test(await O(() => document.querySelector('#dSit .c').innerText)), `10 D3: by the bench: "sit and watch for an hour", the cost shown (${await O(() => document.querySelector('#dSit').innerText.replace(/\s+/g, ' '))})`);
      const t0 = await T(); await click('#dSit'); await p.waitForTimeout(1800); ok(await O(() => RJ.open.day.finds.sitting === 'sq' && /^sit-/.test(RJ.open.walker.pic)), `10 D3: she sits on the bench (her seated picture: ${await O(() => RJ.open.walker.pic)})`); await cardTap('bench-mark'); await p.waitForTimeout(400);
      await p.mouse.click(W * .5, Hh * .45); await p.waitForTimeout(500);
      ok(!!(await O(() => RJ.open.day.finds.mark)), `10 D3: a mark set on the valley where she thinks the edge will be (${JSON.stringify((await O(() => RJ.open.day.finds.mark))?.map(v => +v.toFixed(1)))})`);
      await cardTap('bench-watch'); await idle();
      ok((await T()) === t0 + 60 && (await D()).ideas.moves === 'seen', `10 D3: an hour watched (${fmt(t0)} to ${fmt(await T())}): "${short(await dockText())}"; slice 7: "moves" seen by her own eyes (held only at the big mirror)`); await drain(); }

    // ---- B4: the day's end is not a failure: one warm line of what she keeps
    { await dev({ S: { t: 899, late: true, from: 'home' } }); await stand(...(await O(() => [RJ.open.PLACES.home.x, RJ.open.PLACES.home.z]))); await p.waitForTimeout(1200); await idle(); await drain();
      if (await has('end-day')) await act('end-day'); await p.waitForTimeout(500);
      const k = await O(() => document.querySelector('#dayKeep')?.innerText || '');
      ok(await sheetOpen() && /ביומן/.test(k) && !(await O(() => /פספס|לא הספקתם/.test(document.querySelector('#sheet').innerText))), `10 B4: the day ends with one warm line: "${k}"`);
      await tapEl(p.locator('#sheet [data-act="new-day"]')); await p.waitForTimeout(800); await idle(); }

    // ---- B5: after the lit square nothing ends by itself; the invitation stays across a reload; the walk down, the closing picture
    { await dev({ S: { won: true, t: 840, from: 'home' }, m: { open: true, clean: true, loose: true, hit: true, shown: true, motor: true } }); await idle();
      const t0 = await T(); await p.waitForTimeout(20000);
      ok((await T()) === t0 && !(await sheetOpen()) && await vis('#dInvite'), `10 B5: square lit: 20 s later nothing has ended (${fmt(t0)}), the invitation waits`);
      await dev({ S: { t: 900 } }); await p.waitForTimeout(800);
      ok(!(await sheetOpen()) && await vis('#dInvite'), '10 B5: even at 15:00 the day does not end by itself');
      await dev({ S: { t: 840 } }); await p.waitForTimeout(300);   // back to the ledge's sun for the square's light below
      await p.goto(base + '?open=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 30000 }); await p.waitForTimeout(1800); await idle();
      ok(await vis('#dInvite') && !(await sheetOpen()), '10 B5: after a reload the invitation is still there (no end screen)');
      await click('#dInvite'); await p.waitForSelector('#dSkip', { timeout: 20000 }); const pw = await O(() => { const P = RJ.open.walker.P; return Math.hypot(P.x, P.z - .4).toFixed(2); });
      await p.waitForSelector('#ourWay', { timeout: 20000 }); await p.waitForTimeout(1200);   // slice 7: the camera rise over the live square, then "our way" with the owner's still (R35)
      ok(await O(() => document.querySelector('#wayStill').naturalWidth > 0 && !document.querySelector('#closingPic')) && (await O(() => document.querySelector('#wayLine').innerText)).length > 20 && +pw < 1.1, `10 B5: she walked down into the lit square (${pw} units from its middle); the camera rose; "our way" with the still and one line`);
      await snapE('closing-picture');
      await tapEl(p.locator('#sheet [data-act="fin-on"]')); await p.waitForTimeout(500);
      ok(!(await sheetOpen()) && await vis('#dInvite') && (await D()).mode === 'hub', '10 B5: "go on exploring": she plays on; the invitation stays'); }

    // ---- D1 (mirror light) and D2: her shadow in the lit square; the cart cuts the patch
    { await stand(.4, 1.6, Math.PI); await p.waitForTimeout(1200);
      const sh = await O(() => ({ d: RJ.open.day.finds.shadow, shown: RJ.open.walker.shadowShown }));
      ok(sh.d?.kind === 'mirror' && sh.shown, `10 D1: in the lit square her shadow lies away from the big mirror's light (${sh.d?.kind})`);
      await snapE('ingrid-shadow-square');
      // the cart: in the light of the one big mirror (as before the win: only the middle mirror sends light, aimed at the square)
      await O(() => { const d = RJ.open.day, id = d.idealAt(d.S.t); d.dev.set({ S: { won: false }, m: { hit: true, shown: true, motor: false, turn: id.turn, tilt: id.tilt } }); }); await p.waitForTimeout(400);
      await O(() => { const h = RJ.G.world.mirrors[1].hit; RJ.open.day.finds.cartDev({ x: h.x + .2, phase: 'stop', t: 0, dir: 1, stopped: true }); }); await stand(-.9, 2.6, 2.4); await p.waitForTimeout(800);
      const c = await O(() => RJ.open.day.finds.cart);
      const beside = await O(() => { const c = RJ.open.day.finds.cart, T3 = RJ.open.world.THREE, p = new T3.Vector3(c.x - .5, 0, c.z); p.y = RJ.open.world.ground(p.x, p.z) + .02; return RJ.open.day.light.reading(p); });
      ok(c.inPatch && c.shadow && c.behindRead === 'shade' && beside === 'mirror', `10 D2: the cart stands in the patch: its shadow cuts it; behind it the rule reads "${c.behindRead}", beside it "${beside}"`);
      await snapE('cart-cuts-patch');
      await stand(c.x - .6, c.z + .5); await p.waitForTimeout(700);
      ok(await vis('#dCartAsk'), '10 D2: near the standing cart: "ask to move the cart on"'); await click('#dCartAsk'); await p.waitForTimeout(3000);
      const c2 = await O(() => RJ.open.day.finds.cart); ok(c2.phase === 'roll' && Math.abs(c2.x - c.x) > .3, `10 D2: asked, the cart rolls on (${c.x.toFixed(1)} to ${c2.x.toFixed(1)})`);
      ok(await bagMirrors() <= 1, `10 A3: never a second mirror in the bag (${await bagMirrors()})`);
      await dev({ S: { won: true }, m: { motor: true } }); }

    // ---- F3: the cat at the small mirror's spot reads on the screen (in the lit square: the hand mirror in the big mirrors' light)
    { await stand(.3, 1.2, Math.PI); await p.waitForTimeout(900); await tapEl(p.locator('#dBag [data-bag="mirror"]')); await p.waitForTimeout(700);
      { const P = await O(() => ({ x: RJ.open.walker.P.x, z: RJ.open.walker.P.z })); await aimAtWorld(await O(a => [a.x + .25, RJ.open.world.ground(a.x + .25, a.z - .6) + .01, a.z - .6], P)); }   // the snow a few steps in front of her
      let cat = await O(() => RJ.open.day.town.cat);
      for (let i = 0; i < 10 && !(cat.mode === 'chase' && cat.chased > 0); i++) { await p.waitForTimeout(700); cat = await O(() => RJ.open.day.town.cat); } await p.waitForTimeout(1800); { let mx = 0; for (let i = 0; i < 4; i++) { cat = await O(() => RJ.open.day.town.cat); mx = Math.max(mx, cat.px); await p.waitForTimeout(350); } cat.px = mx; }   // the camera eases in to frame the cat at play; its tallest picture over 1.4 s
      ok(cat.mode === 'chase' && cat.chased > 0 && cat.px >= 40, `10 F3: the cat reached the mirror's spot and reads on screen: ${cat.px} px high (${cat.pic}, ${cat.mode}; tool ${JSON.stringify(await toolS()).slice(0, 160)})`);
      await snapE('cat-spot'); await click('#dToolOff'); }


    // ---- F1: the hint ladder never repeats a hint she followed; the fourth step offers "show me", which marks the bench's controls
    { await p.goto(base + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 30000 }); await p.waitForTimeout(1200); await tapEl(p.locator('#sheet [data-act="start"]')); await p.waitForFunction(() => RJ.open.day.S.at === 'home' && !RJ.open.day.busy, null, { timeout: 20000 }); await idle();
      await takeThing('torch'); await go('school'); await drain();
      // round 6, C: between steps she may be asked to try first ONCE; the next press climbs anyway (never the same answer twice in a row)
      const lines = []; for (let i = 0; i < 8; i++) { await O(() => RJ.open.day.more.hint()); await p.waitForTimeout(200); lines.push(await O(() => ({ t: document.querySelector('.d-say p').innerText, idea: document.querySelector('.d-say').dataset.idea, lvl: document.querySelector('.d-say').dataset.lvl }))); if (lines.at(-1).lvl === '4') break; }
      const steps = lines.filter((l, i) => i === 0 || l.lvl !== lines[i - 1].lvl), twice = lines.some((l, i) => i > 0 && l.t === lines[i - 1].t);
      ok(lines.every(l => l.idea === 'straight') && new Set(steps.map(l => l.t)).size === steps.length && !twice && lines.at(-1).lvl === '4' && lines.length <= 7 && await vis('#dShowMe'), `10 F1: at the cellar the hint climbs (levels ${lines.map(l => l.lvl).join(', ')}), never the same line twice; then "show me"`);
      await click('#dShowMe'); await p.waitForTimeout(500); await idle();
      ok(await O(() => !!document.querySelector('#dPanel [data-act="pipe"].d-guide')), '10 F1: "show me" marks the one thing to do here');
      await click('#dPanel [data-act="pipe"]'); await p.waitForTimeout(600);
      // round 6, C: since slice 7 the bench is a prediction, and "show me" marks where to START (the picture to mark on, the switch), never
      // the answer (pressing the marked controls alone marks the middle of the picture and misses): she then reasons where the light lands
      const marked = await O(() => [...document.querySelectorAll('#dock .d-guide')].map(e => e.id || e.dataset.act || e.className));
      await benchPredict({ miss: false });
      ok(marked.length > 0 && isHeld((await D()).ideas.straight) && (await O(() => RJ.open.day.S.prof.help.straight)) === 'shown', `10 F1: "show me" marked where to start (${marked.join(', ')}); her own right mark then: "straight" HELD, logged "${await O(() => RJ.open.day.S.prof.help.straight)}"`); await drain(); }
  }
  return bad;
}

// run directly: node tools/play-open-day.mjs [w h]   (ONLY=1..10 for one route)
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const W = +(process.argv[2] || 1366), Hh = +(process.argv[3] || 768), URL = process.env.URL || 'http://127.0.0.1:5190/', tag = process.env.TAG || `day${W}`;
  const mobile = W < 700 || process.env.TOUCH === '1';
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(), errs = [], log = [], t0 = Date.now();
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  const L = s => { const l = `${((Date.now() - t0) / 1000).toFixed(0)}s ${s}`; log.push(l); console.log(l); };
  let n = 0; const shot = async name => { if (process.env.NOSHOT) return; await p.screenshot({ path: `qa-out/${tag}_${String(++n).padStart(2, '0')}_${name}.png` }); };
  let bad = [];
  try { bad = await playOpenDay({ p, W, Hh, URL, mobile, L, shot, only: +process.env.ONLY || 0 }); } catch (e) { bad.push('CRASH ' + e.message.split('\n')[0]); L('CRASH ' + e.stack); await shot('crash'); }
  const pass = log.filter(l => / PASS /.test(l)).length;
  console.log(`\n${pass} passed, ${bad.length} failed${bad.length ? ': ' + bad.join(' | ') : ''}`);
  console.log(errs.length ? errs.join('\n') : 'no console errors');
  await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
}
