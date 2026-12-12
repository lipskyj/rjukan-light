// Round 5 (docs/open-world-plan.md, "Round 5, slice 1"; slice 7 "learning by deed"): the torch bench in the grocery cellar, the deed
// for "light travels straight". A side view of the cellar drawn in an inline SVG: the torch on a low shelf (she may tilt it), the cellar
// wall opposite, a crate that slides on the floor between them, and one place in the beam that holds nothing, the straight pipe or the
// bent pipe. Everything lit is computed from geometry, never scripted: 33 straight rays leave the torch's lens, each stops at the first
// thing it meets (the crate's face, the bend of the bent pipe, the wall).
// Slice 7: a prediction, not a toggle. Before the torch goes on she marks on the picture where the light will land; the torch goes on;
// the world shows where it really lands. "straight" becomes HELD when her mark is right, on any try. A miss leaves a faint dashed trace
// of the real path, so the next mark can be reasoned. Moving the crate or the switch alone never holds anything. Playing is free.
import gsap from 'gsap';
import { $, RM } from '../ui.js';
import { sfx } from '../audio.js';

// the cellar in SVG units (viewBox 320 x 200): floor, wall, torch lens, crate, beam
const FLOOR = 184, WALL = 300, TX = 56, TY = 150, AX = .22, HALF = .08, NR = 33;
const CT = 129, CW = 40, C0 = 122, C1 = 236;                // crate top, width, left face from (near the torch) to (near the wall)
const PR = 6, PO = 10, PL = 56, BL = 40;                    // pipe inner and outer half-width, straight length, bent first leg
const dir = a => [Math.cos(a), -Math.sin(a)];
const A0f = ax => [TX + 4 * Math.cos(ax), TY - 4 * Math.sin(ax)];  // where a pipe starts, at the lens
const NRMf = ax => [Math.sin(ax), Math.cos(ax)];                    // across the pipe (pointing down-right, toward the floor)
export const TILTS = [.1, .16, .22, .28, .34];                      // slice 7: the torch's tilts (radians up from level)
const MARK_R = 9;                                                    // a mark within 9 units of where a ray of the beam stops is right
const at = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t];
// a ray from o along d against the segment p→q: the distance along the ray, or Infinity
function hitSeg(o, d, p, q) {
  const ex = q[0] - p[0], ey = q[1] - p[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-9) return Infinity;
  const wx = p[0] - o[0], wy = p[1] - o[1], t = (wx * ey - wy * ex) / den, s = (wx * d[1] - wy * d[0]) / den;
  return t > 1e-6 && s >= 0 && s <= 1 ? t : Infinity;
}
// the world of the bench at one setting: what each ray meets
export function trace({ crate, place, on, ax = AX }) {
  const A0 = A0f(ax), NRM = NRMf(ax);
  const cx = C0 + (C1 - C0) * crate, segs = [
    { k: 'wall', p: [WALL, 0], q: [WALL, FLOOR] }, { k: 'floor', p: [0, FLOOR], q: [WALL, FLOOR] },
    { k: 'crate', p: [cx, CT], q: [cx, FLOOR] }, { k: 'crate', p: [cx, CT], q: [cx + CW, CT] }];
  const axd = dir(ax);
  if (place !== 'none') {                                   // the pipe's inner walls (the straight one, or the bent one's first leg)
    const L = place === 'bent' ? BL : PL;
    for (const s of [-PR, PR]) { const p = at(A0, NRM, s); segs.push({ k: 'pipe', p, q: at(p, axd, L) }); }
    if (place === 'bent') { const b = at(A0, axd, BL); segs.push({ k: 'bend', p: at(b, NRM, -PO), q: at(b, NRM, PO) }); }   // the bend's far wall, across the channel
  }
  const rays = [];
  if (on) for (let i = 0; i < NR; i++) {
    const a = ax - HALF + 2 * HALF * i / (NR - 1), d = dir(a); let best = { t: Infinity, k: '' };
    for (const s of segs) { const t = hitSeg([TX, TY], d, s.p, s.q); if (t < best.t) best = { t, k: s.k }; }
    rays.push({ a, k: best.k, p: at([TX, TY], d, best.t) });
  }
  const on_ = k => rays.filter(r => r.k === k).map(r => r.p);
  const wall = on_('wall'), crateHits = on_('crate'), bend = on_('bend');
  return { cx, rays, wall, crateHits, bend, frac: on ? wall.length / NR : 0 };
}

// R8d (design audit 9): the cellar is a photo room like the workshop and the café. The owner's picture R37 is the room; the torch and the
// crates are cut-outs rendered from CC0 models (Poly Haven vintage_flashlight, wooden_crate_01; qa/r8d/glb-shot.mjs); the pipes, the wedge
// under the torch and the pillar the light lands on are crafted (the photo's own plaster and wood as their texture). The geometry above is
// unchanged: the picture is drawn in the same 320 x 200 units, only the window onto it (viewBox) is 16:9 so it fills the screen.
const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const PHOTO = 'img/open/rooms/cellar.webp', TORCH = 'img/open/rooms/cellar-torch.webp', CRATE = 'img/open/rooms/cellar-crate.webp';
const VB = [-10, 18, 340, 191.25];                                  // the window: 16:9, the whole set and the pillar in view
const PH = { x: -25, y: 16.4, w: 364.8, h: 205.2 };                 // the photo in set units: its table under the torch, its floor line at 196
const TL = 28, TH = TL * 274 / 562, LX = .979 * TL, LY = .274 * TH;  // the torch picture: size, and where its lens is in it
const TABLE = 166.5, CRH = 66, CRW = CRH * 362 / 420;               // the table's front edge under the torch; the crate stack's picture
const PIL = 300, PIL2 = 309;                                        // the pillar's side face (the wall the light lands on), its front edge
let preload = null;                                                 // the room's pictures, decoded once (R8d item 3: no flash on entering)
function warm() { return (preload ||= Promise.all([PHOTO, TORCH, CRATE].map(f => { const im = new Image(); im.src = asset(f); return im.decode().catch(() => {}); }))); }

export function makeBench(K) {
  const { h, plain } = K;
  setTimeout(warm, 4000);                                            // fetch the cellar early, off the start's critical path
  function svg(st) {
    const AXs = st.ax ?? AX, r = trace(st), full = [TY - (WALL - TX) * Math.tan(AXs + HALF), TY - (WALL - TX) * Math.tan(AXs - HALF)];   // the patch with nothing in the way
    const pcy = (full[0] + full[1]) / 2, pry = (full[1] - full[0]) / 2 + 2;
        let s = `<svg viewBox="${VB.join(' ')}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${plain('r5.bench.aria')}">`
      + '<defs><radialGradient id="bGlow"><stop offset="0" stop-color="#fff1c4" stop-opacity=".95"/><stop offset=".5" stop-color="#ffd27a" stop-opacity=".5"/><stop offset="1" stop-color="#ffc35a" stop-opacity="0"/></radialGradient>'
      + `<radialGradient id="bFan" gradientUnits="userSpaceOnUse" cx="${TX}" cy="${TY}" r="260"><stop offset="0" stop-color="#fff4d2" stop-opacity=".85"/><stop offset=".35" stop-color="#ffd890" stop-opacity=".42"/><stop offset="1" stop-color="#ffc874" stop-opacity=".16"/></radialGradient>`
      + '<radialGradient id="bVig" cx=".42" cy=".55" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>'
      + '<linearGradient id="bIron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3631"/><stop offset=".22" stop-color="#8d8579"/><stop offset=".42" stop-color="#5d554c"/><stop offset=".8" stop-color="#2c2723"/><stop offset="1" stop-color="#1b1815"/></linearGradient>'
      + '<linearGradient id="bBore" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050403"/><stop offset=".5" stop-color="#17120e"/><stop offset="1" stop-color="#050403"/></linearGradient>'
      + '<linearGradient id="bSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>'
      + `<pattern id="bPlaster" patternUnits="userSpaceOnUse" x="${PH.x - 150}" y="${PH.y - 20}" width="${PH.w}" height="${PH.h}"><image href="${asset(PHOTO)}" width="${PH.w}" height="${PH.h}" preserveAspectRatio="none"/></pattern>`
      + `<pattern id="bWood" patternUnits="userSpaceOnUse" x="${PH.x}" y="${PH.y + 20}" width="${PH.w}" height="${PH.h}"><image href="${asset(PHOTO)}" width="${PH.w}" height="${PH.h}" preserveAspectRatio="none"/></pattern>`
      + '<filter id="bSoft" x="-10" y="0" width="360" height="230" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="1.6"/></filter><filter id="bSpill" x="-10" y="0" width="360" height="230" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="7"/></filter>'
      + `<clipPath id="bFace"><rect x="${PIL}" y="0" width="${PIL2 - PIL}" height="230"/></clipPath></defs>`
      // the room: the photo, dimmed to a cellar's light (darker still with the torch off), and the pillar whose side the light lands on
      + `<image href="${asset(PHOTO)}" x="${PH.x}" y="${PH.y}" width="${PH.w}" height="${PH.h}" preserveAspectRatio="none"/>`
      + `<rect x="${PIL2}" y="0" width="40" height="${PH.y + PH.h}" fill="url(#bPlaster)"/><rect x="${PIL2}" y="0" width="40" height="${PH.y + PH.h}" fill="#140f0b" opacity=".32"/>`
      + `<rect x="${PIL}" y="0" width="${PIL2 - PIL}" height="${PH.y + PH.h}" fill="url(#bPlaster)"/><rect x="${PIL}" y="0" width="${PIL2 - PIL}" height="${PH.y + PH.h}" fill="url(#bSide)"/>`
      + `<path d="M${PIL} 0V${PH.y + PH.h}" stroke="#0d0a08" stroke-opacity=".55" stroke-width=".8"/><path d="M${PIL2} 0V${PH.y + PH.h}" stroke="#d8c9b0" stroke-opacity=".18" stroke-width=".6"/>`
      + `<path d="M${PIL - 60} 197.5L${PIL} 196L${PIL2} 199L${PIL2 + 40} 199" fill="none" stroke="#0d0a08" stroke-opacity=".35" stroke-width="1.4" filter="url(#bSoft)"/>`
      + `<rect x="-20" y="0" width="380" height="240" fill="#0b0806" opacity=".26"/><rect x="-20" y="0" width="380" height="240" fill="url(#bVig)"/>` + '<g id="bDyn">';
    s += dyn(r, st, pcy, pry);
    return { html: s + '</g></svg>', r };
  }
  // the part of the picture that changes with every try (the rest stays put, so the photo never redraws)
  function dyn(r, st, pcy, pry) {
    const AXs = st.ax ?? AX, A0 = A0f(AXs), f1 = v => v.toFixed(1);
    const rot = (dx, dy) => [TX + dx * Math.cos(AXs) + dy * Math.sin(AXs), TY - dx * Math.sin(AXs) + dy * Math.cos(AXs)];   // a point of the torch, tilted about its lens
    let s = '<defs>' + `<clipPath id="bLit"><rect x="${PIL - 1}" y="${r.wall.length ? Math.min(...r.wall.map(p => p[1])) - 1.5 : -9}" width="${PIL2 - PIL + 2}" height="${r.wall.length ? Math.max(...r.wall.map(p => p[1])) - Math.min(...r.wall.map(p => p[1])) + 3 : 0}"/></clipPath>` + `<mask id="bLitS" maskUnits="userSpaceOnUse" x="200" y="0" width="160" height="240"><rect x="250" y="${r.wall.length ? Math.min(...r.wall.map(p => p[1])) - 6 : -9}" width="100" height="${r.wall.length ? Math.max(...r.wall.map(p => p[1])) - Math.min(...r.wall.map(p => p[1])) + 12 : 0}" fill="#fff" filter="url(#bSoft)"/></mask>` + '</defs>' + (st.on ? '' : '<rect x="-20" y="0" width="380" height="240" fill="#0b0806" opacity=".18"/>');
    // the crate's shadow on the pillar (where the patch would be with nothing in the way), then the lit part on top
    if (st.on && r.bend.length === 0) s += `<g clip-path="url(#bFace)"><ellipse cx="${WALL + 4}" cy="${pcy}" rx="9" ry="${pry}" fill="#0a0705" opacity=".55" filter="url(#bSoft)"/></g>`;
    // the beam in the cellar's dusty air: every ray from the lens to where it stops, as one soft warm cone, and its spill on the back wall
    if (r.rays.length) { const fan = `M${TX} ${TY}` + r.rays.map(q => `L${f1(q.p[0])} ${f1(q.p[1])}`).join('') + 'Z';
      s += `<path d="${fan}" fill="url(#bFan)" opacity=".5" filter="url(#bSpill)" style="mix-blend-mode:screen"/><path d="${fan}" fill="url(#bFan)" opacity=".62" filter="url(#bSoft)" style="mix-blend-mode:screen"/>`; }
    if (r.wall.length) s += `<g mask="url(#bLitS)" style="mix-blend-mode:screen"><ellipse cx="${WALL + 2}" cy="${pcy}" rx="22" ry="${pry + 12}" fill="url(#bGlow)" opacity=".55" filter="url(#bSpill)"/></g>`
      + `<g clip-path="url(#bLit)"><ellipse cx="${WALL + 4.5}" cy="${pcy}" rx="7" ry="${pry + 6}" fill="url(#bGlow)"/><ellipse cx="${WALL + 4.5}" cy="${pcy}" rx="3.6" ry="${pry}" fill="#ffe6a6" opacity=".9" filter="url(#bSoft)"/></g>`;
    // the pipe in the place: cast iron, cut open along its length so the light inside shows (the bore), a collar at each end
    const ax = dir(AXs), deg = -AXs * 180 / Math.PI, tr = (o, dg, inner) => `<g transform="translate(${f1(o[0])} ${f1(o[1])}) rotate(${dg.toFixed(2)})">${inner}</g>`;
    const metal = (o, dg, x0, x1) => tr(o, dg, `<rect x="${x0}" y="${-PO}" width="${x1 - x0}" height="${2 * PO}" fill="url(#bIron)"/>`), bore = (o, dg, x0, x1) => tr(o, dg, `<rect x="${x0}" y="${-PR}" width="${x1 - x0}" height="${2 * PR}" fill="url(#bBore)"/>`);
    const collar = (o, dg, x) => tr(o, dg, `<rect x="${x - 1.6}" y="${-PO - 1.4}" width="3.2" height="${2 * PO + 2.8}" rx=".8" fill="url(#bIron)" stroke="#120f0c" stroke-width=".4"/>`);
    if (st.place === 'straight') s += metal(A0, deg, 0, PL) + bore(A0, deg, 0, PL) + collar(A0, deg, 1) + collar(A0, deg, PL - 1);
    if (st.place === 'bent') { const pend = at(A0, ax, BL), dg2 = deg + 90;
      s += metal(pend, dg2, -PO, 34) + metal(A0, deg, 0, BL + PO) + bore(pend, dg2, -PR, 34) + bore(A0, deg, 0, BL + PR) + collar(A0, deg, 1) + collar(pend, dg2, 33); }
    if (r.bend.length) { const b = r.bend, my = b.reduce((a, p) => a + p[1], 0) / b.length, mx = b.reduce((a, p) => a + p[0], 0) / b.length; s += `<circle cx="${f1(mx)}" cy="${f1(my)}" r="9" fill="url(#bGlow)"/><circle cx="${f1(mx)}" cy="${f1(my)}" r="3.2" fill="#ffe6a6"/>`; }
    // the crates (their left face is the one the rays meet), a soft contact shadow on the floor, the face lit where the rays stop on it
    s += `<ellipse cx="${f1(r.cx + CRW / 2)}" cy="${CT + CRH - 1}" rx="${f1(CRW * .62)}" ry="3.2" fill="#0a0705" opacity=".6" filter="url(#bSoft)"/><image href="${asset(CRATE)}" x="${f1(r.cx)}" y="${CT}" width="${f1(CRW)}" height="${CRH}" preserveAspectRatio="none"${st.on ? '' : ' style="filter:brightness(.8)"'}/>`;
    if (r.crateHits.length) { const y0 = Math.min(...r.crateHits.map(p => p[1])), y1 = Math.max(...r.crateHits.map(p => p[1])); s += `<g style="mix-blend-mode:screen"><rect x="${f1(r.cx - 1)}" y="${f1(y0 - 3)}" width="9" height="${f1(y1 - y0 + 6)}" fill="url(#bGlow)" opacity=".9" filter="url(#bSoft)"/></g><line x1="${f1(r.cx + .6)}" y1="${f1(y0 - 1)}" x2="${f1(r.cx + .6)}" y2="${f1(y1 + 1)}" stroke="#ffe6a6" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>`; }
    // the torch: a wooden wedge on the table holds it at its tilt; the torch turns about its lens; the lens glows when it is on
    { const R0 = rot(-TL + .4, TH - LY - .3), F0 = rot(-3.4, TH - LY - .3);
      s += `<path d="M${f1(R0[0] - 1)} ${TABLE}L${f1(R0[0] - 1)} ${f1(R0[1])}L${f1(F0[0] + 1)} ${f1(F0[1])}L${f1(F0[0] + 1)} ${TABLE}Z" fill="url(#bWood)" stroke="#1a110a" stroke-width=".5"/><path d="M${f1(R0[0] - 1)} ${f1(R0[1])}L${f1(F0[0] + 1)} ${f1(F0[1])}" stroke="#d9b98c" stroke-opacity=".35" stroke-width=".5"/>`
        + `<ellipse cx="${f1((R0[0] + F0[0]) / 2)}" cy="${TABLE - .3}" rx="${f1((F0[0] - R0[0]) / 2 + 3)}" ry="1.4" fill="#0a0705" opacity=".55" filter="url(#bSoft)"/>`
        + `<g transform="rotate(${deg.toFixed(1)} ${TX} ${TY})"><image href="${asset(TORCH)}" x="${f1(TX - LX)}" y="${f1(TY - LY)}" width="${TL}" height="${f1(TH)}"/>${st.on ? `<ellipse cx="${TX + .3}" cy="${TY}" rx="1.6" ry="3.4" fill="#fffbe8"/>` : ''}</g>`;
      if (st.on) s += `<circle cx="${TX + 1}" cy="${TY}" r="8" fill="url(#bGlow)" style="mix-blend-mode:screen"/>`; }
    // slice 7: the faint dashed traces of earlier tries (the real path of the light), and her mark
    for (const q of st.traces || []) s += `<line x1="${TX}" y1="${TY}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="#ffe39a" stroke-width="1.2" stroke-dasharray="3 3" stroke-opacity=".7"/><circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="2.2" fill="#ffe39a" opacity=".75"/>`;
    if (st.mark) { const [mx, my] = st.mark; s += `<g class="b-mark"><circle cx="${f1(mx)}" cy="${f1(my)}" r="6" fill="none" stroke="#00aeef" stroke-width="2.2"/><path d="M${f1(mx - 3.5)} ${f1(my)}h7M${f1(mx)} ${f1(my - 3.5)}v7" stroke="#00aeef" stroke-width="1.7"/></g>`; }
    return s;
  }
  // where the light really lands: the stopping points of the beam's rays (on the wall, the crate's face or the bend)
  const ends = st => trace(Object.assign({}, st, { on: true })).rays.map(q => q.p);
  const middle = st => { const r = trace(Object.assign({}, st, { on: true })).rays; return r[r.length >> 1].p; };
  const isRight = (st, m) => !!m && ends(st).some(p => Math.hypot(p[0] - m[0], p[1] - m[1]) < MARK_R);
  let cur = null;
  // o: { who (card speaker), place (start: 'none' | 'bent'), then({ deed }) }
  function open(o = {}) {
    const st = { on: false, crate: 1, place: o.place || 'none', ax: TILTS[Math.floor(Math.random() * TILTS.length)], mark: null, traces: [], tries: 0, right: 0 }; let deed = false, named = '', res = '';
    cur = st;
    const placeBtn = k => `<button type="button" class="btn d-bp" data-place="${k}" aria-pressed="${st.place === k}">${h('r5.bench.' + k)}</button>`;
    // R8d: the cellar is a room. The picture fills the screen (the photo room); the speaker's line, what happened and the idea sit in the
    // talk panel at the top; the torch, its tilt, the pipe and the crate are one bar at the bottom; "we are done here" is in the top corner
    const W0 = o.who || {};
    const body = `<div class="d-bench d-cellar"><div class="pic" id="bPic" role="button" tabindex="0" aria-label="${plain('r5f.bench.markAria')}"></div>
      <div class="d-cel-talk">${W0.av ? `<div class="av">${W0.av}</div>` : ''}<div class="tx">${W0.who ? `<small>${W0.who}</small>` : ''}<p>${h('r5f.bench.how')}</p><p class="d-info" id="bRes" aria-live="polite"></p><div id="bNamed"></div></div></div>
      <p class="d-sr" id="bSay" aria-live="polite"></p>
      <div class="d-cel-bar"><div class="g row"><div class="d-switch"><button type="button" class="switch" id="bTorch" role="switch" aria-checked="false"><span class="knob"></span></button><label for="bTorch">${h('r5.bench.torch')}</label></div>
      <button type="button" class="d-round" id="bTiltUp" aria-label="${plain('r5f.bench.up')}"><svg viewBox="0 0 24 24" aria-hidden="true" class="di"><path d="M6 15l6-6 6 6"/></svg></button><button type="button" class="d-round" id="bTiltDn" aria-label="${plain('r5f.bench.down')}"><svg viewBox="0 0 24 24" aria-hidden="true" class="di"><path d="M6 9l6 6 6-6"/></svg></button></div>
      <div class="g d-bplace" role="group" aria-label="${plain('r5.bench.place')}"><span class="lb">${h('r5.bench.place')}</span>${['none', 'straight', 'bent'].map(placeBtn).join('')}</div>
      <div class="g d-aim" dir="ltr"><button type="button" class="d-round" id="bToTorch" aria-label="${plain('r5.bench.toTorch')}">${K.svgI('left')}</button><input type="range" id="bCrate" min="0" max="100" step="1" value="100" aria-label="${plain('r5.bench.crate')}"><button type="button" class="d-round" id="bToWall" aria-label="${plain('r5.bench.toWall')}">${K.svgI('right')}</button></div></div></div>`;
    K.card({ body, btns: [{ l: h('r5.bench.done'), id: 'bench-done', cls: 'go', f: () => { cur = null; reveal.kill(); o.then && o.then({ deed }); } }] });
    // R8d item 3: hold a short fade from the street until the room's pictures are decoded, then the room and its controls appear together
    const dockEl = $('#dock'), bubEl = dockEl.querySelector('.bub'); gsap.killTweensOf(bubEl); gsap.set(bubEl, { clearProps: 'all' });
    const reveal = { t: null, kill() { if (this.t) this.t.kill(); this.t = null; gsap.set(dockEl, { clearProps: 'opacity,visibility' }); } };
    if (RM) reveal.kill(); else { gsap.set(dockEl, { opacity: 0 }); Promise.race([warm(), new Promise(r => setTimeout(r, 1200))]).then(() => { if (cur !== st) { reveal.kill(); return; } reveal.t = gsap.to(dockEl, { opacity: 1, duration: .35, ease: 'power1.out', onComplete: () => reveal.kill() }); }); }
    const pic = $('#bPic'), say = $('#bSay'), sw = $('#bTorch'), rng = $('#bCrate'), resEl = $('#bRes');
    function draw() {
      const dg = pic.querySelector('#bDyn'); let r; if (dg) { r = trace(st); const AXs = st.ax ?? AX, full = [TY - (WALL - TX) * Math.tan(AXs + HALF), TY - (WALL - TX) * Math.tan(AXs - HALF)]; dg.innerHTML = dyn(r, st, (full[0] + full[1]) / 2, (full[1] - full[0]) / 2 + 2); } else { const o2 = svg(st); r = o2.r; pic.innerHTML = o2.html; } resEl.innerHTML = res; resEl.hidden = !res;
      say.textContent = plain(!st.on ? 'r5.bench.s.off' : r.frac > .95 ? 'r5.bench.s.full' : r.frac > 0 ? 'r5.bench.s.part' : 'r5.bench.s.none');
      // "show me": the next control (never the answer: the mark is hers)
      if (o.guide) { const next = deed ? null : st.on ? sw : !st.mark ? pic : sw; for (const b of [sw, pic]) b.classList.toggle('d-guide', b === next); }
    }
    // a change while the torch is on turns it off (a new try needs a new mark); the traces of the real path stay
    const fresh = () => { if (st.on) { st.on = false; sw.classList.remove('on'); sw.setAttribute('aria-checked', 'false'); } st.mark = null; res = ''; };
    sw.onclick = () => {
      if (st.on) { fresh(); res = h('r5f.bench.again'); sfx('switch'); draw(); return; }
      if (!st.mark) { res = h('r5f.bench.noMark'); sfx('bad'); draw(); pic.focus({ preventScroll: true }); return; }
      st.on = true; sw.classList.add('on'); sw.setAttribute('aria-checked', 'true'); sfx('switch'); st.tries++;
      const ok = isRight(st, st.mark); K.tried?.('straight');
      if (ok) { st.right++; res = h('r5f.bench.hit'); sfx('good');
        if (!deed) { deed = true; const n = K.gain('straight', true); K.note('bench', 'r5.n.bench'); K.log?.('bench');
          named = K.ideaLine('straight', n) || `<p class="d-info new">${h('id.straight')}</p>`; const el = $('#bNamed'); el.innerHTML = named;
          if (!RM) gsap.fromTo(el, { y: 8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .35 }); } }
      else { st.traces.push(middle(st)); res = h('r5f.bench.miss'); sfx('bad'); }
      draw();
    };
    // her mark: a click (or Enter on the picture: its middle) turned into the picture's own units
    const markAt = (cx, cy) => { if (st.on) return; const el = pic.querySelector('svg'); const pt = el.createSVGPoint(); pt.x = cx; pt.y = cy; const q = pt.matrixTransform(el.getScreenCTM().inverse()); st.mark = [Math.max(0, Math.min(320, q.x)), Math.max(0, Math.min(200, q.y))]; res = ''; sfx('tick'); draw(); };
    pic.onclick = e => markAt(e.clientX, e.clientY);
    pic.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = pic.getBoundingClientRect(); markAt(b.left + b.width / 2, b.top + b.height / 2); } };
    const tilt = d => { const i = TILTS.indexOf(st.ax) + d; if (i < 0 || i >= TILTS.length) return; fresh(); st.ax = TILTS[i]; sfx('tick'); draw(); };
    $('#bTiltUp').onclick = () => tilt(1); $('#bTiltDn').onclick = () => tilt(-1);
    const setCrate = v => { v = Math.max(0, Math.min(100, Math.round(v))); if (v / 100 !== st.crate) fresh(); rng.value = v; st.crate = v / 100; draw(); };
    rng.oninput = () => setCrate(+rng.value);
    $('#bToTorch').onclick = () => { sfx('tick'); setCrate(+rng.value - 10); }; $('#bToWall').onclick = () => { sfx('tick'); setCrate(+rng.value + 10); };
    document.querySelectorAll('#dock [data-place]').forEach(b => b.onclick = () => { fresh(); st.place = b.dataset.place; sfx('click'); document.querySelectorAll('#dock [data-place]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
    // R8d: leave like the rooms: Escape is the corner button (only while this cellar is the open card)
    const esc = e => { if (cur !== st || !dockEl.contains(pic)) { removeEventListener('keydown', esc); return; } if (e.key === 'Escape') { e.preventDefault(); removeEventListener('keydown', esc); dockEl.querySelector('[data-act="bench-done"]')?.click(); } };
    addEventListener('keydown', esc);
    draw(); pic.focus({ preventScroll: true });
    return { st, get deed() { return deed; } };
  }
  // for the checks: the open bench's state, where the light will land, and a picture point on the screen
  const screenOf = p => { const el = document.querySelector('#bPic svg'); if (!el) return null; const pt = el.createSVGPoint(); pt.x = p[0]; pt.y = p[1]; const q = pt.matrixTransform(el.getScreenCTM()); return { x: q.x, y: q.y }; };
  return { open, trace, middle, isRight, screenOf, get st() { return cur; } };
}
