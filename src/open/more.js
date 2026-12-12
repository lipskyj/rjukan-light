// Round 4 of "one day in Rjukan" in the running valley (docs/open-world-plan.md, "Round 4"): the valley answers how the child plays,
// and the linear game's experiments move into the valley. Jonatan picked 13 of 30 (2026-11-23); the numbers are the choice page's.
//   1  Thor reads your style (blind sends → "bet first"; good bets → a harder target, the small ring in the middle of the square)
//   2  a wrong "light bends" on the ridge brings the plumber with his bent pipe at noon: "prove it"
//   3  a careless beam: across the cable line the operator is dazzled (the car stops 20 minutes); on a house the neighbour comes out
//   4  three minutes of running about without trying anything: the nearest villager says where the nearest missing idea is
//   5  flash the baker's kitchen window from the sunny ridge with the small mirror; at noon she remembers and tells of the forest path
//   6  three ways up: the cable car (20 min), the forest path (40 min, once the baker told it), the plumber's snow scooter (for the torch)
//   10 the shadow edge on the north wall: she stops on it, a flag keeps where it was, the edge crawls while the minutes pass
//   11 shadow tag at break time: no shadows in the shade; the children go up to the sun
//   15 a lit square comes alive (people, the café's chairs, children); the next day they wait there at that hour
//   18 the lamp switch at dawn (p1.lamp-predict, p1.switch)   20 the season wheel on the ridge (p2.months, p2.find-month)
//   23 one degree is 29 metres, the baker counts the steps (p3.one-degree)   24 keep in the light, then the motor (p3.hour, p3.computer)
// Every scene fires only where Ingrid walks in or acts, shows its minutes before the tap, and lasts under a minute.
import * as THREE from 'three';
import gsap from 'gsap';
import { H } from '../world.js';
import { PLAN, u } from '../plan.js';
import { sunlit, sunAngles, sunDir } from './light-core.js';   // step 1: the one light rule
import { $, RM, toast } from '../ui.js';
import { U, D, fill } from '../content.js';
import { sfx } from '../audio.js';
import { troll } from '../troll.js';
import { PLACES, collide, ground, lightGround } from './places.js';
import { WHO_IMG } from './people.js';
import { groundGlow, layGlow } from './figure.js';
import { SQ as SQGAME } from './sqframe.js';   // round 8: v3's square + world mode, where the sun now moves but this world's missions stay off

const MONTHS = [[9, 1], [9, 15], [10, 1], [10, 15], [11, 1], [11, 15], [12, 1], [12, 15], [1, 1], [1, 15], [2, 1], [2, 15], [3, 1], [3, 15], [4, 1]];
const doy = (m, d) => [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d;
// ---- R8E: the season wheel's dial (item 20). June at the top, December at the bottom, clockwise; the game's stops run from
// September (right) through December (bottom) to April (upper left). The noon sun's height is the world's own sun (sunAngles at 12:00)
const RAD = Math.PI / 180, DC = 120, DR = 104;
const stopTh = i => { const [m, d] = MONTHS[i]; return (((m - 1) + (d - 1) / 30.5 - 5) * 30 + 360) % 360; };
const stopAt = th => { if (th > 300 || th < 15) return MONTHS.length - 1; if (th < 90) return 0;   // the summer months are not on the game's wheel: the nearest end
  let b = 0; MONTHS.forEach((_, i) => { if (Math.abs(stopTh(i) - th) < Math.abs(stopTh(b) - th)) b = i; }); return b; };
const noonUp = i => { const [m, d] = MONTHS[i], v = sunDir(sunAngles(doy(m, d), 12)); return Math.asin(Math.max(-1, Math.min(1, v.y / Math.hypot(v.x, v.y, v.z)))) / RAD; };
const pt = (th, r) => [DC + r * Math.sin(th * RAD), DC - r * Math.cos(th * RAD)];
function dialSVG() {
  const short = U('open.day.r8e.wheel.short'), on = th => th >= 89 && th <= 301;
  let s = `<svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="${DC}" cy="${DC}" r="${DR + 12}" class="rim"/><circle cx="${DC}" cy="${DC}" r="${DR - 22}" class="face"/>`;
  // the months the game turns through, as a warm band; the summer months pale
  const arc = (a0, a1, r0, r1, cls) => { const [x0, y0] = pt(a0, r1), [x1, y1] = pt(a1, r1), [x2, y2] = pt(a1, r0), [x3, y3] = pt(a0, r0), big = (a1 - a0) % 360 > 180 ? 1 : 0;
    return `<path class="${cls}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r1} ${r1} 0 ${big} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}A${r0} ${r0} 0 ${big} 0 ${x3.toFixed(1)} ${y3.toFixed(1)}Z"/>`; };
  s += arc(90, 300, DR - 22, DR + 12, 'band') + arc(300, 450, DR - 22, DR + 12, 'off');
  for (let m = 0; m < 12; m++) { const th = ((m - 5) * 30 + 360) % 360, [x0, y0] = pt(th, DR - 22), [x1, y1] = pt(th, DR + 12), [tx, ty] = pt(th + 15, DR - 5);
    s += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" class="tick"/><text x="${tx.toFixed(1)}" y="${(ty + 5).toFixed(1)}" class="${on(th + 15) ? 'mn' : 'mn off'}">${short[m]}</text>`; }
  // the middle: the noon sun over a horizon (its height changes with the month)
  s += `<g class="sky"><path d="M${DC - 62} ${DC + 4}A62 62 0 0 1 ${DC + 62} ${DC + 4}Z" class="skyf"/><line x1="${DC - 66}" y1="${DC + 4}" x2="${DC + 66}" y2="${DC + 4}" class="hz"/><path id="xSunArc" class="sarc" d=""/><line id="xSunRay" class="sray" x1="${DC - 44}" y1="${DC + 4}" x2="${DC - 44}" y2="${DC + 4}"/><circle id="xSun" r="9" class="sun" cx="${DC}" cy="${DC}"/></g>`;
  s += `<g id="xHand" class="hand"><line x1="${DC}" y1="${DC}" x2="${DC}" y2="${DC - DR + 24}"/><path d="M${DC - 7} ${DC - DR + 20}L${DC} ${DC - DR + 6}L${DC + 7} ${DC - DR + 20}Z" class="tip"/><circle cx="${DC}" cy="${DC - DR + 34}" r="13" class="knob"/><circle cx="${DC}" cy="${DC}" r="7" class="hub"/></g></svg>`;
  return s;
}
function dialTo(i) {
  const d = document.getElementById('xDial'); if (!d) return; const hand = d.querySelector('#xHand'), up = noonUp(i), a = Math.max(0, up);
  hand.setAttribute('transform', `rotate(${stopTh(i).toFixed(1)} ${DC} ${DC})`);
  // the sun on a quarter arc from the observer (left end of the horizon): its angle above the horizon is the noon height
  const ox = DC - 44, oy = DC + 4, R = 84, sx = ox + R * Math.cos(a * RAD), sy = oy - R * Math.sin(a * RAD);
  d.querySelector('#xSun').setAttribute('cx', sx.toFixed(1)); d.querySelector('#xSun').setAttribute('cy', sy.toFixed(1));
  d.querySelector('#xSunRay').setAttribute('x2', sx.toFixed(1)); d.querySelector('#xSunRay').setAttribute('y2', sy.toFixed(1));
  d.querySelector('#xSunArc').setAttribute('d', `M${ox + 30} ${oy}A30 30 0 0 0 ${(ox + 30 * Math.cos(a * RAD)).toFixed(1)} ${(oy - 30 * Math.sin(a * RAD)).toFixed(1)}`);
  const v = document.getElementById('xSunH'); if (v) v.textContent = U('open.day.r8e.wheel.deg', { n: Math.round(up) });
}
const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
// the learner profile: kept across days (what the child does and thinks), and what happened today (reset each morning)
export const freshProf = () => ({ sends: 0, blind: 0, bets: 0, betsRight: 0, betMode: false, harder: false, ringHit: false, wrong: {}, proved: false, path: false, lit: null, hints: 0, idleMax: 0, refl: 0, reflOk: 0 });   // refl, reflOk (round 5): reasons opened and right in the journal, for the teacher view
export const freshX = () => ({ flash: false, met: false, tag: false, kidsUp: false, kidsUpAt: 0, kidsTop: false, edge: null, dazzle: 0, complain: null, alive: null, waitSaid: false });
const RING_R = 2;                                           // the harder target: the small ring in the middle of the square, 20 m (the square counts within 60 m)

export function makeMore(K) {
  const { W, cam, walker, M2, SQ, h, plain, pname, fmt, people } = K;
  let scene = '';                                           // a scene owns Ingrid: arriving at or leaving a place opens no panel
  const IDLE = { s: 180 };                                  // seconds of running about without trying anything before a hint (tools may lower it)
  let idle = 0;
  const S = () => K.S, X = () => K.S.x, P = () => K.S.prof;
  const av = id => `<img class="d-pv" alt="" src="${asset(WHO_IMG[id])}">`;
  const WHO = { baker: () => ({ who: h('x.who.baker'), av: av('baker') }), kids: () => ({ who: h('x.who.kids'), av: av('kids') }), neighbour: () => ({ who: h('x.who.neighbour'), av: av('neighbour') }) };
  const next = f => [{ l: h('next'), cls: 'go', f }];
  const info = k => `<p class="d-info">${k}</p>`;
  // a question whose options are the linear game's own step (text, options, right) or our own lines
  function askRaw(o) {
    const opts = o.opts.map((t, i) => ({ l: t, ok: i === o.right, cls: 'opt', f: () => o.then(i === o.right, i) }));
    K.card(Object.assign({}, o.w || {}, { tag: o.tag === false ? '' : (o.tag || h('guessTag')), art: o.art, text: o.q, col: true, btns: o.keep ? opts : K.mix(opts) }));
  }
  const stepAsk = (id, then, more = {}) => { const s = D(id); askRaw(Object.assign({ q: s.text, opts: s.options, right: s.right, then }, more)); };
  const seen = (id, ok, v) => { const s = D(id), r = s.right && s.wrong ? (ok ? s.right : s.wrong) : s; return fill(r.text, v); };
  function frame(target, r, yaw, pitch, fov = 52) { K.hold(); cam.orbit(target, r, yaw, pitch, { dur: RM ? 0 : 1.4, fov, lim: { yaw: [-.25, .25], pitch: [-.1, .12] } }); }
  const herPos = () => new THREE.Vector3(walker.P.x, lightGround(walker.P.x, walker.P.z), walker.P.z);   // walk round: light starts above both grounds

  // ------------------------------------------------------------------ who stands where, by the hour
  function onTime(t) {
    const s = S(), x = s.x, p = s.prof; if (!x) return;
    const wait = p.lit && s.day > p.lit.day && Math.abs(t - p.lit.t) <= 30 && !s.m.hit && !s.won;   // 15: the next day they wait there at that hour
    const alive = x.alive || (s.won ? { x: SQ.x, z: SQ.z } : null);
    if (alive) { people.put('baker', alive.x + 1.1, alive.z - .5, 2.4); people.put('kids', alive.x - 1.4, alive.z + .7, 2.8); people.put('chairs', alive.x + .5, alive.z + 1.3, 1.6); }
    else if (wait) { people.put('baker', SQ.x + .9, SQ.z - .3); people.put('kids', SQ.x - 1.3, SQ.z + .6); people.put('chairs', SQ.x + .4, SQ.z + 1.2); }
    else {
      people.place('baker', t >= 660 ? 'square' : null);
      people.place('kids', x.kidsUp ? (t >= (x.kidsUpAt || 700) && t < 780 ? 'cable' : null) : (t >= 660 && t < 700 ? 'square' : null));
      people.place('chairs', null);
    }
    if (x.complain) people.put('neighbour', x.complain.x, x.complain.z); else people.place('neighbour', null);
    W.goalRing.visible = p.harder && !s.won;
  }

  // ------------------------------------------------------------------ actions on the place panel (each with its minutes)
  function actions(p, t, add, inf) {
    const s = S(), x = s.x, inBag = K.inBag;
    if (p === 'square') {
      if (t < 600) add('lamp', 'x.a.lamp', 0, doLamp);   // slice 7: a look, free; a switch makes "returns" seen only                                        // 18
      if (t < 780) { if (x.dazzle > t) inf('x.i.rideStop', { t: fmt(x.dazzle) }); else add('ride', 'x.a.ride', 20, doRide); } else inf('x.i.rideShut');   // 6
      if (t >= 660 && !x.met) inf('x.i.baker');
    }
    if ((p === 'square' || p === 'home') && s.prof.path) add('path', 'x.a.path', 40, doPath);                    // 6: the forest path, straight to the ledge
    if (p === 'school' && K.plumberAt() === 'school') { if (inBag('torch')) add('scooter', 'x.a.scooter', 10, doScooter); else inf('x.i.scooter'); }   // 6
    if (p === 'ridge') {
      add('wheel', 'x.a.wheel', 0, doWheel);   // slice 7: a prediction about the year (free); it adds to "moves" as seen by her own eyes                                                   // 20
      if (t < 660 && !x.flash) { if (inBag('mirror') && K.litHere()) add('flash', 'x.a.flash', 0, doFlash, { idea: 'reflect' }); else inf(inBag('mirror') ? 'x.i.flashSun' : 'x.i.flash'); }   // 5
    }
    if (p === 'mirror') { const m = s.m; if (degreeOk()) add('degree', 'x.a.degree', 0, () => doDegree()); }   // 23
  }

  // ------------------------------------------------------------------ scenes that fire where Ingrid walks in (one per arrival)
  function onArrive(id) {
    const s = S(), x = s.x, p = s.prof, t = s.t;
    for (const k in (p.hl || {})) if (p.hl[k].pl === id) p.hl[k].been = true;          // slice 6: she followed the hint to its place
    if (id === 'square' && K.plumberAt() === 'square' && p.wrong.bend && !p.proved) { prove(); return true; }                  // 2
    if (id === 'square' && t >= 660 && x.flash && !x.met) { bakerRemembers(); return true; }                                    // 5
    if ((id === 'square' || id === 'school') && t >= 660 && t < 700 && !x.tag) { shadowTag(); return true; }                    // 11
    if (id === 'cable' && x.kidsUp && !x.kidsTop && t >= (x.kidsUpAt || 700) && t < 780) { kidsTop(); return true; }                            // 11
    // round 6, C (route 4): she reached the ledge without crossing the edge (from the cable top, or at an hour when the edge lies at the
    // ledge itself, e.g. 11:35): when the edge is on the snow within a few steps of the ledge, she stops on it here
    if (id === 'mirror' && !x.edge && !s.won && !scene) { const z0 = edgeZ(walker.P.x, t); if (z0 !== null && z0 < -12 && Math.abs(z0 - walker.P.z) < 9) { edgeStop('mirror'); return true; } }
    if (id === 'square' && p.lit && s.day > p.lit.day && Math.abs(t - p.lit.t) <= 30 && !x.waitSaid && !s.won) {               // 15
      x.waitSaid = true; K.save(); frame(new THREE.Vector3(SQ.x, SQ.y + .12, SQ.z + .3), 3.4, .5, .18);
      K.card(Object.assign(WHO.baker(), { text: h('x.alive.wait', { t: fmt(p.lit.t) }), btns: next(K.hub) })); return true;
    }
    return false;
  }
  function later(f) { return { l: h('x.later'), id: 'later', cost: 0, f }; }
  // 2: mistakes bring their counter-example
  function prove() {
    K.card(Object.assign(K.PLUMBER(), { text: h('x.prove.1'), btns: [{ l: h('x.prove.go'), id: 'prove', cost: 0, cls: 'go', f: () => K.spend(0, () => stepAsk('p2.bend-predict', ok => {
      // round 5: the plumber's two pipes are the cellar's torch bench (src/open/bench.js), opened on the bent pipe; trying both pipes is the deed
      const done = ({ deed }) => { const s = S(); s.prof.proved = true; s.prof.wrong.bend = false; sfx(ok ? 'good' : 'bad'); const n = deed ? false : K.gain('straight'); if (deed) K.note('prove', 'x.n.prove');
        K.card(Object.assign(K.PLUMBER(), { tag: h('x.seenTag'), text: seen('p2.ray-seen', ok), extra: K.ideaLine('straight', n), btns: next(K.hub) })); };
      K.bench.open({ who: K.PLUMBER(), place: 'bent', then: done });
    }, { w: K.PLUMBER(), art: artPipes({}), tag: false })) }, later(() => { S().prof.proved = true; K.save(); K.hub(); })] }));
  }
  // the plumber's two pipes, a torch at each mouth: the straight one lets the light through, the bent one stops it at the bend
  function artPipes(t) {
    const pipe = (d) => `<path d="${d}" fill="none" stroke="#8ea3bb" stroke-width="30" stroke-linejoin="miter"/><path d="${d}" fill="none" stroke="#0d1d33" stroke-width="20"/>`;
    const torch = y => `<rect x="8" y="${y - 8}" width="26" height="16" rx="3" fill="#b0bc22" stroke="#17365e" stroke-width="2"/>`;
    return `<div class="art"><svg viewBox="0 0 320 150" aria-hidden="true"><rect width="320" height="150" fill="#1f3350"/>${pipe('M40 34H290')}${torch(34)}${pipe('M40 100H200V148')}${torch(100)}`
      + (t.s ? '<line x1="40" y1="34" x2="304" y2="34" stroke="#f6c445" stroke-width="5" stroke-linecap="round"/><circle cx="306" cy="34" r="9" fill="#f6c445" opacity=".8"/>' : '')
      + (t.b ? '<line x1="40" y1="100" x2="208" y2="100" stroke="#f6c445" stroke-width="5" stroke-linecap="round"/><circle cx="212" cy="100" r="7" fill="none" stroke="#f6c445" stroke-width="3"/>' : '') + '</svg></div>';
  }
  // 5: the baker remembers the sun in her kitchen
  function bakerRemembers() {
    frame(new THREE.Vector3(2.6, SQ.y + .12, -5.4), 2.4, .25, .12);
    K.card(Object.assign(WHO.baker(), { text: h('x.baker.1'), btns: [{ l: h('x.baker.listen'), id: 'baker', cost: 0, cls: 'go', f: () => K.spend(0, () => {
      const s = S(); s.x.met = true; s.prof.path = true; K.save();
      K.card(Object.assign(WHO.baker(), { text: h('x.baker.2'), extra: info(h('x.baker.path')), btns: next(K.hub) }));
    }) }, later(() => { S().x.met = true; K.save(); K.hub(); })] }));
  }
  // 11: shadow tag at break time
  function shadowTag() {
    frame(new THREE.Vector3(PLACES.square.x - 2.2, SQ.y + .1, PLACES.square.z + 1.6), 2.6, .2, .16);
    K.card(Object.assign(WHO.kids(), { text: h('x.tag.1'), btns: [{ l: h('x.tag.join'), id: 'tag', cost: 0, cls: 'go', f: () => K.spend(0, () => askRaw({ w: WHO.kids(), q: h('x.tag.q'), opts: [h('x.tag.o1'), h('x.tag.o2'), h('x.tag.o3')], right: 1, then: ok => {
      const s = S(); s.x.tag = true; s.x.kidsUp = true; s.x.kidsUpAt = s.t + 20; sfx(ok ? 'good' : 'bad'); const n = ok ? K.gain('blocks') : false; K.note('tag', 'x.n.tag'); K.save();
      K.card(Object.assign(WHO.kids(), { text: h(ok ? 'x.tag.ok' : 'x.tag.no') + ' ' + h('x.tag.go'), extra: K.ideaLine('blocks', n), btns: next(() => { K.setTime(S().t); K.hub(); }) }));
    } })) }, later(() => { S().x.tag = true; K.save(); K.hub(); })] }));
  }
  function kidsTop() {
    const k = people.all.kids.mesh.position; frame(new THREE.Vector3(k.x, k.y + .35, k.z), 4.5, -.5, .3);
    S().x.kidsTop = true; K.save();
    K.card(Object.assign(WHO.kids(), { text: h('x.tag.top'), btns: next(K.hub) }));
  }

  // ------------------------------------------------------------------ 18: the lamp switch at dawn
  function doLamp() {
    K.spend(0, () => { K.hold(); cam.look(.6, -1.4, Math.PI - .35, -.05, { dur: RM ? 0 : 1.4, fov: 58 });
      stepAsk('p1.lamp-predict', ok => {
        const SW = D('p1.switch');
        K.card({ text: SW.text, body: `<div class="switchbox d-switch"><button type="button" class="switch on" id="xLamp" role="switch" aria-checked="true"><span class="knob"></span></button><label for="xLamp">${SW.label}</label></div>`, btns: [] });
        const sw = $('#xLamp'); sw.focus({ preventScroll: true });
        sw.onclick = () => { if (sw.disabled) return; sw.disabled = true; sfx('switch'); W.setLamp(false); sw.classList.remove('on'); sw.setAttribute('aria-checked', 'false');
          setTimeout(() => { const n = K.gain('returns'); K.note('lamp', 'x.n.lamp');
            K.card({ tag: h('x.seenTag'), text: seen('p1.lamp-seen', ok), extra: info(h('x.lamp.window')) + K.ideaLine('returns', n), btns: next(() => { W.setLamp(true); K.hub(); }) }); }, RM ? 200 : 1400); };
      }, { tag: false });
    });
  }

  // ------------------------------------------------------------------ 20: the season wheel on the ridge
  function doWheel() {
    // slice 7: a prediction first. She sets the wheel to the month she thinks the sun comes back to the square (part 1), or, on the other
    // end of the year, the month the shadow comes back (part 2), and commits; only then does the valley play the months (the world's own
    // sun at noon) and stop on the real month. Nothing tells "sun" or "shade" before she commits. Free: a look at the year, not the day.
    K.spend(0, () => { K.hold(); cam.orbit(new THREE.Vector3(0, 22, 22), 215, Math.PI / 2 - .32, .2, { dur: RM ? 0 : 1.6, fov: 48, lim: { yaw: [-.3, .3], pitch: [-.1, .2] } });
      const names = U('p2.months'), ticks = U('p2.ticks'), litI = i => sunlit(SQ, sunDir(sunAngles(doy(MONTHS[i][0], MONTHS[i][1]), 12)), .5);
      const REAL = { 1: MONTHS.findIndex((m, i) => i > 6 && litI(i)), 2: MONTHS.findIndex((m, i) => i < 7 && !litI(i)) };   // the sun back (spring), the shadow back (autumn)
      const done = () => { K.setTime(S().t); K.hub(); };
      function ask(part) {
        let mi = part === 1 ? 6 : 0;
        // R8E (design audit 48): a real wheel. Twelve months round a dial (June at the top, December at the bottom); the hand turns
        // through the months of the game (September to April, half-month steps), by dragging it (mouse, trackpad) or with the arrow
        // keys; the noon sun's height for that date is drawn in the middle. The range input #xMonR stays (same values and events the
        // routes use); it carries the keyboard, the dial draws it
        K.card({ text: h(part === 1 ? 'r5f.wheel.ask' : 'r5f.wheel.ask2'), body: `<div class="d-wheel d-wheel8"><div class="d-dial8" id="xDial">${dialSVG()}<input type="range" id="xMonR" class="d-wr8" min="0" max="${MONTHS.length - 1}" step="1" value="${mi}" aria-label="${plain('r8e.wheel.aria')}"></div><div class="d-wcol8"><div class="rd"><b id="xMon"></b><span id="xSq" class="chip" hidden></span></div><p class="d-sunh8"><span>${h('r8e.wheel.sun')}</span> <b id="xSunH"></b></p></div></div>`,
          btns: [{ l: h('r5f.wheel.commit'), id: 'this-month', cls: 'go', f: () => play(part, mi) }, { l: h('back'), id: 'wheel-back', f: done }] });
        const r = $('#xMonR'); r.focus({ preventScroll: true });
        const show = () => { $('#xMon').textContent = names[mi]; dialTo(mi); r.setAttribute('aria-valuetext', names[mi]); };
        r.oninput = () => { mi = +r.value; sfx('tick'); show(); }; show();
        const set = i => { i = Math.max(0, Math.min(MONTHS.length - 1, i)); if (i === +r.value || r.disabled) return; r.value = i; r.dispatchEvent(new Event('input', { bubbles: true })); };
        // the arrow keys turn it clockwise (up, right) or back (down, left), whatever the page's direction
        r.addEventListener('keydown', e => { const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 2, PageDown: -2 }[e.key]; if (e.key === 'Home') { e.preventDefault(); set(0); } else if (e.key === 'End') { e.preventDefault(); set(MONTHS.length - 1); } else if (k) { e.preventDefault(); e.stopPropagation(); set(+r.value + k); } });
        // drag anywhere on the dial: the hand follows the pointer's angle and snaps to the nearest half month
        const dial = $('#xDial'); let drag = false;
        const at = e => { const b = dial.querySelector('svg').getBoundingClientRect(), th = (Math.atan2(e.clientX - (b.left + b.width / 2), -(e.clientY - (b.top + b.height / 2))) / RAD + 360) % 360; set(stopAt(th)); };
        dial.addEventListener('pointerdown', e => { if (r.disabled) return; drag = true; dial.setPointerCapture(e.pointerId); dial.classList.add('drag'); at(e); r.focus({ preventScroll: true }); e.preventDefault(); });
        dial.addEventListener('pointermove', e => { if (drag) at(e); });
        const up = () => { drag = false; dial.classList.remove('drag'); }; dial.addEventListener('pointerup', up); dial.addEventListener('pointercancel', up);
      }
      function play(part, guess) {
        const real = REAL[part], from = part === 1 ? 6 : 0, to = real < 0 ? MONTHS.length - 1 : real, o = { i: from }; let last = -1;
        S().prof.wheel = (S().prof.wheel || 0) + 1; K.tried?.('moves'); K.save();
        const b = $('#dock [data-act="this-month"]'); if (b) b.disabled = true; const r = $('#xMonR'); if (r) r.disabled = true;
        const step = () => { const i = Math.round(o.i); if (i === last) return; last = i; const [m, d] = MONTHS[i]; (K.light.events ? K.light.events.withCause : (c, f) => f())('player', () => W.setSun(doy(m, d), 12)); const L = lit(); $('#xMon').textContent = names[i]; if (r) r.value = i; dialTo(i); const c = $('#xSq'); c.hidden = false; c.textContent = U(L ? 'p2.sqSun' : 'p2.sqShade'); c.className = 'chip ' + (L ? 'sun' : 'shade'); sfx('tick'); };
        const lit = () => sunlit(SQ, W.sunV, .5);
        const end = () => { step(); const right = Math.abs(guess - real) <= 1, k = part === 1 ? '' : '2';
          let n = false; if (right) { sfx('good'); n = K.gain('moves', 'saw'); K.note('wheel', 'r5f.n.wheel'); } else sfx('bad');
          const other = part === 1 && !(S().x.wheel2) ? [{ l: h('r5f.wheel.other'), id: 'wheel-other', cls: right ? '' : 'go', f: () => { S().x.wheel2 = true; ask(2); } }] : [];
          K.card({ tag: h('x.seenTag'), text: h((right ? 'r5f.wheel.right' : 'r5f.wheel.wrong') + k, { m: names[real], g: names[guess] }), extra: right ? `<p class="d-info seen">${h('r5f.n.wheel')}</p>` : '', btns: other.concat([{ l: h('next'), id: 'wheel-done', cls: right || !other.length ? 'go' : '', f: done }]) }); };
        if (RM) { o.i = to; end(); return; }
        gsap.to(o, { i: to, duration: Math.max(1.2, Math.abs(to - from) * .45), ease: 'none', onUpdate: step, onComplete: () => setTimeout(end, 500) });
      }
      ask(1);
    });
  }

  // ------------------------------------------------------------------ 5: flash the baker's kitchen window from the ridge
  const flashBeam = W.beam(0xfff3d6), KITCHEN = (() => { const w = u(PLAN.cafe.w), x = 4.3 - w / 2 + .262 * w; return new THREE.Vector3(x, H(x, -7.45) + .236 * w * 869 / 1024, -7.45); })();   // walk round: the same lit window of the café picture at its true width (was 3.8, .42 on the 21 m picture)
  const flashSpot = new THREE.Mesh(new THREE.CircleGeometry(.09, 32), new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false })); flashSpot.visible = false; W.scene.add(flashSpot);
  const winRing = new THREE.Mesh(new THREE.RingGeometry(.11, .135, 32), new THREE.MeshBasicMaterial({ color: 0x00aeef, transparent: true, opacity: .9, depthWrite: false })); winRing.visible = false; W.scene.add(winRing);
  function doFlash() {
    K.spend(0, () => { K.view('side');
      stepAsk('p4.ch-mirror', ok => {
        // round 5 slice 3: the spot is the real reflection (the light rule): each notch turns the mirror so its light sweeps about 1.6 m
        // sideways at the window; the spot is where that ray first meets a wall, a roof or the snow
        // From her hand on the crest the snow just in front hides the town (the rule says so), so she steps to the nearest sunny spot at
        // the crest's edge from where the window can be seen (searched once, nearest first, within 60 m; none found: she stays and the
        // spot honestly lands on the snow in front, and "back" leaves the scene)
        const UP = new THREE.Vector3(0, 1, 0), ZZ = new THREE.Vector3(0, 0, 1), P00 = herPos(), at0 = S().at;
        scene = 'flash';                                   // the step to the edge is part of the scene: no leaving or arriving
        const done = () => { flashBeam.visible = flashSpot.visible = winRing.visible = false; walker.teleport(P00.x, P00.z); S().at = at0; setTimeout(() => { scene = ''; }, 300); K.hub(); };
        const sees = (x, z, step) => { const o = new THREE.Vector3(x, lightGround(x, z) + .13, z); if (!K.light.sunOn(o)) return null; const t = KITCHEN.clone().sub(o).normalize(), R = K.light.reflectSun(o, W.sunV.clone().add(t).normalize(), o.distanceTo(KITCHEN) * 1.3, { start: .02, step }); return R.hit && R.hit.p.distanceTo(KITCHEN) < .3 ? o : null; };
        { const P0 = herPos(), c = []; for (let dx = -6; dx <= 6; dx += .5) for (let dz = -6; dz <= 6; dz += .5) if (dx * dx + dz * dz <= 36) c.push([dx * dx + dz * dz, P0.x + dx, P0.z + dz]);
          c.sort((a, b) => a[0] - b[0]); for (const [, x, z] of c) { if (collide(x, z, .12).n) continue; if (sees(x, z, .1) && sees(x, z, .05)) { walker.teleport(x, z); break; } } }
        const s = S(), from = herPos().add(new THREE.Vector3(0, .13, 0)), dist = from.distanceTo(KITCHEN), toK = KITCHEN.clone().sub(from).normalize();
        let v = (Math.random() < .5 ? -1 : 1) * (5 + Math.floor(Math.random() * 4)), won = false, fHit = null;
        frame(new THREE.Vector3(KITCHEN.x, KITCHEN.y, KITCHEN.z + .2), 2.6, .12, .05, 48);
        winRing.position.copy(KITCHEN).add(new THREE.Vector3(0, 0, .03)); winRing.visible = true;
        const place = () => { const out = toK.clone().applyAxisAngle(UP, v * .16 / dist), R = K.light.reflectSun(from, W.sunV.clone().add(out).normalize(), dist * 1.3, { start: .02, step: .05 }); fHit = R.hit;
          if (R.hit) { flashSpot.position.copy(R.hit.p).addScaledVector(R.hit.n, .01); flashSpot.quaternion.setFromUnitVectors(ZZ, R.hit.n); flashSpot.visible = true; W.setBeam(flashBeam, from, R.hit.p, .45, 2); }
          else { flashSpot.visible = false; flashBeam.visible = false; } };
        place(); sfx('aha');
        K.card({ text: (ok ? D('p4.ch-mirror').ok : h('x.flash.no')) + ' ' + h('x.flash.how'), body: `<div class="d-aim"><button type="button" class="d-round" id="fR" aria-label="${plain('aim.right')}">${K.svgI('right')}</button><input type="range" id="fYaw" min="-12" max="12" step="1" value="${v}" aria-label="${plain('x.flash.slider')}"><button type="button" class="d-round" id="fL" aria-label="${plain('aim.left')}">${K.svgI('left')}</button></div>`, btns: [{ l: h('back'), id: 'flash-back', f: done }] });
        const set = nv => { if (won) return; v = Math.max(-12, Math.min(12, nv)); $('#fYaw').value = v; sfx('tick'); place();
          if (v === 0 && fHit && fHit.p.distanceTo(KITCHEN) < .3) { won = true; s.x.flash = true; sfx('good'); if (!RM) gsap.fromTo(flashSpot.scale, { x: 1, y: 1 }, { x: 1.8, y: 1.8, duration: .5, yoyo: true, repeat: 1 });
            setTimeout(() => { const n = K.gain('reflect', true); K.note('flash', 'x.n.flash'); K.card({ tag: h('x.seenTag'), text: h('x.flash.res'), extra: K.ideaLine('reflect', n), btns: next(done) }); }, RM ? 100 : 1300); } };
        $('#fYaw').oninput = e => set(+e.target.value); $('#fL').onclick = () => set(v + 1); $('#fR').onclick = () => set(v - 1); $('#fYaw').focus({ preventScroll: true });
      }, { tag: false });
    });
  }

  // ------------------------------------------------------------------ round 5: thin diagram rays and the angle diagram
  // (slice 1's steered hand mirror moved to the free tool in src/open/tools.js in slice 3; its rods, spot and diagram are shared from here)
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, .5, 0);
  const rod = c => { const m = new THREE.Mesh(rodGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .92, depthTest: false, depthWrite: false, fog: false })); m.visible = false; m.renderOrder = 6; W.scene.add(m); return m; };
  const hIn = rod(0xffb000), hOut = rod(0xffb000), hNorm = rod(0x00aeef);
  const hSpot = new THREE.Mesh(new THREE.CircleGeometry(.045, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .95, depthTest: false, depthWrite: false, fog: false }));
  const hRing = new THREE.Mesh(new THREE.RingGeometry(.075, .1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x00aeef, transparent: true, opacity: .95, depthTest: false, depthWrite: false, fog: false }));
  hSpot.visible = hRing.visible = false; hSpot.renderOrder = 7; hRing.renderOrder = 5; W.scene.add(hSpot, hRing);
  const hideHand = () => { hIn.visible = hOut.visible = hNorm.visible = hSpot.visible = hRing.visible = false; };
  const deg = 180 / Math.PI;
  function angleArt(th, blind) {   // the plane of the two rays: the mirror below, its normal up, the same angle on both sides (a diagram, not the world)
    if (blind) return angleArt(th).replace(/<line x1="160" y1="104" x2="[^"]*" y2="[^"]*" stroke="#e39a00"[^>]*\/>/, '').replace(/<path d="M160 70A[^>]*\/>/, '')     // slice 4: before the bet, the outgoing half is a "?"
      .replace(/(<text[^>]*>\d+°<\/text>)(<text[^>]*>)\d+°<\/text>/, '$1$2?</text>').replace(/<text x="[^"]*" y="[^"]*" font-size="12" font-weight="700" fill="#5a4200">[^<]*<\/text>/, '').replace('id="hAng"', 'id="hAng" data-blind="1"');
    const a = Math.min(85, Math.max(3, th)) / deg, L = 76, cx = 160, cy = 104, ix = cx - Math.sin(a) * L, iy = cy - Math.cos(a) * L, ox = cx + Math.sin(a) * L, arc = r => `M${cx - Math.sin(a) * r} ${cy - Math.cos(a) * r}A${r} ${r} 0 0 1 ${cx} ${cy - r}`;
    const arc2 = r => `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx + Math.sin(a) * r} ${cy - Math.cos(a) * r}`, n = Math.round(th);
    return `<div class="art d-ang" id="hAng"><svg viewBox="0 0 320 122" direction="ltr" role="img" aria-label="${plain('r5.hand.angAria', { n })}"><rect width="320" height="122" fill="#eef4fa"/><line x1="70" y1="${cy}" x2="250" y2="${cy}" stroke="#17365e" stroke-width="6" stroke-linecap="round"/>`
      + `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="24" stroke="#00aeef" stroke-width="2.5" stroke-dasharray="6 5"/><line x1="${ix}" y1="${iy}" x2="${cx}" y2="${cy}" stroke="#e39a00" stroke-width="4" stroke-linecap="round"/><line x1="${cx}" y1="${cy}" x2="${ox}" y2="${iy}" stroke="#e39a00" stroke-width="4" stroke-linecap="round"/>`
      + `<path d="${arc(34)}" fill="none" stroke="#17365e" stroke-width="2"/><path d="${arc2(34)}" fill="none" stroke="#17365e" stroke-width="2"/><text x="${cx - Math.sin(a / 2) * 52}" y="${cy - Math.cos(a / 2) * 52 + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="#17365e" paint-order="stroke" stroke="#eef4fa" stroke-width="4">${n}°</text><text x="${cx + Math.sin(a / 2) * 52}" y="${cy - Math.cos(a / 2) * 52 + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="#17365e" paint-order="stroke" stroke="#eef4fa" stroke-width="4">${n}°</text>`
      + `<text x="${ix - 6}" y="${iy + 4}" text-anchor="end" font-size="12" font-weight="700" fill="#5a4200">${plain('r5.hand.in')}</text><text x="${ox + 6}" y="${iy + 4}" font-size="12" font-weight="700" fill="#5a4200">${plain('r5.hand.out')}</text><text x="${cx}" y="16" text-anchor="middle" font-size="12" font-weight="700" fill="#007aa8">${plain('r5.hand.normal')}</text></svg></div>`;
  }
  // ------------------------------------------------------------------ 6: three ways up the mountain
  // move Ingrid along a way (a scene: she cannot steer), the clock running with her; the place she reaches is arrived at silently
  function travel(pts, min, sec, { onStep, done } = {}) {
    const s = S(), t0 = s.t, L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = k => { const d = k * L[L.length - 1]; let i = 1; while (i < L.length - 1 && L[i] < d) i++; const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; };
    const o = { k: 0 }, upd = () => { const [x, z] = at(o.k); walker.teleport(x, z); walker.st.heading = Math.atan2(pts[pts.length - 1][0] - x, pts[pts.length - 1][1] - z); K.setTime(t0 + min * o.k); onStep?.(o.k, x, z); };
    const fin = () => { o.k = 1; upd(); s.t = t0 + min; K.setTime(s.t); K.save(); K.costs(); done(); };
    if (RM) { fin(); return; } gsap.to(o, { k: 1, duration: sec, ease: 'power1.inOut', onUpdate: upd, onComplete: fin });
  }
  function landAt(id) { const s = S(); s.from = id; s.at = id; s.routes[s.routes.length - 1].push(id); if (!s.visited.includes(id)) s.visited.push(id); K.save(); }
  function doRide() {                                                                       // p2.ride: tap when the cabin leaves the shadow
    const s = S(), RD = D('p2.ride'), t0 = s.t; scene = 'ride'; K.hold(); cam.stop(); cam.mode = 'free';
    let press = null, first = null; const cab = W.cabin, c = W.camera, off = new THREE.Vector3(9, 2.2, 7);
    K.card({ text: RD.text, btns: [{ l: RD.button, id: 'sun', cls: 'go', f: () => { if (press !== null) return; press = sunlit(cab.position, W.sunV, .3); sfx(press ? 'good' : 'bad'); const b = $('#dock [data-act="sun"]'); if (b) b.disabled = true; } }] });
    const o = { k: 0 }, upd = () => { W.setCabin(o.k); K.setTime(t0 + 20 * o.k); if (first === null && sunlit(cab.position, W.sunV, .3)) first = o.k; c.position.copy(cab.position).add(off); c.lookAt(cab.position.x, cab.position.y - .4, cab.position.z); };
    const fin = () => { o.k = 1; upd(); s.t = t0 + 20; K.setTime(s.t); walker.teleport(PLACES.cable.x - .8, PLACES.cable.z + .6); landAt('cable'); K.costs();
      const key = press === null ? (first === null ? 'x.ride.none' : 'x.ride.missed') : press ? 'x.ride.ok' : 'x.ride.early', n = press ? K.gain('blocks') : false;   /* slice 7: a timing tap, seen only */ K.note('ride', 'x.n.ride');
      K.card({ tag: h('x.seenTag'), text: h(key), extra: K.ideaLine('blocks', n), btns: next(() => { scene = ''; W.setCabin(0); if (!onArrive('cable')) K.hub(); }) }); };
    if (RM) { fin(); return; } gsap.to(o, { k: 1, duration: 9, ease: 'none', onUpdate: upd, onComplete: fin });
  }
  function doPath() {                                                                       // the forest path, straight up to the ledge; it crosses the shadow edge
    const s = S(); scene = 'path'; let crossed = null, was = K.litHere();
    frame(new THREE.Vector3(0, 24, -44), 125, .45, .12, 50);
    K.card({ text: h('x.path.1'), btns: [] });
    const m = PLACES.mirror; travel([[walker.P.x, walker.P.z], [-3, -14], [4, -30], [-3, -48], [2, -62], [m.x - .6, m.z + .4]], 40, 9, {
      onStep: (k, x, z) => { const l = K.litHere(); if (l !== was && crossed === null && l) { crossed = s.t; toast(plain('x.path.edge'), 2200, 'good'); sfx('found'); } was = l; },
      done: () => { landAt('mirror'); K.note('path', 'x.n.path');
        K.card({ tag: h('x.seenTag'), text: h(crossed !== null ? 'x.path.sun' : 'x.path.shade'), btns: next(() => { scene = ''; if (!onArrive('mirror')) K.hub(); }) }); } });
  }
  function doScooter() {                                                                    // the plumber takes her up for the torch
    K.card(Object.assign(K.PLUMBER(), { text: h('x.scooter.ask'), btns: [{ l: h('x.scooter.yes'), id: 'scooter-go', cost: 10, cls: 'go', f: () => {
      const s = S(); s.bag = s.bag.filter(k => k !== 'torch'); s.loc.torch = 'plumber'; K.hud(); scene = 'scooter';
      frame(new THREE.Vector3(25, 18, -40), 110, .9, .2, 50); K.card({ text: h('x.scooter.go'), btns: [] });
      const c = PLACES.cable; travel([[walker.P.x, walker.P.z], [16, -12], [30, -30], [37, -62], [c.x - .8, c.z + .6]], 10, 6, {
        onStep: (k, x, z) => people.put('plumber', x + .5, z + .4),
        done: () => { landAt('cable'); K.note('scooter', 'x.n.scooter'); K.card(Object.assign(K.PLUMBER(), { text: h('x.scooter.bye'), btns: next(() => { scene = ''; people.place('plumber', null); K.setTime(S().t); if (!onArrive('cable')) K.hub(); }) })); } });
    } }, { l: h('back'), id: 'scooter-no', f: K.hub }] }));
  }

  // ------------------------------------------------------------------ 10: the shadow edge on the north wall
  // round 6, fix round Y: a soft cyan glow lying on the slope (was a level flat ring that hovered over the steep wall by the mirror ledge)
  const flagRing = groundGlow({ onSlope: true, opacity: .75 });
  flagRing.visible = false; flagRing.renderOrder = 4; W.scene.add(flagRing);
  const flagEl = document.createElement('span'); flagEl.className = 'o-pin d-flag'; flagEl.hidden = true; $('#open').append(flagEl);
  const fv = new THREE.Vector3();
  // the edge at x: going north from the town, the first point in the sun (the ridge's shadow lies over the town and the foot of the wall)
  function edgeZ(x, t) { const sd = sunDir(sunAngles(K.DOY, t / 60)); if (sd.y <= 0) return null; for (let z = 14; z > -100; z -= .35) if (sunlit(fv.set(x, H(x, z) + .1, z), sd, 1)) return z; return null; }
  let lastLit = null, edgeT = 0;
  function edgeWatch(dt, t) {
    if (SQGAME) return;   // round 8: no stop-and-card at the shadow's edge in v3's square + world mode
    const s = S(); if (t - edgeT < .35) return; edgeT = t;
    const ok = s.started && !s.won && !scene && K.mode === 'hub' && !K.busy && !s.at && !s.x.edge && walker.P.z < -12 && walker.P.z > -95 && Math.abs(walker.P.x) < 70 && dockHidden();
    if (!ok) { lastLit = null; return; }
    const l = K.litHere(); if (lastLit !== null && l !== lastLit) { lastLit = null; edgeStop(); return; } lastLit = l;
  }
  function edgeStop(back) {   // back: the place to walk on to afterwards when she was stopped on arriving (round 6, C)
    const s = S(), x0 = walker.P.x, z0 = edgeZ(x0, s.t); if (z0 === null) return;
    const wayId = walker.st.way?.id || back, onward = () => { K.hub(); if (wayId) K.goPlace(wayId); };
    walker.cancelWay(); walker.teleport(x0, z0 + .05); s.x.edge = { x: x0, z: z0, t: s.t }; K.save(); placeFlag(); sfx('found');
    frame(new THREE.Vector3(x0, H(x0, z0) + .8, z0), 18, .35, .25, 54);
    K.card({ text: h('x.edge.1'), btns: [{ l: h('x.edge.watch'), id: 'edge-watch', cost: 20, cls: 'go', f: () => {
      const z1 = edgeZ(x0, s.t + 20) ?? z0, dz = z1 - z0, right = Math.abs(dz) < .3 ? 2 : dz > 0 ? 0 : 1;
      askRaw({ q: h('x.edge.q'), opts: [h('x.edge.o1'), h('x.edge.o2'), h('x.edge.o3')], right, keep: true, then: ok => K.spend(20, () => {
        sfx(ok ? 'good' : 'bad'); K.tried?.('blocks'); const n = ok ? K.gain('blocks', true) : K.gain('blocks'); if (ok) K.log?.('edge'); K.note('edge', 'x.n.edge');   /* slice 7: a RIGHT prediction of the edge is the deed for "the mountain blocks a low sun"; a wrong one: seen */
        K.card({ tag: h('x.seenTag'), text: (ok ? h('x.edge.right') + ' ' : '') + h(right === 2 ? 'x.edge.same' : dz > 0 ? 'x.edge.down' : 'x.edge.up', { n: Math.round(Math.abs(dz) * 10), t: fmt(s.x.edge.t) }), extra: K.ideaLine('blocks', n), btns: next(onward) });
      }) });
    } }, { l: h('x.edge.skip'), id: 'edge-skip', cost: 0, f: onward }] });
  }
  const lastRing = groundGlow({ opacity: .8 });                                   // round 6 Y: a soft glow (was a flat ring)
  lastRing.visible = false; lastRing.renderOrder = 4; W.scene.add(lastRing);
  function lastTick() { const m = S().m, on = !!m.last && !m.shown && !!document.querySelector('#yaw'); lastRing.visible = on; if (on) { lastRing.position.set(m.last.x, H(m.last.x, m.last.z) + .1, m.last.z); lastRing.scale.setScalar(THREE.MathUtils.clamp(W.camera.position.distanceTo(lastRing.position) / 30, 1, 6)); } }
  function placeFlag() { const e = S().x.edge; flagRing.visible = !!e; flagEl.hidden = !e; if (!e) return; layGlow(flagRing, H, e.x, e.z, .06); flagEl.textContent = h('x.edge.flag', { t: fmt(e.t) }).replace(/<[^>]+>/g, ''); }
  function flagTick() { if (!flagRing.visible) return; const k = THREE.MathUtils.clamp(W.camera.position.distanceTo(flagRing.position) / 14, 1, 8); flagRing.scale.setScalar(.32 * k); layGlow(flagRing, H, S().x.edge.x, S().x.edge.z, .05 + .02 * k);
    { const dP = Math.hypot(walker.P.x - S().x.edge.x, walker.P.z - S().x.edge.z); flagRing.material.opacity = .75 * THREE.MathUtils.clamp(dP / (.32 * k), .3, 1); }   // round 6 Y: faint while she stands in it (on the steep slope it lies over her feet)
    const sc = W.toScreen(fv.copy(flagRing.position).add(new THREE.Vector3(0, .6 * k, 0))), show = !sc.behind && sc.x > 30 && sc.x < innerWidth - 30 && sc.y > 60 && sc.y < innerHeight - 30;
    if (show) flagEl.style.transform = `translate(${sc.x.toFixed(1)}px, ${sc.y.toFixed(1)}px) translate(-50%, -100%)`; if (flagEl.hidden === show) flagEl.hidden = !show; }

  // ------------------------------------------------------------------ 1 and 3: sending the big mirror's light
  // the send buttons: a child who sends again and again without thinking must bet first; anyone may bet
  function sendBtns(cost, send, redraw) {
    // round 5 slice 4: "bet first" makes the bet a real guess. Choosing it hides the reflected ray, its landing mark and the diagram's
    // outgoing half (day.js aimRays reads m.blind); she may still turn the mirror; the three bets are the send buttons, and the send
    // reveals where the light really goes. "No bet" brings the live rays back. Slice 2: a free choice, after Thor's hint the marked one
    // slice 7: every send is a prediction (day.js asks for her mark on the town first), so there is no separate "bet" any more
    return [{ l: h('aim.send'), id: 'send', cost, cls: 'go', f: () => send(cost) }];
  }
  const cablePts = W.cableCurve.getPoints(40), seg = new THREE.Vector3(), segD = (p, a, b) => { seg.subVectors(b, a); const t = THREE.MathUtils.clamp(fv.subVectors(p, a).dot(seg) / seg.lengthSq(), 0, 1); return p.distanceTo(fv.copy(a).addScaledVector(seg, t)); };
  function beamOnCable() { const a = M2.pos, b = M2.hit; if (!b) return false; let best = 1e9; const q = new THREE.Vector3(); for (let k = 0; k <= 50; k++) { q.lerpVectors(a, b, k / 50); for (let i = 0; i < cablePts.length - 1; i++) best = Math.min(best, segD(q, cablePts[i], cablePts[i + 1])); } return best < 2.5; }
  // after every send (not the frost): the bet, the consequences, then the usual answer (done(extraHTML)); Thor's word on the way of playing
  // o: { marked, markOk } (slice 7: her mark on the town was where the light landed when it was sent)
  function afterSend(d, HIT_R, done, o = {}) {
    const s = S(), m = s.m, p = s.prof, hit = M2.hit, t = s.t; p.sends++; m.last = hit ? { x: hit.x, z: hit.z } : null;
    let extra = '', thor = null;
    if (o.marked) { p.bets++; if (o.markOk) p.betsRight++; if (p.betsRight >= 2 && !p.harder && d > HIT_R) { p.harder = true; thor = 'x.thor.harder'; } } else p.blind++;
    if (d <= HIT_R && p.harder) { const inRing = d <= RING_R; if (inRing) p.ringHit = true; extra += `<p class="d-info${inRing ? ' new' : ''}">${h(inRing ? 'x.ring.hit' : 'x.ring.near')}</p>`; }
    K.save(); onTime(t);
    const chain = [];
    if (t < 780 && !(s.x.dazzle > t) && beamOnCable()) chain.push(dazzle);                      // 3
    else if (d > HIT_R && hit && !s.x.complain && Math.hypot(hit.x - SQ.x, hit.z - SQ.z) > 7.5 && collide(hit.x, hit.z, .25, true).n) chain.push(complain);
    const go = () => { const f = chain.shift(); if (f) f(go); else done(extra, thor ? f2 => K.card(Object.assign(K.THOR(), { text: h(thor), extra: info(h('x.idea.predict')), btns: next(f2) })) : null); };
    go();
  }
  function dazzle(go) {
    const s = S(); s.x.dazzle = s.t + 20; K.save(); K.light.events?.dazzled('operator'); sfx('bad'); const c = W.cabin.position; frame(new THREE.Vector3(c.x, c.y - .4, c.z), 14, .9, .2);
    K.card(Object.assign(K.OPERATOR(), { text: h('x.dazzle.op'), extra: info(h('x.dazzle.idea')), btns: next(go) }));
  }
  function complain(go) {
    const s = S(), hit = M2.hit, c = collide(hit.x, hit.z, .45, true); s.x.complain = { x: c.x, z: c.z }; K.save(); K.light.events?.dazzled('neighbour'); onTime(s.t);
    frame(new THREE.Vector3(c.x, H(c.x, c.z) + .6, c.z), 10, Math.atan2(-c.x, -c.z - 1), .3);
    K.card(Object.assign(WHO.neighbour(), { text: h('x.complain.1'), btns: [{ l: h('x.complain.sorry'), id: 'sorry', cost: 0, cls: 'go', f: () => K.spend(0, () => K.card(Object.assign(K.THOR(), { text: h('x.dazzle.idea'), btns: next(go) }))) }] }));
  }

  // ------------------------------------------------------------------ 15: the light lands in the square
  function onHit() {
    const s = S(), hit = M2.hit; if (!hit) return '';
    if (!s.x.alive) { s.x.alive = { x: hit.x, z: hit.z }; if (!s.prof.lit || s.prof.lit.day !== s.day) s.prof.lit = { t: s.t, day: s.day }; K.save(); }
    onTime(s.t); frame(new THREE.Vector3(hit.x, hit.y + .1, hit.z + .2), 3, .35, .22);
    return info(h('x.alive.1'));
  }

  // ------------------------------------------------------------------ 23: one degree is 29 metres
  function degreeOk() { const s = S(), m = s.m; return s.at === 'mirror' && m.open && m.shown && !m.frost && !m.motor && !!M2.hit && K.spotDist() < 12 && s.t >= 660; }
  function degreeBtn(back) { return degreeOk() ? [{ l: h('x.a.degree'), id: 'degree', cost: 5, f: () => doDegree(back) }] : []; }
  function doDegree(back) {
    K.spend(0, () => stepAsk('p3.degree-predict', ok => {
      const s = S(), m = s.m, a = M2.hit.clone(), OD = D('p3.one-degree');
      people.put('baker', a.x, a.z); frame(new THREE.Vector3(a.x + 1.45, a.y + .1, a.z), 5, .1, .85);
      K.card({ text: OD.text, btns: [{ l: OD.button, id: 'one-degree', cls: 'go', f: () => {
        const b0 = $('#dock [data-act="one-degree"]'); if (b0) b0.disabled = true; sfx('click');
        const o = { v: m.turn }; gsap.to(o, { v: m.turn + 1, duration: RM ? .05 : 1.2, ease: 'power2.inOut', onUpdate: () => { m.turn = o.v; K.setTime(s.t); }, onComplete: () => {
          m.turn = Math.round(o.v); K.setTime(s.t); const b = M2.hit ? M2.hit.clone() : a, moved = a.distanceTo(b) * 10, steps = Math.round(moved / .7);
          people.put('baker', b.x, b.z, RM ? 0 : 2.6); K.note('degree', 'x.n.degree');
          setTimeout(() => K.card({ tag: h('x.seenTag'), text: seen('p3.degree-seen', ok, { m: Math.round(moved) }), extra: info(h('x.degree.count', { n: steps })), btns: [{ l: h('x.degree.back'), id: 'degree-back', cost: 0, cls: 'go', f: () => { m.turn -= 1; K.setTime(s.t); K.save(); onTime(s.t); back ? back() : K.hub(); } }] }), RM ? 100 : 2700);
        } });
      } }] });
    }));
  }

  // ------------------------------------------------------------------ 24: keep in the light, then the motor holds it
  const KEEP_MIN = 20, KEEP_SEC = 20;
  function keepBtn() { const s = S(); if (s.t + 5 + KEEP_MIN >= K.LIT()[1]) return null; return { l: h('x.keep.btn'), id: 'keep', cost: 5 + KEEP_MIN, f: doKeep }; }
  function doKeep() {
    stepAsk('p3.hour-predict', ok => K.spend(5, () => {
      const s = S(), m = s.m, hit = M2.hit; scene = 'keep'; K.closeCard();
      walker.teleport(hit.x, hit.z); landAt('square'); K.release(); walker.st.yaw = Math.PI; walker.st.lastDrag = 1e9;   // the keys move her north/south/east/west as seen from this camera
      const mid = new THREE.Vector3(), cp = new THREE.Vector3(); walker.st.cam = (c, dt) => { const hh = M2.hit || SQ; mid.set((walker.P.x + hh.x) / 2, 0, (walker.P.z + hh.z) / 2); mid.y = H(mid.x, mid.z) + .05; const d = Math.hypot(walker.P.x - hh.x, walker.P.z - hh.z); cp.set(mid.x, mid.y + 2.6 + d * .35, mid.z + 3 + d * .3); c.position.lerp(cp, 1 - Math.pow(.02, dt)); c.lookAt(mid); };
      const bar = document.createElement('div'); bar.className = 'd-keep'; bar.setAttribute('role', 'status');
      bar.innerHTML = `<p>${h('x.keep.how')}</p><div class="meter" aria-hidden="true"><i></i></div><b class="num" id="xKeepP">0%</b>`; $('#open').append(bar);
      let inT = 0, allT = 0; const t0 = s.t, o = { k: 0 }; let last = performance.now();
      const upd = () => { const now = performance.now(), dt = Math.min(.2, (now - last) / 1000); last = now; K.setTime(t0 + KEEP_MIN * o.k);
        const hh = M2.hit, inL = hh && Math.hypot(walker.P.x - hh.x, walker.P.z - hh.z) < 1.7; allT += dt; if (inL) inT += dt;
        const pc = Math.round(inT / Math.max(allT, .001) * 100); bar.querySelector('i').style.width = pc + '%'; $('#xKeepP').textContent = pc + '%'; bar.classList.toggle('out', !inL); };
      const fin = () => { scene = ''; walker.st.cam = null; walker.st.lastDrag = -9; s.t = t0 + KEEP_MIN; K.setTime(s.t); bar.remove(); K.save(); K.costs();
        const pc = allT ? Math.round(inT / allT * 100) : 0, n = false; if (!s.sawSlide) { s.sawSlide = true; K.log?.('slide'); } if (Math.hypot(walker.P.x - PLACES.square.x, walker.P.z - PLACES.square.z) > PLACES.square.r) s.at = ''; K.note('keep', 'x.n.keep'); walker.cancelWay();
        K.card({ tag: h('x.seenTag'), text: h('x.keep.res', { p: pc }) + ' ' + seen('p3.hour-seen', ok), extra: K.ideaLine('moves', n), btns: next(() => K.card(Object.assign(K.THOR(), { text: D('p3.computer-intro').text,
          btns: [{ l: h('a.motor'), id: 'motor', cost: 5, cls: 'go', f: () => { scene = '';
            // the motor holds the light in the square where she stands; if the sun has pushed her off the square, she runs back to its middle with the light
            const q = walker.P, far = Math.hypot(q.x - SQ.x, q.z - SQ.z) > 4, to = far ? { x: SQ.x + .3, z: SQ.z + .5 } : { x: q.x, z: q.z };
            if (far) { const a = { x: q.x, z: q.z }, o = { k: 0 }; gsap.to(o, { k: 1, duration: RM ? .01 : 1.2, ease: 'power2.inOut', onUpdate: () => walker.teleport(a.x + (to.x - a.x) * o.k, a.z + (to.z - a.z) * o.k), onComplete: () => { scene = ''; s.at = 'square'; } }); scene = 'run'; }
            m.at = to; s.x.alive = { ...to }; K.doMotor(D('p3.computer-seen').text); } }, { l: h('x.keep.later'), id: 'keep-later', cost: 0, f: () => { scene = ''; m.shown = false; m.hit = false; K.setTime(s.t); K.hub(); } }] }))) });
      };
      if (RM) { o.k = 1; upd(); fin(); return; }
      gsap.to(o, { k: 1, duration: KEEP_SEC, ease: 'none', onUpdate: upd, onComplete: fin });
    }), { tag: false });
  }

  // ------------------------------------------------------------------ 4: never stuck: a hint from the nearest villager
  // round 5: the hint points to where the children can DO the missing idea (an idea only seen still counts as missing)
  // slice 7: the places are where a DEED for it can be done: the shadow edge on the way up to the mirrors and the glove behind
  // Grandfather (blocks), the small mirror and the torch in the town's shade (returns), the big mirror (moves)
  const sunAt = (id, t) => sunlit(fv.set(PLACES[id].x, H(PLACES[id].x, PLACES[id].z) + .12, PLACES[id].z), sunDir(sunAngles(K.DOY, t / 60)), 1);
  const gfFree = () => { const g = S().gf; return !g || (!g.carried && !g.returned && !g.around); };
  const IDEA_AT = { straight: [['school', () => true]], blocks: [['home', () => gfFree()], ['mirror', () => !S().x.edge]],
    reflect: [['ridge', t => sunAt('ridge', t)], ['cable', t => sunAt('cable', t)]], moves: [['mirror', () => S().m.open]], returns: [['home', () => true]] };   // Grandfather and his glove are in front of Ingrid's house; the town is in shade all day
  // what the deed there needs in the bag (the torch for the bench and the glove, the small mirror)
  const NEED = { straight: { school: 'torch' }, reflect: { ridge: 'mirror', cable: 'mirror' }, blocks: { home: 'torch' }, returns: { home: 'mirror' } };
  // "show me" at the top of the ladder: walk there and mark the one control that STARTS the deed (never the deed itself)
  const GUIDE = { straight: { school: 'pipe' }, blocks: { home: 'bag:torch' }, reflect: { ridge: 'flash', cable: 'bag:mirror' }, moves: { mirror: 'aim' }, returns: { home: 'bag:mirror' } };
  const NEEDK = { 'blocks.torch': 'r6c.hint.need.torch.glove', 'straight.torch': 'r6c.hint.need.torch.cellar' };   // the old cellar line said the torch waits at home, wherever it lay   // round 6, C: the torch for Grandfather's glove (the cellar's line named the cellar)
  const HKEY = { 'blocks.mirror': 'r5f.hint.blocks.mirror', 'blocks.home': 'r5f.hint.blocks.square', 'returns.home': 'r5f.hint.returns.square' };
  const sayEl = document.createElement('div'); sayEl.className = 'd-say'; sayEl.hidden = true; sayEl.setAttribute('role', 'status'); $('#open').append(sayEl);
  let sayT = 0;
  const dockHidden = () => $('#dock').hidden && $('#sheet').hidden;
  function act() { idle = 0; if (!sayEl.hidden) hideSay(); }
  function hideSay() { clearTimeout(sayT); if (RM) { sayEl.hidden = true; return; } gsap.to(sayEl, { autoAlpha: 0, y: -8, duration: .3, onComplete: () => { sayEl.hidden = true; } }); }
  // slice 7: one step per press, never the same line twice; between steps an attempt is needed wherever one can be made there
  // (S.prof.tries[idea] counts her committed tries). Level 1 says where; 2 what to look at; 3 one step; 4 "show me" (it walks her
  // there and marks the control that starts the deed); then the ladder says it ends and names the place, and the next press moves on
  // to the next idea. Nothing in the ladder ever completes a deed for her.
  function hint() {
    const s = S(), t = s.t, { x, z } = walker.P, hl = (s.prof.hl ||= {}), tries = s.prof.tries || {}; let best = null;
    for (const id in IDEA_AT) { if (K.holds(id) || (hl[id] && hl[id].lvl >= 5)) continue; for (const [pl, ok] of IDEA_AT[id]) { if (!ok(t)) continue; const p = PLACES[pl], d = Math.hypot(p.x - x, p.z - z); if (!best || d < best.d) best = { id, pl, d }; } }
    let line, lvl = 0, show = false;
    const go = pl => pl === s.at ? h('x.hint.here') : h('x.hint.go', { p: pname(pl) });
    if (best) {
      const e = (hl[best.id] ||= { lvl: 0, pl: '', been: false, tries: 0 });
      const need = NEED[best.id]?.[best.pl], at = need && s.loc[need], lacks = need && !K.inBag(need) && PLACES[at];
      // may it climb? level 1 always; to 2 she must have been at the place; to 3 and 4 she must have tried since the last step
      // (or nothing can be tried yet: the thing it needs is not in her bag)
      // round 6, C: the ladder never sticks. A step also climbs when she fetched the thing the last step sent her for (e.need now in
      // the bag), or when she pressed once more after "try first" (e.asked): a child who does not know what to try is never left
      // with the same answer twice (it was 1, 2, 2, 2... and "show me" never came)
      const tried = (tries[best.id] || 0) > (e.tries || 0), there = e.been || s.at === e.pl, fetched = !!e.need && K.inBag(e.need);
      const climb = !e.lvl || (e.lvl === 1 ? there || !!lacks || !!e.asked : e.lvl >= 4 ? true : tried || !!lacks || fetched || !!e.asked);
      if (!climb) { line = e.lvl === 1 ? go(e.pl || best.pl) + ' ' + h('x.hint.' + best.id) : h('r5f.hint.tryFirst', { p: pname(e.pl || best.pl) }); lvl = e.lvl; e.asked = true; }
      else {
        e.lvl += 1; e.pl = best.pl; e.been = false; e.tries = tries[best.id] || 0; e.asked = false; e.need = ''; lvl = e.lvl;
        if (lvl >= 2) K.helpUp?.(best.id, 'hinted');
        const hk = HKEY[best.id + '.' + best.pl] || `r5.hint.${best.id}.${best.pl}`;
        if (lvl >= 5) line = h('r5f.hint.end', { p: pname(best.pl) });
        else line = go(best.pl) + ' ' + (lvl === 1 ? h('x.hint.' + best.id) : lvl >= 4 && GUIDE[best.id]?.[best.pl] ? h('r6c.hint.show') : h(`${hk}.${Math.min(lvl, 3)}`));   // round 6, C: step 4 offers "show me" in its own words (it repeated step 3)
        // the deed there needs a thing she has not got (the torch, the small mirror): from level 2 the hint says where it lies
        if (lvl >= 2 && lvl < 5 && lacks) { line = go(at) + ' ' + h(lvl >= 4 ? 'r6c.hint.show' : NEEDK[best.id + '.' + need] || 'r5.hint.need.' + need);   /* round 6, C: step 4 says it in its own words here too */ e.need = need; best = Object.assign({}, best, { pl: at, take: need }); }
        show = lvl < 5 && (best.take ? lvl >= 3 : lvl >= 4 && !!GUIDE[best.id]?.[best.pl]);
      }
    }
    else line = K.holds('straight') && K.holds('blocks') && K.holds('reflect') && !s.m.open ? go('mirror') + ' ' + h('x.hint.gate') : h('r5f.hint.none');
    // who says it: the nearest villager in sight, else Thor
    let who = null, wd = 30; for (const id of ['plumber', 'operator', 'baker', 'kids']) { const o = people.all[id]; if (!o.mesh.visible) continue; const d = Math.hypot(o.mesh.position.x - x, o.mesh.position.z - z); if (d < wd) { wd = d; who = id; } }
    const name = who ? h(who === 'plumber' ? 'who.plumber' : who === 'operator' ? 'who.operator' : 'x.who.' + who) : h('thor');
    sayEl.innerHTML = `<div class="av">${who ? `<img alt="" src="${asset(WHO_IMG[who])}">` : troll('point')}</div><div><small>${name}</small><p>${line}</p>${show ? `<button type="button" class="btn primary" id="dShowMe" data-idea="${best.id}"><span class="l">${h('r5.job.showBtn')}</span><span class="c">${h('free')}</span></button>` : ''}</div>`;
    if (show) $('#dShowMe').onclick = () => { sfx('click'); hideSay(); s.guide = { idea: best.id, pl: best.pl, act: best.take ? 'take:' + best.take : GUIDE[best.id][best.pl] }; K.helpUp?.(best.id, 'shown'); K.save(); if (s.at === best.pl) K.hub(); else K.goPlace(best.pl); };
    sayEl.dataset.lvl = lvl;
    sayEl.dataset.idea = best ? best.id : 'none'; sayEl.dataset.who = who || 'thor'; sayEl.hidden = false; s.prof.hints++; K.save(); sfx('found');
    if (!RM) gsap.fromTo(sayEl, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .35, ease: 'power3.out' }); else gsap.set(sayEl, { autoAlpha: 1, y: 0 });
    clearTimeout(sayT); sayT = setTimeout(hideSay, show ? 20000 : 12000);
  }
  function idleTick(dt) {
    const s = S(); if (!s.started || s.won || scene || K.mode !== 'hub' || K.busy || !dockHidden() || walker.st.intro > 0) return;
    idle += Math.min(dt, .2); if (idle > s.prof.idleMax) s.prof.idleMax = Math.round(idle);
    if (idle >= IDLE.s) { idle = 0; hint(); }
  }

  // for tools/play-open-day.mjs: the turn of the big mirror whose light lands on 'cable' (across the cable line), 'house', 'L' (left of
  // the square, a near miss) or 'C' (in the small ring), sent at minute t
  function findTurn(kind, t) {
    const s = S(), m = s.m, keep = { turn: m.turn, tilt: m.tilt, shown: m.shown }, id = K.idealAt(t), out = [];
    for (let v = m.lo; v <= m.hi; v++) { m.turn = v; m.tilt = id.tilt; m.shown = true; K.setTime(t); const hh = M2.hit; if (!hh) continue; const d = Math.hypot(hh.x - SQ.x, hh.z - SQ.z);
      const ok = kind === 'cable' ? beamOnCable() : kind === 'house' ? d > 7.5 && !beamOnCable() && !!collide(hh.x, hh.z, .25, true).n : kind === 'L' ? d > 6.5 && d < 25 && hh.x > SQ.x && !collide(hh.x, hh.z, .25).n && !beamOnCable() : d < RING_R * .6;
      if (ok) out.push({ v, d }); }
    Object.assign(m, keep); K.setTime(s.t); out.sort((a, b) => a.d - b.d); return out.length ? out[kind === 'house' || kind === 'cable' ? out.length >> 1 : 0].v : null;
  }
  W.tick.push((dt, t) => { idleTick(dt); edgeWatch(dt, t); flagTick(); lastTick(); });
  function newDay() { placeFlag(); flashBeam.visible = false; hideHand(); }
  return {
    rod, dot: () => { const m = hSpot.clone(); m.material = hSpot.material.clone(); m.visible = false; W.scene.add(m); return m; }, angleArt,
    IDLE, get scene() { return scene; }, set scene(v) { scene = v; }, onTime, actions, onArrive, afterSend, sendBtns, degreeBtn, onHit, keepBtn, act, newDay, placeFlag, hint, edgeZ,
    get idle() { return idle; }, set idle(v) { idle = v; }, RING_R, findTurn,
  };
}
