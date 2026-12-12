// The open valley, slice 1 (docs/open-world-plan.md): a world clock, free walking and seven places. Runs only behind ?open=1;
// the linear journey (main.js → parts.js) is the default and is not changed. Nothing plays at the places yet: arrive(place)
// is the hook the encounter director of slice 2 plugs into.
import gsap from 'gsap';
import * as THREE from 'three';
import { H } from '../world.js';
import { sunlit, sunAngles, sunDir } from './light-core.js';   // step 1: the one light rule
import { $, RM, newRun } from '../ui.js';
import { U } from '../content.js';
import { audioStart, setMuted, isMuted, sfx } from '../audio.js';
import { S, save, reset } from './state.js';
import { PLACES, ORDER, buildObstacles, inside, ground, blocked, addSolids } from './places.js';
import { walkFix } from './walkfix.js';
import { makeWalker } from './walk.js';
import { makeMarkers } from './markers.js';
import { makeProps } from './props.js';
import { makePick } from './pick.js';
import { makeRadar } from './radar.js';
import { makeDay } from './day.js';
import './open.css';
import { V3W } from './v3flag.js';         // v3 behind the doors (?v3=1, rjukan-v3-3d docs/openworld-brief_2026-12-10.md)
import { makeV3Frame } from './v3frame.js';
import { SQ, makeSqFrame } from './sqframe.js';
import { makeSqLife } from './sqlife.js';   // round 8 slice 1 (?sq=1 only)
import { makeSqBig } from './sqbig.js';   // round 8 slice 2 (?sq=1 only): the big mirrors obey the rule
import { makeSqHouses } from './sqhouses.js';   // 2026-12-11: code-built houses in place of the picture houses (?sq=1 only)   // v3's square + this world outside it (?v3=1&sq=1, inside v3's page)
import { squareMode } from '../life/flag.js';   // the living-square preview (2026-12-01): only with ?square=1
import { startSquare } from '../life/square.js';   // (a static import keeps the game one bundle; nothing in it runs without the flag)
import './compact.js'; // round 5 slice 7: the screen at 1366x768 (the day strip, the notice lane, the place card keeps clear)

export const OPEN = new URLSearchParams(location.search).get('open') === '1';
const name = id => U('open.place.' + id);

export function startOpen(G) {
  const W = G.world, q = new URLSearchParams(location.search);
  const SQUARE = squareMode();   // living square (src/life): watch-only, no intro, no arrivals, never saves
  if (q.get('fresh') === '1') reset();                                              // QA and "start again": ?open=1&fresh=1
  newRun(); document.body.classList.add('is-open'); if (q.get('dev') === '1' || location.hash === '#dev') document.body.classList.add('dev');   // the team's "?" kit only with ?dev=1 here
  for (const s of ['#cover', '#intro', '#end', '#bar', '#handover']) $(s).hidden = true;
  // the valley as it stands before anything is solved: lamps on, no party, no prism, the three mirrors on their ledge (dark)
  W.setMoon(-45, 42); W.setLamp(true); W.fest.visible = false; W.prism.visible = false; W.rainbow.material.opacity = 0; W.bank.visible = false; W.goalRing.visible = false;
  W.showMirrors(true); for (const M of W.mirrors) M.on = false; W.alive(2);
  buildObstacles(W);
  W.openProps = makeProps(W);   // round 6 B: the woodpile, sleds, fence, bridges and Ingrid's lit window get a real look (props.js)
  walkFix(W);   // walk round (2026-11-30): cuts, real-volume trees near her, the top station as a building (walkfix.js)
  // walk round: everything drawn that stands 0.6 m or taller blocks her; again when the late pictures and models are in
  W.solidsN = addSolids(W); for (const ms of [3000, 9000, 20000]) setTimeout(() => { W.solidsN += addSolids(W); }, ms);
  // the world compiles its sky reflections again the first time the sun moves far (over a second, measured): do that now, while the
  // valley is still coming up, and not on the child's first touch of the clock
  // (also once more whenever a late model or picture has finished loading: its metal parts join the reflections then)
  { const mgr = THREE.DefaultLoadingManager, prev = mgr.onLoad; let t = 0; mgr.onLoad = () => { prev?.(); clearTimeout(t); t = setTimeout(() => W.updateEnv(), 150); }; }
  for (const ms of [1200, 4000, 9000]) setTimeout(() => W.updateEnv(), ms);

  // ---- HUD ----
  const hud = document.createElement('div'); hud.id = 'open';
  hud.innerHTML = `<div class="o-pins" id="oPins" aria-hidden="true">${ORDER.map(id => `<span class="o-pin" data-p="${id}">${name(id)}<small></small></span>`).join('')}</div><div class="o-top"><div class="o-where" role="status"><b id="oWhere"></b><small id="oGoing" hidden></small></div></div>
    <button class="btn icon o-mute" id="oMute" aria-label="${U('bar.mute')}" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="on" d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="off" d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    <div class="o-hint" id="oHint" hidden></div>
    <div class="o-clock" id="oClock" role="group" aria-label="${U('open.clock.aria')}"></div>
    <div class="o-stick" id="oStick" role="img" aria-label="${U('open.stick.aria')}"><div class="o-knob" id="oKnob"></div></div>
    <div class="o-radar" id="oRadar" role="img" aria-label="${U('open.radar.aria')}"><canvas></canvas></div>`;
  document.body.append(hud);
  const touch = matchMedia('(any-pointer: coarse)').matches;
  const showStick = () => $('#oStick').classList.add('show'); if (touch) showStick();
  addEventListener('pointerdown', e => { audioStart(); if (e.pointerType === 'touch') showStick(); }, { capture: true });
  addEventListener('keydown', () => audioStart(), { once: true });
  $('#oMute').setAttribute('aria-pressed', isMuted());
  $('#oMute').onclick = () => { audioStart(); setMuted(!isMuted()); $('#oMute').setAttribute('aria-pressed', isMuted()); $('#oMute').blur(); };   // blur: Space and Enter belong to the game again

  // ---- the pieces ----
  let markers = null, hintStep = 0, hintAt = 0, hintD = 0, wantHint = false;
  const walker = makeWalker(G, { stickEl: $('#oStick'), knobEl: $('#oKnob'), onMove: (kind, w) => {
    if (kind === 'way') { markers?.setWay(w, w ? H(w.x, w.z) : 0); going(w?.id || ''); }
    if (kind === 'reached') { markers?.setWay(null); going(''); }
  } });
  W.walkerP = walker.P;   // walk round: walkfix.js swaps the trees near her for real 3D firs
  markers = makeMarkers(W, S, walker);   // round 6 B: the walker tells the markers the suggestion and the scenes
  let day = null;
  const radar = makeRadar($('#oRadar'), { W, S, walker, north: U('open.north'), note: id => day?.costOf(id) || '', onPick: p => { if (day?.busy || walker.st.hold || document.body.classList.contains('d-hold') || document.querySelector('.modal:not([hidden]), #dock:not([hidden])')) return; /* no trip queued behind a card */ sfx('click'); if (p.id) goPlace(p.id); else walker.goTo(p.x, p.z, { r: .25 }); } });
  function goPlace(id) { const p = PLACES[id]; if (!p) return; if (S.at === id) return pop(); walker.goTo(p.x, p.z, { r: p.r * .5, id }); }
  function going(id) { const g = $('#oGoing'); g.hidden = !id; if (id) g.textContent = U('open.goingTo', { place: name(id) }); }
  function where() { $('#oWhere').textContent = S.at ? name(S.at) : U('open.valley'); }
  function pop() { if (!RM) gsap.fromTo('.o-where', { scale: 1.18 }, { scale: 1, duration: .6, ease: 'elastic.out(1,.45)' }); }

  // ---- arriving: walking into a place's ring. Slice 2 hangs the encounters here. ----
  const hooks = [], leaveHooks = [], pins = [...hud.querySelectorAll('.o-pin')], v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
  // a name never sits under the clock or the how-to card
  let rects = [], rectT = -1; const covered = (x, y) => rects.some(r => x > r.left - 60 && x < r.right + 60 && y > r.top - 4 && y < r.bottom + 30);
  function arrive(id) {
    S.at = id; if (!S.visited.includes(id)) S.visited.push(id); save(); where(); pop(); markers.burst(id); sfx('found');
    if (walker.st.way?.id === id) going('');                                         // she is here: no more "on the way to"
    const lk = PLACES[id].look; if (lk) walker.face(lk[0], lk[1]);
    for (const f of hooks) f(id);
  }
  function leave() { const was = S.at; S.at = ''; save(); where(); for (const f of leaveHooks) f(was); }
  let chipT = 0, pinTop = 66;
  W.tick.push((dt, t) => {
    const { x, z } = walker.P; let now = '';
    for (const id of ORDER) { const p = PLACES[id], d = Math.hypot(x - p.x, z - p.z); if (d < (S.at === id ? p.r * 1.35 : p.r)) { now = id; break; } }
    if (now !== S.at && !SQUARE) { if (now) arrive(now); else leave(); }
    if (t - rectT > 1) { rectT = t; rects = ['#oClock', '#oHint'].map(s => $(s)).filter(e => !e.hidden).map(e => e.getBoundingClientRect());
      pinTop = 8 + Math.max(0, ...[...document.querySelectorAll('.o-top, #oMute')].map(e => { const r = e.getBoundingClientRect(); return r.height && r.top < 80 ? r.bottom : 0; })); }
    // the places' names float over their columns (hidden behind the camera, and for the place she stands in: the top line says it)
    for (const el of pins) { const id = el.dataset.p, m = markers.all[id], p = m.p, sc = W.toScreen(v3.set(p.x, m.labelY ?? p.y + 1, p.z)), show = !sc.behind && S.at !== id && walker.st.intro === 0 && (p.far || m.dist < 30) && sc.x > 40 && sc.x < innerWidth - 40 && sc.y > 70 && sc.y < innerHeight - 40 && !covered(sc.x, sc.y);   // the three town names would pile up from across the valley
      // round 6 B (design finding 44): a tag whose place is behind a house fades out (checked a few times a second, not every frame)
      if (show && ((el._occN = (el._occN || 0) + 1) % 6 === 1 || el._occ === undefined)) { const occ = blocked(W.camera.position, v4.set(p.x, m.labelY ?? p.y + 1, p.z)); if (occ !== el._occ) { el._occ = occ; el.style.transition = 'opacity .3s'; el.style.opacity = occ ? '0' : ''; el.classList.toggle('o-behind', occ); } }
      // follow-up (2026-11-29): a tag stays whole on the screen, below the top bar (its anchor may sit near an edge)
      if (show) { const w = el.offsetWidth, hh = el.offsetHeight, cx = Math.min(Math.max(sc.x, w / 2 + 8), innerWidth - w / 2 - 8), by = Math.min(Math.max(sc.y, pinTop + hh), innerHeight - 8);
        el.style.transform = `translate(${cx.toFixed(1)}px, ${by.toFixed(1)}px) translate(-50%, -100%)`; } if (el.hidden === show) el.hidden = !show; el.classList.toggle('seen', S.visited.includes(id)); }                                // is she standing in the sun? (changes as she walks)
    // the how-to card: how to walk, then the radar; it goes away once she has walked a little
    if (hintStep === 1 && walker.st.dist - hintD > 3) { hintStep = 2; hintAt = t; showHint(U('open.how.radar')); }
    else if (hintStep === 2 && (t - hintAt > 7 || walker.st.way)) { hintStep = 3; showHint(''); }
  });
  function showHint(text) { const h = $('#oHint'); if (!text) { if (RM) h.hidden = true; else gsap.to(h, { autoAlpha: 0, y: -8, duration: .3, onComplete: () => { h.hidden = true; } }); return; }
    h.textContent = text; h.hidden = false; if (RM) gsap.set(h, { autoAlpha: 1, y: 0 }); else gsap.fromTo(h, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .35, ease: 'power3.out' }); }

  // ---- one day in Rjukan: the rules of the day loop (src/open/day.js) ----
  const setPinNote = (id, t) => { const el = pins.find(e => e.dataset.p === id)?.querySelector('small'); if (el && el.textContent !== t) el.textContent = t; };
  day = makeDay(G, { walker, goPlace, setPinNote });
  if (V3W) document.body.classList.add('v3w');
  const v3frame = V3W && !SQ ? makeV3Frame({ W, walker, rooms: day.rooms }) : null;
  const sqframe = SQ ? makeSqFrame({ W, G, walker, goPlace }) : null;
  if (SQ) makeSqHouses(W);
  const pick = makePick({ W, G, walker, people: day.people, markers, day, goPlace });   // round 6 B: hover, press and click on people, doors and signposts
  const sqLF = SQ ? sqframe.life({ day, pick }) : null;   // round 7: the valley answers her (clock, people walk, greetings, meter, moon and peaks); only in the square + world mode
  if (SQ && sqLF) makeSqLife({ W, G, walker, day, pick, tools: day.tools, LF: sqLF });   // round 8 slice 1: the hand mirror on the snow, v3's torch, the people's minds and reactions
  if (SQ && sqLF) makeSqBig({ W, G, walker, day, pick, LF: sqLF });   // round 8 slice 2: the big mirrors on the ledge: always on, aimed east of the town, clickable, hers after part 4
  hooks.push(id => day.arrive(id)); leaveHooks.push(id => day.leave(id));
  // the how-to card waits until she first steps out of her house (the house's panel comes first)
  leaveHooks.push(() => { if (!wantHint) return; wantHint = false; hintStep = 1; hintD = walker.st.dist; if (touch) showHint(U('open.how.touch')); });   // round 6, C: on a computer the day's how-to line (day.js) says it, in one design
  S.at = ''; where();
  if (!RM) gsap.from('#open > *:not(.o-hint)', { autoAlpha: 0, y: 14, stagger: .06, duration: .5, ease: 'power3.out', delay: .2 });
  const first = !S.visited.length && q.get('intro') !== '0';
  if (!SQUARE) walker.intro(first ? 3.2 : 0).then(() => day.begin(() => { goPlace('home'); wantHint = true; }));   // the mission card first, then she steps into her house   // the how-to card is for the first visit only

  // for tools/play.mjs and the next slices
  const api = { v3: v3frame, sq: sqframe, pick, S, PLACES, ORDER, inside, world: { H, isLit: sunlit, sunAngles, sunDir, THREE, ground }, walker, radar, day, markers, arrive, goPlace, onArrive: f => hooks.push(f), get blips() { return radar.blips; }, get sunV() { return W.sunV; } };
  if (window.RJ) window.RJ.open = api;
  if (SQUARE) startSquare(G, api);
  return api;
}
