// Round 5, slice 7 (docs/open-world-plan.md, "Round 5, slice 7: screen and look"): the screen at 1366x768 and any screen under
// about 820 px high. Works only on the DOM the other modules build (by class and id, never by child order or count), so buttons
// may come and go inside the panels:
//  1. the day panel becomes a one-line strip (day, hour, sun bar, shade/sun chip, bag, journal, any help button); the rest opens
//     upward on a click of the strip or its chevron and closes again when she walks;
//  2. the notices (the tool card, the keep-in-the-light bar, a villager's line, a find, the how-to card, the toast) share one lane
//     under the place name, stacked, never on the place card, the strip or the radar;
//  3. the place card slides to the other side (or folds to its title) when it would cover Ingrid, a villager or a thing she stands by.
// The aiming card's place and the strip's look are CSS (open.css, same section).
import gsap from 'gsap';
import { RM } from '../ui.js';
import { U } from '../content.js';

const SHORT = matchMedia('(min-width: 861px) and (max-height: 820px)');
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const KNOWN = ['d-top', 'd-bar', 'd-bag', 'o-more', 'd-rule8'];   // round 8, E: d-rule8 = the rules' badges (absolute, on the strip's edge)                 // the strip's own row; every other child of the day panel opens upward
const LANE = ['.d-tool', '.d-move', '.d-keep', '.d-say', '.d-find', '.o-hint'];  // notices that go into the lane (and #toast)

let tries = 0;
(function boot() {
  const open = document.getElementById('open'), clock = document.getElementById('oClock');
  if (!open || !clock || !window.RJ?.open?.walker || !clock.querySelector('.d-top')) { if (++tries < 900) setTimeout(boot, 300); return; }
  strip(clock); lane(open); placeCard(); motion(open, clock); rules(clock);
  // round 8, E: the notebook's sketches are decoded early, so the journal's first opening does not stall
  setTimeout(() => { for (const k of ['straight', 'blocks', 'reflect', 'moves', 'returns'].map(i => 'idea-' + i).concat(['home', 'square', 'school', 'vemork', 'cable', 'mirror', 'ridge', 'ws', 'cafe', 'bench'].map(i => 'place-' + i))) {
    const p = `img/open/journal/${k}.webp`, im = new Image(); im.src = window.RJ_ASSET ? window.RJ_ASSET(p) : p; im.decode?.().catch(() => {}); } }, 5000);
  // round 8, E: a first start keeps the screen clear from the first frame (the camera's way down to the town included): the HUD waits
  // for Thor's opening (day.js intro) and comes in when she starts
  if (window.RJ.open.day && !window.RJ.open.day.S.started && document.getElementById('sheet')?.hidden) {
    document.body.classList.add('d-opening');
    const t0 = performance.now(), un = () => { if (window.RJ.open.day.S.started || performance.now() - t0 > 15000) { if (document.getElementById('sheet')?.hidden) document.body.classList.remove('d-opening'); return; } setTimeout(un, 300); }; un();
  }
})();

// ---------------------------------------------------------------- 1. the strip
function strip(clock) {
  clock.classList.add('o-strip');
  const more = document.createElement('button'); more.type = 'button'; more.className = 'btn icon o-more'; more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-label', 'עוד על היום'); more.innerHTML = CHEV;   // "more about the day"
  const set = on => { clock.classList.toggle('o-open', on); more.setAttribute('aria-expanded', String(on)); };
  more.onclick = e => { e.stopPropagation(); set(!clock.classList.contains('o-open')); more.blur(); };
  // a click on the strip itself (not on one of its buttons) opens it too
  clock.addEventListener('click', e => { if (!clock.classList.contains('o-on') || clock.classList.contains('o-open')) return; if (e.target.closest('button, input, a, [role=button], .d-sug')) return; set(true); });
  const sort = () => {
    if (!clock.contains(more)) clock.append(more);
    for (const c of clock.children) { const known = KNOWN.some(k => c.classList.contains(k)), help = /help|עזרה/i.test(c.id + ' ' + c.className);
      c.classList.toggle('o-x', !known && !help && c.id !== 'dInvite'); c.classList.toggle('o-keep', help); }
  };
  sort(); new MutationObserver(sort).observe(clock, { childList: true });
  // she walks: it closes again
  setInterval(() => { if (clock.classList.contains('o-open') && window.RJ?.open?.walker?.st.walking) set(false); }, 200);
  // the strip is on for a screen under 820 px high, and on any computer screen where the full panel would cover her (it stays on
  // until the window changes size): she is never under it
  let cover = false; const desk = matchMedia('(min-width: 861px)');
  const on = () => clock.classList.toggle('o-on', desk.matches && (SHORT.matches || cover));
  addEventListener('resize', () => { cover = false; set(false); on(); }); on();
  setInterval(() => { if (cover || !desk.matches || SHORT.matches || clock.classList.contains('o-on')) return; const q = herRect(); if (!q) return;
    const r = clock.getBoundingClientRect(); if (!clock.hidden && r.width && q.b > r.top - 6 && q.t < r.bottom && q.r > r.left && q.l < r.right) { cover = true; on(); } }, 300);
}

// Ingrid's box on the screen (null while a scene holds the camera)
function herRect() {
  const O = window.RJ?.open, W = window.RJ?.G?.world, T = O?.world?.THREE; if (!O || !W || !T || O.walker.st.hold) return null;
  let fig = null; O.walker.root.traverse(o => { if (!fig && o.isMesh && o.material?.userData?.name) fig = o; }); if (!fig) return null;
  const bx = new T.Box3().setFromObject(fig), v = new T.Vector3(); let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).project(W.camera); const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  return { l, t, r, b };
}

// ---------------------------------------------------------------- 2. one lane for the notices
function lane(open) {
  const L = document.createElement('div'); L.className = 'o-lane'; L.setAttribute('aria-hidden', 'false'); open.append(L);
  const take = el => { if (el.parentElement === L) return; L.append(el); };
  const sweep = () => { for (const s of LANE) for (const el of open.querySelectorAll(':scope > ' + s)) take(el); };
  sweep(); new MutationObserver(sweep).observe(open, { childList: true });
  const t = document.getElementById('toast'); if (t) { gsap.set(t, { xPercent: 0, x: 0 }); take(t); }
  queue(L);
}

// ---------------------------------------------------------------- 2b. round 6, round C (2026-11-29, design audit 7, 8, 24): the lane
// is a column on one side of the screen (left by default: the place card is on the right), never over Ingrid (she is in the middle)
// and never over the spot of the tool in her hand (it changes side when the spot comes under it). It holds the tool card and ONE
// notice at a time: the newest; the others wait (hidden) and come back while they are still alive. The how-to line is always last
// and never shows while a card, a sheet, a room or a camera move is on. The lane stops above whatever lies below it (the strip, a card,
// the near prompt, the radar and its names); a notice that does not fit there waits.
const HOWTO = el => el.matches('.d-move, .o-hint');
function queue(L) {
  const since = new WeakMap(); let side = 'left', flipT = 0;
  let seenIn = new Set();
  const alive = el => !el.hidden && el.style.visibility !== 'hidden' && !(el.style.opacity !== '' && +el.style.opacity < .05) && el.textContent.trim() !== '';
  const shown = el => { if (!el || el.hidden) return null; for (let x = el; x && x !== document.body; x = x.parentElement) { if (x.hidden) return null; const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return null; } const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
  const desk = matchMedia('(min-width: 861px)');
  setInterval(() => {
    const kids = [...L.children]; if (!desk.matches) { for (const e of kids) e.classList.remove('o-wait'); L.classList.remove('o-right'); L.style.top = L.style.maxHeight = ''; return; }
    const O = window.RJ?.open, W = window.RJ?.G?.world, now = performance.now();
    const dock = document.getElementById('dock'), sheet = document.getElementById('sheet'), pn = document.getElementById('dPanel');
    const aiming = !!document.querySelector('#dock #yaw');
    const screenBusy = (dock && !dock.hidden && !aiming) || (sheet && !sheet.hidden) || document.body.classList.contains('d-room-open') || !!O?.walker?.st.hold;
    const tool = kids.find(e => e.classList.contains('d-tool') && alive(e));
    for (const e of kids) { if (e === tool) continue; if (alive(e)) { if (!since.has(e)) since.set(e, now); } else since.delete(e); }
    // which side: away from the place card when it slid to the left; away from the held tool's spot; the aiming card keeps it right
    const pr = shown(pn), pnLeft = !!pr && pr.left < innerWidth / 2;
    let want = aiming || pnLeft ? 'right' : 'left';
    const held = O?.day?.tools?.held, hp = held && O.day.tools.state?.hit?.p;
    if (hp && W?.toScreen && !aiming) { const s = W.toScreen(hp); if (!s.behind) { const lr = L.getBoundingClientRect(), inLane = s.x > lr.left - 40 && s.x < lr.right + 40 && s.y > lr.top - 40 && s.y < Math.max(lr.bottom, lr.top + 120) + 40;
      const other = side === 'left' ? 'right' : 'left', otherBlocked = !!pr && pr.height > 140 && ((other === 'left') === pnLeft);
      if (inLane && !otherBlocked) want = other; else if (!inLane) want = side; } }
    if (want !== side && now - flipT > 900) { side = want; flipT = now; }
    L.classList.toggle('o-right', side === 'right');
    // the band the lane may use: from under the top bar (and under the place card when it is on the same side) to above what lies below
    const lx0 = side === 'left' ? 16 : innerWidth - 16 - L.offsetWidth, lx1 = lx0 + L.offsetWidth;
    let top = 80; if (pr && ((side === 'left') === pnLeft) && !aiming) top = Math.max(top, pr.bottom + 8);
    let bottom = innerHeight - 12;
    const below = [document.getElementById('oClock'), dock && !dock.hidden && !aiming ? dock.querySelector('.bub') : null, dock && !dock.hidden && !aiming ? dock.querySelector('.av') : null, ...document.querySelectorAll('.d-near'), document.getElementById('oRadar'), ...document.querySelectorAll('.o-rn.on')];
    for (const e of below) { const r = shown(e); if (!r || r.right < lx0 || r.left > lx1 || r.bottom < top) continue; bottom = Math.min(bottom, r.top - 8); }
    const maxH = Math.max(0, bottom - top); L.style.top = top + 'px'; L.style.maxHeight = maxH + 'px';
    // what shows: the tool card, then the newest notice that fits (the how-to last, and never while something else holds the screen)
    let room = maxH - (tool ? tool.offsetHeight + 8 : 0);
    const notes = kids.filter(e => e !== tool && since.has(e) && !(HOWTO(e) && screenBusy)).sort((a, b) => (HOWTO(a) - HOWTO(b)) || since.get(b) - since.get(a));
    const show = new Set(tool ? [tool] : []);
    for (const e of notes) { const was = e.classList.contains('o-wait'); e.classList.remove('o-wait'); const hh = e.offsetHeight; if (was) e.classList.add('o-wait'); if (hh <= room) { show.add(e); break; } }
    for (const e of kids) e.classList.toggle('o-wait', !show.has(e) && since.has(e) || (e === tool ? false : !show.has(e) && HOWTO(e)));
    // round 8, E (design audit 38): a notice that comes into view slides in from its side of the screen (CSS, open.css; none with reduced motion)
    for (const e of show) if (!seenIn.has(e) && alive(e)) { e.classList.remove('r8-in'); void e.offsetWidth; e.classList.add('r8-in'); setTimeout(() => e.classList.remove('r8-in'), 400); }
    seenIn = new Set([...show].filter(alive));
  }, 150);
}

// ---------------------------------------------------------------- 3. the place card keeps clear of who and what she stands by
function placeCard() {
  const O = window.RJ.open, W = window.RJ.G?.world, T = O.world?.THREE; if (!W || !T) return;
  const box = new T.Box3(), v = new T.Vector3();
  let near = [], scanT = 0, want = '', same = 0, fullH = 0, keep = null;
  const S = () => O.day?.S || O.S || {};
  // folded: a click on its title opens it again (and keeps it open while she stays)
  document.addEventListener('click', e => { const pn = document.getElementById('dPanel'); if (!pn?.classList.contains('o-fold') || !e.target.closest('#dPanel .d-ph')) return; e.stopPropagation(); e.preventDefault(); keep = { at: S().at, x: O.walker.P.x, z: O.walker.P.z }; pn.classList.remove('o-fold'); want = ''; }, true);
  // cut-out props (pictures with see-through edges: the cat, the cart, the sled, the glove...) gathered once in a while
  function scan() {
    const P = O.walker.P; near = [];
    W.scene.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.material || Array.isArray(o.material) || !(o.material.alphaTest > 0)) return;
      o.getWorldPosition(v); if (Math.hypot(v.x - P.x, v.z - P.z) > 4) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.getWorldScale(new T.Vector3()); if (o.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) > 1.4) return;
      near.push(o);
    });
  }
  function rectOf(o) {
    box.setFromObject(o); if (box.isEmpty()) return null; let l = 1e9, t = 1e9, r = -1e9, b = -1e9, front = 0;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(W.camera); if (v.z < 1) front++;
      const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    if (front < 8 || r < 0 || b < 0 || l > innerWidth || t > innerHeight) return null; return { l, t, r, b };
  }
  const hit = (a, q) => a.l < q.r + 8 && q.l - 8 < a.r && a.t < q.b + 8 && q.t - 8 < a.b;
  setInterval(() => {
    const pn = document.getElementById('dPanel'); if (!pn) return;
    if (pn.hidden || O.walker.st.hold) { pn.classList.remove('o-side', 'o-fold'); want = ''; return; }
    const now = performance.now(); if (now - scanT > 3000) { scanT = now; scan(); }
    // she walked off, or to another place: her "open it anyway" ends
    if (keep && (S().at !== keep.at || Math.hypot(O.walker.P.x - keep.x, O.walker.P.z - keep.z) > 1.5)) keep = null;
    const P = O.walker.P, things = [];                                              // [object, 1 = a person (never covered), 0 = a thing]
    let fig = null; O.walker.root.traverse(o => { if (!fig && o.isMesh && o.material?.userData?.name) fig = o; }); if (fig) things.push([fig, 1]);
    for (const k in O.day?.people?.all || {}) { const m = O.day.people.all[k].mesh; if (m.visible && Math.hypot(m.position.x - P.x, m.position.z - P.z) < 5) things.push([m, 1]); }
    for (const M of W.mirrors || []) if (M.g.visible && Math.hypot(M.pos.x - P.x, M.pos.z - P.z) < 9) things.push([M.pivot, 0]);
    if (W.r7dStation && Math.hypot(W.r7dStation.position.x - P.x, W.r7dStation.position.z - P.z) < 9) things.push([W.r7dStation, 0]);
    for (const o of near) if (o.visible) things.push([o, 0]);
    const rects = things.map(([o, who]) => { const q = rectOf(o); if (q) q.who = who; return q; }).filter(Boolean);
    // where the card stands by default (its own side), and the same box on the other side
    if (!pn.classList.contains('o-fold')) fullH = pn.offsetHeight;                     // offset* leave out the slide (a CSS translate)
    const l0 = pn.offsetLeft, w = pn.offsetWidth, t0 = pn.offsetTop;
    const A = { l: l0, r: l0 + w, t: t0, b: t0 + fullH }, B = { l: innerWidth - l0 - w, r: innerWidth - l0, t: t0, b: t0 + fullH };
    // what the card would hide on each side: a person counts far more than a thing; it folds to its title only when a person is hidden
    // on both sides (a click on the title opens it again until she moves on)
    const cost = R => rects.reduce((c, q) => c + (hit(R, q) ? (q.who ? 1e6 : 1) * (Math.min(R.r, q.r) - Math.max(R.l, q.l) + 16) * (Math.min(R.b, q.b) - Math.max(R.t, q.t) + 16) : 0), 0);
    const cA = cost(A), cB = cost(B);
    // round 6, C: with a tool in her hand the card folds to its title (one panel at a time; the lane holds the tool card), until a
    // click on its title opens it again
    const pick = O.day?.tools?.held && !keep ? 'fold' : !cA ? '' : cB < cA * .8 ? (cB >= 1e6 && !keep ? 'fold' : 'side') : cA >= 1e6 && !keep ? 'fold' : '';
    if (pick === want) same++; else { want = pick; same = 0; }
    if (same >= 1) {                                                                // the same answer twice in a row: no flicker at a border
      pn.classList.toggle('o-side', want === 'side'); pn.classList.toggle('o-fold', want === 'fold'); }
  }, 350);
}

// ---------------------------------------------------------------- 4. round 8, E (design audit 38): panel motion. One idea per movement,
// entrances about 200 ms, exits quicker; all off under reduced motion; nothing waits on it (the buttons work from the first frame).
// GSAP's inline styles are cleared at the end of every tween (round 6Y: an inline "translate: none" beat the press rule).
const CLR = 'transform,translate,rotate,scale,opacity,visibility';
function motion(open, clock) {
  if (RM) return;
  const dock = document.getElementById('dock'), sheet = document.getElementById('sheet');
  // a talk card rises and fades in from the speaker's side; the portrait comes up with it
  let snapDock = null, snapT = 0;
  const snap = () => { cancelAnimationFrame(snapT); snapT = requestAnimationFrame(() => { if (dock.hidden || !dock.querySelector('.bub')) return; snapDock = ghostOf(dock); }); };
  new MutationObserver(recs => {
    if (dock.hidden) { if (snapDock && recs.some(r => r.type === 'attributes')) out(snapDock, .14, { y: 10 }); snapDock = null; return; }
    const bub = dock.querySelector('.bub'); if (!bub) return;
    if (!bub.dataset.r8in) {
      bub.dataset.r8in = '1'; const av = dock.querySelector('.av'), avOn = !!av && !dock.classList.contains('no-av') && av.offsetWidth > 0;
      const side = avOn ? (av.getBoundingClientRect().left > bub.getBoundingClientRect().left ? 1 : -1) : 0;
      gsap.killTweensOf([bub, av].filter(Boolean)); gsap.set([bub, av].filter(Boolean), { clearProps: CLR });
      gsap.fromTo(bub, { x: side * 26, y: side ? 8 : 16, autoAlpha: 0 }, { x: 0, y: 0, autoAlpha: 1, duration: .22, ease: 'power2.out', clearProps: CLR, onComplete: snap });
      if (avOn) gsap.fromTo(av, { y: 22, scale: .9, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: .26, ease: 'back.out(1.7)', clearProps: CLR });
    }
    snap();
  }).observe(dock, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  // a sheet that closes fades down quickly (the journal closes like a book: towards its spine)
  let snapSheet = null, sheetT = 0;
  const snapS = () => { clearTimeout(sheetT); sheetT = setTimeout(() => { const b = sheet.querySelector('.box'); if (sheet.hidden || !b || sheet.classList.contains('d-opening')) { snapSheet = null; return; } snapSheet = ghostOf(b, true); }, 450); };
  new MutationObserver(() => {
    if (sheet.hidden) { clearTimeout(sheetT); if (snapSheet) { const book = snapSheet.classList.contains('d-nb-box'); out(snapSheet, book ? .2 : .16, book ? { scaleX: .15, transformOrigin: '100% 50%' } : { y: 14, scale: .98 }); } snapSheet = null; return; }
    snapS(); }).observe(sheet, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  // the day strip slides up when it comes back (after Thor's opening, after the ending's camera rise); the rest of the HUD fades in
  const away = () => document.body.classList.contains('d-opening') || document.body.classList.contains('d-ending');
  let was = away();
  new MutationObserver(() => { const now = away(); if (was && !now) {
      gsap.fromTo(clock, { y: 48, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .45, ease: 'power3.out', clearProps: CLR });
      gsap.fromTo([...open.querySelectorAll(':scope > .o-radar, :scope > .o-top')], { autoAlpha: 0 }, { autoAlpha: 1, duration: .4, stagger: .06, delay: .1, clearProps: CLR }); }
    was = now; }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // the strip's upper rows open upward
  let stripOpen = false;
  new MutationObserver(() => { const on = clock.classList.contains('o-open'); if (on === stripOpen) return; stripOpen = on; const xs = [...clock.querySelectorAll(':scope > .o-x')].filter(e => !e.hidden);
    if (on && xs.length) gsap.fromTo(xs, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .2, stagger: .03, ease: 'power2.out', clearProps: CLR }); }).observe(clock, { attributes: true, attributeFilter: ['class'] });
}
// a copy of a panel at its place on the screen, for its exit (no ids, nothing to click, never read by the checks)
function ghostOf(el, fixedBox) {
  const g = el.cloneNode(true); g.removeAttribute('id'); g.hidden = false; g.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  g.querySelectorAll('[data-act],[data-i],[data-ok]').forEach(e => { e.removeAttribute('data-act'); e.removeAttribute('data-i'); e.removeAttribute('data-ok'); });
  g.classList.add('r8-ghost'); g.setAttribute('aria-hidden', 'true'); g.inert = true;
  if (fixedBox) { const r = el.getBoundingClientRect(); Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, maxHeight: 'none', zIndex: 29 }); }
  return g;
}
function out(g, dur, to) { document.body.append(g); gsap.to(g, Object.assign({ autoAlpha: 0, duration: dur, ease: 'power1.in', onComplete: () => g.remove() }, to)); setTimeout(() => g.remove(), dur * 1000 + 300); }

// ---------------------------------------------------------------- 5. round 8, E (design audit 40): the three rules of the day come as
// small icons on the strip, each when it first matters: the first minutes spent (by the hour), the first full bag (by the bag), the
// first day's end (by the day). Each brings a one-line tip that leaves by itself; the icon stays (its rule on hover and for readers).
const RULE_I = { clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', bag: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>', loop: '<path d="M4 12a8 8 0 0 1 14-5l2-2v6h-6l2-2a5 5 0 1 0 1 6"/>' };
const RULE_T = { clock: 'open.day.intro.r1', bag: 'open.day.intro.r2', loop: 'open.day.intro.r3' };
function rules(clock) {
  const D = () => window.RJ?.open?.day, ic = {}, at = { clock: '#dHour', bag: '#dBag', loop: '#dDay' };
  for (const k in RULE_I) { const s = document.createElement('span'); s.className = 'd-rule8'; s.dataset.rule = k; s.hidden = true; s.setAttribute('role', 'img'); s.setAttribute('aria-label', U(RULE_T[k])); s.title = U(RULE_T[k]);
    s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${RULE_I[k]}</svg>`; clock.append(s); ic[k] = s;   // a badge on the strip's top edge, over its anchor (it takes no room in the row: the row must not wrap)
    s.addEventListener('mouseenter', () => tip(k, 3500)); }
  const tipEl = document.createElement('div'); tipEl.className = 'd-tip8'; tipEl.id = 'dTip8'; tipEl.setAttribute('aria-live', 'polite'); tipEl.hidden = true; document.getElementById('open').append(tipEl);
  let tipT = 0, tw = null; const queue = [];
  function tip(k, ms = 6000) {
    const s = ic[k], r = s.getBoundingClientRect(); if (!r.width) return;
    tipEl.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${RULE_I[k]}</svg><span>${U(RULE_T[k])}</span>`; tipEl.dataset.rule = k; tipEl.hidden = false;
    const w = tipEl.offsetWidth, hh = tipEl.offsetHeight, y = r.top - hh - 12; let x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
    // step 2 (2026-11-30): never over the round map or its place names: slide left of whatever of them it would cover
    for (const e of [document.getElementById('oRadar'), ...document.querySelectorAll('.o-rlab > *, .o-rn')]) { const q = e?.getBoundingClientRect(); if (!q || q.width < 2 || e.hidden || getComputedStyle(e).visibility === 'hidden') continue; if (q.left < x + w + 8 && q.right > x - 8 && q.top < y + hh + 8 && q.bottom > y - 8) x = Math.max(12, q.left - w - 10); }
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
    tipEl.style.setProperty('--ax', Math.max(18, Math.min(w - 18, r.left + r.width / 2 - x)) + 'px');
    tw?.kill(); if (!RM) tw = gsap.fromTo(tipEl, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .25, ease: 'power2.out', clearProps: CLR });
    clearTimeout(tipT); tipT = setTimeout(() => { if (RM) { tipEl.hidden = true; return; } tw = gsap.to(tipEl, { y: 6, autoAlpha: 0, duration: .18, ease: 'power1.in', onComplete: () => { tipEl.hidden = true; gsap.set(tipEl, { clearProps: CLR }); } }); }, ms);
  }
  const place = k => { const s = ic[k], a = clock.querySelector(at[k]); if (s.hidden || !a) return; const ar = a.getBoundingClientRect(), cr = clock.getBoundingClientRect(); s.style.visibility = ar.width ? '' : 'hidden'; if (!ar.width) return; s.style.left = Math.round(ar.left + ar.width / 2 - cr.left - 13) + "px"; };
  function pop(k) { const s = ic[k]; s.hidden = false; place(k); if (!RM) gsap.fromTo(s, { scale: 0, rotate: -30 }, { scale: 1, rotate: 0, duration: .4, ease: 'back.out(2.2)', clearProps: CLR }); }
  setInterval(() => {
    const d = D(), S = d?.S; if (!S) return; const T = S.tips8 || (S.tips8 = {});
    if (!S.started) { for (const k in ic) ic[k].hidden = !T[k]; return; }
    for (const k in ic) place(k);
    for (const k in ic) if (T[k] && ic[k].hidden && !queue.includes(k)) ic[k].hidden = false;   // after a reload, a restart, a new day
    const due = { clock: S.t > 540 || S.day > 1, bag: S.bag.length >= 3, loop: S.day > 1 };
    for (const k in due) if (due[k] && !T[k]) { T[k] = 1; queue.push(k); }
    // one at a time, only while the strip shows and nothing else holds the screen
    const free = clock.offsetParent !== null && getComputedStyle(clock).visibility !== 'hidden' && document.getElementById('dock')?.hidden !== false && document.getElementById('sheet')?.hidden !== false && !d.busy && !window.RJ.open.walker?.st.hold && !document.body.classList.contains('d-room-open');
    if (!free && !tipEl.hidden) { clearTimeout(tipT); tw?.kill(); tipEl.hidden = true; gsap.set(tipEl, { clearProps: CLR }); }   // a card, a sheet or a scene came: the tip goes at once
    if (queue.length && free && tipEl.hidden) { const k = queue.shift(); pop(k); setTimeout(() => tip(k), RM ? 0 : 250); }
  }, 400);
  addEventListener('resize', () => { tipEl.hidden = true; });
}
