// Round 8, slice 1 (v3's square + world mode only, ?v3=1&sq=1; called once from index.js): light in her hand, and the people answer it.
// No text anywhere in this file: the pupil sees what the people do (turn, hop, step back, walk to the light, to each other), never a card.
//   1. The small hand mirror lies on the snow beside the road spot (src/data/life.json sq.mirror). A click on it takes it (she walks up first
//      when it is far): it goes into her bag and her hand (tools.put). It is kept in memory for the page's life: a reload puts it back on the snow.
//   2. v3's torch is the valley's torch: while v3 holds it, the valley's torch is in her hand. One thing in hand (v3's meter or torch puts the mirror away).
//   3. The people round 7 brings to the road (baker, kids, plumber; whoever stands there outside the town's veil) have minds: needs that move with
//      the light at their feet (brain.js updateNeeds) and an action chosen every 3-6 s (brain.js scores / choose): their own task spot (round 7's),
//      warm (the nearest lit patch that is not a torch's), company, curious (the latest news point). Round 7's walk (sqframe.js walkTo) is the one
//      owner of where they stand; this file only gives it goals, at least 54 m from the square's middle and off the houses.
//   4. Reactions are data (life.json sqReactions, and the preview's own reactions rows without their words), read generically through the valley's
//      bus (bus.onTag). Effects: look (turn, a small hop, news), shield (turn away, a step back out of the light, hold), news, decide.
//   5. Round 9, slice 1 (talk by state): a click on a valley person, and the approach greeting, give the line that fits the moment (what she holds, the light on
//      the person, how far she got). One generic picker over the rows of life.json sqTalk (first match wins; no match = the person's own greeting); no text and no
//      person's name in this file. Section 5 below; the probe is window.__sqLife.talk(id) and the last 30 picks are window.__sqLife.said.
//   The cat is not part of this slice (the valley's cat belongs to town.js and walks with her mirror; see the build report).
import * as THREE from 'three';
import gsap from 'gsap';
import { RM } from '../ui.js';
import { U } from '../content.js';
import { sfx } from '../audio.js';
import { ground, collide, lightGround } from './places.js';
import { LIFE as L, tagsOf, objIdOf } from '../life/lifedata.js';
import { rng, scores, choose, updateNeeds } from '../life/brain.js';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function makeSqLife({ W, G, walker, day, pick, tools, LF }) {
  const Q = L.sq, MIN = Q.minDist / 10, light = day.light, bus = day.lightEvents.bus, flags = day.lightEvents.flags, all = day.people.all, P = walker.P;
  const KIND = Q.kindOf, MOBJ = L.light.mirrors.map(g => objIdOf(g)), V = new THREE.Vector3();
  const S = () => day.S;

  // a goal she may use: not in the town's veil (54 m from the middle), and off the houses
  function free(x, z) {
    for (let i = 0; i < 4; i++) {
      const d = Math.hypot(x, z); if (d < MIN) { if (d < 1e-6) { x = MIN; z = 0; } else { x *= MIN / d; z *= MIN / d; } }
      const c = collide(x, z, .08); x = c.x; z = c.z; if (Math.hypot(x, z) >= MIN - .002) break;
    }
    return [x, z];
  }
  const slope = (x, z) => Math.max(Math.abs(ground(x + .05, z) - ground(x, z)), Math.abs(ground(x, z + .05) - ground(x, z))) / .05;

  // ================================================================ 1. the hand mirror on the snow
  const MR = { taken: false, x: 0, z: 0, pending: null };
  { // its place: the data's spot, or the nearest free, level one
    const [ax, az] = Q.mirror.at.map(v => v / 10); let best = null;
    for (let r = 0; r <= .8 && !best; r += .1) for (let k = 0; k < (r ? 12 : 1) && !best; k++) {
      const x = ax + Math.cos(k / 12 * Math.PI * 2) * r, z = az + Math.sin(k / 12 * Math.PI * 2) * r;
      if (Math.hypot(x, z) >= MIN + .05 && !collide(x, z, .15).n && slope(x, z) < .6) best = [x, z];
    }
    [MR.x, MR.z] = best || [ax, az];
  }
  const tex = new THREE.TextureLoader().load(asset(Q.mirror.pic)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mh = Q.mirror.tall, mw = mh * 160 / 384;   // the picture is 160 x 384 px
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh).translate(0, mh * .47, 0), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .3, alphaTest: .5, roughness: .9, side: THREE.DoubleSide }));
  mesh.position.set(MR.x, ground(MR.x, MR.z), MR.z); mesh.castShadow = true; W.scene.add(mesh);
  const glowTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(.25, 'rgba(255,236,170,.55)'); gr.addColorStop(1, 'rgba(255,225,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .6 }));
  glint.scale.setScalar(Q.mirror.glint); glint.renderOrder = 7; W.scene.add(glint);
  const cv = new THREE.Vector3();
  function mirrorFrame(t) {
    const on = !MR.taken; mesh.visible = glint.visible = on; if (!on) return;
    const c = W.camera.position; mesh.rotation.y = Math.atan2(c.x - MR.x, c.z - MR.z);
    cv.set(c.x - MR.x, 0, c.z - MR.z).normalize(); glint.position.set(MR.x + cv.x * .012, mesh.position.y + mh * .62, MR.z + cv.z * .012);
    glint.material.opacity = RM ? .5 : .32 + .3 * Math.max(0, Math.sin(t * 1.7));   // a soft glint, slowly
  }
  // where it is on the screen (canvas pixels): the rectangle a click takes it from
  function mirrorBox() {
    const a = W.toScreen(V.set(MR.x, mesh.position.y, MR.z)), b = W.toScreen(V.set(MR.x, mesh.position.y + mh, MR.z)); if (a.behind || b.behind) return null;
    const hh = Math.abs(a.y - b.y), ww = Math.max(18, hh * mw / mh / 2 + 12), cy = (a.y + b.y) / 2, ry = Math.max(20, hh / 2 + 14);
    return { x: a.x, y: cy, ww, ry, l: a.x - ww, r: a.x + ww, t: cy - ry, b: cy + ry };
  }
  function take() {
    if (MR.taken) return; MR.taken = true; MR.pending = null; mesh.visible = glint.visible = false; sfx('found');
    const s = S(); s.bag = s.bag.filter(k => k !== 'mirror'); s.bag.unshift('mirror'); s.loc.mirror = 'bag'; if (!s.took.includes('mirror')) s.took.push('mirror');   // in memory only: no save() here, and a reload starts with the mirror on the snow
    if (tools.held !== 'mirror') tools.put('mirror');
  }
  const prevTap = G.cam.onTap;
  G.cam.onTap = (x, y) => {
    if (LF.out && !MR.taken && !document.querySelector('.modal:not([hidden]), #dock:not([hidden])')) {
      const b = mirrorBox();
      if (b && x >= b.l && x <= b.r && y >= b.t && y <= b.b) {
        if (Math.hypot(P.x - MR.x, P.z - MR.z) <= Q.mirror.reach / 10) { take(); return true; }
        const c = collide(MR.x, MR.z + .1, .12); walker.goTo(c.x, c.z, { r: .25 }); MR.pending = { started: false }; return true;   // far: she walks up to it first
      }
    }
    return prevTap ? prevTap(x, y) : false;
  };

  // ================================================================ 2. v3's torch is the valley's torch
  const bagHas = k => S().bag.includes(k);
  function give(k) { const s = S(); if (!s.bag.includes(k)) { s.bag.push(k); s.loc[k] = 'bag'; if (!s.took.includes(k)) s.took.push(k); } }
  { const s = S(); s.bag = s.bag.filter(k => k !== 'mirror' && k !== 'torch'); }   // the valley's own saved bag never brings these here: the mirror is found on the snow, the torch is v3's
  let lastVH = null, wasOut = false;
  function syncTools() {
    let vh = null; try { vh = parent.__swHeld?.() ?? null; } catch {}
    if (vh !== lastVH) {   // v3's hand changed
      lastVH = vh;
      if (vh === 'torch') { give('torch'); if (tools.held !== 'torch') tools.put('torch'); }
      else if (tools.held === 'torch') tools.put(null);
    }
    if (tools.held === 'mirror' && (vh === 'meter' || vh === 'torch')) tools.put(vh === 'torch' ? 'torch' : null);   // one thing in hand
  }
  tools.sqRest((id, kind) => day.lightEvents.held(id, kind));   // the rest of a light stays news on the bus (?devlog=1 lists it); nothing else counts here

  // ================================================================ 3. the people's minds
  const FID = Object.fromEntries(L.factors.map(f => [f.act, f.id])), R = rng(L.clock.seed + 8);
  const minds = {};
  for (const r of L.routines) {
    const id = r.who.split(':')[1], o = all[id]; if (!o) continue;
    const needs = {}; for (const f of L.factors) needs[f.id] = +R.range(f.start[0], f.start[1]).toFixed(3);
    minds[id] = { id, r, o, gid: r.who, obj: objIdOf(r.who), tags: tagsOf(r.who), needs, act: 'task', goal: null, goalEnd: 0, mv: null, next: 0, flag: true, holdUntil: -1, news: null, newsT: -99,
      with: null, slot: R.range(0, Math.PI * 2), light: 'shade', sc: {}, hist: {}, cool: {}, face: null, stuck: 0, seen: false, pos: o.mesh.position };
  }
  const present = A => LF.last[A.id] === 'square' && A.o.mesh.visible && (A.o.mesh.layers.mask & 1) !== 0;   // on the road, and not one the town's veil hides
  let RT = 0, T = 0, acc = 0, lastM = LF.m;                                                                // real seconds out, game minutes out
  function sampleAt(A) { const m = A.o.mesh, v = m.visible; m.visible = false; try { return light.at(V.set(m.position.x, ground(m.position.x, m.position.z) + .12, m.position.z)); } finally { m.visible = v; } }   // their own cut-out is not what shades them
  function sample(A) { const w = sampleAt(A); A.lsrc = KIND[w.source]; return w.kind; }   // round 9: A.light stays the kind (as before); A.lsrc keeps who made it ('hand' | 'torch' | 'mirror' = a big mirror's patch | undefined for the sun or the shade)
  const nearest = (list, p) => { let b = null, bd = 1e9; for (const q of list) { const d = dist(q.p || q.pos || q, p.pos || p); if (d < bd) { bd = d; b = q; } } return b; };
  const warmPatches = () => light.patches().filter(p => KIND[p.source] !== 'torch').map(p => ({ p: p.p, r: p.r, source: p.source }));
  function go(A, x, z) {
    const [gx, gz] = free(x, z); A.goal = { x: gx, z: gz };
    if (Math.hypot(gx - A.pos.x, gz - A.pos.z) < .06) { A.goalEnd = 0; return; }
    A.goalEnd = RT + LF.walkTo(A.id, gx, gz); A.mv = { t: RT, x: A.pos.x, z: A.pos.z };
  }
  function target(A, list) {
    if (A.act === 'task') { const [x, z] = LF.edge(A.id); return { x, z }; }
    if (A.act === 'warm') { const np = nearest(warmPatches(), A); if (!np) { A.flag = true; return null; }
      const mine = list.filter(B => B.act === 'warm'), idx = Math.max(0, mine.indexOf(A)), off = (idx - (mine.length - 1) / 2) * Q.slot / 10;   // each to its own slot, 0.6 m apart
      return { x: np.p.x + off, z: np.p.z }; }
    if (A.act === 'company') { const B = A.with; if (!B || !present(B)) { A.flag = true; return null; } return { x: B.pos.x + Math.cos(A.slot) * Q.company / 10, z: B.pos.z + Math.sin(A.slot) * Q.company / 10 }; }
    if (A.act === 'curious') { const n = A.news; if (!n) { A.flag = true; return null; } return { x: n.x + Math.cos(A.slot) * .35, z: n.z + Math.sin(A.slot) * .35 }; }
    return null;
  }
  function decide(A, list, others) {
    A.flag = false; A.next = RT + R.range(Q.decideEvery[0], Q.decideEvery[1]);
    const np = nearest(warmPatches(), A);
    const ctx = { warm: np ? 1 / (1 + dist(np.p, A.pos) / 5) : 0, task: 1, company: others.length ? Math.min(1, others.length / 2) * .8 : 0, curious: A.news && T - A.newsT < Q.news.life ? 1 : 0 };
    A.sc = scores(L, A.needs, A.r.traits, ctx, A.act);
    const act = choose(A.sc, L.clock.randomness, R); A.act = act; A.hist[act] = (A.hist[act] || 0) + 1; A.with = act === 'company' ? nearest(others, A) : null;
    const t = target(A, list); if (t) go(A, t.x, t.z);
  }
  function step(el) {
    const m = LF.m, d = m - lastM; lastM = m; const dm = d > 1e-4 ? Math.min(d, 2) : el;   // game minutes: the story clock's change; when the clock stands at its end of the window the minds keep its pace (1 minute a second)
    T += dm;
    const list = Object.values(minds).filter(present);
    for (const A of list) {
      const others = list.filter(B => B !== A), task = LF.edge(A.id); A.seen = true;
      A.light = sample(A);
      updateNeeds(L, A.needs, { inside: false, lit: Q.warmFrom.includes(A.light), taskOpen: true, atTask: Math.hypot(A.pos.x - task[0], A.pos.z - task[1]) < .25,
        withSomeone: others.some(B => dist(B.pos, A.pos) < .5), watching: A.act === 'curious' && !!A.news && dist(A.news, A.pos) < Q.news.near / 10 }, dm);
      if (T < A.holdUntil) {                                                  // holding a stance: shield stands still; a committed walk to the light keeps following its patch (as it drifts with the sun)
        if (A.act === 'warm') { const t = target(A, list); if (t && Math.hypot(t.x - (A.goal?.x ?? 1e9), t.z - (A.goal?.z ?? 1e9)) > .04) go(A, t.x, t.z); else if (!t) A.holdUntil = -1; }
        continue; }
      if (A.act === 'shield') { A.act = 'task'; A.flag = true; }
      if (RT >= A.next || A.flag) { decide(A, list, others); continue; }
      if (A.act !== 'task') { const t = target(A, list); if (t && Math.hypot(t.x - (A.goal?.x ?? 1e9), t.z - (A.goal?.z ?? 1e9)) > (A.act === 'warm' ? .04 : .3)) go(A, t.x, t.z); }   // a friend or a patch moved on: follow (a patch's slot closely)
      if (A.mv && RT < A.goalEnd && RT - A.mv.t >= Q.stuck.secs) {            // walking, and not moved 0.1 m in 3 s: a new goal
        if (Math.hypot(A.pos.x - A.mv.x, A.pos.z - A.mv.z) < Q.stuck.metres / 10) { A.stuck++; A.flag = true; }
        A.mv = { t: RT, x: A.pos.x, z: A.pos.z }; }
    }
  }

  // ================================================================ 4. reactions as data, through the bus
  const hist = [], handled = new Set(), tagIn = (A, t) => A.tags.includes(t);
  const her = () => ({ x: P.x, z: P.z });
  function pointOf(row, e, kind) {
    if (row.at === 'her') return her();
    if (row.at === 'light') { const s = kind === 'hand' ? light.spots.hand : kind === 'torch' ? light.spots.torch : null; if (s) return { x: s.p.x, z: s.p.z }; if (e.at) return { x: e.at.x, z: e.at.z }; return her(); }
    return e.at ? { x: e.at.x, z: e.at.z } : her();
  }
  function faceTo(A, ang, mins) {
    const o = A.o; A.face = +ang.toFixed(3); o.faceKeep ??= o.face; o.face = ang; clearTimeout(o.faceT);
    o.faceT = setTimeout(() => { o.face = o.faceKeep; o.faceKeep = undefined; A.face = null; }, Math.max(.5, mins) * 1000);   // a game minute is about a second here
  }
  const hop = A => { if (!RM) gsap.fromTo(A.o, { hop: 1 }, { hop: 0, duration: .45, ease: 'power2.out' }); };
  const fac = k => FID[k];
  const EFFECT = {
    look(A, row, e, pt) {
      faceTo(A, Math.atan2(pt.x - A.pos.x, pt.z - A.pos.z), row.minutes || 1.5); hop(A);
      if (row.news) EFFECT.news(A, row, e, pt);
    },
    shield(A, row, e, pt) {
      let dx = A.pos.x - pt.x, dz = A.pos.z - pt.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      faceTo(A, Math.atan2(dx, dz), row.minutes || 2);   // turned away from the light (and from her)
      const s = (row.step ?? Q.step) / 10; go(A, A.pos.x + dx * s, A.pos.z + dz * s);
      A.act = 'shield'; A.holdUntil = T + (row.minutes || 2); hop(A);
    },
    // round 8 slice 2: the big light has landed and they want warmth: turn to it, a hop, and walk to it for row.minutes (kept up while the patch drifts); no patch to walk to: only the look
    commit(A, row, e, pt) {
      EFFECT.look(A, row, e, pt);
      const list = Object.values(minds).filter(present), t = (A.act = 'warm', target(A, list));
      if (!t) { A.act = 'task'; A.flag = true; return; }
      A.hist.warm = (A.hist.warm || 0) + 1; A.holdUntil = T + (row.minutes || 30); A.next = RT + R.range(Q.decideEvery[0], Q.decideEvery[1]); go(A, t.x, t.z);
    },
    news(A, row, e, pt) { A.needs[fac('curious')] = Math.max(A.needs[fac('curious')], row.news || .5); A.news = { x: pt.x, z: pt.z }; A.newsT = T; },
    decide(A) { A.flag = true; },
  };
  function applies(row, e, A, kind) {
    switch (row.when) {
      case 'onMe': return e.targetGame === A.gid;
      case 'isMe': return e.subject === A.obj;
      case 'lit': return MOBJ.includes(e.subject) && !!e.to && A.light === 'shade';
      case 'unlit': return MOBJ.includes(e.subject) && !e.to && A.act === 'warm';
      case 'catChase': { const c = day.town?.cat; return e.state === 'chase' && !!c?.on && Math.hypot(A.pos.x - c.x, A.pos.z - c.z) < .45; }
    }
    return false;
  }
  const rows = [...(L.sqReactions || []), ...(L.reactions || [])];   // the preview's own rows too, without their words
  for (const row of rows) bus.onTag(row.onTag, e => {
    if (e.code !== row.event || !LF.out) return;
    const kind = KIND[e.subject] || null; if (row.kinds && !row.kinds.includes(kind)) return;
    for (const A of Object.values(minds)) {
      if (!present(A) || !tagIn(A, row.who) || handled.has(e.n + ':' + A.id) || !applies(row, e, A, kind)) continue;
      if (T - (A.cool[row.id] ?? -99) < (row.cooldown || 0)) continue;
      A.cool[row.id] = T; handled.add(e.n + ':' + A.id); if (handled.size > 400) handled.clear();   // one reaction to one event for one person: the first row wins
      let pt = pointOf(row, e, kind);
      if (row.event === 'EVT_CREATURE_STATE') { const c = day.town?.cat; if (c) pt = { x: c.x, z: c.z }; }
      EFFECT[row.effect]?.(A, row, e, pt);
      hist.push({ t: +T.toFixed(2), ms: Math.round(performance.now()), row: row.id, who: A.id, ev: e.code, kind, effect: row.effect, at: [+(pt.x * 10).toFixed(1), +(pt.z * 10).toFixed(1)] }); if (hist.length > 200) hist.splice(0, 100);
    }
  });
  // the first lit of a thing is a silent record on the bus (flags.set): record every villager as "not lit" now, so her first light on one is news
  for (const id in all) flags.set('tgt:person:' + id + ':tool', false, 'EVT_LIGHT_ON_TARGET', 'EVT_LIGHT_OFF_TARGET', {});

  // ================================================================ 5. round 9 slice 1: talk by state (rows in life.json sqTalk; the settings in sq.talk)
  // One generic picker, no person's name and no text here: a row names its person ('person:<id>'), and what must hold (light, hold, progress, before). The rows'
  // order is the priority: the first row that fits wins; no row fits = the person's own greeting (open.day.r6b.hi.<id>), as before.
  const TK = Q.talk, ROWS = L.sqTalk || [], said = [], HL = {}, nowS = () => performance.now() / 1000;
  const HERLIGHT = { mirror: 'hand', torch: 'torch' };   // tools.state.litNow's word -> the light's kind (her small mirror is 'hand')
  // when her own light (the small mirror's spot or the torch's beam) rests on a person with a mind, and when it left (the tools' litNow, refreshed with every aim)
  function trackHer() {
    const ln = tools.state.litNow || {}, t = nowS();
    for (const id in minds) {
      const k = HERLIGHT[ln['person:' + id]] || null, h = HL[id] ||= { on: null, kind: null, since: 0, left: -1e9, dur: 0 };
      if (k) { if (!h.on) h.since = t; h.on = h.kind = k; }
      else if (h.on) { h.dur = t - h.since; h.left = t; h.on = null; }
    }
  }
  // "lit by her light": it has rested on them for at least TK.litMin seconds and is still on them, or left less than TK.litGrace seconds ago (after resting that long)
  function litBy(id) {
    const h = HL[id], t = nowS(); if (!h) return null;
    if (h.on) return t - h.since >= TK.litMin ? h.kind : null;
    return t - h.left < TK.litGrace && h.dur >= TK.litMin ? h.kind : null;
  }
  function ctxOf(id) {
    const A = minds[id]; let vh = null; try { vh = parent.__swHeld?.() ?? null; } catch {}
    const c = { hold: tools.held || (vh === 'meter' || vh === 'torch' ? vh : null), kind: null, lsrc: null, lit: null, dazzled: false, p1: !!LF.p1, p2: !!LF.p2, p3: !!LF.p3, p4: !!LF.p4 };
    if (A) {   // a fresh look at the light at their feet, present on the road or not
      const w = sampleAt(A); c.kind = w.kind; c.lsrc = KIND[w.source] || null; c.lit = litBy(id);
      c.dazzled = A.tags.includes(TK.dazzleTag) && ((A.act === 'shield' && T < A.holdUntil) || !!c.lit);
    }
    return c;
  }
  const lightOK = (list, c) => list.some(k => k === 'dazzled' ? c.dazzled : k === 'mirror' ? c.lsrc === 'mirror' : c.lit === k);
  const rowOK = (r, c) => (!r.light || lightOK(r.light, c)) && (!r.hold || r.hold === c.hold) && (!r.progress || c[r.progress]) && (!r.before || !c[r.before]);
  // via: 'click' | 'greet' | 'probe' (a probe is not logged)
  function talk(id, via = 'click') {
    const c = ctxOf(id), row = ROWS.find(r => r.who === 'person:' + id && rowOK(r, c)) || null;
    const text = row ? (row.key ? U('open.day.' + row.key) : row.text) : U('open.day.r6b.hi.' + id);
    if (via !== 'probe') { said.push({ ms: Math.round(performance.now()), via, id, row: row ? row.id : 'fallback', text, ctx: c }); if (said.length > 30) said.shift(); }
    return { row, text };
  }
  LF.talk = talk; pick.onPerson = id => talk(id, 'click').text;

  // ================================================================ 6. round 9 slice 2: the torch finds the person under the pointer
  // Her torch aims at the first thing the camera's ray meets, which for a person is the snow behind them: the beam then passed over or beside them. With the torch in her hand
  // and the pointer over a valley person (pick.at gives the person, or the pointer is within sq.torchAim.slackPx of their body on the screen: they walk, and the pointer lags a little)
  // within the torch's reach (sq.torchAim.reachM), in clear view, it aims at that person's middle.
  const TA = Q.torchAim, el = W.renderer.domElement, mid = new THREE.Vector3(), from = new THREE.Vector3(), nrm = new THREE.Vector3(), tp = new THREE.Vector3(), bt = new THREE.Vector3();
  const AW = { v: '', n: 0 };   // a test handle: why the last aim was or was not the person's middle
  let aimOn = false, aimT = 0;   // a person is under the pointer with the torch in her hand: the aim is renewed while they walk (the tools renew it only when the pointer or she moves)
  let stick = null, stickAt = 0;   // the person last aimed at: a person who walks fast on the screen stays aimed at for stickS seconds while the pointer is within stickPx of their body
  const nearBody = (x, y, only, slack = TA.slackPx) => {   // the visible person whose body on the screen is nearest the pointer, within slackPx of it (their body: from the feet to the head, a little narrower than tall)
    const r = el.getBoundingClientRect(); let best = null, bd = 1e9;
    for (const id in all) { const o = all[id]; if (id === 'chairs' || !o.mesh.visible || !o.k || (only && o !== only)) continue; bt.copy(o.mesh.position); const a = W.toScreen(bt); tp.copy(bt); tp.y += o.k; const h = W.toScreen(tp); if (a.behind || h.behind) continue;
      const hh = Math.abs(a.y - h.y) / 2, cx = a.x, cy = (a.y + h.y) / 2, dx = Math.max(0, Math.abs(x - r.left - cx) - hh * .35), dy = Math.max(0, Math.abs(y - r.top - cy) - hh), dd = Math.hypot(dx, dy); if (dd < slack && dd < bd) { bd = dd; best = o; } }
    return best;
  };
  // round 10: pick.js asks who is under the pointer (or within the aim's slack of their body) when E is pressed, so E talks to them and not to whoever has the prompt
  pick.personAt = (x, y) => { const p = pick.at(x, y); if (p && p.kind === 'person') return p.id; const o = nearBody(x, y); return o ? Object.keys(all).find(k => all[k] === o) || null : null; };
  tools.sqAim?.(nd => {
    aimOn = false; AW.n++; if (tools.held !== 'torch') { AW.v = 'notorch'; return null; } const r = el.getBoundingClientRect(), x = r.left + (nd.x + 1) / 2 * r.width, y = r.top + (1 - nd.y) / 2 * r.height, p = pick.at(x, y);
    const now = performance.now(); let o = p && p.kind === 'person' ? all[p.id] : nearBody(x, y); if (!o && stick && now - stickAt < TA.stickS * 1000) o = nearBody(x, y, stick, TA.stickPx); if (o) { stick = o; stickAt = now; }
    if (!o || !o.mesh.visible || !o.k) { AW.v = 'none ' + (p ? p.kind : '-') + ' ' + Math.round(x) + ',' + Math.round(y); return null; }
    from.set(P.x, lightGround(P.x, P.z) + .13, P.z); mid.copy(o.mesh.position); mid.y += o.k * .5; if (from.distanceTo(mid) * 10 > TA.reachM) { AW.v = 'far'; return null; }
    if (!light.clear(from, mid.clone().addScaledVector(nrm.copy(mid).sub(from).normalize(), -.07))) { const hh = light.cast(from.clone().addScaledVector(nrm, .02), nrm, from.distanceTo(mid)); AW.v = 'blocked ' + (hh ? hh.what + ' ' + (hh.t * 10).toFixed(1) : '-'); return null; }   // in clear view (their own cut-out does not hide them)
    AW.v = 'ok'; aimOn = true; return mid.clone();
  });
  W.tick.push(dt => { if (!aimOn) return; if (tools.held !== 'torch') { aimOn = false; return; } aimT += dt || .016; if (aimT > TA.renewS) { aimT = 0; tools.update(); } });

  // ================================================================ the frame
  W.tick.push((dt, t) => {
    dt = Math.min(dt || .016, .25); mirrorFrame(t || performance.now() / 1000);
    if (!LF.out) { if (wasOut) { wasOut = false; if (tools.held) tools.put(null); lastVH = null; MR.pending = null; } return; }
    wasOut = true; syncTools(); trackHer();
    if (MR.pending) {   // she is walking up to the mirror: it is hers within 3.5 m; steered away by hand, the errand is dropped
      const d = Math.hypot(P.x - MR.x, P.z - MR.z);
      if (d <= Q.mirror.reach / 10) take();
      else if (walker.st.way) MR.pending.started = true; else if (MR.pending.started || d > .6) MR.pending = null; }
    RT += dt; acc += dt; if (acc >= Q.tick) { const el = acc; acc = 0; step(Math.min(el, 1)); }
  });

  // for the probes (qa-fixes/sw/round8/slice1)
  window.__sqLife = {
    LF, minds, tools, rows, aimWhy: AW,
    get T() { return +T.toFixed(2); }, get RT() { return +RT.toFixed(1); },
    get held() { return tools.held; },
    get mirror() { const b = mirrorBox(); return { taken: MR.taken, x: +(MR.x * 10).toFixed(1), z: +(MR.z * 10).toFixed(1), drawn: mesh.visible && (mesh.layers.mask & 1) !== 0, screen: b && { x: Math.round(b.x), y: Math.round(b.y), l: Math.round(b.l), r: Math.round(b.r), t: Math.round(b.t), b: Math.round(b.b) }, pending: !!MR.pending, inBag: bagHas('mirror') }; },
    get log() { return hist.slice(-20); },
    talk: id => talk(id, 'probe'), ctx: ctxOf, get said() { return said.slice(); }, HL,
    get state() { const o = {}; for (const A of Object.values(minds)) o[A.id] = { present: present(A), act: A.act, goal: A.goal && [+(A.goal.x * 10).toFixed(1), +(A.goal.z * 10).toFixed(1)], pos: [+(A.pos.x * 10).toFixed(1), +(A.pos.z * 10).toFixed(1)], needs: A.needs, scores: A.sc, hist: A.hist, light: A.light, face: A.face, hold: Math.max(0, +(A.holdUntil - T).toFixed(2)), stuck: A.stuck, news: A.news && [+(A.news.x * 10).toFixed(1), +(A.news.z * 10).toFixed(1)] }; return o; },
  };
}
