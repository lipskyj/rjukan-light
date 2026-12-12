// Round 5, slice 7 (round 6, C: radar name tags each count as a panel; a talk card and the torch bench are measured too): the screen check. Plays the open valley headless and muted through its main states and reports, per state:
// any two visible panels that overlap, any button or slider outside the viewport (or cut by a box that does not scroll), any text
// under 14 px, and whether Ingrid's figure (her on-screen box) is covered by a panel. On the aiming view it also checks that the
// card leaves the three mirrors and the town's target clear.
//   URL=http://127.0.0.1:5233/ node tools/screen-check.mjs [w h] [shotDir]      (default 1366 768; exit code 1 when anything fails)
//   SIZES=1366x768,1920x1080 runs several sizes in one go. Screenshots (CSS px) into shotDir when given.
import { chromium } from 'playwright';
import fs from 'fs';

const URL = process.env.URL || 'http://127.0.0.1:5233/';
const sizes = process.env.SIZES ? process.env.SIZES.split(',').map(s => s.split('x').map(Number)) : [[+(process.argv[2] || 1366), +(process.argv[3] || 768)]];
const shotDir = process.argv[4] || process.env.SHOTS || '';
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

// what counts as a panel (selector → name). Several matches of one selector are numbered.
const PANELS = [['.o-where', 'place name'], ['#oMute', 'sound'], ['#oClock', 'day panel'], ['#oRadar', 'radar'], ['.o-rn.on', 'radar tag'], ['#dPanel', 'place card'],
  ['#dock .bub', 'card'], ['#dTool', 'tool card'], ['#dFind', 'find notice'], ['.d-say', 'line'], ['.d-keep', 'keep bar'], ['#oHint', 'how-to'], ['#toast', 'notice'],
  ['.d-near', 'near prompt'], ['.d-move', 'how to move'], ['#open [role=status]:not(.o-where):not(#oClock *)', 'status line'], ['#fiction', 'fiction line'], ['.o-lane', null]];

async function measure(p, extra = {}) {
  return p.evaluate(({ PANELS, extra }) => {
    const vis = e => { if (!e) return false; for (let x = e; x && x !== document; x = x.parentElement) { if (x.hidden) return false; const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return false; } const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
    // FORCE_TAG=1 (a self-test of the check): one radar name tag is put on the day strip just before measuring; the check must fail
    if (extra.force) { const tg = document.querySelector('.o-rn.on'), c = document.querySelector('#oClock'); if (tg && c) { const lr = tg.parentElement.getBoundingClientRect(), cr = c.getBoundingClientRect(); tg.style.transform = 'translate(' + (cr.right - 60 - lr.left) + 'px, ' + (cr.top + 10 - lr.top) + 'px)'; } }
    const sheet = vis(document.querySelector('#sheet'));
    const panels = [];
    for (const [sel, name] of PANELS) { if (!name) continue; [...document.querySelectorAll(sel)].filter(vis).forEach((e, i, a) => { const r = e.getBoundingClientRect(); panels.push({ name: a.length > 1 ? `${name} ${i + 1}` : name, e, r: { l: r.left, t: r.top, r: r.right, b: r.bottom } }); }); }
    const inter = (a, b, m = 1) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > m && Math.min(a.b, b.b) - Math.max(a.t, b.t) > m;
    const overlaps = [];
    for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) {
      const A = panels[i], B = panels[j]; if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
      // round 6, C: each radar name tag is a panel of its own: it may sit on the round map, never on another tag, the strip or any panel
      if ((A.name === 'radar' && B.name.startsWith('radar tag')) || (B.name === 'radar' && A.name.startsWith('radar tag'))) continue;
      if (inter(A.r, B.r)) overlaps.push(`${A.name} x ${B.name}`);
    }
    // buttons and sliders: outside the screen, or cut by a box that does not scroll
    const out = [], scroll = [];
    for (const e of document.querySelectorAll('#open button, #open input, #open [role=button], #dock button, #dock input, #sheet button, #toast button')) {
      if (!vis(e)) continue; const r = e.getBoundingClientRect(), lab = (e.id ? '#' + e.id : '') + ' ' + (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
      if (r.left < -.5 || r.top < -.5 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5) { out.push(lab); continue; }
      for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (!/(auto|scroll|hidden|clip)/.test(cs.overflowY + cs.overflowX)) continue; const q = x.getBoundingClientRect(); if (r.top < q.top - 1 || r.bottom > q.bottom + 1 || r.left < q.left - 1 || r.right > q.right + 1) { (/(auto|scroll)/.test(cs.overflowY) ? scroll : out).push(lab + (/(auto|scroll)/.test(cs.overflowY) ? ' (scroll)' : ' (cut)')); break; } }
    }
    // text under 14 px (own text only, visible elements)
    const small = new Map();
    for (const root of ['#open', '#dock', '#sheet', '#toast', '#fiction']) { const R = document.querySelector(root); if (!R || !vis(R)) continue;
      for (const e of [R, ...R.querySelectorAll('*')]) { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; if (!vis(e)) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 13.95) { const k = (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) + ' ' + fs + 'px'; small.set(k, (e.textContent || '').trim().slice(0, 24)); } } }
    // Ingrid's box on the screen (her figure: the walker's picture mesh)
    const O = window.RJ.open, W = window.RJ.G.world, T = O.world.THREE; let her = null, herNote = '';
    if (O.walker.st.hold) herNote = 'scene camera (she is not the subject)';
    else { let fig = null; O.walker.root.traverse(o => { if (o.isMesh && o.material?.userData?.name && !fig) fig = o; });
      if (fig) { W.camera.updateMatrixWorld(); fig.updateWorldMatrix(true, false); const bx = new T.Box3().setFromObject(fig), v = new T.Vector3(); let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
        for (let i = 0; i < 8; i++) { v.set(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).project(W.camera); const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
        her = { l, t, r, b }; } }
    const herCovered = her && !extra.notHer ? panels.filter(P => P.name !== 'fiction line' && inter(P.r, her, 0)).map(P => P.name) : [];
    // the aiming view: the card must leave the three mirrors and the town target clear
    let aimCovered = null;
    if (document.querySelector('#dock #yaw') && vis(document.querySelector('#dock #yaw'))) {
      const pts = W.mirrors.map((M, i) => ['mirror ' + (i + 1), M.pos.clone()]).concat([['town target', new T.Vector3(0, O.world.H(0, 0), 0)]]);
      aimCovered = [];
      for (const [nm, q] of pts) { const s = W.toScreen(q); if (s.behind || s.x < 0 || s.y < 0 || s.x > innerWidth || s.y > innerHeight) { aimCovered.push(nm + ' off screen'); continue; }
        const box = { l: s.x - 14, t: s.y - 14, r: s.x + 14, b: s.y + 14 }; for (const P of panels) if (inter(P.r, box, 0)) aimCovered.push(`${nm} under ${P.name}`); }
    }
    return { sheet, panels: panels.map(P => P.name), overlaps, out, scroll, small: [...small.entries()].map(([k, v]) => `${k} "${v}"`), her: her && Object.fromEntries(Object.entries(her).map(([k, v]) => [k, Math.round(v)])), herNote, herCovered, aimCovered, ...extra };
  }, { PANELS, extra });
}

const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const all = {};
for (const [W, Hh] of sizes) {
  const p = await (await b.newContext({ viewport: { width: W, height: Hh } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  const O = (f, a) => p.evaluate(f, a), wait = ms => p.waitForTimeout(ms);
  const idle = () => p.waitForFunction(() => !RJ.open.day.busy && !document.querySelector('.d-busy'), null, { timeout: 20000 }).catch(() => {}).then(() => wait(350));
  const res = {}; all[`${W}x${Hh}`] = res;
  const snap = async n => { if (shotDir) await p.screenshot({ path: `${shotDir}/${W}x${Hh}-${n}.png` }); };
  const check = async (n, extra) => { const m = await measure(p, extra); res[n] = m; await snap(n);
    const bad = [...m.overlaps.map(s => 'overlap ' + s), ...m.out.map(s => 'off-screen/cut ' + s), ...m.small.map(s => 'small text ' + s), ...m.herCovered.map(s => 'Ingrid under ' + s), ...(m.aimCovered || []).map(s => 'aim: ' + s)];
    fails += bad.length; console.log(`${W}x${Hh} ${n.padEnd(14)} ${bad.length ? 'FAIL ' + bad.join(' | ') : 'clean'}${m.her ? `  (Ingrid ${m.her.l},${m.her.t}-${m.her.r},${m.her.b})` : m.herNote ? `  (${m.herNote})` : ''}${m.scroll.length ? `  [scroll: ${m.scroll.length}]` : ''}`); return m; };
  const dev = o => O(o => RJ.open.day.dev.set(o), o);
  const stand = async (id, dx = 0, dz = 0, ms = 2200) => { await O(([id, dx, dz]) => { const P = RJ.open.PLACES[id]; RJ.open.walker.teleport(P.x + dx, P.z + dz); }, [id, dx, dz]); await wait(ms); await idle(); };
  const closeCards = async () => { for (let i = 0; i < 8; i++) { const open = await O(() => { const d = document.querySelector('#dock'); return d && !d.hidden; }); if (!open) return; const l = p.locator('#dock .btn.primary, #dock [data-act="next"], #dock button').first(); await l.click({ timeout: 3000 }).catch(() => {}); await wait(400); await idle(); } };

  await p.goto(URL + '?open=1&fresh=1&intro=0'); await p.waitForFunction(() => window.RJ?.open?.day, null, { timeout: 60000 }); await wait(1500);
  await p.locator('#sheet [data-act="start"]').click(); await p.waitForFunction(() => RJ.open.day.S.at === 'home' && !RJ.open.day.busy, null, { timeout: 20000 }).catch(() => {}); await idle(); await wait(600);
  await check('start', process.env.FORCE_TAG ? { force: 1 } : undefined); if (process.env.FORCE_TAG) { console.log('self-test done'); process.exit(fails ? 0 : 1); }
  // walking to the square (by herself, as a radar tap does), measured twice on the way
  await O(() => RJ.open.goPlace('square')); await wait(1200); await check('walking'); await wait(1300); await check('walking-2');
  await p.waitForFunction(() => RJ.open.day.S.at === 'square', null, { timeout: 40000 }).catch(() => {}); await idle(); await closeCards();
  await check('square');
  // at Grandfather's bench (town.js: he stands at -4.72, -6.02), a step in front of him
  await O(() => { const w = RJ.open.walker; w.teleport(-4.6, -4.9); w.st.heading = w.st.yaw = Math.PI; }); await wait(2200); await idle(); await closeCards(); await check('at-grandpa');
  // round 6, C: his talk card open (the strip and the radar names step aside)
  await O(() => { const w = RJ.open.walker; w.teleport(-4.72, -5.62); w.st.heading = w.st.yaw = Math.atan2(0, -.4); }); await wait(1200); await idle();
  { const n = p.locator('#dNear'); if (await n.count() && await n.isVisible().catch(() => false)) { await n.click().catch(() => {}); await wait(900); await check('talk'); await closeCards(); } else console.log('  (no talk prompt by Grandfather: skipped talk)'); }
  // the free tool in her hand, with a find notice and a notice up at the same time (the lane)
  await dev({ S: { bag: ['mirror', 'torch'] } }); await wait(300);
  await p.keyboard.press('1').catch(() => {}); await wait(700);
  await O(() => { const n = document.querySelector('#dFind'); if (n && n.hidden) { n.innerHTML = '<p>החתול ראה את כתם האור ורץ אחריו.</p>'; n.hidden = false; n.style.opacity = 1; n.style.visibility = 'visible'; } const t = document.querySelector('#toast'); t.textContent = 'החתול רודף אחרי האור.'; t.hidden = false; });
  await wait(400); await check('tool+notices');
  await O(() => { document.querySelector('#dFind').hidden = true; document.querySelector('#toast').hidden = true; }); await p.keyboard.press('Escape').catch(() => {}); await wait(400);
  await stand('ridge'); await closeCards(); await check('ridge');
  // round 6, C: the cellar's torch bench (its finish button must be on screen at 1366x768)
  await stand('school'); await closeCards(); { const pp = p.locator('#dPanel [data-act="pipe"]'); if (await pp.count()) { await O(() => document.querySelector('#dPanel.o-fold .d-ph h2')?.click()); await pp.first().click().catch(() => {}); await wait(900); await check('bench', { notHer: 1 });   /* the bench card is the experiment: she is not the subject */ await p.locator('#dock [data-act="bench-done"]').click().catch(() => {}); await wait(500); await closeCards(); } }
  await stand('vemork'); await closeCards(); await check('power-station');
  await stand('cable'); await closeCards(); await check('cable-top');
  await dev({ S: { t: 690 }, m: { open: true, clean: true, loose: false, frost: false } }); await O(() => { RJ.open.day.S.x.edge = { x: 0, z: -74, t: 690 }; });   /* round 6, C: the edge already met (else it stops her on arriving) */ await stand('mirror'); await closeCards(); await check('mirror-ledge');
  // the aiming card, then "bet first"
  await O(() => document.querySelector('#dPanel.o-fold .d-ph h2')?.click()); await wait(300);
  { const a = p.locator('#dPanel button[data-act="aim"]'); if (await a.count()) { await a.first().click(); await wait(600); for (let i = 0; i < 6 && !(await O(() => !!document.querySelector('#dock #yaw'))); i++) { await p.locator('#dock .btn.primary').first().click().catch(() => {}); await wait(500); } await wait(1700); await check('aim');
      const bt = p.locator('#dock [data-act="bet"]'); if (await bt.count()) { await bt.first().click(); await wait(900); await check('guess'); } else console.log('  (no "bet first" button on the aiming card)');
      const back = p.locator('#dock [data-act="aim-back"], #dock [data-act="back"]'); if (await back.count()) { await back.first().click().catch(() => {}); await wait(800); } }
    else console.log('  (no aim action on the ledge: skipped aim and guess)'); }
  await closeCards();
  // after the win: the square lit by the three mirrors, the invitation on the panel
  await dev({ S: { won: true, t: 740 } }); await stand('square', 0, 2.2, 2600); await closeCards(); await check('square-lit');
  await stand('home', 0, 0, 2200); await closeCards(); await check('after-win');
  if (errs.length) console.log('  page errors: ' + errs.slice(0, 5).join(' / '));
  await p.close();
}
await b.close();
if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify(all, null, 1));
console.log(fails ? `${fails} problems` : 'screen check: clean');
process.exitCode = fails ? 1 : 0;
