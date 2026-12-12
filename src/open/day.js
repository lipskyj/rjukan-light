// "One day in Rjukan" inside the running valley (docs/open-world-plan.md, "Day loop in the valley"). The rules are the tested 2D
// prototype's (docs/day-loop-proto.html): one short winter day, 9:00 to 15:00 on 20 January; the hour moves only when the children
// act; a bag of three; five ideas; Thor wakes the mirrors for three of them; the day repeats and the journal stays.
// What the valley adds: the places are the light columns Ingrid runs to, the sun is the world's own (W.setSun, isLit), the
// villagers stand where their hour puts them, and the mirror is the real heliostat with its real beam.
// A trip costs its minutes when she ARRIVES at a place, from the last place she was at (the prototype's table): free running in
// between costs nothing, so a slow runner and a radar tap pay the same. Passing through a place on the way to another is not a stop.
import * as THREE from 'three';
import gsap from 'gsap';
import { H } from '../world.js';
import { sunlit, sunAt as sunAtHour, DOY as LIGHT_DOY } from './light-core.js';   // step 1: the one light rule
import { $, RM, toast } from '../ui.js';
import { U, CONTENT } from '../content.js';
import { sfx } from '../audio.js';
import { troll } from '../troll.js';
import { PLACES, ORDER } from './places.js';
import { makePeople, WHO_IMG } from './people.js';
import { makeMore, freshProf, freshX } from './more.js';
import { makeBench } from './bench.js';
import { makeLight } from './light.js';
import { makeLightEvents, devLog } from './lightevents.js';   // step 1: events between systems
import { validateData, checkGame } from './lightdata.js';      // step 1: the world's data, checked at start
import { makeTools, TOOLS } from './tools.js';
import { makeTown } from './town.js';
import { makeRooms } from './rooms.js';
import { hubMode } from '../hub/flag.js';   // the square hub (docs/square-hub-brief_2026-12-01.md), behind ?hub=1
import { makeCafe } from '../hub/cafe.js';
import { makeToday } from '../hub/today.js';     // hub round 2 part b: the today list on the HUD
import { hubOpening } from '../hub/opening.js';
import { V3W } from './v3flag.js';   // the open world with v3 behind the doors: the day's own clock, cards and missions are off // hub round 2 part b: Thor's introduction talk
import { makeDialogue } from '../dlg/index.js';  // hub round 3: the dialogue engine (Dialogue rules v3), only with the hub
import { makeFinds } from './finds.js';
import { groundGlow } from './figure.js';
import { rayTerrain } from '../world.js';
import './learn.css';

export const DOY = LIGHT_DOY, DAY0 = 540, DAY_END = 900;          // 20 January (the sun about 20 degrees south, as in the prototype)
const KEY = 'rjukan-open-day-v1';
const PK = { school: 'cellar', mirror: 'ledge' }, pk = id => PK[id] || id;   // the valley's place ids → the prototype's text keys
const EDGES = [['home', 'square', 5], ['home', 'school', 10], ['square', 'school', 5], ['square', 'vemork', 25], ['school', 'vemork', 20],
  ['square', 'cable', 40], ['vemork', 'cable', 40], ['cable', 'mirror', 20], ['square', 'ridge', 20], ['home', 'ridge', 25]];   // round 5 slice 2: the ridge 20 minutes from the square (was 50 from the square and from home)
export const DIST = {};
ORDER.forEach(a => { DIST[a] = {}; ORDER.forEach(b => DIST[a][b] = a === b ? 0 : 1e9); });
EDGES.forEach(([a, b, m]) => { DIST[a][b] = m; DIST[b][a] = m; });
ORDER.forEach(k => ORDER.forEach(i => ORDER.forEach(j => { if (DIST[i][k] + DIST[k][j] < DIST[i][j]) DIST[i][j] = DIST[i][k] + DIST[k][j]; })));
const THINGS = { mirror: 'home', torch: 'home', scraper: 'home', cloth: 'school', lens: 'vemork', wrench: 'plumber' };
const IDEAS = ['straight', 'blocks', 'reflect', 'moves', 'returns'];
const IDEA_PLACES = { straight: 2, blocks: 4, reflect: 3, moves: 1, returns: 3 };   // round 5: the places where the children can DO it (journal "can be found in n places")
const TRY_IDEA = { blocks: 'gate', reflect: 'hit', moves: 'motor' };                    // round 5: the use that worked, whose "why" the journal invites (free)
const HIT_R = 6;                                            // the spot counts as in the square within 60 m of its middle (1 degree of turn ≈ 29 m; the sun pushes it ≈ 20 m in 5 minutes, ≈ 80 m in 20: tools/day-spot-probe.mjs)

const ICON = {
  home: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>', square: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>',
  school: '<path d="M3 6h9a6 6 0 0 1 6 6v9M3 11h8a2 2 0 0 1 2 2v8"/>', vemork: '<path d="M3 20V10l6 4v-4l6 4V5h4v15z"/>',
  cable: '<path d="M2 5l20-3M12 4v4M6 8h12v9H6zM6 12h12"/>', mirror_p: '<path d="M7 3h10v13H7zM12 16v5M8 21h8M10 6l4 4"/>',
  ridge: '<path d="M2 20l7-12 4 6 3-4 6 10z"/>', mirror: '<circle cx="12" cy="9" r="6"/><path d="M12 15v7M9 7l3 3"/>',
  torch: '<path d="M8 3h8l-2 6v12h-4V9zM10 13h4"/>', scraper: '<path d="M5 4h14l-2 6H7zM12 10v11"/>', cloth: '<path d="M4 5h16v11l-4 3-4-3-4 3-4-3z"/>',
  lens: '<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>', wrench: '<path d="M15 4a5 5 0 0 0-4 7l-7 7 2 2 7-7a5 5 0 0 0 7-4l-3 2-2-2z"/>',
  journal: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 8h6M9 12h6"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.6M12 16.8v.2"/>', sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bag: '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>', loop: '<path d="M4 12a8 8 0 0 1 14-5l2-2v6h-6l2-2a5 5 0 1 0 1 6"/>',
  left: '<path d="M9 4L4 9l5 5M4 9h9a6 6 0 0 1 6 6v4"/>', right: '<path d="M15 4l5 5-5 5M20 9h-9a6 6 0 0 0-6 6v4"/>',
};
// slice 4: the small mirror is shown as the owner's picture (props2/handmirror-front) in the bag, lying at a place and on the tool bar
const PIC_I = { mirror: 'img/open/props2/handmirror-front.webp', meter: 'img/hub/meter.webp' };   // the lux meter (square hub): v3's picture
const svgI = (k, cls = '') => PIC_I[k] ? `<img class="di di-pic ${cls}" alt="" aria-hidden="true" src="${window.RJ_ASSET ? window.RJ_ASSET(PIC_I[k]) : PIC_I[k]}">` : `<svg viewBox="0 0 24 24" aria-hidden="true" class="di ${cls}">${ICON[k]}</svg>`;
const placeIcon = id => svgI(id === 'mirror' ? 'mirror_p' : id);

// ---- texts: content.ui 'open.day.*' (from the prototype's T block); ?drafts=1 underlines the lines not yet seen by Nitzan ----
const DR = new URLSearchParams(location.search).get('drafts') === '1', SRC = CONTENT.openSources || {};
function h(k, v) { const key = 'open.day.' + k, s = U(key, v); return DR && SRC[key] === 'D' ? `<span class="dr">${s}</span>` : s; }
const plain = (k, v) => U('open.day.' + k, v);
const pname = id => U('open.place.' + id);
const fmt = min => { const m = Math.floor(min + 1e-6); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const dur = min => { const m = Math.max(0, Math.round(min)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const esc = s => String(s).replace(/"/g, '&quot;');

// ---- the 2D model of the prototype, kept only for its small side-view pictures (a schematic, not the world) ----
const RAD = Math.PI / 180, LAT2 = 59.88 * RAD, DEC2 = -20 * RAD, AZK = .72, RIDGE_H = 800, WALL_D = 2000, WALL_K = .75;
function sun2(min) { const Ha = (min / 60 - 12) * 15 * RAD, up = Math.sin(LAT2) * Math.sin(DEC2) + Math.cos(LAT2) * Math.cos(DEC2) * Math.cos(Ha), south = Math.cos(DEC2) * Math.cos(Ha) * Math.sin(LAT2) - Math.sin(DEC2) * Math.cos(LAT2), west = Math.cos(DEC2) * Math.sin(Ha); return { up, tp: up / south, am: Math.atan2(west, south) * AZK }; }
const edgeD = min => { const s = sun2(min); return (RIDGE_H + WALL_D * WALL_K) / (WALL_K + Math.max(s.tp, 0)); };
const needYaw2 = min => (Math.atan2(500 - 520, 352 - 136) - sun2(min).am) / 2 / RAD;
function artSide(t, ray) {
  const X = d => 40 + d * .078, Y = hh => 128 - hh * .105, s = sun2(t), tp = Math.max(s.tp, .01), ed = edgeD(t), eh = WALL_K * (ed - WALL_D), sx = X(-420), sy = Y(RIDGE_H + 420 * tp);
  return `<div class="art"><svg viewBox="0 0 320 150" aria-hidden="true"><rect width="320" height="150" fill="#bfe0f5"/><polygon points="${X(0)},${Y(800)} ${X(ed)},${Y(eh)} ${X(2000)},${Y(0)} ${X(1300)},${Y(0)}" fill="#17365e" opacity=".3"/><polygon points="0,150 0,${Y(520)} ${X(0)},${Y(800)} ${X(1300)},${Y(0)} ${X(2000)},${Y(0)} ${X(3400)},${Y(1050)} 320,150" fill="#eef3f8" stroke="#4c6886" stroke-width="2"/><line x1="${sx}" y1="${sy}" x2="${X(ed)}" y2="${Y(eh)}" stroke="#f6c445" stroke-width="${ray ? 4 : 2.5}" stroke-linecap="round"/><circle cx="${sx}" cy="${sy}" r="9" fill="#f6c445" stroke="#fff" stroke-width="2"/><circle cx="${X(1700)}" cy="${Y(0)}" r="5" fill="#17365e"/><rect x="${X(2600) - 5}" y="${Y(450) - 5}" width="10" height="10" fill="#00aeef" stroke="#17365e" stroke-width="1.5"/></svg></div>`;
}
const artPipe = (mirror, stop, dark) => `<div class="art"><svg viewBox="0 0 320 120" aria-hidden="true"><rect width="320" height="120" fill="#1f3350"/><path d="M30 30H200V110" fill="none" stroke="#8ea3bb" stroke-width="34" stroke-linejoin="miter"/><path d="M30 30H200V110" fill="none" stroke="#0d1d33" stroke-width="24"/>${dark ? '' : '<line x1="34" y1="30" x2="' + (mirror ? 200 : 210) + '" y2="30" stroke="#f6c445" stroke-width="5" stroke-linecap="round"/>'}${mirror ? '<line x1="188" y1="18" x2="212" y2="42" stroke="#00aeef" stroke-width="6" stroke-linecap="round"/><line x1="200" y1="30" x2="200" y2="108" stroke="#f6c445" stroke-width="5" stroke-linecap="round"/>' : ''}${stop ? '<circle cx="212" cy="30" r="7" fill="none" stroke="#f6c445" stroke-width="3"/>' : ''}</svg></div>`;
function artAngle(out) { const c = Math.cos(30 * RAD) * 110, sn = Math.sin(30 * RAD) * 110; return `<div class="art"><svg viewBox="0 0 320 120" aria-hidden="true"><rect width="320" height="120" fill="#eef4fa"/><line x1="40" y1="100" x2="280" y2="100" stroke="#00aeef" stroke-width="7" stroke-linecap="round"/><line x1="${160 - c}" y1="${100 - sn}" x2="160" y2="100" stroke="#f6c445" stroke-width="5" stroke-linecap="round"/><text x="96" y="94" font-size="15" font-weight="800" fill="#17365e">30°</text>${out ? `<line x1="160" y1="100" x2="${160 + c}" y2="${100 - sn}" stroke="#f6c445" stroke-width="5" stroke-linecap="round"/><text x="200" y="94" font-size="15" font-weight="800" fill="#17365e">30°</text>` : '<text x="214" y="70" font-size="26" font-weight="800" fill="#17365e">?</text>'}</svg></div>`; }
const artMoon = () => '<div class="art"><svg viewBox="0 0 320 110" aria-hidden="true"><rect width="320" height="110" fill="#8fb2d6"/><polygon points="0,110 0,70 60,40 120,80 190,35 260,75 320,50 320,110" fill="#3f5f85"/><circle cx="232" cy="30" r="17" fill="#f4f7fa"/><circle cx="241" cy="26" r="15" fill="#8fb2d6"/></svg></div>';
function artTrack() {
  let s = '<svg viewBox="0 0 320 130" aria-hidden="true"><rect width="320" height="130" fill="#12294a"/>';
  [[630, 55], [720, 160], [810, 265]].forEach(([t, x]) => { const am = sun2(t).am, y = needYaw2(t) * RAD, my = 30, ax = Math.cos(y) * 15, ay = -Math.sin(y) * 15;
    s += `<line x1="${x - Math.sin(am) * 80}" y1="${my + Math.cos(am) * 80}" x2="${x}" y2="${my}" stroke="#f6c445" stroke-width="3"/><line x1="${x}" y1="${my}" x2="${x - 6}" y2="88" stroke="#f6c445" stroke-width="3"/><circle cx="${x - 6}" cy="90" r="7" fill="#f6c445"/><line x1="${x - ax}" y1="${my - ay}" x2="${x + ax}" y2="${my + ay}" stroke="#00aeef" stroke-width="5" stroke-linecap="round"/><text x="${x}" y="124" text-anchor="middle" font-size="13" font-weight="800" fill="#eef3f8">${fmt(t)}</text>`; });
  return s + '</svg>';
}

// ---- state (its own save; the walk's save 'rjukan-open-v1' keeps where she stands) ----
const freshM = () => ({ open: false, clean: false, loose: false, turn: null, lo: 0, hi: 0, tilt: 0, shown: false, frost: false, hit: false, motor: false, mark: null, live: false });   // slice 7: mark = her guess on the town, live = the landing-dot help
const freshDay = () => ({ t: DAY0, from: 'home', at: '', bag: [], loc: Object.assign({}, THINGS), late: false, newToday: [], m: freshM(), x: freshX(), bench: false });
const fresh = () => Object.assign({ v: 1, started: false, day: 1, ideas: {}, notes: {}, thingWhy: {}, used: {}, took: [], seen: [], visited: ['home'], routes: [['home']], films: [], won: false, prof: freshProf() }, freshDay());
let S = fresh();
function load() { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1 && typeof s.t === 'number' && s.t >= DAY0 && s.t <= DAY_END && Array.isArray(s.bag) && s.m && s.loc && Array.isArray(s.routes) && s.routes.length) { S = Object.assign(fresh(), s, { at: '' }); S.m = Object.assign(freshM(), s.m, { shown: false, hit: false, mark: null }); S.prof = Object.assign(freshProf(), s.prof || {}); S.x = Object.assign(freshX(), s.x || {}); } } catch {} }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
// round 5: an idea is MET (knows) once seen anywhere, and HELD (holds) once the world confirmed it under the children's own action.
// A save from before round 5 has no 'deed' field: its ideas count as held.
const knows = id => !!S.ideas[id], holds = id => !!S.ideas[id] && S.ideas[id].deed !== false, inBag = k => S.bag.includes(k);
const plumberAt = () => S.t < 690 ? 'school' : S.t < 780 ? 'square' : null;
const operatorHere = () => S.t < 780;

export function makeDay(G, O) {
  const W = G.world, cam = G.cam, { walker, goPlace, setPinNote } = O;
  if (new URLSearchParams(location.search).get('fresh') === '1') { try { localStorage.removeItem(KEY); } catch {} }
  load();
  const M2 = W.mirrors[1], SQ = new THREE.Vector3(0, H(0, 0) + .05, 0), V = new THREE.Vector3();
  const sunAt = t => sunAtHour(t / 60);   // step 1: the sun for 20 January from the light rule (computed once per hour value)
  // the ledge's own sun this day, from the world (one look every 5 minutes): the mirrors can light the square only inside it
  let LIT_FROM = 0, LIT_TO = 0;
  for (let m = DAY0; m <= DAY_END; m += 5) if (sunlit(M2.pos, sunAt(m), 2)) { if (!LIT_FROM) LIT_FROM = m; LIT_TO = m; }
  const litPt = (x, z, t = S.t) => sunlit(V.set(x, H(x, z) + .12, z), sunAt(t), 1);
  const litAt = (id, t = S.t) => id === 'mirror' ? sunlit(M2.pos, sunAt(t), 2) : litPt(PLACES[id].x, PLACES[id].z, t);
  // round 5 slice 3: sun where Ingrid stands is the light rule's (the terrain, and the walls and people within 60 m toward the sun)
  const herPt = () => V.set(walker.P.x, H(walker.P.x, walker.P.z) + .12, walker.P.z).clone();
  const litHere = () => light.sunOn(herPt());
  const people = makePeople(W);
  { const bad = validateData(); if (bad.length) throw new Error('Rjukan data errors (src/data):\n' + bad.join('\n')); }   // step 1: a broken reference stops the start, naming the file and row
  const light = makeLight(W, { people });
  const LE = light.events = makeLightEvents({ W, light, places: PLACES, order: ORDER }); devLog(LE.bus);   // step 1: the light watcher and the bus (?devlog=1 shows it)
  const dlg = hubMode() ? makeDialogue({ bus: LE.bus, log: (k, o) => log(k, o), S: () => S, hasKey: k => CONTENT.ui && ('open.day.' + k) in CONTENT.ui }) : null;   // hub round 3
  const CAUSE = (c, f) => LE.withCause(c, f);                    // round 5 slice 3: the one light rule (src/open/light.js)
  // the frost: light from a frosted mirror spreads every way (seven short rays round the true reflection)
  const fan = [...Array(7)].map(() => W.beam(0xfff3d6));

  let busy = false, mode = 'hub', guard = 0, aimCam = false, camKind = '', more = null, tools = null, town = null, rooms = null, cafe = null, today = null;
  const arm = () => { guard = performance.now() + 350; };
  const setBusy = b => { busy = b; document.body.classList.toggle('d-busy', b); };

  // ---------------------------------------------------------------- the world follows the day's clock
  function mirrors() {
    const m = S.m;
    const tg = m.at ? new THREE.Vector3(m.at.x, H(m.at.x, m.at.z) + .05, m.at.z) : SQ;   // the motor may hold the light where Ingrid stands in the square (round 4, keep in the light)
    if (S.won) { W.mirrors.forEach((M, i) => { M.on = true; W.aimAt(M, new THREE.Vector3(tg.x + (i - 1) * .8, tg.y, tg.z + (i - 1) * .4)); }); return; }
    W.mirrors[0].on = W.mirrors[2].on = false;
    if (m.motor) { W.aimAt(M2, tg); M2.on = true; return; }
    if (m.turn != null) { M2.turn = m.turn; M2.tilt = m.tilt; }
    M2.on = m.shown;
  }
  function afterSun() {
    const m = S.m, frosty = M2.on && m.frost && !S.won && !m.motor;
    if (frosty) { M2.beamOut.visible = false; M2.decal.material.opacity = 0; M2.spot.intensity = 0; }
    const r = M2.r;
    fan.forEach((b, i) => { if (!frosty || !r || !sunlit(M2.pos, W.sunV, 2)) { b.visible = false; return; } const a = (i - 3) * .42, d = r.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a); d.y += (i % 2 ? .25 : -.2); W.setBeam(b, M2.pos, M2.pos.clone().addScaledVector(d.normalize(), 9), .22, .8); });
  }
  // round 5 slice 2: while the children turn the big mirror (before a send) the sun ray into it and the reflected ray out to where it
  // lands are drawn live as thin diagram lines (the hand mirror's look), read from the light rule; "show the angles" adds the mirror's
  // normal and the live diagram of the two equal angles. In the shade nothing comes in and nothing goes out; a frosted mirror spreads it.
  let aimAngles = false; const aimR = {};
  function aimRays() {
    if (!more) return;
    if (!aimR.in) { aimR.in = more.rod(0xffb000); aimR.out = more.rod(0xffb000); aimR.norm = more.rod(0x00aeef); aimR.dot = more.dot(); W.r9?.shaft?.(aimR.in, 'in'); W.r9?.shaft?.(aimR.out, 'out'); }   // step 2: the two rays as shafts of light (src/look/r9.js); the normal stays a diagram line
    const m = S.m, on = !m.shown && !!document.querySelector('#dock #yaw') && !S.won;   // the aiming card is open (card() sets mode to 'card')
    aimR.in.visible = aimR.out.visible = aimR.norm.visible = aimR.dot.visible = false; aimR.L = null;
    if (!on) { if (!(M2.on && m.frost)) fan.forEach(b => { b.visible = false; }); return; }
    const L = aimR.L = light.mirrorRay(M2);
    const box = document.querySelector('#aAngBox'); if (box) box.innerHTML = aimAngles && L.lit ? more.angleArt(L.th) : '';
    if (!L.lit) return;
    W.setBeam(aimR.in, M2.pos.clone().addScaledVector(W.sunV, 40), M2.pos, .95, .2);
    if (aimAngles) W.setBeam(aimR.norm, M2.pos, M2.pos.clone().addScaledVector(L.n, 9), .9, .12);
    if (!L.r || !m.live) { fan.forEach(b => { b.visible = false; }); return; }   // slice 7: nothing of the way out (no landing dot) unless she asked for the live help   // slice 4: "bet first": nothing of the way out until the send
    if (!m.clean) { fan.forEach((b, i) => { const a = (i - 3) * .42, d = L.r.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a); d.y += (i % 2 ? .25 : -.2); W.setBeam(b, M2.pos, M2.pos.clone().addScaledVector(d.normalize(), 9), .22, .8); }); return; }
    W.setBeam(aimR.out, M2.pos, L.hit ? L.hit.p : M2.pos.clone().addScaledVector(L.r, 160), .95, .2);
    if (L.hit) { aimR.dot.position.copy(L.hit.p).addScaledVector(L.hit.n, .1); aimR.dot.visible = true; aimR.dot.scale.setScalar(THREE.MathUtils.clamp(W.camera.position.distanceTo(aimR.dot.position) / 4, 1, 40)); }
  }
  function setTime(t) {
    mirrors(); W.setSun(DOY, t / 60); afterSun(); aimRays();
    if (W.moon) W.moon.visible = W.sunV.y <= .02;
    people.place('plumber', t < 690 ? 'school' : t < 780 ? 'square' : null); people.place('operator', t < 780 ? 'cable' : null); more?.onTime(t); town?.onTime(t);
    drawClock(t);
  }
  function spend(min, then, opt = {}) {
    more?.act(); if (S.won || V3W) min = 0;                         // slice 6: after the win the day stands still (nothing ends by itself)
    if (min <= 0) { then && then(); return; }
    setBusy(true); sfx('tick'); const o = { t: S.t }, to = S.t + min;
    const fin = () => { S.t = to; CAUSE('clock', () => setTime(to)); setBusy(false); drift(); save(); costs(); if (S.t > DAY0 && sugShown && !$('#dSug').hidden && !sugAsked) sugOpen(false); then && then(); };
    if (RM) { fin(); return; }
    gsap.to(o, { t: to, duration: opt.dur || Math.min(1.6, .5 + min / 45), ease: opt.dur ? 'none' : 'power1.inOut', onUpdate: () => CAUSE('clock', () => setTime(o.t)), onComplete: fin });
  }

  // ---------------------------------------------------------------- the HUD: the day, the hour, the sun on the mirrors, the bag
  const clockEl = $('#oClock'); clockEl.classList.add('d-clock'); clockEl.setAttribute('aria-label', plain('title'));
  clockEl.innerHTML = `<div class="d-top"><b id="dDay"></b><b id="dHour" class="num"></b><span class="chip" id="dHere"></span></div>
    <div class="d-bar" aria-hidden="true"><i class="lit"></i><i class="now"></i><span class="lv">${h('tick.leave')}</span></div><div class="d-left" id="dLeft" aria-live="polite"></div>
    <div class="d-plan" id="dPlan"><span id="dPlanT"></span><button type="button" class="btn d-sugb" id="dSugB" aria-expanded="false"><span class="l">${h('r5.sug.btn')}</span></button></div><ol class="d-sug" id="dSug" hidden></ol>
    <button type="button" class="btn primary d-invite" id="dInvite" hidden><span class="l">${h('r5.party.offer')}</span><span class="c">${h('free')}</span></button>
    <div class="d-bag"><div class="d-slots" id="dBag" role="group"></div><button class="btn d-j" id="dJ" type="button">${svgI('journal')}<span>${h('j.title')}</span><b id="dJn" class="num"></b></button><button class="btn d-help" id="dHelp" type="button">${svgI('help')}<span>${h('r5f.help')}</span></button><button class="btn d-r" id="dR" type="button" aria-label="${esc(plain('restart'))}">${svgI('loop')}</button></div>`;
  const pct = t => ((t - DAY0) / (DAY_END - DAY0) * 100).toFixed(2) + '%';
  { const l = clockEl.querySelector('.lit'); l.style.insetInlineStart = pct(LIT_FROM); l.style.width = ((LIT_TO - LIT_FROM) / (DAY_END - DAY0) * 100).toFixed(2) + '%'; clockEl.querySelector('.lv').style.insetInlineStart = pct(LIT_TO); }
  let hereT = 0;
  function drawClock(t) {
    $('#dDay').innerHTML = h('day', { n: S.day }); $('#dHour').textContent = fmt(t);
    clockEl.querySelector('.now').style.insetInlineStart = pct(t);
    if (S.won) { $('#dLeft').innerHTML = h('r5f.left.won'); $('#dLeft').classList.remove('late', 'soon'); hereChip(); return; }   // slice 7: after the win the clock stops warning
    const left = LIT_TO - t; $('#dLeft').innerHTML = left <= 0 ? h('left.late') : left < 60 ? h('left.min', { n: Math.round(left) }) : h('left', { t: dur(left) });
    $('#dLeft').classList.toggle('late', left <= 0); $('#dLeft').classList.toggle('soon', left > 0 && left < 60);
    hereChip();
  }
  // round 5 slice 3: the chip reads the light rule's meter where she stands: direct sun, mirror light, torch light or shade
  const READ_KEY = { sun: 'here.sun', shade: 'here.shade', mirror: 'r5.here.mirror', torch: 'r5.here.torch' };
  function hereChip() { const k = light.reading(herPt()), c = $('#dHere'), tx = plain(READ_KEY[k]); if (c.textContent !== tx) { c.textContent = tx; c.className = 'chip ' + k; } }
  W.tick.push((dt, t) => { if (t - hereT > .5) { hereT = t; hereChip(); } });
  function hud() {
    // round 5 slice 3: the slot's number is its key (1-3); the mirror and the torch go to her hand from here (src/open/tools.js)
    let b = ''; for (let i = 0; i < 3; i++) { const k = S.bag[i]; b += k ? `<button type="button" class="d-slot full${tools && tools.held === k ? ' held' : ''}" data-bag="${k}" aria-pressed="${tools && TOOLS.includes(k) ? tools.held === k : 'false'}" aria-label="${esc(plain('t.' + k))} (${i + 1})">${svgI(k)}<i class="d-key" aria-hidden="true">${i + 1}</i></button>` : '<span class="d-slot" aria-hidden="true"></span>'; }
    const bag = $('#dBag'); bag.innerHTML = b; bag.setAttribute('aria-label', plain('bag.aria', { n: S.bag.length }));
    bag.querySelectorAll('[data-bag]').forEach(el => el.onclick = () => { el.blur(); if (tools && TOOLS.includes(el.dataset.bag)) { if (busy || mode !== 'hub' || !dock.hidden || !sheetEl.hidden) return; tools.slot(el.dataset.bag); } else thingCard(el.dataset.bag); });
    $('#dJn').textContent = IDEAS.filter(holds).length;
    $('#dInvite').hidden = !S.won || mode === 'party';
    $('#dPlanT').innerHTML = h('r5.plan.line', { a: fmt(LIT_FROM), b: fmt(LIT_TO) });
    today?.draw();
    if (S.t === DAY0 && !sugShown) { sugShown = true; if (!today) sugOpen(true); } else if (!$('#dSug').hidden) sugOpen(true);
  }
  // ---------------------------------------------------------------- slice 6: suggestions (at most three, never an order, never a number)
  let sugShown = false, sugAsked = false;
  const ROOM_NAME = { ws: 'r5.job.ws.name', cafe: 'r5.job.cafe.name' };
  function suggestions() {
    const out = [], d1 = S.sugD1 || [], add = (key, v, miss) => { const id = key + JSON.stringify(v || {}); if (out.length < 3 && !out.some(o => o.id === id) && !(S.day > 1 && d1.includes(id) && !miss)) out.push({ key, v, miss, id }); }, gf = S.gf || {}, rm = S.rooms || {}, md = S.model || {};
    const P0 = walker.P, here = S.at || S.from;
    const unseen0 = ORDER.filter(id => !S.visited.includes(id)).map(id => ({ id, d: Math.hypot(PLACES[id].x - P0.x, PLACES[id].z - P0.z) })).sort((a, b) => a.d - b.d);
    // slice 7: after the win, the places not visited yet (and the two rooms) are the next ideas for the way
    if (S.won) { for (const u of unseen0) add('r5.sug.new', { p: pname(u.id), n: DIST[here]?.[u.id] ?? 0 }); for (const id of ['ws', 'cafe'].filter(id => !rm[id])) add('r5.sug.newRoom', { p: plain(ROOM_NAME[id]) }); return out; }
    // slice 7: what Thor said is still missing (after the gate), and from day 2 on every idea not held yet: where to try it
    const miss = S.gateMiss && !S.m.open ? S.gateMiss.filter(i => !holds(i)) : S.day > 1 ? IDEAS.filter(i => !holds(i)) : [];
    for (const i of miss) add((S.day > 1 ? 'r5f.sug.try2.' : 'r5.try.') + i, null, i);   // day 2 on: the same ideas, said another way (never the day-1 lines again)
    // slice 7: on day 1, before anything else, where Grandfather really stands
    if (S.day === 1 && !gf.asked && !gf.returned) add('r5.sug.gfMeet');
    // 1. the thing she chose to follow
    if (gf.asked && !gf.returned) add(gf.carried ? 'r5.sug.gfBack' : 'r5.sug.gf');
    else if (rm.ws?.met && !rm.ws.done) add('r5.sug.room', { p: plain(ROOM_NAME.ws) });
    else if (rm.cafe?.met && !rm.cafe.done) add('r5.sug.room', { p: plain(ROOM_NAME.cafe) });
    else if (md.seen && !md.done) add('r5.sug.model');
    else if (S.m.open && !S.won) add('r5.sug.ledge', { a: fmt(LIT_FROM), b: fmt(LIT_TO) });
    // 2. a near place not seen yet (a place of the valley, or one of the two rooms on the square)
    const P = walker.P, unseen = ORDER.filter(id => !S.visited.includes(id)).map(id => ({ id, d: Math.hypot(PLACES[id].x - P.x, PLACES[id].z - P.z) })).sort((a, b) => a.d - b.d);
    const roomsUnseen = ['ws', 'cafe'].filter(id => !rm[id]);
    if (roomsUnseen.length && Math.hypot(P.x, P.z) < 15) add('r5.sug.newRoom', { p: plain(ROOM_NAME[roomsUnseen[0]]) });
    else if (unseen.length) add('r5.sug.new', { p: pname(unseen[0].id), n: DIST[here]?.[unseen[0].id] ?? 0 });
    else if (roomsUnseen.length) add('r5.sug.newRoom', { p: plain(ROOM_NAME[roomsUnseen[0]]) });
    // 3. a useful return visit
    if (gf.carried && !gf.returned) add('r5.sug.gfBack');
    else if (rm.ws && !md.seen) add('r5.sug.model');
    else if (!gf.asked && !gf.returned) add('r5.sug.gfMeet');
    else if (!S.won && S.t < LIT_TO && S.t > DAY0) add('r5.sug.ledge', { a: fmt(LIT_FROM), b: fmt(LIT_TO) });   // at 9:00 the day plan line already says it
    return out;
  }
  const sugHTML = () => { const L = suggestions(); if (S.day === 1) { const d1 = (S.sugD1 ||= []); for (const o of L) if (!d1.includes(o.id)) d1.push(o.id); } return L.map(o => `<li${o.miss ? ` data-miss="${o.miss}"` : ''}>${h(o.key, o.v)}</li>`).join(''); };
  function sugOpen(on) { const l = $('#dSug'); l.hidden = !on; $('#dSugB').setAttribute('aria-expanded', String(on)); if (on) l.innerHTML = sugHTML(); }
  $('#dSugB').onclick = () => { $('#dSugB').blur(); sfx('click'); sugAsked = true; sugOpen($('#dSug').hidden); };
  $('#dInvite').onclick = () => { $('#dInvite').blur(); if (!busy && mode !== 'party') party(); };
  $('#dJ').onclick = () => { $('#dJ').blur(); if (!busy) journal(); };
  // slice 7: a visible help button: the hint ladder, one step per press (src/open/more.js hint)
  $('#dHelp').onclick = () => { $('#dHelp').blur(); if (busy || mode !== 'hub' || !dock.hidden || !sheetEl.hidden) return; sfx('click'); more.hint(); };
  // slice 7: how to move, from the first second until she has walked 3 metres (0.3 units)
  const moveEl = document.createElement('div'); moveEl.className = 'd-move'; moveEl.id = 'dMove'; moveEl.setAttribute('role', 'status'); moveEl.hidden = true; $('#open').append(moveEl);
  let moveLast = null, moveOwn = 0;      // only her own steps count (keys or a click on the snow), never a trip to a place
  // round 6, C (design audit 8): it leaves after her first movement of any kind (her own steps, a click on the snow, a trip from the
  // radar) or after 8 seconds on screen, and never shows while a card, a sheet, a room or a camera move is on
  let moveSeen = 0, moveT = 0;
  W.tick.push((dt) => { if (S.walked) { if (!moveEl.hidden) moveEl.hidden = true; return; } const dd = moveLast === null ? 0 : walker.st.dist - moveLast; moveLast = walker.st.dist; if (dd > 0 && dd < .5 && !walker.st.hold) moveOwn += dd; if (moveOwn >= .3 || moveSeen >= 8) { S.walked = true; save(); moveEl.hidden = true; if (!RM) gsap.fromTo(moveEl, { autoAlpha: 1 }, { autoAlpha: 0, duration: .3 }); return; }
    const other = document.querySelector('#oHint'), dup = !!other && !other.hidden && other.offsetParent !== null;   // the screen's own how-to card already says it
    const want = !!S.started && sheetEl.hidden && dock.hidden && !walker.st.hold && !document.body.classList.contains('d-room-open') && !dup; if (want === moveEl.hidden) { moveEl.innerHTML = h('r5f.move'); moveEl.hidden = !want; }
    const tn = performance.now(); if (!moveEl.hidden) moveSeen += Math.min(.25, (tn - (moveT || tn)) / 1000); moveT = tn; });
  $('#dR').onclick = () => { $('#dR').blur(); if (!busy) confirmRestart(); };
  // minutes on every place before the tap: on the radar, on the floating names
  function costOf(id) { if (S.won || V3W) return ''; const c = DIST[S.from][id]; return id === S.at || !c ? '' : plain('min', { n: c }); }
  function costs() { for (const id of ORDER) setPinNote(id, costOf(id)); }

  // ---------------------------------------------------------------- cards (the dialogue dock of the game) and sheets
  const dock = $('#dock'), sheetEl = $('#sheet');
  const WHO = { thor: () => ({ who: h('thor'), av: troll('point') }), plumber: () => ({ who: h('who.plumber'), av: `<img class="d-pv" alt="" src="${window.RJ_ASSET ? window.RJ_ASSET(WHO_IMG.plumber) : WHO_IMG.plumber}">` }), operator: () => ({ who: h('who.operator'), av: `<img class="d-pv" alt="" src="${window.RJ_ASSET ? window.RJ_ASSET(WHO_IMG.operator) : WHO_IMG.operator}">` }) };
  const THOR = () => WHO.thor(), PLUMBER = () => WHO.plumber(), OPERATOR = () => WHO.operator();
  function btnHTML(b, i) {
    const c = b.cost === undefined ? '' : `<span class="c${b.cost ? '' : ' z'}">${b.cost ? h('min', { n: b.cost }) : h('free')}</span>`;   /* round 6, C: z = free (said only to screen readers on the place card) */
    return `<button type="button" class="btn${b.cls === 'go' ? ' primary' : ''}${b.cls ? ' ' + b.cls : ''}" data-i="${i}"${b.id ? ` data-act="${b.id}"` : ''}${b.ok !== undefined ? ` data-ok="${b.ok ? 1 : 0}"` : ''}><span class="l">${b.l}</span>${b.known ? `<span class="k">${h('inJournal')}</span>` : ''}${c}</button>`;
  }
  function wire(root, btns) { root.querySelectorAll('button[data-i]').forEach(el => { el.onclick = () => { if (busy || performance.now() < guard) return; sfx('click'); btns[+el.dataset.i].f(); }; }); }
  function card(o) {
    mode = 'card'; hidePanel(); more?.act(); delete dock.dataset.bag;
    dock.className = 'dock d-card' + (o.av ? '' : ' no-av');
    dock.innerHTML = `${o.av ? `<div class="av">${o.av}</div>` : ''}<div class="bub">${o.tag ? `<span class="tag">${o.tag}</span>` : ''}${o.who ? `<small>${o.who}</small>` : ''}${o.art || ''}${o.text ? `<p>${o.text}</p>` : ''}${o.extra || ''}${o.body || ''}<div class="acts${o.col ? ' col' : ''}">${o.btns.map(btnHTML).join('')}</div></div>`;
    dock.hidden = false; wire(dock, o.btns); arm();
    if (!RM) gsap.fromTo(dock.querySelector('.bub'), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .3, ease: 'power3.out' });
    dock.querySelector('.btn.primary, .btn')?.focus({ preventScroll: true });
  }
  const settle = () => { document.body.classList.add('d-hold'); clearTimeout(settle.t); settle.t = setTimeout(() => document.body.classList.remove('d-hold'), 450); };
  const closeCard = () => { if (!dock.hidden) settle(); dock.hidden = true; dock.innerHTML = ''; };
  function seq(cards, then) { let i = 0; (function nx() { if (i >= cards.length) { then(); return; } const c = cards[i++]; card(Object.assign({}, c, { btns: [{ l: h('next'), cls: 'go', f: nx }] })); })(); }
  // a question: whatever the answer, the world answers and the play goes on
  const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function ask(o) { card(Object.assign({}, o.w || {}, { tag: o.tag === false ? '' : (o.tag || h('guessTag')), art: o.art, text: o.q, col: true, btns: mix(o.options).map(op => ({ l: h(op[0]), ok: !!op[1], cls: 'opt', f: () => o.then(!!op[1]) })) })); }
  // the line under a card: a new HELD idea ("new idea in the journal"), or a SEEN one (round 5: seen, not yet tried by the children themselves)
  const ideaLine = (id, isNew) => isNew === 'seen' ? `<p class="d-info seen"><b>${h('r5.seenLine')}</b> ${h('id.' + id)}</p>` : isNew ? `<p class="d-info new"><b>${h('newIdea')}</b> ${h('id.' + id)}</p>` : '';
  const WHY = { blocks: ['thor.q', [['thor.o1'], ['thor.o2', 1], ['thor.o3']]], reflect: ['ref.q', [['ref.o1'], ['ref.o2', 1], ['ref.o3']]], moves: ['mot.q', [['mot.o1'], ['mot.o2'], ['mot.o3', 1]]], scraper: ['scr.q', [['scr.o1'], ['scr.o2'], ['scr.o3', 1]]], wrench: ['wr.q', [['wr.o1', 1], ['wr.o2'], ['wr.o3']]] };
  // round 5: the "why does this help?" card is no longer on the path; WHY's questions live on as the journal's free "say why"
  // round 5: gain(id, deed). A told source (a card, a film, a villager's line, a drawing) only makes the idea SEEN: a soft toast, no
  // "aha". A deed (the world answered the children's own action) makes it HELD: the "saved" toast and sound, and it counts at the gate.
  // Returns true (newly held), 'seen' (newly seen) or false (nothing new).
  // slice 7: gain(id, 'saw'): seen by her own eyes (she predicted and watched, but not where the idea is used): still SEEN, the
  // journal says so. An idea is HELD only by a deed: she committed to something that could be wrong and the world answered at once.
  function gain(id, deed) {
    const e = S.ideas[id], here = S.at || S.from;
    if (deed === 'saw') { if (e && e.deed !== false) return false; if (e) { if (!e.byDeed) { e.byDeed = true; save(); } return false; } S.ideas[id] = { day: S.day, at: here, why: null, deed: false, byDeed: true }; if (!S.newToday.includes(id)) S.newToday.push(id); toast(plain('r5.seenToast'), 1800); hud(); save(); return 'seen'; }
    if (deed) {
      if (e && e.deed !== false) return false;
      S.ideas[id] = Object.assign(e || { why: null }, { day: S.day, at: here, deed: true }); if (!S.newToday.includes(id)) S.newToday.push(id);
      toast(plain('saved'), 1800, 'good'); sfx('aha'); hud(); save(); return true;
    }
    if (e) return false;
    S.ideas[id] = { day: S.day, at: here, why: null, deed: false }; if (!S.newToday.includes(id)) S.newToday.push(id);
    toast(plain('r5.seenToast'), 1800); hud(); save(); return 'seen';
  }
  const note = (thing, key) => { S.notes[thing] = key; save(); };
  // slice 7: her committed tries per idea (the hint ladder climbs only after one), her deeds with their times ("our way" at the end),
  // and the two answers for "returns" (a mirror in the dark gives nothing; a torch, or a mirror standing in light, does)
  function tried(id) { const T = (S.prof.tries ||= {}); T[id] = (T[id] || 0) + 1; save(); }
  function log(k, o) { (S.log ||= []).push(Object.assign({ k, t: Math.round(S.t), day: S.day }, o || {})); save(); }
  function evid(k) {
    const e = (S.ev ||= {}); if (e[k]) return; e[k] = { t: Math.round(S.t), day: S.day }; tried('returns'); save();
    if (e.dark && e.src && !holds('returns')) { const n = gain('returns', true); log('returns'); if (n === true) toast(plain('r5f.ret.held') + ' ' + plain('saved'), 3200, 'good'); }
  }
  const HL = { alone: 0, hinted: 1, shown: 2 };
  function helpUp(deed, lvl) { const L = (S.prof.help ||= {}); if (!(deed in L) || HL[lvl] > HL[L[deed]]) { L[deed] = lvl; save(); } }
  function sheet(html, btns) { sheetEl.innerHTML = `<div class="box d-sheet" role="dialog" aria-modal="true">${html}<div class="acts">${btns.map(btnHTML).join('')}</div></div>`; sheetEl.hidden = false; wire(sheetEl, btns); arm(); sheetEl.querySelector('.box').scrollTop = 0; if (!RM) gsap.fromTo(sheetEl.querySelector('.box'), { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .35, ease: 'power2.out' }); }
  const closeSheet = () => { if (!sheetEl.hidden) settle(); sheetEl.hidden = true; sheetEl.innerHTML = ''; };

  // ---------------------------------------------------------------- the place panel (non-modal: she can run off; walking out closes it)
  const panel = document.createElement('section'); panel.id = 'dPanel'; panel.className = 'd-panel'; panel.hidden = true; panel.setAttribute('aria-live', 'polite');
  $('#open').append(panel);
  let panelMin = false;
  function hidePanel() { panel.hidden = true; }
  function hub() {
    mode = 'hub'; closeCard(); releaseAim(); aimRays(); hud(); costs(); drawClock(S.t); save();
    if (V3W) { hidePanel(); return; }   // v3 behind the doors: no place cards in the world
    if (S.won) { if (!S.at) { hidePanel(); return; } }
    else if (S.t >= DAY_END) { endDay(); return; }
    if (!S.won && S.t > LIT_TO && !S.late) { S.late = true; S.m.shown = false; S.m.hit = false; setTime(S.t); card(Object.assign(THOR(), { text: h('late.1'), btns: [{ l: h('late.go'), id: 'late-go', cls: 'go', f: hub }, { l: h('late.end'), id: 'late-end', f: endDay }] })); return; }
    const p = S.at; if (!p) { hidePanel(); return; }
    const lit = litHere(), rd = light.reading(herPt()), acts = actionsHere(), btns = [];
    let list = '';
    if (S.late) list += `<p class="d-info">${h('late.info')}</p>`;
    // round 6, C (design audit 35): one suggested action is the filled button: the one "show me" marked, else one already filled, else the first
    // that can still teach an idea not held, else the first; the rest stay quiet
    const real = acts.filter(a => !a.info), gd0 = S.guide && S.guide.pl === p ? S.guide.act : '', sugA = real.find(a => a.id === gd0) || real.find(a => a.cls === 'go') || real.find(a => a.idea && !holds(a.idea)) || null;
    acts.forEach(a => { if (a.info) { list += `<p class="d-info">${h(a.info, a.v)}</p>`; return; } btns.push({ l: h(a.key), cost: S.won ? 0 : a.cost, id: a.id, known: a.idea && holds(a.idea), cls: a === sugA && a.cls !== 'go' ? 'go' : a.cls, f: warnFirst(a) }); list += btnHTML(btns[btns.length - 1], btns.length - 1); });
    if (S.late) { btns.push({ l: h('late.end'), cost: 0, id: 'end-day', f: endDay }); list += btnHTML(btns[btns.length - 1], btns.length - 1); }
    const here = Object.keys(S.loc).filter(k => S.loc[k] === p);
    let things = '';
    if (here.length) { things = `<div class="tag">${h('things.here')}</div><div class="d-things">` + here.map(k => { if (!S.seen.includes(k)) S.seen.push(k); return `<div class="d-thing">${svgI(k)}<div><div class="n">${h('t.' + k)}</div><div class="d">${h(S.loc[k] !== THINGS[k] && k === 'mirror' ? 't.mirror.b' : 't.' + k + '.d')}</div></div><button type="button" class="btn" data-take="${k}"><span>${h('take')}</span><span class="c z">${h('free')}</span></button></div>`; }).join('') + '</div>'; }
    panel.innerHTML = `<div class="d-ph">${placeIcon(p)}<h2>${pname(p)}</h2><span class="chip ${rd}" id="dPlaceChip">${h(p === 'mirror' && rd === 'shade' && litAt('mirror') ? 'r5.here.mirrorsSun' : READ_KEY[rd])}</span><button type="button" class="d-min" aria-expanded="${!panelMin}" aria-label="${esc(plain(panelMin ? 'panel.max' : 'panel.min'))}"><svg viewBox="0 0 24 24" aria-hidden="true" class="di"><path d="M6 9l6 6 6-6"/></svg></button></div><p class="d-desc">${h('p.' + pk(p) + '.d')}</p><div class="d-acts">${list}</div>${things}`;
    panel.hidden = false; panel.classList.toggle('min', panelMin); wire(panel, btns);
    panel.querySelector('.d-min').onclick = () => { panelMin = !panelMin; sfx('click'); hub(); };
    panel.querySelectorAll('[data-take]').forEach(el => el.onclick = () => { if (!busy && performance.now() >= guard) { sfx('click'); take(el.dataset.take, hub); } });
    if (!RM) gsap.fromTo(panel, { x: 18, autoAlpha: .3 }, { x: 0, autoAlpha: 1, duration: .3, ease: 'power2.out' });
    // slice 6: "show me" from the hint ladder marks the one thing to do here (a panel action, or a thing in the bag)
    const gd = S.guide; if (gd && gd.pl === p) { if (holds(gd.idea)) S.guide = null; else if (gd.act.startsWith('take:')) { if (inBag(gd.act.slice(5))) S.guide = null; else panel.querySelector('[data-take="' + gd.act.slice(5) + '"]')?.classList.add('d-guide'); } else if (gd.act.startsWith('bag:')) $('#dBag [data-bag="' + gd.act.slice(4) + '"]')?.classList.add('d-guide'); else panel.querySelector('[data-act="' + gd.act + '"]')?.classList.add('d-guide'); }
  }
  // slice 6: a warning with a choice before an action that would use up the last sun on the mirror ledge (it would leave under 5 minutes)
  function warnFirst(a) {
    return () => {
      const left = LIT_TO - S.t;
      if (S.won || S.late || !(a.cost > 0) || left <= 0 || S.t < LIT_FROM - a.cost || left - a.cost >= 5 || a.id === 'waitSun') { a.f(); return; }
      const frost = a.id === 'wipe' && !inBag('scraper'), where = S.loc.scraper, go = frost && PLACES[where] ? where : null;
      card({ text: h(frost ? 'r5.warn.frost' : 'r5.warn.sun', { n: Math.round(left), c: a.cost }), btns: [{ l: h('r5.warn.go'), id: 'warn-go', cls: 'go', cost: a.cost, f: a.f }].concat(go ? [{ l: h('r5.warn.scraper'), id: 'warn-scraper', f: () => { hub(); goPlace(go); } }] : [], [{ l: h('back'), id: 'warn-back', f: hub }]) });
    };
  }
  function actionsHere() {
    const p = S.at, t = S.t, A = [], add = (id, key, cost, f, o) => A.push(Object.assign({ id, key, cost, f }, o || {})), info = (k, v) => A.push({ info: k, v });
    if (p === 'home') { if (t < 600) add('moon', 'a.moon', 0, doMoon); else info('i.moonGone'); }
    if (p === 'school' || p === 'square') {
      if (plumberAt() === p) { info('i.plumberHere'); if (S.loc.wrench === 'plumber') add('tool', 'a.tool', 0, doTool); add('pipeAsk', 'a.pipeAsk', 0, doPipeAsk); }
      else if (p === 'school') info(t < 780 ? 'i.plumberNoon' : 'i.plumberHome');
      else if (t >= 780) info('i.plumberHome');
    }
    if (p === 'school') add('pipe', 'a.pipe', 0, doPipe, { idea: 'straight' });
    if (p === 'square') add('peaks', 'a.peaks', 0, doPeaks);
    if (p === 'vemork') { info('i.films'); if (t < 690) add('filmA', 'a.filmA', 0, doFilmA); else add('filmB', 'a.filmB', 0, doFilmB); }
    if (p === 'cable') { add('look', 'a.look', 0, doLook); if (operatorHere()) { info('i.operatorHere'); add('operator', 'a.operator', 0, doOperator); } else info('i.operatorGone'); }
    if (p === 'ridge') { add('side', 'a.side', 0, doSide); add('bend', 'a.bend', 0, doBend); }
    if (p === 'mirror') {
      const m = S.m;
      if (t < LIT_FROM) { A.push({ info: 'i.sunAt', v: { t: fmt(LIT_FROM) } }); add('waitSun', 'a.waitSun', LIT_FROM - t, () => spend(LIT_FROM - t, hub)); }
      if (!m.open) add('thor', 'a.thor', 0, doThor);
      add('check', 'a.check', 0, doCheck);
      if (m.open) {
        if (!m.clean) { if (inBag('scraper')) add('scrape', 'a.scrape', 5, () => doClean(true)); else add('wipe', 'a.wipe', 30, () => doClean(false)); }
        if (!m.loose && inBag('wrench')) add('loosen', 'a.loosen', 5, doLoosen);
        // slice 7: the motor only once she has seen the spot slide (never named before); after the win, nothing to switch on
        if (!S.won && (m.slid || holds('moves'))) add('motor', 'a.motor', 5, doMotor);
        if (!S.won) add('aim', 'a.aim', 0, aimPanel, { cls: 'go' });
      }
    }
    more.actions(p, t, add, info);
    return A;
  }

  // ---------------------------------------------------------------- arriving and leaving (the valley's rings)
  function arrive(id) {
    const w = walker.st.way; if (w && w.id && w.id !== id) return;          // running through on the way to another place: not a stop
    if (more.scene || mode === 'party') return;   // slice 7: after the win every place still opens, free
    walker.cancelWay(); const cost = S.won ? 0 : DIST[S.from][id];
    S.at = id;
    const done = () => { if (S.at !== id) return; if (S.from !== id) { S.from = id; S.routes[S.routes.length - 1].push(id); } if (!S.visited.includes(id)) S.visited.push(id); if (!dock.hidden || !sheetEl.hidden) return; /* a card or sheet is open: never close it from under the children */ if (!V3W && more.onArrive(id)) return; hub(); };
    if (mode === 'hub' && !busy && !V3W) { panel.innerHTML = `<div class="d-ph">${placeIcon(id)}<h2>${pname(id)}</h2></div>${cost ? `<p class="d-desc">${h('min', { n: cost })}</p>` : ''}`; panel.hidden = false; }
    spend(cost, () => { if (id === 'mirror' && (S.plans || []).length && !S.planThor) { S.planThor = true; save(); toast(plain('r5.model.thor', { r: plain(S.plans[S.plans.length - 1].worked ? 'r5.model.ack.ok' : 'r5.model.ack.no') }), 4200); } done(); });
  }
  function leave(id) {
    if (S.at !== id) return; if (more.scene) { S.at = ''; return; } S.at = ''; if (id === 'mirror') { S.m.shown = false; S.m.hit = false; setTime(S.t); }
    if (mode === 'hub') hidePanel(); costs(); save();
  }

  // ---------------------------------------------------------------- encounters (the prototype's, word for word)
  function doMoon() { spend(0, () => seq([{ art: artMoon(), text: h('moon.1') }], () => ask({ tag: false, q: h('moon.q'), options: [['moon.o1'], ['moon.o2', 1], ['moon.o3']], then: ok => { const n = ok ? gain('returns') : false; card({ text: ok ? h('moon.ok') : h('r5f.moon.no'), extra: ideaLine('returns', n), btns: [{ l: h('next'), cls: 'go', f: hub }] }); } }))); }
  function doTool() { spend(0, () => seq([Object.assign(PLUMBER(), { text: h('pl.1') }), Object.assign(PLUMBER(), { text: h('pl.2') })], () => { if (!S.seen.includes('wrench')) S.seen.push('wrench'); card(Object.assign(PLUMBER(), { text: h('pl.lend'), btns: [{ l: h('pl.take'), id: 'take-wrench', cls: 'go', cost: 0, f: () => take('wrench', hub) }, { l: h('bag.keep'), f: hub }] })); })); }
  function doPipeAsk() { spend(0, () => ask({ tag: false, w: PLUMBER(), art: artPipe(false), q: h('pl.q'), options: [['pl.o1'], ['pl.o2', 1], ['pl.o3']], then: ok => { const n = ok ? gain('reflect') : false; card(Object.assign(PLUMBER(), { art: artPipe(ok), text: ok ? h('pl.ok') : h('r5f.pl.no'), extra: ideaLine('reflect', n), btns: [{ l: h('next'), cls: 'go', f: hub }] })); } })); }
  function doPipe() {
    if (!inBag('torch')) { seq([Object.assign(THOR(), { text: h('pipe.dark1') }), Object.assign(THOR(), { text: h('pipe.dark2') })], hub); return; }
    // round 5: the torch bench (src/open/bench.js); opening it costs its 5 minutes once a day, playing inside costs nothing
    spend(0, () => { S.bench = true; save(); bench.open({ then: hub, guide: S.guide?.act === 'pipe' }); });
  }
  function doPeaks() { spend(0, () => { view('peaks'); seq([{ text: h('peaks.1') }], () => ask({ tag: false, q: h('peaks.q'), options: [['peaks.o1'], ['peaks.o2'], ['peaks.o3', 1]], then: ok => { const n = ok ? gain('blocks') : false; card({ art: ok ? artSide(S.t) : '', text: ok ? h('peaks.ok') : h('r5f.peaks.no'), extra: ideaLine('blocks', n), btns: [{ l: h('next'), cls: 'go', f: hub }] }); } })); }); }
  function film(title, art, lines, idea) { if (!S.films.includes(title)) S.films.push(title); let i = 0; (function nx() { if (i >= lines.length) { hub(); return; } const last = i === lines.length - 1, n = last ? gain(idea) : false; card({ art: `<div class="film"><div class="ft">${h(title)}</div>${art}</div>`, text: h(lines[i++]), extra: ideaLine(idea, n), btns: [{ l: h('next'), cls: 'go', f: nx }] }); })(); }
  function doFilmA() { spend(0, () => film('filmA.t', artSide(720, true).replace(/^<div class="art">|<\/div>$/g, ''), ['filmA.1', 'filmA.2'], 'straight')); }
  function doFilmB() { spend(0, () => film('filmB.t', artTrack(), ['filmB.1', 'filmB.2'], 'moves')); }
  function doLook() { spend(0, () => { view('look'); if (!litAt('cable')) { card({ text: h('look.shade'), btns: [{ l: h('next'), cls: 'go', f: hub }] }); return; } const n = gain('blocks');   /* slice 7: the cross-section is an optional look: seen only */ seq([{ art: artSide(S.t), text: h('look.sun1') }], () => card({ text: h('look.sun2'), extra: ideaLine('blocks', n), btns: [{ l: h('next'), cls: 'go', f: hub }] })); }); }
  function doOperator() { spend(0, () => { const n = gain('moves'); card(Object.assign(OPERATOR(), { text: h('op.1'), extra: ideaLine('moves', n), btns: [{ l: h('next'), cls: 'go', f: hub }] })); }); }
  function doSide() { spend(0, () => { view('side'); seq([{ art: artSide(S.t), text: h('side.1') }], () => ask({ q: h('side.q'), options: [['side.o1'], ['side.o2', 1], ['side.o3']], then: ok => { const n = ok ? gain('blocks') : false; card({ art: artSide(S.t), text: h(ok ? 'side.res' : 'r5f.side.no'), extra: ideaLine('blocks', n), btns: [{ l: h('next'), cls: 'go', f: hub }] }); } })); }); }
  function doBend() { spend(0, () => ask({ tag: false, art: artSide(S.t), q: h('bend.q'), options: [['bend.o1'], ['bend.o2', 1]], then: ok => { if (!ok) S.prof.wrong.bend = true; const n = ok ? gain('straight') : false;   /* round 4: a wrong idea is not written in the journal; the plumber brings the bent pipe at noon */ card({ art: artSide(S.t, true), text: h(ok ? 'bend.ok' : 'bend.no'), extra: ideaLine('straight', n), btns: [{ l: h('next'), cls: 'go', f: hub }] }); } })); }

  // ---------------------------------------------------------------- the bag
  function take(k, then) {
    const put = () => { S.bag.push(k); S.loc[k] = 'bag'; if (!S.took.includes(k)) S.took.push(k); sfx('found'); hud(); save(); then(); };
    if (S.bag.length < 3) { put(); return; }
    card({ text: h('bag.full'), col: true, btns: S.bag.map(b => ({ l: h('t.' + b), cls: 'opt', id: 'swap-' + b, f: () => { S.bag = S.bag.filter(x => x !== b); S.loc[b] = S.at; put(); } })).concat([{ l: h('bag.keep'), id: 'swap-none', f: then }]) });
  }
  function thingCard(k) {
    if (busy || mode !== 'hub' || !dock.hidden || !sheetEl.hidden) return;
    if (k === 'meter') { card({ who: h('t.meter'), text: h('t.meter.d'), btns: [{ l: h('back'), id: 'back', f: hub }] }); dock.dataset.bag = k; return; }   // square hub: the meter is used in the café (src/hub/cafe.js)
    const btns = [{ l: h('bag.try'), id: 'try', cost: 5, cls: 'go', f: () => tryThing(k) }];
    if (S.at) btns.push({ l: h('bag.leave'), id: 'leave', cost: 0, f: () => leaveThing(k) });
    btns.push({ l: h('back'), id: 'back', f: hub });
    card({ who: h('t.' + k), text: h(k === 'mirror' ? 't.mirror.b' : 't.' + k + '.d'), btns }); dock.dataset.bag = k;   // slice 4: her picture opens the bag
  }
  function leaveThing(k) { if (!S.at || !S.bag.includes(k)) return; S.bag = S.bag.filter(x => x !== k); S.loc[k] = S.at; hud(); save(); hub(); }
  // "try it here": works anywhere; the sun or shade is the real one where Ingrid stands (the mirror and the torch: in her hand, free)
  function tryThing(k) {
    if (TOOLS.includes(k)) { closeCard(); mode = 'hub'; tools.put(k); return; }
    const say = (key, extra) => card({ text: h(key), extra: extra || '', btns: [{ l: h('next'), cls: 'go', f: hub }] });
    if (S.at === 'mirror' && S.m.open && k === 'scraper' && !S.m.clean) { doClean(true); return; }
    if (S.at === 'mirror' && S.m.open && k === 'wrench' && !S.m.loose) { doLoosen(); return; }
    if (S.at === 'school' && k === 'torch') { doPipe(); return; }
    spend(5, () => {
      const lit = litHere();
      if (k === 'lens') { note('lens', 'n.lens'); say(lit ? 'try.lens.sun' : 'try.lens.shade'); }
      else if (k === 'cloth') { note('cloth', 'n.cloth'); say(lit ? 'try.cloth.sun' : 'try.cloth.shade'); }
      else if (S.at === 'mirror' && !S.m.open) say('try.asleep');
      else say(k === 'scraper' ? 'try.scraper' : 'try.wrench');
    });
  }

  // ---------------------------------------------------------------- the mirror ledge
  function doThor() { spend(0, thorTalk); }
  function thorTalk() {
    // round 5: the gate opens for whoever HOLDS the three (tried them, not read them); for each one missing Thor names two deeds and where
    const miss = ['blocks', 'straight', 'reflect'].filter(i => !holds(i));
    if (miss.length) { S.gateMiss = miss; save(); card(Object.assign(THOR(), { text: h('thor.gate') + ' ' + h('r5f.thor.list'), btns: [{ l: h('next'), cls: 'go', f: () => { hub(); sugOpen(true); } }] })); return; }
    // no "why" quiz: the mirrors simply wake; the journal keeps "worked" and invites the reason, free
    S.m.open = true; S.used.gate = true; save(); sfx('aha');
    card(Object.assign(THOR(), { text: h(S.ideas.blocks.why === 'ok' ? 'thor.known' : 'thor.open'), btns: [{ l: h('next'), cls: 'go', f: hub }] }));
  }
  function doCheck() { spend(0, () => { if (litAt('mirror')) { card({ text: h(S.m.hit || S.m.motor ? 'check.hit' : 'check.sun'), btns: [{ l: h('next'), cls: 'go', f: hub }] }); return; } const n = gain('returns');   /* slice 7: a look: seen only */ card({ text: h('check.shade'), extra: ideaLine('returns', n), btns: [{ l: h('next'), cls: 'go', f: hub }] }); }); }
  function doClean(tool) {
    spend(tool ? 5 : 30, () => { S.m.clean = true; S.m.frost = false; S.m.shown = false; setTime(S.t);
      // round 5: no "why" card; the journal notes "worked" and keeps its free "say why"
      if (tool) note('scraper', S.thingWhy.scraper === 'ok' ? 'n.scraper.ok' : 'n.scraper.no');
      card({ text: h('clean.done'), btns: [{ l: h('next'), cls: 'go', f: hub }] }); });
  }
  function doLoosen() {
    spend(5, () => { S.m.loose = true; note('wrench', S.thingWhy.wrench === 'ok' ? 'n.wrench.ok' : 'n.wrench.no');
      card({ text: h('loose.done'), btns: [{ l: h('next'), cls: 'go', f: hub }] }); });
  }
  // the turn that would land the light in the square now (the tilt down to the valley follows by itself, as in the prototype)
  function idealAt(t) { const n = sunAt(t).add(SQ.clone().sub(M2.pos).normalize()).normalize(); return { turn: Math.atan2(n.x, n.z) / RAD, tilt: Math.asin(-n.y) / RAD }; }
  const ideal = () => idealAt(S.t);
  function takeAim() {
    if (aimCam && camKind === 'aim') return; aimCam = true; camKind = 'aim'; walker.st.hold = true;
    // the camera pulls up behind the mirror, so the beam is seen landing in the square below
    // (round 5 slice 2: from the same place, looking a little steeper, so the mirror where the two live rays meet shows above the card)
    cam.orbit(new THREE.Vector3(0, -5, -34), 104, Math.PI, 1.065, { dur: RM ? 0 : 1.6, fov: 52, lim: { yaw: [-.3, .3], pitch: [-.12, .1] } });
  }
  // a framed view for a look (released by hub() like the aiming view): from the square up to the sunlit tops of the north wall,
  // from the top station down over the town, from the ridge across the valley
  const VIEWS = { peaks: [[0, 58, -100], 122, 0, -.49], look: W.r8?.lookView || [[0, 0, 0], 130, 2.75, .57], side: [[0, 10, -30], 182, -.25, .37] };   // R8 (round 6A, src/look/r8.js item 7): the look-out beside the top station
  function view(k) { const [t, r, yaw, pitch] = VIEWS[k]; aimCam = true; camKind = 'view'; walker.st.hold = true; cam.orbit(new THREE.Vector3(...t), r, yaw, pitch, { dur: RM ? 0 : 1.6, fov: 54, lim: { yaw: [-.25, .25], pitch: [-.1, .12] } }); }
  // R8a (round 8 A): the hit seen near: the camera comes down to the pool, near and large (people and their long shadows readable),
  // framed between the title and the card's top edge (src/look/r8a.js hitFrame measures the card and fits the camera)
  function hitView() { const f = W.r8?.hitFrame?.(M2.hit, dock.querySelector('.bub')); if (!f) return; aimCam = true; camKind = 'hit'; walker.st.hold = true; cam.orbit(f.t, f.r, f.yaw, f.pitch, { dur: RM ? 0 : 1.6, fov: f.fov, lim: { yaw: [-.2, .2], pitch: [-.08, .08] } }); api.hitCam = f; }
  function releaseAim() { if (!aimCam) return; aimCam = false; camKind = ''; cam.stop(); cam.mode = 'free'; walker.st.hold = false; }
  // round 5 slice 3: the big mirror's hit test reads the light rule (the world still draws the beam; route checks assert both agree)
  function spotDist() { if (!M2.on) return Infinity; const L = light.mirrorRay(M2); return L.hit ? Math.hypot(L.hit.p.x - SQ.x, L.hit.p.z - SQ.z) : Infinity; }

  // ---------------------------------------------------------------- slice 7: the big mirror is a prediction
  // She sees the sun's ray coming in, the mirror and (on request) the angle picture; she turns the mirror and taps the town where she
  // expects the light to land (free, no minutes); then she sends (20 minutes, 5 with the joint freed). The world shows the beam and the
  // spot landing and plays those minutes as a 3.6 s time-lapse in which the spot slides with the sun. Credits:
  //   "reflect" HELD: the light landed where she marked (she predicted the reflection), without the live help;
  //   the slide seen: it landed in the square and slid out while the minutes ran (told as what she saw, never as a miss);
  //   "moves" HELD: after seeing a slide, she aims ahead of the sun so the spot ENDS in the square, or she chooses the motor.
  // After two missed sends the live landing dot is offered as help ("show me where it lands while I turn"): logged as hinted, and a send
  // made with it does not hold "reflect". Thor never says the sun moves or names the motor before she has seen a slide.
  const MARK_R = 5;                                           // her mark counts within 50 m of where the light landed when it was sent
  const markRing = groundGlow({ opacity: 1 });                                // round 6, fix round Y: a soft cyan glow (was a flat ring)
  markRing.visible = false; markRing.renderOrder = 6; W.scene.add(markRing);
  const markEl = document.createElement('span'); markEl.className = 'o-pin d-flag d-markpin'; markEl.hidden = true; $('#open').append(markEl);
  let sentMark = null;                                        // the mark of the send being played (shown through the time-lapse and its answer)
  const markNow = () => S.m.mark || sentMark;
  function markTick() {
    const mk = markNow(), on = !!mk && S.at === 'mirror' && aimCam && camKind === 'aim'; markRing.visible = on; markEl.hidden = true; if (!on) return;
    markRing.material.opacity = W.mirrors.some(M => M.on && M.hit && Math.hypot(M.hit.x - mk.x, M.hit.z - mk.z) < 2.5) ? .28 : 1;   // the beam round (2026-11-30): the light sits on her mark, the cyan steps back so the gold pool reads
    markRing.position.set(mk.x, H(mk.x, mk.z) + .12, mk.z); markRing.scale.setScalar(THREE.MathUtils.clamp(W.camera.position.distanceTo(markRing.position) / 34, 1, 6));
    const sc = W.toScreen(V.copy(markRing.position)); if (sc.behind || sc.y < 50 || sc.y > innerHeight - 20) return;
    markEl.textContent = plain('r5f.mark'); markEl.style.transform = `translate(${sc.x.toFixed(1)}px, ${(sc.y - 10).toFixed(1)}px) translate(-50%, -100%)`; markEl.hidden = false;
  }
  W.tick.push(markTick);
  function setMark(x, z) {
    const m = S.m; if (!$('#dock #yaw') || busy || S.won) return false;
    m.mark = { x, z }; sentMark = null; sfx('found'); save();
    const el = $('#aMark'); if (el) { el.innerHTML = h('r5f.aim.marked'); el.classList.add('new'); }
    return true;
  }
  // a tap (not a drag) on the town while the aiming card is open marks where she expects the light
  { const cv = W.renderer.domElement; let pd = null;
    cv.addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointerup', e => { if (!pd) return; const mv = Math.hypot(e.clientX - pd.x, e.clientY - pd.y); pd = null; if (mv > 6 || !$('#dock #yaw') || busy) return;
      const r = cv.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), W.camera);
      const hit = rayTerrain(ray.ray.origin, ray.ray.direction, 900, .5); if (hit) setMark(hit.x, hit.z); }); }
  // a hit that drifts off the square while the clock runs (any action after the hit): she has seen the spot slide
  let noDrift = false;
  function drift() {
    const m = S.m; if (noDrift || !m.hit || !m.shown || m.motor || S.won || m.frost || more?.scene) return;
    if (spotDist() > HIT_R) { m.hit = false; if (!S.sawSlide) { S.sawSlide = true; log('slide'); save(); } toast(plain('r5f.aim.slid'), 2600); }
  }
  // Thor's question once she has seen the spot slide: her choices, never the answer
  function slidQ() {
    card(Object.assign(THOR(), { text: h('r5f.thor.q'), col: true, btns: [
      { l: h('r5f.thor.same'), id: 'q-same', cls: 'opt', f: () => { S.prof.slideChoice = 'same'; save(); aimPanel(); } },
      { l: h('r5f.thor.ahead'), id: 'q-ahead', cls: 'opt', f: () => { S.prof.slideChoice = 'ahead'; save(); aimPanel(); } },
      { l: h('r5f.thor.motor'), id: 'q-motor', cls: 'opt', cost: 5, f: () => { S.prof.slideChoice = 'motor'; save(); doMotor(); } }] }));
  }
  // the watch after a hit (20 minutes): offered as "move the hour", never explained; what she sees is the answer
  function watch() {
    const m = S.m; noDrift = true;
    spend(20, () => { noDrift = false;
      if (S.t > LIT_TO || !litAt('mirror')) { m.hit = false; if (!S.sawSlide) { S.sawSlide = true; log('slide'); save(); } card({ text: h('r5f.aim.slid'), btns: [{ l: h('next'), id: 'watch-end', cls: 'go', f: hub }] }); return; }
      if (spotDist() > HIT_R) { m.hit = false; if (!S.sawSlide) { S.sawSlide = true; log('slide'); save(); } takeAim(); card({ text: h('r5f.aim.slid'), btns: [{ l: h('next'), id: 'watch-next', cls: 'go', f: slidQ }] }); return; }
      takeAim(); card({ text: h('check.hit'), btns: [{ l: h('next'), cls: 'go', f: afterHit }] }); }, { dur: RM ? 0 : 3.6 });
  }
  function afterHit() {
    const kb = more.keepBtn(), keep = kb ? [kb] : [], back = { l: h('back'), id: 'hit-back', f: hub };
    if (S.sawSlide || holds('moves')) { card(Object.assign(THOR(), { text: h(holds('moves') ? 'aim.hand' : 'r5f.thor.after'), btns: [{ l: h('a.motor'), id: 'motor', cost: 5, cls: 'go', f: () => doMotor() }].concat(keep, [back]) })); return; }
    card(Object.assign(THOR(), { text: h('r5f.thor.after'), btns: [{ l: h('aim.wait'), id: 'wait', cost: 20, cls: 'go', f: watch }].concat(keep, [back]) }));
  }
  function aimPanel() {
    mode = 'aim'; const m = S.m, cost = m.loose ? 5 : 20, id = ideal(); sentMark = null;
    if (m.turn == null) { m.turn = Math.round(id.turn - 18); m.lo = Math.round(id.turn - 35); m.hi = Math.round(id.turn + 35); }
    m.tilt = id.tilt; setTime(S.t); takeAim();
    const btns = more.sendBtns(cost, send, aimPanel).concat(more.degreeBtn(aimPanel), [{ l: h('back'), id: 'aim-back', f: () => { m.mark = null; hub(); } }]);
    const btnA = () => `<button type="button" class="btn" id="aAngles" aria-pressed="${aimAngles}"><span class="l">${h(aimAngles ? 'r5.hand.hide' : 'r5.hand.angles')}</span></button>`;
    const help = (S.prof.missed || 0) >= 2 ? `<button type="button" class="btn" id="aHelp" aria-pressed="${!!m.live}"><span class="l">${h('r5f.aim.helpBtn')}</span></button>` : '';
    card({ who: pname('mirror'), text: h('r5f.aim.how'), extra: `<p class="d-info${m.mark ? ' new' : ''}" id="aMark">${h(m.mark ? 'r5f.aim.marked' : 'r5f.aim.markFirst')}</p>` + ((S.prof.missed || 0) >= 2 && !m.live ? `<p class="d-info">${h('r5f.aim.helpOffer')}</p>` : '') + (m.loose ? '' : `<p class="d-info">${h('aim.stiff')}</p>`),
      body: `<div class="d-aim"><button type="button" class="d-round" id="yawR" aria-label="${esc(plain('aim.right'))}">${svgI('right')}</button><input type="range" id="yaw" min="${m.lo}" max="${m.hi}" step="1" value="${Math.round(m.turn)}" aria-label="${esc(plain('aim.slider'))}"><button type="button" class="d-round" id="yawL" aria-label="${esc(plain('aim.left'))}">${svgI('left')}</button></div><div id="aAngBtn" class="d-aimtools">${btnA()}${help}</div><div id="aAngBox"></div>`, btns });
    hidePanel(); aimRays();
    const wireA = () => { $('#aAngles').onclick = () => { aimAngles = !aimAngles; sfx('click'); $('#aAngBtn').innerHTML = btnA() + help.replace(/aria-pressed="[^"]*"/, `aria-pressed="${!!m.live}"`); wireA(); aimRays(); $('#aAngles').focus({ preventScroll: true }); };
      const hb = $('#aHelp'); if (hb) hb.onclick = () => { m.live = !m.live; sfx('click'); hb.setAttribute('aria-pressed', String(m.live)); if (m.live) helpUp('reflect', 'hinted'); save(); aimRays(); }; }; wireA();
    // seen from behind the mirror, turn + moves the light to the screen's left
    const set = v => { m.turn = Math.max(m.lo, Math.min(m.hi, v)); m.shown = false; m.hit = false; $('#yaw').value = Math.round(m.turn); CAUSE('player', () => setTime(S.t)); save(); };
    $('#yaw').oninput = e => set(+e.target.value); $('#yawL').onclick = () => set(Math.round(m.turn) + 1); $('#yawR').onclick = () => set(Math.round(m.turn) - 1);
  }
  function send(cost) {
    const m = S.m;
    if (!litAt('mirror')) { card(Object.assign(THOR(), { text: h('check.shade'), btns: [{ l: h('next'), cls: 'go', f: hub }] })); return; }
    if (!m.mark && !m.live) { sfx('bad'); toast(plain('r5f.aim.markFirst'), 2600); const el = $('#aMark'); if (el && !RM) gsap.fromTo(el, { x: -6 }, { x: 0, duration: .4, ease: 'elastic.out(1, .3)' }); return; }
    const live = !!m.live, mark = m.mark; sentMark = mark; m.mark = null;
    m.blind = false; m.tilt = ideal().tilt; m.shown = true; m.frost = !m.clean; m.hit = false; CAUSE('player', () => setTime(S.t)); save();
    if (m.frost) { closeCard(); spend(cost, () => { if (S.t > LIT_TO) { hub(); return; } card({ text: h('aim.frost'), btns: [{ l: h('next'), cls: 'go', f: hub }] }); }); return; }
    const h0 = M2.hit ? M2.hit.clone() : null, d0 = spotDist(), markOk = !!(mark && h0 && Math.hypot(h0.x - mark.x, h0.z - mark.z) < MARK_R);
    tried('reflect'); if (S.sawSlide) tried('moves');
    closeCard(); noDrift = true;
    spend(cost, () => {
      noDrift = false;
      if (S.t > LIT_TO) { hub(); return; }
      const h1 = M2.hit ? M2.hit.clone() : null, d1 = spotDist(), startIn = d0 <= HIT_R, endIn = d1 <= HIT_R;
      const ahead = endIn && !!h0 && !!h1 && ((h0.x - SQ.x) * (h1.x - h0.x) + (h0.z - SQ.z) * (h1.z - h0.z)) < 0;   // the spot slid toward (or past) the middle: she aimed ahead of the sun
      log('send', { ok: markOk, live, d0: Math.round(d0 * 10), d1: Math.round(d1 * 10) });
      more.afterSend(d1, HIT_R, (extra, thor) => {
        let ex = mark ? `<p class="d-info${markOk ? ' new' : ''}">${h(markOk ? 'r5f.aim.markOk' : 'r5f.aim.markNo')}</p>` : `<p class="d-info">${h('r5f.aim.helpOn')}</p>`;
        if (markOk && !live) { const n = gain('reflect', true); S.used.hit = true; ex += ideaLine('reflect', n); }
        ex += extra;
        if (!startIn && !endIn) { S.prof.missed = (S.prof.missed || 0) + 1; save(); sfx('bad'); card({ text: h(d1 > 25 ? 'aim.far' : 'aim.miss'), extra: ex, btns: [{ l: h('next'), cls: 'go', f: () => thor ? thor(aimPanel) : aimPanel() }] }); return; }
        if (!endIn) { m.hit = false; if (!S.sawSlide) { S.sawSlide = true; log('slide'); } save(); sfx('found'); card({ text: h('r5f.aim.slid'), extra: ex, btns: [{ l: h('next'), id: 'slid-next', cls: 'go', f: slidQ }] }); return; }
        m.hit = true; sfx('good'); log('hit');
        if (ahead && S.sawSlide && !holds('moves')) { tried('moves'); const n = gain('moves', true); log('ahead'); ex += ideaLine('moves', n); }
        ex += more.onHit(); save();
        card({ text: h(startIn ? 'r5f.aim.stay' : 'aim.hit'), extra: ex, btns: [{ l: h('next'), id: 'hit-next', cls: 'go', f: afterHit }] }); hitView();   // R8a
      }, { marked: !!mark, markOk });
    }, { dur: RM ? 0 : 3.6 });
  }
  function doMotor(seenText) {
    const m = S.m; if (!litAt('mirror') || !(S.sawSlide || holds('moves')) || S.won) { hub(); return; }   // slice 7: only once she has seen the spot slide
    spend(5, () => {
      if (S.t > LIT_TO) { hub(); return; }
      if (!holds('moves')) { tried('moves'); gain('moves', true); }   // she chose the motor after seeing the slide: a deed for "the sun moves"
      m.motor = true; m.hit = true; S.used.motor = true; log('motor'); CAUSE('player', () => setTime(S.t)); save();
      S.won = true; save(); CAUSE('world', () => setTime(S.t)); sfx('aha'); card(Object.assign(THOR(), { text: (seenText ? seenText + ' ' : '') + h('win.1'), btns: [{ l: h('next'), id: 'to-end', cls: 'go', f: hub }] })); hitView();   // R8a
    });
  }

  // ---------------------------------------------------------------- the day ends, a new day, the end
  function endDay() {
    mode = 'end'; closeCard(); hidePanel(); releaseAim();
    // round 5: what was HELD today as before; what was only SEEN, with where to try it
    const heldT = S.newToday.filter(holds), seenT = S.newToday.filter(i => !holds(i));
    const news = heldT.map(i => `<li>${h('id.' + i)}</li>`).join(''), seens = seenT.map(i => `<li class="seen" data-seen="${i}">${h('id.' + i)}<small>${h('r5.try.' + i)}</small></li>`).join('');
    sheet(`<div class="d-who">${troll('think')}<b>${h('thor')}</b></div><h2>${h('end.day')}</h2><p class="note d-keep" id="dayKeep">${h('r5.end.keep', { f: favours(), i: IDEAS.filter(holds).length })}</p>${news ? `<p class="note"><b>${h('end.new')}</b></p><ul class="d-sum" id="newList">${news}</ul>` : `<p class="note" id="newList">${h('end.none')}</p>`}${seens ? `<p class="note"><b>${h('r5.end.seen')}</b></p><ul class="d-sum d-seen" id="seenList">${seens}</ul>` : ''}<p class="note">${h(S.bag.some(k => k !== 'wrench') ? 'r5.end.bag' : 'end.tomorrow')}</p>`,
      [{ l: h('end.go'), id: 'new-day', cls: 'go', f: newDay }, { l: h('fin.journal'), id: 'end-journal', f: () => journal('end') }]);
  }
  function favours() { return (S.gf?.returned ? 1 : 0) + ['ws', 'cafe'].filter(id => S.rooms?.[id]?.done).length; }
  // round 5: the uses that worked whose reason is not said yet (free reflection in the journal; never a score)
  function unexplained() { return ['scraper', 'wrench'].filter(k => S.notes[k] && S.thingWhy[k] !== 'ok').concat(Object.keys(TRY_IDEA).filter(id => S.used[TRY_IDEA[id]] && S.ideas[id] && S.ideas[id].why !== 'ok')); }
  const invite = () => unexplained().length ? `<p class="note" id="whyInvite">${h('r5.end.journal')}</p>` : '';
  function home() { closeSheet(); walker.teleport(PLACES.home.x + .9, PLACES.home.z + 1.3); setTime(S.t); hud(); costs(); mode = 'hub'; setTimeout(() => goPlace('home'), 250); }
  // round 5 slice 2: the bag is kept overnight (what she chose stays with her); the plumber's wrench is lent for the day and goes back to him
  function newDay() { const keep = S.bag.filter(k => k !== 'wrench'); Object.assign(S, freshDay(), { day: S.day + 1 }); LE.newDay(S.day); S.bag = keep; keep.forEach(k => { S.loc[k] = 'bag'; }); tools?.newDay(); town?.newDay(); S.routes.push(['home']); save(); more.newDay(); home(); }
  function routeMap() {
    // the valley seen from above (north up), each day's route numbered; the last day solid
    const X = x => (x + 175) * 1.25, Y = z => (z + 112) * 1.25, w = X(155), hgt = Y(138);
    let s = `<svg class="d-map" viewBox="0 0 ${w.toFixed(0)} ${hgt.toFixed(0)}" role="img" aria-label="${esc(plain('fin.title'))}"><rect width="100%" height="100%" fill="#17365e"/><rect x="0" y="${Y(-28)}" width="${w}" height="${Y(28) - Y(-28)}" fill="#2a4d78"/><line x1="0" y1="${Y(16)}" x2="${w}" y2="${Y(16)}" stroke="#5696cd" stroke-width="3"/><line x1="0" y1="${Y(125)}" x2="${w}" y2="${Y(125)}" stroke="#eef4fa" stroke-width="2" stroke-dasharray="6 6" opacity=".5"/><circle cx="${X(0)}" cy="${Y(0)}" r="10" fill="#ffc94a" opacity=".5"/>`;
    S.routes.forEach((rt, i) => { const last = i === S.routes.length - 1, off = (i - (S.routes.length - 1)) * 5;
      s += `<polyline points="${rt.map(id => (X(PLACES[id].x) + off) + ',' + (Y(PLACES[id].z) + off)).join(' ')}" fill="none" stroke="${last ? '#b0bc22' : '#00aeef'}" stroke-width="${last ? 6 : 3.5}" stroke-linejoin="round" stroke-linecap="round" opacity="${last ? .95 : .7}"${last ? '' : ' stroke-dasharray="3 9"'}/>`; });
    for (const id of ORDER) { const p = PLACES[id]; s += `<g transform="translate(${X(p.x) - 13} ${Y(p.z) - 13})"><circle cx="13" cy="13" r="15" fill="${S.visited.includes(id) ? '#eef4fa' : '#6b819c'}" stroke="#17365e" stroke-width="2.5"/><g transform="translate(1 1)" fill="none" stroke="#17365e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[id === 'mirror' ? 'mirror_p' : id]}</g></g>`; }
    const lastR = S.routes[S.routes.length - 1], seen = {}; lastR.forEach((id, n) => (seen[id] = seen[id] || []).push(n + 1));
    for (const id in seen) s += `<text x="${X(PLACES[id].x)}" y="${Y(PLACES[id].z) - 20}" text-anchor="middle" class="num" fill="#fff" stroke="#17365e" stroke-width="4" paint-order="stroke" font-size="17" font-weight="800">${seen[id].join(' · ')}</text>`;
    return s + '</svg>';
  }
  // slice 7: "our way": HER deeds, the chain sun → mirror → square with her own times, one line she can read, and the days on the map
  function ourWay() {
    mode = 'fin'; closeCard(); hidePanel(); costs();
    const lg = S.log || [], wd = S.day, onDay = k => lg.filter(e => e.k === k && e.day === wd), last = k => { const a = onDay(k); return a.length ? a[a.length - 1].t : null; };
    const tSend = last('send'), tSq = last('motor') ?? last('hit'), tMir = tSend ?? tSq;
    const step = (icon, key, t, id) => `<li class="d-way-step" data-step="${id}">${icon}<b>${h(key)}</b><span class="num">${t != null ? fmt(t) : ''}</span></li>`;
    let s = `${stillFig('wayStill')}<h2>${h('r5f.way.title')}</h2><ol class="d-way" id="ourWay">${step(svgI('sun'), 'r5f.way.sun', LIT_FROM, 'sun')}${step(svgI('mirror'), 'r5f.way.mirror', tMir, 'mirror')}${step(svgI('square'), 'r5f.way.square', tSq, 'square')}</ol><p class="d-way-line" id="wayLine">${h('r5f.way.line')}</p>`;
    const held = IDEAS.filter(holds);
    if (held.length) s += `<p class="note"><b>${h('r5f.way.deeds')}</b></p><ul class="d-sum" id="wayDeeds">${held.map(i => `<li data-idea="${i}">${h('id.' + i)}<small>${h('j.where', { p: (S.ideas[i].room && ROOM_NAME[S.ideas[i].room] ? plain(ROOM_NAME[S.ideas[i].room]) : pname(S.ideas[i].at || 'home')), d: S.ideas[i].day })}</small></li>`).join('')}</ul>`;
    s += `<details class="d-way-map"><summary>${h('r5f.way.map')}</summary>${routeMap()}<ul class="d-sum" id="finSum"><li><b>${h('fin.days')}</b> ${S.day}</li>${S.routes.map((rt, i) => `<li><b>${h('fin.day', { n: i + 1 })}</b> ${rt.map(id => pname(id)).join(', ')}</li>`).join('')}</ul></details>`;
    sheet(s, [{ l: h('r5.party.on'), id: 'fin-on', cls: 'go', f: keepExploring }, { l: h('fin.journal'), id: 'fin-journal', f: () => journal('fin') }, { l: h('restart'), id: 'fin-restart', f: confirmRestart }]);
  }
  const finish = ourWay;
  // the owner's still of our own square in the mirror light (R35): only at the head of "our way" and as the journal's last page after the win
  const stillFig = id => `<figure class="d-way-still"><img id="${id}" alt="${esc(plain('r5.party.alt'))}" src="${window.RJ_ASSET ? window.RJ_ASSET('img/open/story/closing-square.webp') : 'img/open/story/closing-square.webp'}"></figure>`;
  function keepExploring() {
    closeSheet(); glints.forEach(g => { g.visible = false; }); releaseAim(); mode = 'hub';
    // she arrived in the square during the party (no card then): she stands in that place now
    const P = walker.P, here = ORDER.find(id => Math.hypot(P.x - PLACES[id].x, P.z - PLACES[id].z) < PLACES[id].r * 1.35); if (here) { S.at = here; S.from = here; if (!S.visited.includes(here)) S.visited.push(here); save(); }
    hud(); if (S.at) hub(); sugOpen(true);
  }
  function party() {
    mode = 'party'; closeCard(); hidePanel(); releaseAim(); hud(); S.party = (S.party || 0) + 1; save();
    // the villagers come out into the lit square; Ingrid walks down into it from its north edge
    // R8a: they wait in the shade just outside the pool's edge and step into the light when the ending begins (closing)
    const sp = spotSq(); partyIn = [];
    for (const [id, x, z] of PARTY) if (people.all[id]) { const L = Math.hypot(x, z), q = 1.78 / L; people.put(id, sp.x + x * q, sp.z + z * q, 0, 'party'); people.all[id].face = null; partyIn.push([id, sp.x + x, sp.z + z]); }
    walker.teleport(.2, -3.4); setTime(S.t);
    walker.goTo(.1, .5, { r: .3 });
    const t0 = performance.now(), wait = () => { if (Math.hypot(walker.P.x - .1, walker.P.z - .5) < .5 || performance.now() - t0 > 9000) setTimeout(closing, RM ? 0 : 900); else requestAnimationFrame(wait); }; wait();
  }
  // R8a: where each villager stands in the light at the end (from the pool's middle, all inside the rule's circle, round Ingrid)
  const PARTY = [['plumber', -1, -.3], ['operator', 1, -.2], ['baker', .75, .85], ['grandfather', -.7, .95], ['engineer', 1.2, .5], ['cafe', -1.2, .45], ['kids', .25, 1.15], ['neighbour', -.35, -.7]];
  let partyIn = [];
  const spotSq = () => (M2.hit && Math.hypot(M2.hit.x - SQ.x, M2.hit.z - SQ.z) < 3 ? M2.hit : SQ);   // the pool in the square (the motor holds it there)
  // a soft glint on each of the three mirrors (light, not a shape), pulsing while the camera rises
  const glints = W.mirrors.map(M => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,253,240,1)'); r.addColorStop(.18, 'rgba(255,240,190,.8)'); r.addColorStop(1, 'rgba(255,225,150,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.visible = false; sp.renderOrder = 9; W.scene.add(sp); return sp; });
  // slice 7: no stock picture. The camera rises over the real square (the villagers in the real light patch) until the three mirrors
  // glint on the mountain above it: a GSAP move over the live scene, 6 seconds, skippable; then "our way"
  function closing() {
    mode = 'party'; releaseAim(); aimCam = true; camKind = 'end'; walker.st.hold = true; cam.stop(); cam.mode = 'free';
    const c = W.camera, spot = spotSq().clone(), mir = M2.pos.clone();   // R8a: spotSq (was M2.hit or SQ)
    // R8a (round 8 A, audit finding 21): it starts LOW in the square, among the people: from the east at about 4 m, the light coming
    // from the screen's right, the villagers stepping out of the shade into the warm pool, their long shadows lying across the snow;
    // 1.6 s there, then the camera rises (as before) until the three mirrors glint on the mountain. Every tag, marker and panel is off.
    const A0 = spot.clone().add(new THREE.Vector3(2.7, .42, .55)), A = A0.clone(), B = spot.clone().add(new THREE.Vector3(0, 15, 31)), LA = spot.clone().add(new THREE.Vector3(-.2, .13, .2)), LB = spot.clone().lerp(mir, .3), look = new THREE.Vector3();
    A.lerp(LA, .12);   // the low shot drifts a little closer while they step in
    document.body.classList.add('d-ending');   // learn.css: the day strip, the radar and the notices step aside while the camera rises
    W.r8aEnding = true;   // R8a: walk.js leaves her blue "you are here" glow off
    partyIn.forEach(([id, x, z], i) => { const pe = people.all[id]; if (!pe) return; people.put(id, x, z, RM ? 0 : 1.5 + (i % 3) * .3, 'party-in'); if (!RM) gsap.fromTo(pe, { hop: 0 }, { hop: 1, duration: .3, repeat: 4 + (i % 3), ease: 'none', delay: i * .08, onComplete: () => { pe.hop = 0; } }); });
    glints.forEach((g, i) => { const M = W.mirrors[i]; g.position.copy(M.pos); g.visible = true; g.scale.setScalar(5); if (!RM) gsap.fromTo(g.scale, { x: 3.5, y: 3.5 }, { x: 8, y: 8, duration: .7, yoyo: true, repeat: 9, ease: 'sine.inOut', delay: i * .23 }); });
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'btn d-skip'; skip.id = 'dSkip'; skip.innerHTML = `<span class="l">${h('r5f.skip')}</span>`; $('#open').append(skip);
    // R8a: o.k runs 0..1 over 7 s: the first 1.6 s low (a slow push in), then the rise (eased; well above 5 units by 4 s)
    const LOW = 1.6 / 7, P0 = new THREE.Vector3();
    const o = { k: 0 }, upd = () => { const u = Math.max(0, (o.k - LOW) / (1 - LOW)), w = Math.pow(u, .85), e = .5 - .5 * Math.cos(Math.PI * w), d = Math.min(1, o.k / LOW);
      P0.lerpVectors(A0, A, d * d * (3 - 2 * d)); c.position.lerpVectors(P0, B, e); look.lerpVectors(LA, LB, Math.min(1, e * 1.15)); c.lookAt(look); };
    let tw = null; const end = () => { if (!skip.isConnected) return; skip.remove(); document.body.classList.remove('d-ending'); W.r8aEnding = false; tw?.kill(); o.k = 1; upd(); ourWay(); };
    skip.onclick = () => { sfx('click'); end(); };
    upd(); if (RM) { end(); return; } tw = gsap.to(o, { k: 1, duration: 7, ease: 'none', onUpdate: upd, onComplete: () => setTimeout(end, 500) }); api.endTw = tw;   /* R8a: the checks hold the move at a moment */
    api.endCam = { A: A0.toArray(), B: B.toArray(), LB: LB.toArray() };
  }
  function restart() { try { localStorage.removeItem(KEY); } catch {} S = fresh(); save(); town?.restore(); closeSheet(); home(); intro(); }
  function confirmRestart() { sheet(`<h2>${h('restart.ask')}</h2>`, [{ l: h('restart.yes'), id: 'restart-yes', cls: 'go', f: restart }, { l: h('restart.no'), id: 'restart-no', f: back }]); }
  let jFrom = '';
  const back = () => { closeSheet(); if (jFrom === 'fin') { jFrom = ''; finish(); } else if (jFrom === 'end') { jFrom = ''; endDay(); } else mode = 'hub'; };
  sheetEl.addEventListener('click', e => { if (e.target === sheetEl && mode === 'journal') back(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'journal' && !sheetEl.hidden) back(); });
  function journal(from) {
    if (typeof from === 'string') jFrom = from; else if (mode === 'hub') jFrom = '';
    // round 5: "say why" is free reflection on what worked: a first try says "explain", a wrong one "try again"
    // slice 7: no "say why" quiz: the journal keeps what she saw and what she did
    // R8E (design audit 43): Ingrid's notebook. Two pages on paper: on the right her five ideas, each a named slot with a pencil
    // sketch that fills in (ink and colour) once the idea is held; on the left what she tried, her plans, the ideas for the way and
    // the places as small sketches. The ids, classes and data the routes read are kept (.d-idea, data-idea, data-state, #jSug, #jPlaces)
    const sk = (k, cls) => `<img class="${cls}" alt="" aria-hidden="true" src="${jAsset(`img/open/journal/${k}.webp`)}">`;
    let s = `<div class="d-nb"><section class="d-nb-pg d-nb-r"><h2 class="d-nb-h">${h('j.title')}</h2><div class="tag">${h('j.ideas')}</div><div class="d-nb-ideas">`;
    IDEAS.forEach(id => { const e = S.ideas[id], nm = `<div class="nm">${h('r8e.j.name.' + id)}</div>`;
      if (!e) { s += `<div class="d-idea d-slot8" data-slot="${id}">${sk('idea-' + id, 'd-sk')}<div class="d-tx">${nm}<div class="s">${IDEA_PLACES[id] === 1 ? h('r5f.j.unknown1') : h('j.unknown', { n: IDEA_PLACES[id] })}</div></div></div>`; return; }
      // seen, not tried yet: the idea, and where to try it
      if (e.deed === false) { s += `<div class="d-idea d-slot8 seen" data-slot="${id}" data-idea="${id}" data-state="seen"${e.byDeed ? ' data-bydeed="1"' : ''}>${sk('idea-' + id, 'd-sk')}<div class="d-tx">${nm}<div class="l">${h('id.' + id)}</div><div class="sn">${h(e.byDeed ? 'r5f.j.byDeed' : 'r5.j.seen')}</div><div class="s">${h('r5.try.' + id)}</div></div></div>`; return; }
      s += `<div class="d-idea d-slot8 known" data-slot="${id}" data-idea="${id}" data-state="held">${sk('idea-' + id, 'd-sk')}<div class="d-tx">${nm}<div class="l">${h('id.' + id)}</div><div class="s">${h('j.where', { p: (e.room && ROOM_NAME[e.room] ? plain(ROOM_NAME[e.room]) : pname(e.at || 'home')), d: e.day })}</div></div></div>`; });
    s += `</div></section><section class="d-nb-pg d-nb-l"><div class="tag">${h('j.tried')}</div>`;
    const ns = Object.keys(S.notes), evs = Object.entries(S.hub?.cards || {});
    s += ns.length || evs.length ? ns.map(k => `<div class="d-note" data-note="${k}"><span>${h(S.notes[k])}</span></div>`).join('') : `<p class="note">${h('j.none')}</p>`;
    // hub round 2: her evidence cards from the café (picture, readings, her sentence), v3's journal findings
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    if (evs.length) s += `<div class="tag">${h('hub.ev.title')}</div>` + evs.sort((a, b) => a[1].n - b[1].n).map(([id, c]) => `<div class="d-ev" data-ev="${id}">${c.pic ? `<img alt="" src="${c.pic}">` : ''}<div><b>${h('hub.ev.num', { n: c.n })} · ${h('hub.ev.' + id)}</b>${c.A != null ? `<span>${h('hub.ev.on')}: ${c.A >= 10 ? Math.round(c.A) : c.A} · ${h('hub.ev.off')}: ${c.B >= 10 ? Math.round(c.B) : c.B} ${h('hub.lux')}</span>` : ''}<p>${esc(c.line)}</p></div></div>`).join('');
    const P = S.plans || [];
    if (P.length) s += `<div class="tag">${h('r5.j.plans')}</div>` + P.map((p, i) => `<div class="d-plan-j" data-plan="${i}" data-worked="${p.worked}">${p.pic ? `<img alt="" src="${p.pic}">` : ''}<div><b>${h(p.worked ? 'r5.model.plan.ok' : 'r5.model.plan.no')}</b><span>${h('r5.model.plan.line', { d: p.day, t: fmt(p.t), e: p.el })}</span>${p.worked ? '' : `<small>${h('r5.model.why.' + p.why)}</small>`}</div></div>`).join('');
    s += `<div class="tag">${h('r5.sug.title')}</div><ol class="d-sug d-sug-j" id="jSug">${sugHTML()}</ol>`;
    // the places as small sketches: the ones she found in ink with their names, the others a faint pencil outline
    const tile = (k, name) => `<span class="d-pl8${name ? ' on' : ''}"${name ? '' : ' aria-hidden="true"'}>${sk('place-' + k, 'd-psk')}${name ? `<b>${name}</b>` : ''}</span>`;
    const tiles = ORDER.filter(id => S.visited.includes(id)).map(id => tile(id, pname(id))).concat(['ws', 'cafe'].filter(id => S.rooms?.[id]).map(id => tile(id, plain(ROOM_NAME[id]))), Object.keys(S.finds?.bench || {}).map(id => tile('bench', plain('r5.bench2.name.' + id))), ORDER.filter(id => !S.visited.includes(id)).map(id => tile(id, '')));
    s += `<div class="tag">${h('r5.j.places')}</div><div class="d-places d-pls8" id="jPlaces">${tiles.join('')}</div>`;
    if (S.won) s += stillFig('jStill') + `<p class="d-way-line">${h('r5f.way.line')}</p>`;
    s += `</section></div>`;
    sheet(s, [{ l: h('close'), id: 'close', cls: 'go', f: back }]); mode = 'journal';
    // opens like a book (the left page swings open from the spine); an idea held since the last look fills in from pencil to ink
    const box = sheetEl.querySelector('.box'); box.classList.add('d-nb-box'); gsap.killTweensOf(box); gsap.set(box, { clearProps: 'transform,translate,opacity,visibility' });
    const fresh8 = IDEAS.filter(id => holds(id) && !(S.jSeen8 || []).includes(id)); S.jSeen8 = IDEAS.filter(holds); save();
    if (RM) return;
    const clr = { clearProps: 'transform,translate,rotate,scale,opacity,visibility,filter' };
    const tl = gsap.timeline();
    tl.fromTo(box, { y: 18, scale: .97, autoAlpha: 0 }, Object.assign({ y: 0, scale: 1, autoAlpha: 1, duration: .22, ease: 'power2.out' }, clr), 0)
      .fromTo(box.querySelector('.d-nb-l'), { rotateY: -96, autoAlpha: .3 }, Object.assign({ rotateY: 0, autoAlpha: 1, duration: .5, ease: 'power2.out' }, clr), .08);
    fresh8.forEach((id, i) => { const sl = box.querySelector(`.d-slot8[data-slot="${id}"]`); if (!sl) return; sl.classList.add('fill8');
      tl.fromTo(sl.querySelector('.d-sk'), { filter: 'grayscale(1) contrast(.75) brightness(1.18) opacity(.45)' }, Object.assign({ filter: 'grayscale(0) contrast(1) brightness(1) opacity(1)', duration: .8, ease: 'power1.inOut' }, clr), .55 + i * .25)
        .fromTo(sl.querySelector('.nm'), { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .5, ease: 'power1.out', clearProps: 'clipPath' }, .6 + i * .25); });
  }
  const jAsset = p => window.RJ_ASSET ? window.RJ_ASSET(p) : p;
  // thinking again costs no time: a reason that was wrong can be tried again from the journal
  function retryWhy(id) {
    const Wh = WHY[id], thing = !!THINGS[id];
    S.prof.refl = (S.prof.refl || 0) + 1; save();                               // round 5: for the teacher view only, never shown to the child
    sheet(`<div class="tag">${h('whyTag')}</div><h2>${h(Wh[0])}</h2>`, mix(Wh[1]).map(op => ({ l: h(op[0]), ok: !!op[1], cls: 'opt', f: () => {
      if (!op[1]) { sfx('bad'); if (thing) S.thingWhy[id] = 'no'; else S.ideas[id].why = 'no'; save(); sheet(`<p>${h('j.retry.no')}</p>`, [{ l: h('back'), id: 'retry-back', cls: 'go', f: journal }]); return; }
      S.prof.reflOk = (S.prof.reflOk || 0) + 1;
      sfx('good'); if (thing) { S.thingWhy[id] = 'ok'; S.notes[id] = 'n.' + id + '.ok'; } else { S.ideas[id].why = 'ok'; S.ideas[id].blind = false; }
      save(); toast(plain('saved'), 1800, 'good'); journal(); } })));
    sheetEl.querySelector('.acts').classList.add('col');
  }
  // R8E (design audit 40): the opening is the dark square with Ingrid at her door and one line from Thor, over the live valley (no
  // white rules card). The three rules (minutes, the bag, a new day) come later as small icons on the day strip, each when it first
  // matters (compact.js). The ids the routes read stay: #mission (Thor's line) and the start button [data-act="start"].
  let opTw = [];
  function intro(then) {
    const startDay = () => { endOpening(); S.started = true; save(); closeSheet(); mode = 'hub'; then ? then() : goPlace('home'); today?.show(); setTimeout(() => { if (S.at && mode === 'hub' && dock.hidden && sheetEl.hidden && !panel.querySelector('[data-act], [data-take]')) hub(); }, 400); };
    sheet(`<h2 class="d-op-title">${h('title')}</h2><div class="d-op"><div class="d-who d-op-thor">${troll('cheer')}<b>${h('thor')}</b></div><div class="d-op-say"><p class="d-mission" id="mission">${h('r8e.open.line')}</p></div></div>`,
      [{ l: h('intro.go'), id: 'start', cls: 'go', f: startDay }]);
    if (today) hubOpening({ sheetEl, h, troll, log, dlg, bus: LE.bus, vars: { a: fmt(LIT_FROM), b: fmt(LIT_TO) }, start: startDay });   // hub: Thor talks with Ingrid in three turns before the start button   // slice 7: she starts inside the home ring (by the door): open its card
    const box = sheetEl.querySelector('.box'); gsap.killTweensOf(box); gsap.set(box, { clearProps: 'transform,translate,opacity,visibility' });
    sheetEl.classList.add('d-opening'); box.classList.add('d-op-box'); document.body.classList.add('d-opening');
    // a hand-drawn name tag with an arrow over Ingrid, following her on the screen
    const tag = document.createElement('div'); tag.className = 'd-op-her'; tag.setAttribute('aria-hidden', 'true');
    tag.innerHTML = `<span>${U('who.ingrid.name')}</span><svg viewBox="0 0 60 60"><path d="M30 4 C 44 16, 40 34, 30 52 M22 42 L30 53 L37 42" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    sheetEl.append(tag);
    const hv = new THREE.Vector3();
    (function follow() { if (!tag.isConnected) return; const r = walker.root.position, k = walker.root.children[0]?.children[0]?.scale.y || .3, s = W.toScreen(hv.set(r.x, r.y + k * 1.02, r.z));
      tag.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`; tag.style.visibility = s.behind ? 'hidden' : ''; requestAnimationFrame(follow); })();
    // the camera: from beyond the square, looking back over its dark snow at Ingrid by her door; a slow push in while Thor speaks
    const P = walker.P, dx = SQ.x - P.x, dz = SQ.z - P.z, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n, yaw = Math.atan2(ux, uz) - 4 * RAD;
    const tg = new THREE.Vector3(P.x + ux * .75, 0, P.z + uz * .75); tg.y = H(tg.x, tg.z) + .3;
    aimCam = true; camKind = 'scene'; walker.st.hold = true;
    const lim = { yaw: [-.12, .12], pitch: [-.05, .06] };
    cam.orbit(tg, RM ? 4 : 4.7, yaw, .22, { dur: RM ? 0 : 1.7, fov: 50, lim }).then(() => { if (RM || !sheetEl.classList.contains('d-opening')) return;
      opTw.push(gsap.to(cam, { r: 3.5, duration: 9, ease: 'sine.inOut' }), gsap.to(cam.base, { pitch: .17, duration: 9, ease: 'sine.inOut' })); });
    if (RM) return;
    // one idea per movement: the title, then Thor in his frame, then his line from his side, then the button, then the tag on Ingrid
    const q = s => sheetEl.querySelector(s), clr = { clearProps: 'transform,translate,rotate,scale,opacity,visibility' };
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } }); opTw.push(tl);
    tl.fromTo(sheetEl, { '--op-a': 0 }, { '--op-a': 1, duration: .7 }, 0)
      .fromTo(q('.d-op-title'), { y: -18, autoAlpha: 0 }, Object.assign({ y: 0, autoAlpha: 1, duration: .6 }, clr), .15)
      .fromTo(q('.d-op-thor'), { y: 40, rotate: -6, autoAlpha: 0 }, Object.assign({ y: 0, rotate: 0, autoAlpha: 1, duration: .55, ease: 'back.out(1.6)' }, clr), .35)
      .fromTo(q('.d-op-say'), { x: 36, scale: .94, autoAlpha: 0 }, Object.assign({ x: 0, scale: 1, autoAlpha: 1, duration: .4 }, clr), .7)
      .fromTo(q('.acts'), { y: 14, autoAlpha: 0 }, Object.assign({ y: 0, autoAlpha: 1, duration: .3 }, clr), .95)
      .fromTo(tag.querySelector('span'), { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: .35 }, 1.25)
      .fromTo(tag.querySelector('path'), { strokeDasharray: 90, strokeDashoffset: 90 }, { strokeDashoffset: 0, duration: .5, ease: 'power1.inOut' }, 1.35);
  }
  function endOpening() {
    opTw.forEach(t => t.kill()); opTw = []; sheetEl.querySelector('.d-op-her')?.remove();
    sheetEl.classList.remove('d-opening'); document.body.classList.remove('d-opening'); sheetEl.style.removeProperty('--op-a'); releaseAim();
  }

  // ---------------------------------------------------------------- round 4 (src/open/more.js): the learner profile, villagers who remember, the experiments
  const bench = makeBench({ card, h, plain, gain, note, ideaLine, svgI, tried, log });   // round 5: the torch bench (the cellar, and the plumber's proof)
  more = makeMore({ tried, log, helpUp: (d, l) => helpUp(d, l), get S() { return S; }, light, W, cam, walker, M2, SQ, h, plain, pname, fmt, people, DOY, card, mix, spend, hub, gain, note, save, hud, costs, setTime, view, ideaLine, inBag, knows, holds, bench, plumberAt, artPipe, closeCard, doMotor, litHere, spotDist, idealAt, goPlace, svgI, THOR, PLUMBER, OPERATOR,
    LIT: () => [LIT_FROM, LIT_TO], hold() { aimCam = true; camKind = 'scene'; walker.st.hold = true; }, release: releaseAim, get mode() { return mode; }, get busy() { return busy || performance.now() < guard; } });
  more.placeFlag();
  tools = makeTools({ evid, tried, log, get S() { return S; }, W, walker, light, people, plain, h, gain, note, save, svgI, rod: more.rod, angleArt: more.angleArt, hud, holds, thingCard, leave: leaveThing,
    get busy() { return busy || performance.now() < guard || more.scene === 'keep'; }, get mode() { return mode; } });
  // round 5 slice 4: the town answers her light (Grandfather's glove, the reflector tag, the sign and the cat's eyes, the cat)
  town = makeTown({ evid, tried, log, get S() { return S; }, W, walker, light, people, tools, h, plain, card, hub, gain, save, holds, helpUp,
    get busy() { return busy || performance.now() < guard || more.scene === 'keep'; }, get mode() { return mode; } }); town.restore();
  // round 5 slice 5: the light jobs indoors (the workshop and the café), the same light rule, the small mirror on a stand
  rooms = makeRooms({ get S() { return S; }, W, walker, people, tools, town, h, plain, gain, save, inBag, helpUp, hub: () => { if (mode === 'hub') hub(); },
    get busy() { return busy || performance.now() < guard || more.scene === 'keep'; }, get mode() { return mode; } });
  // the square hub, slice 1: the café cook's candle and generator, the cat in the dark corner (src/hub/cafe.js; only with ?hub=1)
  for (const id of ['cafe:candle', 'cafe:bulbs', 'cafe:generator', 'cafe:cat']) light.ids.add(id);   // src/data/objects.json rows (checked at start)
  cafe = hubMode() ? makeCafe({ get S() { return S; }, W, walker, people, tools, town, rooms, h, plain, card, hub, take, inBag, evid, tried, log, helpUp, save, hud, gain, bus: LE.bus, dlg,
    get busy() { return busy || performance.now() < guard || more.scene === 'keep'; }, get mode() { return mode; } }) : null;
  // hub round 2 part b: the today list (people waiting, tools to fetch, the goal), in the HUD under the day's plan; a click walks her there
  if (cafe) {
    const at = { cook: () => rooms.SETS.cafe.outside, door: () => rooms.SETS.cafe.door, eng: () => rooms.SETS.ws.outside, gf: () => ({ x: -4.72, z: -5.75 }) };   // gf: in front of Grandfather (src/open/town.js GF)
    today = makeToday({ get S() { return S; }, h, plain, inBag, fmtTo: () => fmt(LIT_TO), get busy() { return busy || performance.now() < guard; }, get mode() { return mode; },
      walkTo(id) { if (id === 'home') { goPlace('home'); return; } const p = at[id]?.(); if (p) walker.goTo(p.x, p.z, { r: id === 'gf' ? .2 : .35 }); } });
    $('#open').append(today.el); if (S.started) today.show();
    setInterval(() => today.draw(), 700);   // the café's steps change the state without a HUD call; draw() redraws only when a row changed
  }
  // slice 6: finds by wandering (her shadow, the cart in the light, the benches at the viewpoints)
  const finds = makeFinds({ get S() { return S; }, W, walker, light, h, plain, M2, card, closeCard, hub, spend, gain, ideaLine, view, save, get mode() { return mode; }, get busy() { return busy || performance.now() < guard; } });
  // her picture while she stands: the journal open, a thing from the bag open, the small mirror held, steered or flashed up
  walker.pose = () => finds?.sitPose ? finds.sitPose : mode === 'journal' && !sheetEl.hidden ? 'pose-journal' : !dock.hidden && dock.dataset.bag ? 'pose-bag' : tools.pose();
  // ---------------------------------------------------------------- start
  for (const id of ORDER) light.ids.add('place:' + id); for (const k of TOOLS) light.ids.add('tool:' + k);
  { const bad = checkGame(light.ids); if (bad.length) console.error('Rjukan data errors (src/data vs the game):\n' + bad.join('\n')); }   // step 1
  tools.onUpdate?.(() => LE.onTools(tools)); tools.onRest((id, kind) => LE.held(id, kind));
  setTime(S.t); hud(); costs();
  const api = {
    bus: LE.bus, lightEvents: LE, light,   // step 1: the event bus (bus.log = the developer log) and the light rule (at, patches) for listeners and checks
    get S() { return S; }, get busy() { return busy || performance.now() < guard || more.scene === 'keep'; }, get mode() { return mode; }, get more() { return more; }, get tools() { return tools; }, get town() { return town; }, get rooms() { return rooms; }, get cafe() { return cafe; }, dlg, get today() { return today; }, get finds() { return finds; }, helpUp, suggestions, party, light, get aimR() { return aimR; }, DIST, LIT: () => [LIT_FROM, LIT_TO], DOY,
    arrive, leave, costOf, spotDist, ideal, idealAt, litAt, litHere, journal, people, holds, knows, bench, setMark, MARK_R, get sentMark() { return sentMark; },
    // for the checks: where the big mirror's light lands at minute t for a turn, sent now (nothing changes)
    landAt(turn, t) { return LE.bus.quiet(() => { const m = S.m, keep = { turn: m.turn, tilt: m.tilt, shown: m.shown }; m.turn = turn; m.tilt = idealAt(S.t).tilt; m.shown = true; setTime(t); const hh = M2.hit ? { x: M2.hit.x, z: M2.hit.z } : null; Object.assign(m, keep); setTime(S.t); return hh; }); }, suggestions, ourWay: () => ourWay(),
    // tools only: jump the day's state (the hour, the profile, today's facts, the mirror) to reach one interaction quickly
    dev: { set(o) { if (o.S) Object.assign(S, o.S); if (o.prof) Object.assign(S.prof, o.prof); if (o.x) { Object.assign(S.x, o.x); if ('edge' in o.x) more.placeFlag(); } if (o.m) Object.assign(S.m, o.m); if (o.ideas) Object.assign(S.ideas, o.ideas); setTime(S.t); hud(); costs(); save(); if (mode === 'hub' && S.at) hub(); } },
    storyTime(t) { S.t = t; setTime(t); },   // round 7 (?v3=1&sq=1 only, called by sqframe.life): the story's clock moves the people; the sky stays the square's (sqframe pins setSun)
    begin(first) { if (V3W) { S.started = true; mode = 'hub'; save(); hud(); return; } if (!S.started) intro(first); else mode = 'hub'; hud(); },   // slice 6: after a win the invitation waits on the HUD; nothing ends by itself   // first(): only on the very first start
  };
  return api;
}
