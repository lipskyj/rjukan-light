// The living square (2026-12-01, Jonatan: "Living square first"): a watch-only preview behind ?open=1&square=1. 20 January, 9:00 to
// 13:00. The six villagers and the cat live their morning on the town square and react to the light. Nothing here changes the light
// rule (light-core.js, light.js, src/data/light.json): it only asks it, through step 1's hooks for listeners:
//   light.at(p)        what light arrives where someone stands, and who made it (sun, a big mirror, her small mirror, shade);
//   light.patches()    where the lit patches lie now (where people go to warm up, what the cat basks in or chases);
//   bus.onTag(ETQ_..)  happenings about things that carry a tag (the light landing, a dazzled villager, the cat at play).
// Routines, needs and reactions are data (src/data/life.json: RUT_, FAC_, REA_), checked at start (lifedata.js). The minds are pure
// (brain.js): utility for people, a four-state machine for the cat. The day runs in fixed steps of game time from a seeded random
// stream, so the same seed gives the same morning; Jonatan's own changes (the big light, Ingrid's small mirror) are logged with
// their minute and replayed when he scrubs back. It never saves the child's game (flag.js). No sound.
import * as THREE from 'three';
import gsap from 'gsap';
import { H } from '../world.js';
import { RM } from '../ui.js';
import { setMuted } from '../audio.js';
import { collide, ground } from '../open/places.js';
import { contact, contactOpacity } from '../open/figure.js';
import { WHO_IMG } from '../open/people.js';
import { LIFE as L, validateLife, tagsOf, objIdOf } from './lifedata.js';
import { rng, planDay, aimAt, isOut, taskNow, scores, choose, percents, updateNeeds, catNext } from './brain.js';
import './square.css';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const C = L.clock, FAC = Object.fromEntries(L.factors.map(f => [f.act, f])), FID = Object.fromEntries(L.factors.map(f => [f.act, f.id]));
const onSquare = p => p && Math.abs(p.x) < 9.5 && p.z > -8.6 && p.z < 8.6;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (list, p) => list.reduce((b, q) => (!b || dist(q, p) < dist(b, p) ? q : b), null);
// the cat's pictures (the owner's cut-outs, as in town.js; they face right): [file, width, height]
const CATPIC = { sit: ['cat-sit-front', 269, 384], side: ['cat-sit-side', 333, 384], walk1: ['cat-walk-1', 384, 259], walk2: ['cat-walk-2', 384, 245], crouch: ['cat-crouch', 384, 159], pounce: ['cat-pounce', 384, 213] };
// the short word on the tag over a head, and the panel's colour, per thing done
const TAGW = { 'warm-light': 'באור', 'warm-inside': 'מתחמם בפנים', task: 'עבודה', company: 'חברה', curious: 'סקרנות', look: 'הפתעה!', shield: 'סנוור', leave: 'הולך', away: '', enter: 'מגיע' };
const KIND_HE = { 'warm-light': 'מתחמם באור', 'warm-inside': 'נכנס להתחמם', task: 'עבודה', company: 'חברה', curious: 'סקרנות', look: 'מביט באור שהגיע', shield: 'מסונוור', curl: 'מכורבל', prowl: 'מסתובב', bask: 'באור', chase: 'רודף אחרי הכתם' };

export function startSquare(G, api) {
  const bad = validateLife(); if (bad.length) { const m = 'Living square data errors (src/data/life.json):\n' + bad.join('\n'); console.error(m); throw new Error(m); }
  const W = G.world, walker = api.walker, day = api.day, light = day.light, people = day.people, LE = day.lightEvents, bus = LE.bus;
  const DOY = day.DOY, LEDGE = day.LIT(), q = new URLSearchParams(location.search);
  document.body.classList.add('sq-on'); setMuted(true);   // a watch page: silent (flag.js keeps the mute choice out of the save)
  people.place('chairs', null);
  const MIRRORS = L.light.mirrors.map(g => W.mirrors[+g.split(':')[1]]), MOBJ = L.light.mirrors.map(g => objIdOf(g));
  const V = new THREE.Vector3();

  // ------------------------------------------------------------------ the state of the morning
  const S = { seed: Math.max(1, +(q.get('seed') || C.seed) | 0), T: C.from, clock: C.from, play: q.get('paused') !== '1', speed: +(q.get('speed') || 1), tau: C.randomness, log: [], logI: 0, trace: [], ticker: [], sel: null, cause: null, stepping: false, aimMode: false, steps: 0 };
  let plan = null, R = null, override = {};
  const agents = L.routines.map(r => { const id = r.who.split(':')[1]; return { r, id, o: people.all[id], obj: objIdOf(r.who), tags: tagsOf(r.who) }; });
  const cat = { tags: tagsOf(L.cat.who) }, ing = {};

  function resetAgent(A) {
    const p = plan.people[A.r.id];
    Object.assign(A, { x: A.r.door[0], z: A.r.door[1], px: A.r.door[0], pz: A.r.door[1], vis: false, mode: 'away', act: 'away', kind: 'away', tgt: null, needs: { ...p.needs }, slot: p.slot,
      next: 0, flag: true, react: null, glareUntil: -1, insideUntil: -1, kinds: new Set(), light: 'shade', src: null, lastDaz: -99, line: A.r.away, why: '', sc: {}, pc: {}, news: null, newsT: -99, newsWhy: '', cool: {}, handSeen: false, with: null, roam: null, np: null, warmIn: false, moving: false, face: 0, stride: 0 });
  }
  function resetCat() { const [x, z] = L.cat.home; Object.assign(cat, { x, z, px: x, pz: z, state: 'curl', since: C.from, until: C.from + plan.cat.curlFor, tgt: null, lastSpot: -99, spotAt: null, slot: R.range(0, Math.PI * 2), kinds: new Set(['curl']), light: 'shade', moving: false, hop: 0, fx: 1, step: 0, chased: 0 }); }
  function resetIngrid() { Object.assign(ing, { on: false, state: 'home', x: L.ingrid.door[0], z: L.ingrid.door[1], arrive: 0, spot: null, aim: null, forced: null, line: '', plays: 0 }); }
  function resetDay(keepUntil = -1) {
    S.log = S.log.filter(e => e.T < keepUntil); S.logI = 0;
    plan = planDay(L, S.seed, LEDGE); R = rng(S.seed); override = {}; S.tau = C.randomness;
    agents.forEach(resetAgent); resetCat(); resetIngrid();
    S.T = C.from; S.trace = []; S.ticker = []; S.steps = 0;
    light.spots.hand = null; LE.flags.reset();
    for (const M of MIRRORS) M.on = false;
    world(S.T, 'clock'); agents.forEach(sync);
    tick(C.from, `בוקר מס' ${S.seed}: ${fmt(C.from)}, הכיכר בצל של ההר`);
  }
  // the light rule reads the cut-outs where the sim says they stand (not where the drawing has eased them to)
  function sync(A) { const m = A.o.mesh; m.visible = A.vis; if (A.vis) { m.position.set(A.x, ground(A.x, A.z), A.z); A.o.k = .175 * A.o.tall; } }

  // ------------------------------------------------------------------ the world at minute T: the sun, the big light's plan
  function world(T, cause) {
    const ai = override.aim !== undefined ? override.aim : aimAt(plan, T);
    MIRRORS.forEach((M, k) => {
      const on = ai >= 0 && (override.aim !== undefined || T >= plan.light.mirrorOn[k]); M.on = on;
      if (on) { const a = L.light.aims[ai].at, o = L.light.offsets[k], x = a[0] + o[0], z = a[1] + o[1]; W.aimAt(M, new THREE.Vector3(x, H(x, z) + .05, z)); }
    });
    LE.withCause(cause, () => W.setSun(DOY, T / 60));
    if (W.moon) W.moon.visible = W.sunV.y <= .02;
    day.town?.onTime(T);
  }
  const bigPatches = () => light.patches().filter(p => MOBJ.includes(p.source)).map(p => ({ x: p.p.x, z: p.p.z, r: p.r, source: p.source }));
  // what light arrives where (x, z): the carter's real-time cart (finds.js) and the asker's own cut-out are left out of the answer
  function sample(x, z, self) {
    const cb = light.extra.find(b => b.id === 'cart'), r0 = cb?.r; if (cb) cb.r = 0;
    const v = self?.visible; if (self) self.visible = false;
    try { return light.at(V.set(x, ground(x, z) + .12, z)); } finally { if (cb) cb.r = r0; if (self) self.visible = v; }
  }

  // ------------------------------------------------------------------ reactions: by tag, through the bus (REA_ rows)
  const g = A => A.r.g;
  for (const rea of L.reactions) bus.onTag(rea.onTag, e => {
    if (!S.stepping || e.code !== rea.event) return;
    const big = MOBJ.includes(e.subject), hit = [];
    for (const A of agents) {
      if (!A.vis || A.mode === 'inside' || A.mode === 'leave' || !A.tags.includes(rea.who)) continue;
      if (rea.when === 'lit' && !(big && e.to && onSquare(e.at) && A.light === 'shade' && !A.react && S.T - (A.cool[rea.id] ?? -99) >= (rea.cooldown || 0))) continue;
      if (rea.when === 'unlit' && !(big && !e.to && A.kind === 'warm-light')) continue;
      if (rea.when === 'isMe' && e.subject !== A.obj) continue;
      if (rea.when === 'catChase' && !(e.state === 'chase' && dist(A, cat) < 4.5)) continue;
      const line = rea.line[g(A)]; A.cool[rea.id] = S.T;
      if (rea.effect === 'look' || rea.effect === 'shield') {
        const out = rea.effect === 'shield' ? shadeStep(A) : null;
        A.react = { kind: rea.effect, until: S.T + (rea.minutes || 1.5), id: rea.id, out, at: e.at || null };
        if (rea.effect === 'shield') A.glareUntil = S.T + (rea.minutes || 2) + (rea.glare || 10);
        setKind(A, rea.effect, line, rea.id);
      } else if (rea.effect === 'news') {
        A.needs[FID.curious] = Math.max(A.needs[FID.curious], rea.news || .5); A.news = e.at ? { x: e.at.x, z: e.at.z } : { x: cat.x, z: cat.z, cat: true }; A.newsT = S.T; A.newsWhy = line; A.flag = true;
        if (!A.react) A.why = line;
      } else { A.flag = true; A.why = line; }
      if (rea.news && rea.effect === 'look') { A.needs[FID.curious] = Math.max(A.needs[FID.curious], rea.news); A.news = e.at ? { x: e.at.x, z: e.at.z } : null; A.newsT = S.T; A.newsWhy = line; }
      hit.push(A.r.name);
    }
    if (hit.length && rea.effect !== 'news') tick(S.T, `${hit.join(', ')}: ${rea.line[hit.length > 1 ? 'p' : g(agents.find(a => a.r.name === hit[0]))]}`, rea.id);
  });
  // what the bus says, in words, for the ticker (the big mirrors, a dazzled villager, the cat)
  bus.on('*', e => {
    if (!S.stepping) return;
    const n = MOBJ.indexOf(e.subject) + 1;
    if (e.code === 'EVT_MIRROR_LIT' && n) tick(S.T, `השמש הגיעה למראה ${n} על המדף`, e.code);
    else if (e.code === 'EVT_MIRROR_SHADED' && n) tick(S.T, `מראה ${n} נכנסה לצל`, e.code);
    else if (e.code === 'EVT_SPOT_MOVED' && n) tick(S.T, e.to ? `האור של מראה ${n} נחת ב${e.to === 'place:square' ? 'אמצע הכיכר' : 'כיכר'}` : `האור של מראה ${n} כבה`, e.code);
    else if (e.code === 'EVT_SPOT_MOVED' && e.subject === 'OBJ_HAND_MIRROR' && e.to && ing.plays++ < 1) tick(S.T, 'אינגריד שולחת כתם אור קטן מהמראה שלה', e.code);
  });
  // a step out of the patch, on the side away from its middle (a dazzled villager goes back to the shade)
  function shadeStep(A) { const p = nearest(bigPatches(), A); if (!p) return null; const dx = A.x - p.x, dz = A.z - p.z, Ld = Math.hypot(dx, dz) || 1; const c = collide(p.x + dx / Ld * (p.r + .45), p.z + dz / Ld * (p.r + .45), .04); return { x: c.x, z: c.z }; }

  // ------------------------------------------------------------------ the words for what someone does now
  function setKind(A, kind, line, why) {
    const changed = kind !== A.kind; A.kind = kind; A.line = line; if (why !== undefined) A.why = why;
    if (kind !== 'away' && kind !== 'leave' && kind !== 'enter') A.kinds.add(kind);
    if (changed) S.trace.push({ T: +S.T.toFixed(2), who: A.r.id, kind });
  }
  function setAct(A, act, tk) {
    A.act = act; const n = k => Math.round((A.needs[FID[k]] || 0) * 100);
    if (act === 'warm') { if (A.warmIn) setKind(A, 'warm-inside', FAC.warm.doingInside[g(A)], 'אין אור בכיכר. ' + FAC.warm.why.replace('{n}', n('warm'))); else setKind(A, 'warm-light', FAC.warm.doing[g(A)], FAC.warm.why.replace('{n}', n('warm'))); }
    else if (act === 'task') setKind(A, 'task', tk.doing, tk.why);
    else if (act === 'company') setKind(A, 'company', FAC.company.doing[g(A)].replace('{who}', A.with?.r.name || ''), FAC.company.why.replace('{n}', n('company')));
    else setKind(A, 'curious', FAC.curious.doing[g(A)], A.newsWhy || FAC.curious.why.replace('{n}', n('curious')));
  }

  // ------------------------------------------------------------------ people: decide (utility), then walk where it says
  function others(A) { return agents.filter(B => B !== A && B.vis && B.mode !== 'inside'); }
  function decide(A, T, tk) {
    A.flag = false; A.next = T + R.range(C.decideEvery[0], C.decideEvery[1]);
    const ps = bigPatches(), np = ps.length ? nearest(ps, A) : null, ot = others(A), bothered = A.tags.includes('ETQ_BOTHERED_BY_LIGHT');
    const ctx = {
      warm: np ? 1 / (1 + dist(np, A) / 5) * (bothered && T < A.glareUntil ? .2 : 1) : .6,
      task: tk ? 1 : 0,
      company: ot.length ? Math.min(1, ot.length / 2) * .8 : 0,
      curious: A.news && T - A.newsT < 20 ? 1 : 0 };
    A.sc = scores(L, A.needs, A.r.traits, ctx, A.act); A.pc = percents(A.sc);
    const act = choose(A.sc, S.tau, R);
    A.warmIn = !np; if (act === 'company') A.with = nearest(ot, A);
    if (act === 'task' && tk?.roam) A.roam = { x: tk.at[0] + R.range(-tk.roam, tk.roam), z: tk.at[1] + R.range(-tk.roam, tk.roam) };
    setAct(A, act, tk);
  }
  // where the action takes them now (the light moves, the friend walks on)
  function target(A, tk) {
    const bothered = A.tags.includes('ETQ_BOTHERED_BY_LIGHT');
    if (A.act === 'warm') {
      if (A.warmIn) return { x: A.r.door[0], z: A.r.door[1], door: true };
      const np = nearest(bigPatches(), A); if (!np) { A.flag = true; return null; }
      const k = bothered ? .85 : .5; return { x: np.x + Math.cos(A.slot) * np.r * k, z: np.z + Math.sin(A.slot) * np.r * k };
    }
    if (A.act === 'task') { if (!tk) { A.flag = true; return null; } return tk.roam && A.roam ? A.roam : { x: tk.at[0], z: tk.at[1] }; }
    if (A.act === 'company') { const B = A.with; if (!B || !B.vis || B.mode === 'inside') { A.flag = true; return null; } return { x: B.x + Math.cos(A.slot) * .28, z: B.z + Math.sin(A.slot) * .28 }; }
    if (A.act === 'curious') { const n = A.news?.cat ? cat : A.news; if (!n) { A.flag = true; return null; } return { x: n.x + Math.cos(A.slot) * .4, z: n.z + Math.sin(A.slot) * .4 }; }
    return null;
  }
  function walk(who, t, dt, sp, stop = .04) {
    if (!t) { who.moving = false; return false; }
    const dx = t.x - who.x, dz = t.z - who.z, Ld = Math.hypot(dx, dz);
    if (Ld <= stop) { who.moving = false; return true; }
    const st = Math.min(Ld - stop * .5, sp * dt), c = collide(who.x + dx / Ld * st, who.z + dz / Ld * st, .04), mv = Math.hypot(c.x - who.x, c.z - who.z);
    who.x = c.x; who.z = c.z; who.moving = mv > 1e-4; who.face = Math.atan2(dx, dz); who.stride = (who.stride || 0) + mv;
    if (mv < st * .2) { who.moving = false; return true; }   // a wall in the way: as close as it gets
    return Ld - st <= stop;
  }
  function agentStep(A, T, dt) {
    const r = A.r, out = isOut(plan, r.id, T), sp = C.walk * (A.id === 'kids' ? 1.35 : 1);
    if (!out) {
      if (A.mode === 'away') return;
      if (A.mode === 'inside') { A.mode = 'away'; setKind(A, 'away', r.away, ''); return; }
      if (A.mode !== 'leave') { A.mode = 'leave'; A.react = null; setKind(A, 'leave', { m: 'הולך', f: 'הולכת', p: 'הולכים' }[g(A)] + ': ' + r.away, ''); }
      if (walk(A, { x: r.door[0], z: r.door[1] }, dt, sp, .08)) { A.mode = 'away'; A.vis = false; setKind(A, 'away', r.away, ''); }
      return;
    }
    if (A.mode === 'away' || A.mode === 'leave') {
      if (A.mode === 'away') { A.x = r.door[0]; A.z = r.door[1]; } A.mode = 'walk'; A.vis = true; A.flag = true; setKind(A, 'enter', { m: 'יוצא לכיכר', f: 'יוצאת לכיכר', p: 'יוצאים לכיכר' }[g(A)], ''); sync(A);
      // what they see as they come out (REA_ perceptions, read from light.patches()): the light already lying on the square
      const np = nearest(bigPatches(), A);
      if (np) for (const pr of L.perceptions || []) if (A.tags.includes(pr.who) && pr.effect === 'look') { A.react = { kind: 'look', until: T + pr.minutes, id: pr.id, out: null, at: { x: np.x, z: np.z } }; A.needs[FID.curious] = Math.max(A.needs[FID.curious], pr.news || .5); A.news = { x: np.x, z: np.z }; A.newsT = T; A.newsWhy = pr.line[g(A)]; setKind(A, 'look', pr.line[g(A)], pr.id); tick(T, `${r.name}: ${pr.line[g(A)]}`, pr.id); }
    }
    if (A.mode === 'inside') {
      if (T < A.insideUntil) { updateNeeds(L, A.needs, { inside: true }, dt); return; }
      A.mode = 'walk'; A.vis = true; A.flag = true; A.x = r.door[0]; A.z = r.door[1]; sync(A);
    }
    // the light where they stand, and who made it (their own cut-out left out)
    const w = sample(A.x, A.z, A.o.mesh), was = A.light; A.light = w.kind; A.src = w.source;
    if (A.tags.includes('ETQ_BOTHERED_BY_LIGHT') && A.light === 'mirror' && was !== 'mirror' && MOBJ.includes(A.src) && T - A.lastDaz > 8) { A.lastDaz = T; LE.dazzled(A.id, 'world'); }   // the bus answers: REA_DAZZLED
    const tk = taskNow(r, T), ot = others(A), atT = A.tgt && dist(A.tgt, A) < .12;
    updateNeeds(L, A.needs, { lit: A.light !== 'shade', taskOpen: !!tk, atTask: A.act === 'task' && atT, withSomeone: ot.some(B => dist(B, A) < FAC.company.nearDist), watching: A.act === 'curious' && atT }, dt);
    if (A.react) {
      if (T < A.react.until) { if (A.react.out) walk(A, A.react.out, dt, sp * 1.3); else if (A.react.at) A.face = Math.atan2(A.react.at.x - A.x, A.react.at.z - A.z); A.moving = A.moving && !!A.react.out; return; }
      A.react = null; A.flag = true;
    }
    // her small mirror's spot, read from light.patches(): a new thing to look at for whoever is near
    const hs = light.patches().find(p => p.source === 'OBJ_HAND_MIRROR');
    if (hs && Math.hypot(hs.p.x - A.x, hs.p.z - A.z) < 5) { if (!A.handSeen) { A.handSeen = true; A.needs[FID.curious] = Math.max(A.needs[FID.curious], .6); A.news = { hand: true, x: hs.p.x, z: hs.p.z }; A.newsT = T; A.newsWhy = { m: 'כתם אור קטן מקפץ על השלג', f: 'כתם אור קטן מקפץ על השלג', p: 'כתם אור קטן מקפץ על השלג!' }[g(A)]; A.flag = true; } else if (A.news?.hand) { A.news.x = hs.p.x; A.news.z = hs.p.z; A.newsT = T; } }
    else if (!hs) A.handSeen = false;
    if (A.flag || T >= A.next) decide(A, T, tk);
    let t = target(A, tk); if (!t && A.flag) { decide(A, T, tk); t = target(A, tk); }
    A.tgt = t;
    const arrived = walk(A, t, dt, sp, t?.door ? .08 : .05);
    if (arrived && t?.door && A.act === 'warm') { A.mode = 'inside'; A.vis = false; A.insideUntil = T + R.range(10, 18); }
  }

  // ------------------------------------------------------------------ the cat: four states (brain.js catNext)
  function catStep(T, dt) {
    const hs = light.patches().find(p => p.source === 'OBJ_HAND_MIRROR'), np = nearest(bigPatches(), cat);
    const env = { spot: hs ? { x: hs.p.x, z: hs.p.z } : null, spotDist: hs ? Math.hypot(hs.p.x - cat.x, hs.p.z - cat.z) : 99, chaseFrom: L.cat.chaseFrom, hold: L.cat.hold, patch: np, t: T };
    if (env.spot && env.spotDist < env.chaseFrom) { cat.lastSpot = T; cat.spotAt = env.spot; }
    const nx = catNext(cat, env);
    if (nx !== cat.state) {
      cat.state = nx; cat.since = T; cat.tgt = null;
      if (nx === 'curl') cat.until = T + R.range(L.cat.curl[0], L.cat.curl[1]); else if (nx === 'prowl') cat.until = T + R.range(L.cat.prowl[0], L.cat.prowl[1]);
      cat.kinds.add(nx); S.trace.push({ T: +T.toFixed(2), who: 'cat', kind: nx }); LE.creature('cat', nx);   // the bus: EVT_CREATURE_STATE (REA_CAT_PLAYS listens)
      tick(T, `החתול: ${L.cat.states[nx]}`);
    }
    let t = null, sp = L.cat.walk, stop = .05;
    if (cat.state === 'chase') { t = env.spot || cat.spotAt; sp = L.cat.run; stop = L.cat.stop; }
    else if (cat.state === 'bask') t = { x: np.x + Math.cos(cat.slot) * np.r * .3, z: np.z + Math.sin(cat.slot) * np.r * .3 };
    else if (cat.state === 'curl') t = { x: L.cat.home[0], z: L.cat.home[1] };
    else { if (!cat.tgt || dist(cat, cat.tgt) < .1) { const c = collide(R.range(-6.5, 6.5), R.range(-5.5, 6.5), .04); cat.tgt = { x: c.x, z: c.z }; } t = cat.tgt; }
    const arrived = walk(cat, t, dt, sp, stop);
    cat.pouncing = cat.state === 'chase' && arrived; if (cat.pouncing) cat.chased += dt;
    cat.light = sample(cat.x, cat.z).kind;
  }

  // ------------------------------------------------------------------ Ingrid's small mirror (the plan's visit, or his button)
  function ingridStep(T) {
    const I = L.ingrid, from = ing.forced ?? plan.ingrid.from, on = T >= from && T < from + plan.ingrid.stay;
    if (!on) { if (ing.on) { ing.on = false; ing.state = 'home'; ing.spot = null; light.spots.hand = null; LE.onTools({ held: null, state: {} }); tick(T, 'אינגריד חוזרת הביתה עם המראה הקטנה'); } return; }
    // where she stands: inside the edge of the nearest big patch (the light her small mirror can send on), or near her door in the shade
    const standIn = (from) => { const ps = bigPatches(); if (!ps.length) return null; const p = nearest(ps, from), dx = from.x - p.x, dz = from.z - p.z, Ld = Math.hypot(dx, dz) || 1; return collide(p.x + dx / Ld * p.r * I.edge, p.z + dz / Ld * p.r * I.edge, .04); };
    if (!ing.on) {
      ing.on = true; ing.plays = 0; ing.moves = 0; const d = { x: I.door[0], z: I.door[1] }, c = standIn(d) || collide(d.x + 1.6, d.z + 2.2, .04);
      ing.x0 = d.x; ing.z0 = d.z; ing.x = c.x; ing.z = c.z; ing.arrive = T + Math.hypot(ing.x - d.x, ing.z - d.z) / C.walk; ing.state = 'walk';
      tick(T, bigPatches().length ? 'אינגריד יוצאת עם המראה הקטנה ונעמדת בשולי האור' : 'אינגריד יוצאת עם המראה הקטנה, אבל הכיכר בצל');
    }
    if (T < ing.arrive) { ing.line = 'הולכת אל הכיכר עם המראה הקטנה'; return; }
    ing.state = 'play';
    // where she sends it: where he clicked, or a game with the cat (round it when it is near; toward it, 4 units out, when it is far)
    const dc = Math.hypot(cat.x - ing.x, cat.z - ing.z), k4 = dc > 4.5 ? 4 / dc : 1, cx = ing.x + (cat.x - ing.x) * k4, cz = ing.z + (cat.z - ing.z) * k4;
    const a = ing.aim || { x: cx + Math.cos(plan.ingrid.phase + T * .9) * .45, z: cz + Math.sin(plan.ingrid.phase + T * .9) * .45 };
    const o = new THREE.Vector3(ing.x, ground(ing.x, ing.z) + .13, ing.z);
    // the light that reaches her hand: the sun, or a big mirror's light when she stands in its patch (as tools.js reads it)
    let src = null; if (light.sunOn(o)) src = W.sunV.clone(); else { const w = light.at(o), k = MOBJ.indexOf(w.source); if (w.kind === 'mirror' && k >= 0) src = MIRRORS[k].pos.clone().sub(o).normalize(); }
    ing.face = Math.atan2(a.x - ing.x, a.z - ing.z);
    if (!src) {
      ing.spot = null; light.spots.hand = null; LE.onTools({ held: 'mirror', state: { hit: null, litNow: {} } }); ing.line = I.noLight;
      const c = ing.moves < 4 && standIn(ing);   // the light moved away from her: she walks over into it
      if (c && Math.hypot(c.x - ing.x, c.z - ing.z) > .1) { ing.moves++; ing.arrive = T + Math.hypot(c.x - ing.x, c.z - ing.z) / C.walk; ing.x = c.x; ing.z = c.z; ing.state = 'walk'; tick(T, 'האור זז: אינגריד עוברת אליו עם המראה הקטנה'); }
      return;
    }
    const A = new THREE.Vector3(a.x, ground(a.x, a.z) + .01, a.z), n = src.clone().add(A.sub(o).normalize()).normalize();
    const rr = light.bounce(src.clone().negate(), n), hit = light.cast(o.clone().addScaledVector(rr, .02), rr, 6);
    if (!hit) { ing.spot = null; light.spots.hand = null; LE.onTools({ held: 'mirror', state: { hit: null, litNow: {} } }); ing.line = I.doing; return; }
    const r = .035 + hit.t * .012; ing.spot = { p: hit.p.clone(), n: hit.n.clone(), r, o: o.clone(), src: src.clone() }; light.spots.hand = { p: hit.p.clone(), r };
    LE.onTools({ held: 'mirror', state: { hit, litNow: {} } });   // the light watcher: EVT_SPOT_MOVED for her small mirror
    ing.line = I.doing;
  }

  // ------------------------------------------------------------------ one step of game time, and running to a minute
  function applyLog(T) {
    while (S.logI < S.log.length && S.log[S.logI].T <= T) {
      const e = S.log[S.logI++];
      if (e.kind === 'aim') { override.aim = e.v; S.cause = 'player'; agents.forEach(A => { A.flag = true; }); }
      else if (e.kind === 'plan') { delete override.aim; S.cause = 'player'; }
      else if (e.kind === 'ingrid') { ing.forced = T; ing.on = false; }
      else if (e.kind === 'point') ing.aim = { x: e.x, z: e.z };
      else if (e.kind === 'tau') S.tau = e.v;
    }
  }
  function step() {
    const T = S.T + C.step; S.T = T; S.steps++; S.stepping = true;
    try {
      applyLog(T);
      for (const A of agents) { A.px = A.x; A.pz = A.z; sync(A); }
      cat.px = cat.x; cat.pz = cat.z;
      world(T, S.cause || 'clock'); S.cause = null;
      ingridStep(T);
      for (const A of agents) agentStep(A, T, C.step);
      catStep(T, C.step);
      for (const A of agents) sync(A);
    } finally { S.stepping = false; }
  }
  function runTo(t) { t = Math.min(C.to, t); while (S.T < t - 1e-9) step(); }
  function setTime(t) { t = Math.max(C.from, Math.min(C.to, t)); if (t < S.T - 1e-9) resetDay(t); runTo(t); S.clock = t; }
  // his change at the minute he made it: later changes from an earlier pass are dropped; it applies on the next step
  function intervene(e) { const T = S.T; S.log = S.log.filter(x => x.T <= T); S.log.push({ ...e, T: T + 1e-6 }); S.logI = S.log.length - 1; }
  function tick(T, text, code = '') { S.ticker.push({ T, text, code }); if (S.ticker.length > 80) S.ticker.shift(); }

  // ------------------------------------------------------------------ drawing: the cat, Ingrid's spot, the people's gait
  const catM = Object.fromEntries(Object.entries(CATPIC).map(([k, [f, w, hh]]) => { const t = new THREE.TextureLoader().load(asset(`img/open/props2/${f}.webp`)); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide }); m.userData = { w, h: hh }; return [k, m]; }));
  const catMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), catM.sit); catMesh.userData.sq = 'cat'; W.scene.add(catMesh);
  const catBlob = contact(); W.scene.add(catBlob);
  const soft = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const disc = (c, op, add) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: soft, color: c, transparent: true, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, fog: false })); m.renderOrder = 6; m.visible = false; W.scene.add(m); return m; };
  // her spot reads on white snow at noon too: a warm patch drawn over the snow, with a soft added glow round it
  const spot = disc(0xffd25e, .95, false), glow = disc(0xffc94a, .5, true), rayIn = W.beam(0xfff3d6), rayOut = W.beam(0xfff3d6); rayIn.visible = rayOut.visible = false;
  const Z = new THREE.Vector3(0, 0, 1);
  const onSurface = (m, p, n, r) => { m.position.copy(p).addScaledVector(n, .012); m.quaternion.setFromUnitVectors(Z, n); m.scale.setScalar(r); m.visible = true; };
  walker.root.visible = false; walker.teleport(L.ingrid.door[0], L.ingrid.door[1]);
  walker.pose = () => (ing.on && ing.state === 'play' ? 'pose-mirror-hold' : null);
  let ingWalking = false;

  function draw(dt) {
    const a = THREE.MathUtils.clamp(1 - (S.T - S.clock) / C.step, 0, 1), cp = W.camera.position;
    for (const A of agents) {
      const o = A.o, m = o.mesh; m.visible = A.vis; if (!A.vis) continue;
      const x = lerp(A.px, A.x, a), z = lerp(A.pz, A.z, a); m.position.set(x, ground(x, z), z); o.k = .175 * o.tall;
      o.face = A.face; o.hop = A.moving && !RM ? .09 * (1 - Math.cos(A.stride / .07 * Math.PI)) : 0;   // a light step bob while walking
      o.press = A.react?.kind === 'shield' && !RM ? .6 + .4 * Math.sin(performance.now() / 90) : 0;   // squinting, hunched against the glare
    }
    // the cat (true size, 50 cm), its picture by what it does
    { const x = lerp(cat.px, cat.x, a), z = lerp(cat.pz, cat.z, a), k2 = .05, camR = new THREE.Vector3().setFromMatrixColumn(W.camera.matrixWorld, 0);
      const fx = Math.sin(cat.face || 0), fz = Math.cos(cat.face || 0), side = camR.x * fx + camR.z * fz < 0 ? -1 : 1;
      cat.step = (cat.step || 0) + (cat.moving ? dt * 6 * S.speed : 0);
      const pic = cat.moving ? (RM || Math.floor(cat.step) % 2 ? 'walk1' : 'walk2') : cat.state === 'chase' ? (cat.pouncing && !RM && Math.floor(performance.now() / 420) % 3 === 2 ? 'pounce' : 'crouch') : cat.state === 'prowl' ? 'side' : 'sit';
      const m = catM[pic], u = m.userData, px = k2 / 300; if (catMesh.material !== m) catMesh.material = m;
      catMesh.scale.set(u.w * px * (pic === 'sit' ? 1 : side), u.h * px * (cat.state === 'curl' && pic === 'sit' ? .82 : 1), 1);
      catMesh.position.set(x, ground(x, z) + (pic === 'pounce' ? k2 * .35 : 0), z); catMesh.rotation.y = Math.atan2(cp.x - x, cp.z - z);
      catBlob.position.set(x, ground(x, z) + (Math.hypot(x, z) < 8.2 ? .032 : .01), z); catBlob.rotation.y = catMesh.rotation.y; catBlob.scale.set(Math.abs(catMesh.scale.x) * .95, 1, k2 * .45); catBlob.material.opacity = contactOpacity(W.day01); }
    // Ingrid: she walks out with the game's own walker, then stands where the morning put her, the small mirror in her hand
    walker.root.visible = ing.on;
    if (ing.on) {
      const far = Math.hypot(walker.P.x - ing.x, walker.P.z - ing.z);
      if (ing.state === 'walk' && !ingWalking && far > .1) { if (S.speed > 4) walker.teleport(ing.x, ing.z); else walker.goTo(ing.x, ing.z, { r: .05 }); ingWalking = true; }
      if (ing.state === 'play') { if (far > .08 && !walker.st.way) walker.teleport(ing.x, ing.z); walker.st.heading = ing.face; ingWalking = false; }
    } else if (ingWalking || Math.hypot(walker.P.x - L.ingrid.door[0], walker.P.z - L.ingrid.door[1]) > .1) { walker.cancelWay?.(); walker.teleport(L.ingrid.door[0], L.ingrid.door[1]); ingWalking = false; }
    const sp = ing.on && ing.spot;
    if (sp) { onSurface(spot, sp.p, sp.n, Math.max(sp.r, .06)); onSurface(glow, sp.p, sp.n, Math.max(sp.r, .06) * 2.6); W.setBeam(rayIn, sp.o.clone().addScaledVector(sp.src, 1.2), sp.o, .9, .035); W.setBeam(rayOut, sp.o, sp.p, .95, .035); }
    spot.visible = glow.visible = rayIn.visible = rayOut.visible = !!sp;
  }

  // ------------------------------------------------------------------ the camera: over the square, drag to turn, wheel to come closer
  const HOME = { tx: .2, tz: -1.2, pitch: .74, dist: 4.6 }, cam = { ...HOME, yaw: 0, follow: null, want: null };
  const PANEL = () => (innerWidth >= 1100 ? 372 : 330);
  walker.st.cam = (c, dt) => {
    if (cam.follow) { const f = cam.follow === 'cat' ? cat : cam.follow === 'ingrid' ? ing : agents.find(A => A.r.id === cam.follow); if (f && (f.vis !== false)) { const k = Math.min(1, dt * 2.5); cam.tx = lerp(cam.tx, f.x, k); cam.tz = lerp(cam.tz, f.z, k); } }
    if (cam.want) { const k = Math.min(1, dt * 2.2); cam.dist = lerp(cam.dist, cam.want, k); if (Math.abs(cam.dist - cam.want) < .01) cam.want = null; }
    const ty = ground(cam.tx, cam.tz) + .08, cpch = Math.cos(cam.pitch);
    c.position.set(cam.tx + Math.sin(cam.yaw) * cpch * cam.dist, ty + Math.sin(cam.pitch) * cam.dist, cam.tz + Math.cos(cam.yaw) * cpch * cam.dist); c.lookAt(cam.tx, ty, cam.tz);
    const w = innerWidth, h = innerHeight, off = PANEL() / 2; c.near = Math.max(.03, cam.dist * .01); c.setViewOffset(w, h, off, 0, w, h); c.updateProjectionMatrix();   // the square in the middle of what the panel leaves free
  };

  // ------------------------------------------------------------------ the page: the panel, the tags over heads, the time bar
  const root = document.createElement('div'); root.id = 'sq'; root.setAttribute('dir', 'rtl');
  const aimBtns = L.light.aims.map((x, i) => `<button type="button" class="sq-b" data-aim="${i}" title="${esc(x.name)}">${esc(x.short || x.name)}</button>`).join('');
  root.innerHTML = `<div class="sq-stage" id="sqStage" aria-label="הכיכר מלמעלה"></div><div class="sq-tags" id="sqTags" aria-hidden="true"></div>
    <aside class="sq-panel" aria-label="מה כל אחד עושה ולמה">
      <header class="sq-head"><div><h1>הכיכר החיה</h1><p>20 בינואר, בוקר בריוקן. צפייה בלבד</p></div><div class="sq-seed"><span>בוקר מס' <b id="sqSeed"></b></span><button type="button" class="sq-b" id="sqNew">בוקר אחר</button></div></header>
      <ol class="sq-who" id="sqWho"></ol>
      <section class="sq-lab"><h2>להתערב</h2>
        <div class="sq-row"><span class="sq-l">האור הגדול</span><div class="sq-bs">${aimBtns}<button type="button" class="sq-b" data-aim="-2">בלי אור</button><button type="button" class="sq-b on" data-aim="plan">לפי התוכנית</button></div></div>
        <div class="sq-row"><span class="sq-l">המראה הקטנה</span><div class="sq-bs"><button type="button" class="sq-b sq-ing" id="sqIng">אינגריד יוצאת עכשיו</button><button type="button" class="sq-b" id="sqPoint" aria-pressed="false">לכוון בלחיצה</button></div></div>
        <label class="sq-row sq-tau"><span class="sq-l">אקראיות</span><input type="range" id="sqTau" min="0.02" max="0.6" step="0.01" value="${C.randomness}"><b id="sqTauV"></b></label>
      </section>
      <section class="sq-tick"><h2>מה קרה</h2><ol id="sqTick"></ol></section>
    </aside>
    <div class="sq-time" role="group" aria-label="השעון">
      <button type="button" class="sq-play" id="sqPlay" aria-label="נגן או עצור"></button><b class="sq-clock" id="sqClock"></b>
      <div class="sq-sp" id="sqSp">${C.speeds.map(s => `<button type="button" class="sq-b" data-sp="${s}">×${s}</button>`).join('')}</div>
      <div class="sq-bar"><div class="sq-lit" id="sqLit" title="השעות שבהן המדף של המראות בשמש"></div><input type="range" id="sqT" min="${C.from}" max="${C.to}" step="1" aria-label="השעה"></div>
    </div>`;
  document.body.append(root);
  const $ = s => root.querySelector(s);
  { const pct = t => (t - C.from) / (C.to - C.from) * 100, a = Math.max(C.from, LEDGE[0]), b = Math.min(C.to, LEDGE[1]); $('#sqLit').style.insetInlineStart = `${pct(a)}%`; $('#sqLit').style.width = `${Math.max(0, pct(b) - pct(a))}%`; }
  // RTL: the slider's start (9:00) is on the right, as the page reads; the lit band is measured from the right too
  const who = agents.map(A => ({ id: A.r.id, name: A.r.name, img: WHO_IMG[A.id] })).concat([{ id: 'cat', name: L.cat.name, img: 'img/open/props2/cat-sit-front.webp' }, { id: 'ingrid', name: L.ingrid.name, img: 'img/open/faces2/ingrid-neutral.webp' }]);
  $('#sqWho').innerHTML = who.map(w => `<li class="sq-p" data-id="${w.id}" tabindex="0" role="button" aria-pressed="false"><i class="sq-th" style="background-image:url('${asset(w.img)}')"></i><div class="sq-tx"><p class="sq-l1"><b>${esc(w.name)}</b><span class="sq-do"></span></p><small class="sq-why"></small><span class="sq-ut" aria-hidden="true"></span></div></li>`).join('');
  $('#sqTags').innerHTML = who.map(w => `<span class="sq-tag" data-id="${w.id}" hidden><b>${esc(w.name)}</b><i></i></span>`).join('');
  const rows = Object.fromEntries([...root.querySelectorAll('.sq-p')].map(e => [e.dataset.id, e])), tags = Object.fromEntries([...root.querySelectorAll('.sq-tag')].map(e => [e.dataset.id, e]));
  const UT = ['warm', 'task', 'company', 'curious'];
  function panel() {
    $('#sqSeed').textContent = S.seed; $('#sqClock').textContent = fmt(S.clock); const tIn = $('#sqT'); if (document.activeElement !== tIn) tIn.value = Math.round(S.clock);
    $('#sqPlay').classList.toggle('on', S.play); $('#sqPlay').innerHTML = S.play ? '<svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M17 5v14L6 12z" fill="currentColor"/></svg>';
    root.querySelectorAll('[data-sp]').forEach(b => b.classList.toggle('on', +b.dataset.sp === S.speed));
    root.querySelectorAll('[data-aim]').forEach(b => b.classList.toggle('on', b.dataset.aim === (override.aim === undefined ? 'plan' : String(override.aim))));
    $('#sqTauV').textContent = S.tau.toFixed(2);
    for (const A of agents) {
      const e = rows[A.r.id], lit = A.vis && A.light !== 'shade';
      e.classList.toggle('away', !A.vis); e.classList.toggle('lit', lit); e.classList.toggle('react', !!A.react);
      set(e.querySelector('.sq-do'), A.line); set(e.querySelector('.sq-why'), A.vis && !A.react ? A.why + (lit ? ' · ' + { m: 'עומד באור', f: 'עומדת באור', p: 'עומדים באור' }[g(A)] : '') : '');
      const ut = e.querySelector('.sq-ut'), key = UT.map(k => A.pc[k] || 0).join(','); if (ut.dataset.k !== key) { ut.dataset.k = key; ut.innerHTML = A.vis && A.sc.warm !== undefined ? UT.map(k => `<em class="${A.act === k ? 'cur' : ''}" title="${esc(FAC[k].name)}"><i style="width:${A.pc[k] || 0}%"></i><u>${esc(FAC[k].name)} ${A.pc[k] || 0}%</u></em>`).join('') : ''; }
    }
    { const e = rows.cat; e.classList.toggle('lit', cat.light !== 'shade'); set(e.querySelector('.sq-do'), L.cat.states[cat.state]); set(e.querySelector('.sq-why'), cat.state === 'chase' ? 'הכתם זז, והוא קופץ עליו' : cat.state === 'bask' ? 'מחפש חום: נשכב באור' : cat.state === 'curl' ? 'אין אור בכיכר: ישן ליד הדלת החמה' : 'מחפש מה לעשות'); }
    { const e = rows.ingrid; e.classList.toggle('away', !ing.on); set(e.querySelector('.sq-do'), ing.on ? ing.line : 'בבית'); set(e.querySelector('.sq-why'), ing.on ? (ing.aim ? 'מכוונת לאן שלחצת' : 'משחקת עם החתול') : `תצא בערך ב-${fmt(plan.ingrid.from)}`); }
    for (const id in rows) { rows[id].classList.toggle('sel', S.sel === id); rows[id].setAttribute('aria-pressed', S.sel === id); }
    const tk = S.ticker.slice(-7).reverse(), key = tk.map(x => x.T + x.text).join('|'); const tl = $('#sqTick'); if (tl.dataset.k !== key) { tl.dataset.k = key; tl.innerHTML = tk.map(x => `<li><b>${fmt(x.T)}</b> ${esc(x.text)}</li>`).join(''); }
  }
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  // the tags over heads: name and one word; the selected one also says the whole line
  const P3 = new THREE.Vector3();
  function tagsDraw() {
    const all = agents.map(A => [A.r.id, A.vis, A.o.mesh.position, A.o.k * 1.05 + .02, A.kind === 'warm-light' && A.light === 'shade' ? 'אל האור' : A.kind === 'task' ? (taskNow(A.r, S.T)?.tag || '') : TAGW[A.kind] ?? '', A.light !== 'shade', !!A.react])
      .concat([['cat', true, catMesh.position, .09, KIND_HE[cat.state], cat.light !== 'shade', cat.state === 'chase'], ['ingrid', ing.on, walker.root.position, .17, ing.state === 'play' ? 'המראה הקטנה' : 'יוצאת', !!ing.spot, false]]);
    const put = [];
    for (const [id, vis, p, hh, word, lit, hot] of all) {
      const el = tags[id]; if (!vis) { if (!el.hidden) el.hidden = true; continue; }
      const sc = W.toScreen(P3.set(p.x, p.y + hh, p.z)), show = !sc.behind && sc.x > 0 && sc.x < innerWidth - PANEL() && sc.y > 0 && sc.y < innerHeight - 70;
      if (el.hidden === show) el.hidden = !show; if (!show) continue;
      const wtxt = S.sel === id ? (id === 'cat' ? L.cat.states[cat.state] : id === 'ingrid' ? ing.line : agents.find(A => A.r.id === id).line) : word;
      set(el.querySelector('i'), wtxt); el.classList.toggle('lit', lit); el.classList.toggle('hot', hot); el.classList.toggle('sel', S.sel === id);
      put.push({ el, x: sc.x, y: sc.y, w: el.offsetWidth, h: el.offsetHeight, sel: S.sel === id });
    }
    // no two tags on top of each other: the nearer one (lower on the screen) keeps its place, the other moves up
    put.sort((a, b) => (b.sel - a.sel) || (b.y - a.y));
    const done = [];
    for (const t of put) { let y = t.y, n = 0; for (let again = true; again && n < 8; n++) { again = false; for (const d of done) if (Math.abs(d.x - t.x) < (d.w + t.w) / 2 + 2 && y > d.y - d.h - 2 && y < d.y + t.h + 2) { y = d.y - d.h - 3; again = true; } }
      t.y = y; done.push(t); t.el.style.transform = `translate(${t.x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }
  }
  function select(id) {
    if (S.sel === id || !id) { S.sel = null; cam.follow = null; cam.want = HOME.dist; gsap.to(cam, { tx: HOME.tx, tz: HOME.tz, duration: RM ? 0 : 1.2, ease: 'power2.inOut' }); return; }
    S.sel = id; cam.follow = id; cam.want = id === 'cat' ? 1.2 : 2.3;
  }
  // ---- controls
  root.querySelectorAll('.sq-p').forEach(e => { e.onclick = () => select(e.dataset.id); e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(e.dataset.id); } }; });
  $('#sqPlay').onclick = () => { if (S.clock >= C.to) setTime(C.from); S.play = !S.play; };
  root.querySelectorAll('[data-sp]').forEach(b => { b.onclick = () => { S.speed = +b.dataset.sp; }; });
  $('#sqT').oninput = e => { setTime(+e.target.value); };
  $('#sqNew').onclick = () => { S.seed = S.seed % 997 + 1; S.log = []; resetDay(); S.clock = C.from; S.play = true; };
  root.querySelectorAll('[data-aim]').forEach(b => { b.onclick = () => { const v = b.dataset.aim; if (v === 'plan') intervene({ kind: 'plan' }); else intervene({ kind: 'aim', v: +v }); runTo(S.T + C.step); S.clock = Math.max(S.clock, S.T); }; });
  $('#sqIng').onclick = () => { intervene({ kind: 'ingrid' }); runTo(S.T + C.step); S.clock = Math.max(S.clock, S.T); if (!S.play) S.play = true; };
  $('#sqPoint').onclick = () => { S.aimMode = !S.aimMode; $('#sqPoint').setAttribute('aria-pressed', S.aimMode); $('#sqPoint').classList.toggle('on', S.aimMode); root.classList.toggle('aiming', S.aimMode); };
  $('#sqTau').oninput = e => { intervene({ kind: 'tau', v: +e.target.value }); S.tau = +e.target.value; };
  addEventListener('keydown', e => { if (e.code === 'Space' && !/^(INPUT|BUTTON|LI)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); S.play = !S.play; } });
  // ---- the stage: drag turns, wheel comes closer, a click picks someone (or aims her small mirror)
  const stage = $('#sqStage'), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let drag = null;
  stage.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved > 4) { cam.yaw -= dx * .006; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * .004, .38, 1.4); } });
  stage.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.moved > 6) return; pickAt(e.clientX, e.clientY); });
  stage.addEventListener('wheel', e => { e.preventDefault(); cam.want = null; cam.dist = THREE.MathUtils.clamp(cam.dist * (e.deltaY > 0 ? 1.12 : 1 / 1.12), .8, 16); }, { passive: false });
  function pickAt(x, y) {
    const r = W.renderer.domElement.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, W.camera);
    if (S.aimMode && ing.on) { const p = new THREE.Vector3(); for (let s = .2; s < 40; s += .05) { p.copy(ray.ray.origin).addScaledVector(ray.ray.direction, s); if (p.y <= ground(p.x, p.z)) { intervene({ kind: 'point', x: +p.x.toFixed(2), z: +p.z.toFixed(2) }); return; } } return; }
    const meshes = agents.filter(A => A.vis).map(A => A.o.mesh).concat([catMesh]), hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) { select(null); return; }
    select(hit.object === catMesh ? 'cat' : agents.find(A => A.o.mesh === hit.object).r.id);
  }

  // ------------------------------------------------------------------ run
  resetDay(); S.clock = C.from;
  if (q.get('t')) setTime(+q.get('t'));
  let pT = 0;
  W.tick.push(dt => {
    if (S.play) { S.clock = Math.min(C.to, S.clock + dt * C.gameMinutesPerSecond * S.speed); runTo(S.clock); if (S.clock >= C.to) S.play = false; }
    draw(dt); tagsDraw();
    pT += dt; if (pT > .12) { pT = 0; panel(); }
  });
  panel();
  if (!RM) gsap.from(root.querySelectorAll('.sq-panel > *, .sq-time'), { autoAlpha: 0, y: 12, stagger: .06, duration: .5, ease: 'power3.out', delay: .2 });

  // for the checks (qa/square) and the team: the morning's record and a few handles
  const api2 = {
    get T() { return S.T; }, get seed() { return S.seed; }, get plan() { return plan; }, get trace() { return S.trace; }, get ticker() { return S.ticker; }, get log() { return S.log; },
    kinds() { return Object.fromEntries(agents.map(A => [A.r.id, [...A.kinds]]).concat([['cat', [...cat.kinds]]])); },
    snapshot() { return { T: S.T, people: agents.map(A => ({ id: A.r.id, vis: A.vis, x: +A.x.toFixed(3), z: +A.z.toFixed(3), kind: A.kind, light: A.light, line: A.line })), cat: { state: cat.state, x: +cat.x.toFixed(3), z: +cat.z.toFixed(3), light: cat.light, chased: +cat.chased.toFixed(2) }, ingrid: { on: ing.on, state: ing.state, spot: ing.spot ? [+ing.spot.p.x.toFixed(2), +ing.spot.p.z.toFixed(2)] : null }, patches: bigPatches().map(p => [+p.x.toFixed(2), +p.z.toFixed(2)]) }; },
    newDay(seed) { S.seed = seed; S.log = []; resetDay(); S.clock = C.from; },
    setTime, runTo(t) { runTo(t); S.clock = S.T; }, play(b = true) { S.play = b; }, speed(n) { S.speed = n; }, select, aim(v) { intervene(v === 'plan' ? { kind: 'plan' } : { kind: 'aim', v }); }, ingrid() { intervene({ kind: 'ingrid' }); }, point(x, z) { intervene({ kind: 'point', x, z }); },
    camera(o) { Object.assign(cam, o); },
  };
  window.RJ.square = api2;
  return api2;
}
