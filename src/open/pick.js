// Round 6, round B (design findings 23 and 26): people, doors and place signposts answer the mouse.
//  - hover: the hand cursor, and the thing brightens (a villager or a signpost glows a little, a door gets a warm light on it)
//  - press: a short squash of the thing under the finger (or a door's light swells)
//  - click: an answer at once, then she walks there. A villager turns to her and says a short line in a bubble over the head
//    (Grandfather: his talk card when she reaches him; the engineer and the café owner: their door opens when she reaches it).
//    A door: she walks to it and it opens (the workshop, the café) or the place's panel opens (her house). A signpost: she walks to it.
// The click goes before the camera's "tap on the snow" (cam.onTap), so a click on a person never sends her to the snow behind them.
import * as THREE from 'three';
import gsap from 'gsap';
import { RM } from '../ui.js';
import { U } from '../content.js';
import { sfx } from '../audio.js';
import { PLACES, ground, collide, buildObstacles } from './places.js';
import { rayTerrain } from '../world.js';   // round 9 slice 2: the ground point under a click (SQ: a big mirror's light patch)
import { SQ } from './sqframe.js';   // round 7: in the square + world mode Grandfather's click gives his line only
import { LIFE as LD } from '../life/lifedata.js';   // round 8 slice 2: the big mirror's click numbers
import './pick.css';

const plain = (k, v) => U('open.day.' + k, v);
// a short line for each villager (texts in content: open.day.r6b.hi.*), and the name over it
const WHO = { plumber: 'r6b.who.plumber', operator: 'r6b.who.operator', baker: 'x.who.baker', kids: 'x.who.kids', neighbour: 'x.who.neighbour', engineer: 'r5.job.ws.who', cafe: 'r5.job.cafe.who', grandfather: 'r5.gf.who' };
const ROOM_OF = { engineer: 'ws', cafe: 'cafe' };

export function makePick({ W, G, walker, people, markers, day, goPlace }) {
  const el = W.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cam = G.cam;
  // ---- the doors: invisible hit areas on the house fronts (her house, the workshop, the café)
  const doorMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,230,170,.9)'); r.addColorStop(.35, 'rgba(255,200,120,.35)'); r.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const doors = [];
  function door(id, x, z, w, h, act) {
    const y = ground(x, z), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), doorMat); m.position.set(x, y, z); m.userData.pick = { kind: 'door', id }; W.scene.add(m);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); glow.position.set(x, y + h * .45, z); glow.scale.setScalar(Math.max(w, h) * 1.3); glow.renderOrder = 7; W.scene.add(glow);
    doors.push({ id, m, glow, act, a: 0, x, z }); }
  const rooms = () => day.rooms;
  door('home', -4.8, -6.57, .5, .42, 'home');                                       // her house: the door and the steps (the lit window above is part of the picture)
  for (const r of ['ws', 'cafe']) { const d = rooms()?.SETS?.[r]?.door; if (d) door(r, d.x, d.z, .26, .3, 'room'); }
  W.tick.push(() => { const cp = W.camera.position; for (const d of doors) { d.m.rotation.y = Math.atan2(cp.x - d.x, cp.z - d.z); const want = (hover?.kind === 'door' || hover?.kind === 'house') && hover.id === d.id ? 1 : 0; d.a += (want + (d.press || 0) - d.a) * .25; d.glow.material.opacity = d.a * .7; d.glow.visible = d.a > .01; } });

  // ---- what is under the mouse
  const busy = () => walker.st.intro > 0 || walker.st.hold || day.busy || document.body.classList.contains('d-room-open') || document.body.classList.contains('d-ending') || !!document.querySelector('.modal:not([hidden]), #dock:not([hidden])');
  function targets() {
    const out = [];
    for (const id in people.all) { const o = people.all[id]; if (o.mesh.visible && id !== 'chairs') out.push(o.mesh); }
    for (const id in markers.all) { const m = markers.all[id]; if (m.lamp.visible) out.push(m.lamp); if (m.plain.visible) out.push(m.plain); }
    for (const d of doors) out.push(d.m);
    return out;
  }
  // round 6, fix round Y (design finding 23): a house is clicked too (its window, its wall): she walks to that house's front, not to the
  // snow behind it. The houses are the walls' own boxes (places.js); a house with a door of ours (hers, the workshop, the café) acts as
  // that door
  const boxes = buildObstacles(W).filter(b => b.tall > .3);
  const doorOf = new Map(); for (const d of doors) { let best = null, bd = .9; for (const b of boxes) { const ox = d.x - b.x, oz = d.z - b.z, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c, e = Math.hypot(Math.max(0, Math.abs(lx) - b.hw), Math.max(0, Math.abs(lz) - b.hd)); if (e < bd) { bd = e; best = b; } } if (best) doorOf.set(best, d.id); }
  function houseHit(o, dv) {
    let best = null;
    for (const b of boxes) {
      const ox = o.x - b.x, oz = o.z - b.z, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c, ux = dv.x * b.c - dv.z * b.s, uz = dv.x * b.s + dv.z * b.c;
      let t0 = 0, t1 = 60, ax = 'y'; const slab = (p, u, lo, hi, k) => { if (Math.abs(u) < 1e-9) return p >= lo && p <= hi; let s0 = (lo - p) / u, s1 = (hi - p) / u; if (s0 > s1) [s0, s1] = [s1, s0]; if (s0 > t0) { t0 = s0; ax = k; } t1 = Math.min(t1, s1); return t0 <= t1; };
      if (!slab(lx, ux, -b.hw, b.hw, 'x') || !slab(lz, uz, -b.hd, b.hd, 'z') || !slab(o.y, dv.y, b.y0, b.y1, 'y') || t0 <= 0) continue;
      if (!best || t0 < best.t) best = { t: t0, b, ax, lx: lx + ux * t0, lz: lz + uz * t0, ux, uz };
    }
    if (!best) return null;
    // the face she clicked (from above: the side facing the camera), and a point a step out from its middle
    const { b } = best; let nx = 0, nz = 0; const ax = best.ax === 'y' ? (Math.abs(best.ux) / b.hw > Math.abs(best.uz) / b.hd ? 'x' : 'z') : best.ax;
    if (ax === 'x') nx = best.ux > 0 ? -1 : 1; else nz = best.uz > 0 ? -1 : 1;
    const off = .35, lx = nx * (b.hw + off), lz = nz * (b.hd + off);
    return { t: best.t, id: doorOf.get(b) || null, fx: b.x + lx * b.c + lz * b.s, fz: b.z - lx * b.s + lz * b.c };
  }
  function at(x, y) {
    const r = el.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, W.camera);
    const hits = ray.intersectObjects(targets(), false), hh = houseHit(ray.ray.origin, ray.ray.direction);
    // a person or a signpost in front wins over a door behind it; the nearest otherwise
    const h = hits.find(q => q.object.userData.pick.kind !== 'door') || hits[0];
    if (h && (!hh || h.distance < hh.t + (h.object.userData.pick.kind === 'door' ? .6 : .15))) return h.distance < 60 || h.object.userData.pick.kind === 'place' ? h.object.userData.pick : null;
    const mu = mirrorUnder(x, y); if (mu && (!hh || hh.t > mu.dist)) return mu;   // round 8 slice 2: the mirror's own pad is a house box; the mirror wins unless a house stands nearer than it
    return hh ? { kind: 'house', id: hh.id, x: hh.fx, z: hh.fz } : null;
  }
  // round 8 slice 2 (SQ only): a big mirror on its ledge is a thing she can click. From the valley it is a few pixels, so the test is on the screen: the nearest
  // mirror to the point within sq.mirrorClick.hitPx (data); a person or a house in front wins. What the click does is the owner's (api.onMirror, src/open/sqbig.js)
  const sqMir = SQ ? LD.sq.mirrorClick : null, vm = new THREE.Vector3(), vr = new THREE.Vector3();
  function mirrorUnder(x, y) {
    if (!sqMir || !W.mirrors) return null; const r = el.getBoundingClientRect(); let best = null, bd = sqMir.hitPx;
    for (const [i, M] of W.mirrors.entries()) { if (!M.g.visible) continue; M.pivot.getWorldPosition(vm); const sc = W.toScreen(vm); if (sc.behind) continue;
      const rr = W.toScreen(vm.addScaledVector(vr.setFromMatrixColumn(W.camera.matrixWorld, 0), .65)), reach = Math.max(sqMir.hitPx, Math.hypot(rr.x - sc.x, rr.y - sc.y) * 1.1);   // near, the whole panel (a 13 m frame) is the target
      const d = Math.hypot(sc.x - (x - r.left), sc.y - (y - r.top)) - reach; if (d < bd - sqMir.hitPx) { bd = d + sqMir.hitPx; best = i; } }
    return best == null ? null : { kind: 'mirror', id: best, dist: W.camera.position.distanceTo(W.mirrors[best].pivot.getWorldPosition(vm)) };
  }
  // round 9 slice 2 (SQ only): (a) the ground under a click that falls inside a big mirror's light patch is a click on that mirror (patchAt: sq.patchClick.k times the
  // drawn disc's radius); the click keeps its usual effect, she walks there; (b) a click that misses a big mirror but lands within sq.mirrorClick.missPx of it on the
  // screen, or within missM of its pivot on the ground, does nothing (nearMirror). Numbers: src/data/life.json sq.patchClick, sq.mirrorClick.
  const sqPatch = SQ ? LD.sq.patchClick : null;
  function groundUnder(x, y) { const r = el.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, W.camera); return rayTerrain(ray.ray.origin, ray.ray.direction, 1600, .5); }
  let patchD = 0;   // the distance from the camera to the ground point the last patchAt call looked at
  function patchAt(x, y) {
    if (!sqPatch || !W.mirrors) return -1; const g = groundUnder(x, y); if (!g) return -1; patchD = ray.ray.origin.distanceTo(g); let best = -1, bd = 1e9;
    for (const [i, M] of W.mirrors.entries()) { if (!M.on || !M.hit || !(M.decal.layers.mask & 1)) continue; const R = M.decal.scale.x * sqPatch.k, d = Math.hypot(g.x - M.hit.x, g.z - M.hit.z); if (d < R && d < bd) { bd = d; best = i; } }
    return best;
  }
  function nearMirror(x, y) {
    if (!sqMir || !W.mirrors) return false; const r = el.getBoundingClientRect(), g = groundUnder(x, y);
    for (const M of W.mirrors) { M.pivot.getWorldPosition(vm); if (g && Math.hypot(g.x - vm.x, g.z - vm.z) * 10 < sqMir.missM) return true;
      if (!M.g.visible) continue; const sc = W.toScreen(vm); if (!sc.behind && Math.hypot(sc.x - (x - r.left), sc.y - (y - r.top)) < sqMir.missPx) return true; }
    return false;
  }
  if (SQ) window.__sqPick = (x, y) => { const r = el.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, W.camera); const hh = houseHit(ray.ray.origin, ray.ray.direction);   // test hook (round 7): what lies under a point
    return { hits: ray.intersectObjects(targets(), false).map(q => [q.object.userData.pick.kind, q.object.userData.pick.id, +q.distance.toFixed(2)]), house: hh && { t: +hh.t.toFixed(2), id: hh.id, x: +hh.fx.toFixed(2), z: +hh.fz.toFixed(2) }, at: at(x, y) }; };
  let hover = null, lastMove = null, raf = 0;
  function setHover(p) {
    const same = p && hover && p.kind === hover.kind && p.id === hover.id; if (same || (!p && !hover)) return;
    if (hover?.kind === 'person' && people.all[hover.id]) people.all[hover.id].hi = 0;
    hover = p; el.style.cursor = p && (p.kind !== 'house' || p.id) ? 'pointer' : '';
    if (p?.kind === 'person') people.all[p.id].hi = .4;
    markers.hover = p?.kind === 'place' ? p.id : null;
  }
  el.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; lastMove = [e.clientX, e.clientY]; if (raf) return; raf = requestAnimationFrame(() => { raf = 0; setHover(busy() || !lastMove ? null : at(...lastMove)); }); });
  el.addEventListener('pointerleave', () => { lastMove = null; setHover(null); });
  // press: a short squash (people and signposts) or a swell of the door's light
  const press = (o, k = 'press') => { if (RM) return; gsap.killTweensOf(o, k); gsap.fromTo(o, { [k]: 1 }, { [k]: 0, duration: .32, ease: 'power2.out' }); };
  el.addEventListener('pointerdown', e => { if (e.button !== 0 || busy()) return; const p = at(e.clientX, e.clientY); if (!p) return; pressed = p; lastPress = { ...p, at: performance.now() };
    if (p.kind === 'person') press(people.all[p.id]); else if (p.kind === 'place') press(markers.all[p.id]); else { const d = doors.find(q => q.id === p.id); if (d) press(d); } });
  let pressed = null, lastPress = null;

  // ---- the bubble over a villager's head
  const bub = document.createElement('div'); bub.className = 'o-bub'; bub.hidden = true; bub.setAttribute('role', 'status'); document.querySelector('#open')?.append(bub);
  let bubWho = null, bubT = 0;
  const sqBubM = SQ ? (LD.sq.talk?.bubbleMarginPx ?? null) : null;   // round 10: the margin (px) a bubble keeps from the viewport's edges, SQ only
  function say(id, text) {
    bubWho = id; bub.innerHTML = `<small>${plain(WHO[id] || 'r6b.who.plumber')}</small><p>${text}</p>`; bub.hidden = false; place();
    if (!RM) gsap.fromTo(bub, { autoAlpha: 0, y: 8, scale: .92 }, { autoAlpha: 1, y: 0, scale: 1, duration: .28, ease: 'back.out(1.8)' });
    clearTimeout(bubT); bubT = setTimeout(() => { if (RM) bub.hidden = true; else gsap.to(bub, { autoAlpha: 0, duration: .25, onComplete: () => { bub.hidden = true; } }); bubWho = null; }, 4200);
  }
  const v = new THREE.Vector3();
  function place() {
    const o = people.all[bubWho]; if (!o || !o.mesh.visible) { bub.hidden = true; return; }
    const p = o.mesh.position, sc = W.toScreen(v.set(p.x, p.y + o.k * 1.08, p.z)); if (sc.behind) { bub.style.opacity = '0'; return; }
    // follow-up (2026-11-29): the bubble stays whole on the screen, below the top bar, its tail still pointing at the head
    // (left/top place it; GSAP keeps the transform for its pop)
    // a head far off the screen gets no bubble (it would point at nothing); one at or a little past an edge is pulled inside
    // round 10 (SQ only): a bubble is always whole inside the viewport (sq.talk.bubbleMarginPx from every edge), also when the head is above the top (a person close by) or past a side:
    // it is hidden only when the whole person (head to feet) is off the screen
    let off = sc.x < -60 || sc.x > innerWidth + 60 || sc.y > innerHeight + 60 || sc.y < -260;
    if (sqBubM != null) { const f = W.toScreen(v.set(p.x, p.y, p.z)); off = f.behind || sc.x < -60 || sc.x > innerWidth + 60 || Math.max(f.y, sc.y) < 0 || Math.min(f.y, sc.y) > innerHeight + 60; }   // the head or the feet (or the body between) is on the screen
    bub.toggleAttribute('data-off', off); if (off) return;
    const w = bub.offsetWidth, hh = bub.offsetHeight, M = sqBubM ?? 10, top = sqBubM ?? safeTop();
    const x = Math.min(Math.max(sc.x - w / 2, M), innerWidth - w - M), y = Math.min(Math.max(sc.y - hh - 12, top), innerHeight - hh - M);
    bub.style.marginTop = '0'; bub.style.left = Math.round(x) + 'px'; bub.style.top = Math.round(y) + 'px';
    bub.classList.toggle('below', y > sc.y - hh - 6);   // pushed below the head: the tail points up at it
    bub.style.setProperty('--tail', Math.round(Math.min(Math.max(sc.x - x, 16), w - 16)) + 'px');
  }
  let topT = 0, topY = 66;
  function safeTop() { const n = performance.now(); if (n - topT > 1000) { topT = n; topY = 8 + Math.max(0, ...[...document.querySelectorAll('.o-top, #oMute')].map(e => { const r = e.getBoundingClientRect(); return r.height && r.top < 80 ? r.bottom : 0; })); } return topY; }
  W.tick.push(() => { if (bubWho && !bub.hidden) place(); });

  // ---- walking there, then the thing happens
  let job = null;
  W.tick.push(() => {
    if (!job) return; const P = walker.P, d = Math.hypot(P.x - job.x, P.z - job.z);
    if (d < job.r + .08 && !walker.st.way) { const f = job.f; job = null; f(); return; }
    if (!walker.st.way && d > job.r + .3 && job.started) job = null;               // she was steered away: the errand is dropped
    if (walker.st.way) job.started = true;
  });
  function walkThen(x, z, r, f) { const c = collide(x, z, .12); walker.goTo(c.x, c.z, { r }); job = { x: c.x, z: c.z, r, f, started: false }; if (Math.hypot(walker.P.x - c.x, walker.P.z - c.z) < r) { job = null; f(); } }
  function click(p) {
    if (p.kind === 'mirror') return !!api.onMirror?.(p.id);   // round 8 slice 2 (SQ only): the owner decides; nothing else happens
    sfx('click');
    if (p.kind === 'place') { markers.burst?.(p.id); goPlace(p.id); return true; }
    if (p.kind === 'house' && !p.id) { walkThen(p.x, p.z, .3, () => {}); return true; }   // round 6 Y: to the front of the house she clicked
    if (p.kind === 'door' || p.kind === 'house') {
      if (p.id === 'home') { goPlace('home'); return true; }
      const S0 = rooms()?.SETS?.[p.id]; if (!S0) return false; const o = S0.outside;
      walkThen(S0.door.x + (o.x - S0.door.x) * .6, S0.door.z + (o.z - S0.door.z) * .6, .3, () => { if (!busy()) rooms().enter(p.id); });
      return true;
    }
    // a villager: turns to her, answers at once, and she walks up to them
    const o = people.all[p.id], q = o.mesh.position, P = walker.P;
    if (o.face != null || ROOM_OF[p.id] || p.id === 'grandfather') { const a = Math.atan2(P.x - q.x, P.z - q.z); o.faceKeep ??= o.face; o.face = a; clearTimeout(o.faceT); o.faceT = setTimeout(() => { o.face = o.faceKeep; o.faceKeep = undefined; }, 6000); }
    if (!RM) gsap.fromTo(o, { hop: 1 }, { hop: 0, duration: .45, ease: 'power2.out' });
    const dx = P.x - q.x, dz = P.z - q.z, L = Math.hypot(dx, dz) || 1, stand = p.id === 'grandfather' ? .42 : .45, tx = q.x + dx / L * stand, tz = q.z + dz / L * stand;
    if (p.id === 'grandfather') { say(p.id, api.onPerson?.(p.id) ?? plain('r6b.hi.grandfather')); walkThen(tx, tz, .25, () => { if (!SQ) day.town?.act('talk'); }); return true; }
    const room = ROOM_OF[p.id];
    if (room) { say(p.id, api.onPerson?.(p.id) ?? plain('r6b.hi.' + p.id)); const S0 = rooms()?.SETS?.[room]; if (S0) walkThen(S0.door.x + (S0.outside.x - S0.door.x) * .6, S0.door.z + (S0.outside.z - S0.door.z) * .6, .3, () => { if (!busy()) rooms().enter(room); }); return true; }
    say(p.id, api.onPerson?.(p.id) ?? plain('r6b.hi.' + p.id)); walkThen(tx, tz, .3, () => {});
    return true;
  }
  // the click comes before the camera's tap on the snow
  const prevTap = cam.onTap;
  cam.onTap = (x, y) => { const r = el.getBoundingClientRect(); if (!busy()) { const cx = x + r.left, cy = y + r.top, pi = SQ && sqMir ? patchAt(cx, cy) : -1; let p = at(cx, cy);
    // round 9 slice 2: a house the click's line only reaches beyond the snow under the pointer is not in front of that snow (a house may stand behind or at a patch): the patch is the click
    if (pi >= 0 && p && p.kind === 'house') { const hh = houseHit(ray.ray.origin, ray.ray.direction); if (!hh || hh.t > patchD) p = null; }
    if (p && click(p)) { pressed = null; setHover(p); return true; }
    if (SQ && sqMir) { if (pi >= 0) api.onMirror?.(pi); else if (nearMirror(cx, cy)) { pressed = null; return true; } } } return prevTap ? prevTap(x, y) : false; };   // round 9 slice 2: a patch click flashes its mirror and she still walks there; a miss beside a mirror does nothing
  // ---- round 6, fix round Y (design finding 23): a villager two steps away offers to talk (the same reach as Grandfather's prompt, 0.8,
  // scaled with how big they are drawn out in the valley). Not Grandfather (his own prompt) and not while another prompt shows
  const TALK = ['plumber', 'operator', 'baker', 'kids', 'neighbour', 'engineer', 'cafe'], REACH = .85, reachOf = o => REACH * o.k / (.1734 * (o.tall || 1));
  const who = document.createElement('div'); who.className = 'd-near d-near-who'; who.hidden = true; document.querySelector('#open')?.append(who);
  let whoId = null, whoT = 0;
  function nearWho() {
    if (busy() || walker.st.walking) return null; const P = walker.P; let best = null, bd = 1e9;
    for (const id of TALK) { const o = people.all[id]; if (!o?.mesh.visible || !o.k || bubWho === id) continue; const q = o.mesh.position, d = Math.hypot(P.x - q.x, P.z - q.z), reach = reachOf(o); if (d < reach && d < bd) { bd = d; best = id; } }
    if (best && [...document.querySelectorAll('.d-near')].some(e => e !== who && !e.hidden)) return null;
    return best;
  }
  function showWho(id) {
    if (id === whoId) return; whoId = id; if (!id) { who.hidden = true; who.innerHTML = ''; return; }
    who.innerHTML = `<button type="button" class="btn primary" id="dWho" data-who="${id}"><span class="l">${plain('r6y.talk', { who: plain(WHO[id]) })}</span><span class="c">${plain('free')}</span></button>`;
    who.hidden = false; who.querySelector('#dWho').onclick = () => talkTo(id);
  }
  // round 10 (SQ only): with the prompt up, E goes to the person the pointer is on (or within the torch aim's slack of: api.personAt, set by sqlife.js), when they are within talking reach too;
  // otherwise to the one with the prompt, as before
  function pointedWho() {
    if (!SQ || !lastMove || !api.personAt) return null; const id = api.personAt(lastMove[0], lastMove[1]), o = id && people.all[id];
    if (!o || !TALK.includes(id) || !o.mesh.visible || !o.k) return null; const q = o.mesh.position, P = walker.P; return Math.hypot(P.x - q.x, P.z - q.z) < reachOf(o) ? id : null;
  }
  function talkTo(id) { if (!id || busy()) return; showWho(null); click({ kind: 'person', id }); }
  W.tick.push(() => { const n = performance.now(); if (n - whoT < 150) return; whoT = n; showWho(nearWho()); });
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && whoId && !who.hidden && !e.ctrlKey && !e.altKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); talkTo(pointedWho() || whoId); } });
  const api = { onMirror: null, onPerson: null, personAt: null, patchAt, nearMirror, get lastPress() { return lastPress; }, get hover() { return hover; }, at, click, doors, say, get bubble() { return bubWho ? bub.textContent : null; }, get job() { return job; }, get talkPrompt() { return whoId; }, get pointedNow() { return pointedWho(); } };
  return api;
}
