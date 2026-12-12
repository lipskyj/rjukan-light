// Round 5, slice 3: two free tools, the small mirror and the torch. Chosen from the bag with keys 1-3 or a click on the bag slot,
// aimed with the mouse while held (no button: hovering aims; dragging still turns the camera), put away with the same key, the
// bar's button or Escape. They cost no minutes. Both read the one light rule (src/open/light.js):
//  - the torch throws a patch on the first thing in its way (a wall, the snow, a villager), up to 30 m; in full sun it does nothing
//    useful (the patch is washed out and counts for nothing);
//  - the small mirror sends the light that arrives at her hand (the sun, or the big mirrors' light when she stands in their spot)
//    toward the point aimed at, and it lands on the first thing in the way, up to 60 m; in the shade it gives no spot at all.
// Light is drawn on surfaces; the thin rays are a diagram aid only while aiming. Deeds: the mirror's real spot on a target (the ring
// on the snow, a villager, the place's marker) holds "reflect". Slice 7: "returns" is held only when she has had BOTH answers herself: the small
// mirror aimed in a dark place gives nothing (K.evid('dark')), and a torch in the shade, or the mirror standing in light, does (K.evid('src')).
// Only clicking the mirror in the bag in the shade (no aim) makes it SEEN.
import * as THREE from 'three';
import { $, RM, toast as toastUi } from '../ui.js';
import { sfx } from '../audio.js';
import { ground, collide, PLACES, ORDER, lightGround } from './places.js';
import { SQ } from './sqframe.js';   // round 8 slice 1: only in v3's square + world mode (?v3=1&sq=1) no mission bits (ring, evidence, ideas, notes, toasts) run around her tools

export const TOOLS = ['mirror', 'torch'];
export const LIT_HOLD = 2;     // slice 4: seconds the light must rest on a target before it counts (a ray sweeping past never does)
const Z = new THREE.Vector3(0, 0, 1);

export function makeTools(K) {
  if (SQ) K = Object.create(K, { evid: { value: undefined }, tried: { value: undefined }, log: { value: undefined } });   // SQ: no evidence, tries or journal log from her tools
  const { W, walker, light, people, plain, h, save } = K;
  const gain = SQ ? () => false : K.gain, note = SQ ? () => {} : K.note, toast = SQ ? () => {} : toastUi;   // SQ: no idea, note or toast of the day's missions (the bar's own words stay)
  const sqRest = [];   // SQ: the only rest listeners that run (sqlife.js adds the bus's light-held event)
  let sqAim = null;   // SQ: sqlife.js sets it (tools.sqAim): ndc -> the point of a valley person under the pointer, or null
  let held = null, ndc = null, dirty = false, lastT = 0, angles = false, shadeSaid = false, aimed = false;
  const lastP = new THREE.Vector3(1e9, 0, 0), lastS = new THREE.Vector3(), V = new THREE.Vector3();
  const state = { held: null, aim: null, hit: null, src: null, ring: null, targetHit: null, minutes: 0, litNow: {}, up: false, lastAim: 0 };
  // slice 4: targets the town adds (fn(o) -> [{ id, p, r, by: 'torch' | 'mirror' | 'any' }]), who is told when light rests on one, the rests counted
  const extraFns = [], restFns = [], acc = {}, extraTargets = o => extraFns.flatMap(f => f(o));
  // what is drawn: two thin rays and the normal (diagram), the spot / patch on the surface, the ring target
  const rIn = K.rod(0xffb000), rOut = K.rod(0xffb000), rNorm = K.rod(0x00aeef);
  // the spot and the patch are drawn over the wall they land on (the light rule's boxes sit a little inside the drawn houses)
  // a soft round light (bright middle, fading edge), so a patch reads as light on the wall, not a disc stuck on it
  const soft = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.55, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const disc = (c, op) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: soft, color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false })); m.visible = false; m.renderOrder = 7; W.scene.add(m); return m; };
  const spot = disc(0xfff0b0, 1), glow = disc(0xffd884, .45), patch = disc(0xfff2c8, .75);
  // follow-up (2026-11-29): the target is a soft cyan glow on the snow (like round B's markers), not a hard flat ring: a pale middle,
  // a soft brighter band where the target's edge is (r 0.1), fading out; it breathes a little (still with reduced motion)
  const ringT = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [t, a] of [[0, .34], [.35, .3], [.55, .5], [.66, .62], [.78, .36], [.9, .1], [1, 0]]) gr.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringT, color: 0x2cc4ff, transparent: true, opacity: .95, depthTest: false, depthWrite: false, fog: false }));
  ring.visible = false; ring.renderOrder = 5; W.scene.add(ring);
  const RMQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  W.tick.push((dt, t) => { if (ring.visible) { const b = RMQ.matches ? 0 : Math.sin((t || performance.now() / 1000) * 2.2) * .05; ring.scale.setScalar(1 + b); ring.material.opacity = .9 + b; } });
  // round 6A (src/look/r8.js, look only): the torch as a soft warm cone with a real light on what it meets, the hand mirror's rays as a
  // faint shimmer and its spot as real cool light; null = the drawing before (VITE_R8_OFF=2)
  const R8 = W.r8?.tools?.({ rIn, rOut, spot, glow, patch }) || null;
  const hide = () => { rIn.visible = rOut.visible = rNorm.visible = spot.visible = glow.visible = patch.visible = false; R8?.off(); light.spots.hand = light.spots.torch = null; state.litNow = {}; };
  const onSurface = (m, p, n, r) => { m.position.copy(p).addScaledVector(n, .012); m.quaternion.setFromUnitVectors(Z, n); m.scale.setScalar(r); m.visible = true; };

  // ---- the bar while a tool is held
  const bar = document.createElement('div'); bar.id = 'dTool'; bar.className = 'd-tool'; bar.hidden = true; bar.setAttribute('role', 'group'); $('#open').append(bar);
  function drawBar() {
    if (!held) { bar.hidden = true; bar.innerHTML = ''; return; }
    const at = K.S.at, ang = held === 'mirror' ? `<button type="button" class="btn" id="hAngles" aria-pressed="${angles}"><span class="l">${h(angles ? 'r5.hand.hide' : 'r5.hand.angles')}</span></button>` : '';
    bar.innerHTML = `<div class="d-tool-h">${K.svgI(held)}<b>${h('t.' + held)}</b><span class="c">${h('free')}</span></div><p class="d-tool-p" id="dToolSay">${h('r5.tool.' + held)}</p><div id="hAngBox"></div>`
      + `<div class="d-tool-b">${ang}${at ? `<button type="button" class="btn" id="dToolLeave"><span class="l">${h('bag.leave')}</span></button>` : ''}<button type="button" class="btn primary" id="dToolOff"><span class="l">${h('r5.tool.off')}</span></button></div>`;
    bar.hidden = false;
    $('#dToolOff').onclick = () => put(null);
    const lv = $('#dToolLeave'); if (lv) lv.onclick = () => { const k = held; put(null); K.leave(k); };
    const ab = $('#hAngles'); if (ab) ab.onclick = () => { angles = !angles; sfx('click'); drawBar(); dirty = true; $('#hAngles')?.focus({ preventScroll: true }); };
  }
  // ---- take a tool in hand / put it away
  function put(k) {
    if (k && !K.S.bag.includes(k)) k = null;
    if (held === k) k = null;
    held = state.held = k; angles = angles && k === 'mirror'; dirty = true; aimed = false; ring.visible = false; state.ring = null; state.targetHit = null;
    if (!k) hide(); else { sfx('click'); if (k === 'mirror') placeRing(); }
    drawBar(); K.hud();
  }
  // the ring target: about 6 m from her, across the sun's way (where a mirror in her hand can send the light), on open snow
  function placeRing() {
    if (SQ || K.holds('reflect')) return;
    const P = her(), src = source(P); if (!src) return;
    const az = new THREE.Vector3(-src.x, 0, -src.z); if (az.lengthSq() < 1e-6) az.set(0, 0, -1); az.normalize();
    const side = new THREE.Vector3(-az.z, 0, az.x); let T = null;
    for (const [sg, k] of [[1, .2], [-1, .2], [1, -.2], [-1, -.2], [1, .5], [-1, .5]]) { const c = P.clone().addScaledVector(side, sg * .55).addScaledVector(az, k); if (!collide(c.x, c.z, .18).n) { T = c; break; } }
    if (!T) T = P.clone().addScaledVector(side, .55);
    T.y = ground(T.x, T.z) + .015; ring.position.copy(T); ring.visible = true; state.ring = { p: T.clone(), r: .1 };
  }
  const her = () => new THREE.Vector3(walker.P.x, lightGround(walker.P.x, walker.P.z), walker.P.z);   // walk round: light starts above both grounds
  const hand = () => her().add(new THREE.Vector3(0, .13, 0));
  // where the light at her hand comes FROM (a unit vector toward the source), or null: the sun, else the big mirrors' spot she stands in
  function source(o) {
    if (light.sunOn(o)) return W.sunV.clone();
    for (const M of W.mirrors || []) if (M.on && M.hit && Math.hypot(o.x - M.hit.x, o.z - M.hit.z) < 1.5) return M.pos.clone().sub(o).normalize();
    return null;
  }
  // ---- the aim: the camera ray through the mouse, to the first thing it meets (or a point far along it)
  const cam = () => W.camera;
  function aimPoint() {
    if (!ndc) { const hd = walker.st.heading || 0, P = her(); return new THREE.Vector3(P.x + Math.sin(hd) * 2, 0, P.z + Math.cos(hd) * 2).setY(ground(P.x + Math.sin(hd) * 2, P.z + Math.cos(hd) * 2)); }
    if (sqAim) { const q = sqAim(ndc); if (q) return q; }   // round 9 slice 2 (SQ only): the pointer over a valley person aims at that person's middle
    const c = cam(), o = c.position.clone(), d = new THREE.Vector3(ndc.x, ndc.y, .5).unproject(c).sub(o).normalize();
    const hit = light.cast(o, d, 120, { drawn: true }), far = hit ? hit.t : 30;   // walk round: the mouse points at the drawn ground
    // slice 4: a small thing of the town's under the mouse (a tag, a sign, the glove) is what she aims at, not the snow behind it:
    // the tool sits at her hand, so aiming at the far snow would pass beside a near small thing
    let best = null, bt = far;
    for (const tg of extraTargets(hand())) { const v = tg.p.clone().sub(o), t = v.dot(d); if (t <= 0 || t >= bt + .05) continue; if (v.addScaledVector(d, -t).length() < tg.r * 1.6 + .008) { best = tg.p; bt = t; } }
    return best ? best.clone() : hit ? hit.p : o.addScaledVector(d, 30);
  }
  // the targets the mirror's spot may land on: the ring, the villagers standing near, the place markers near
  function targets(o) {
    const out = []; if (state.ring) out.push({ id: 'ring', p: state.ring.p, r: .1 });
    for (const id in people.all) { const q = people.all[id], m = q.mesh; if (!m.visible || !q.k || m.position.distanceTo(o) > 6) continue; out.push({ id: 'person:' + id, p: m.position.clone().add(new THREE.Vector3(0, q.k * .5, 0)), r: q.k * .5 }); }
    for (const id of ORDER) { const P = PLACES[id]; if (Math.hypot(P.x - o.x, P.z - o.z) > 6) continue; out.push({ id: 'marker:' + id, p: new THREE.Vector3(P.x, ground(P.x, P.z) + .02, P.z), r: .3 }); }
    return out;
  }
  // SQ: a villager in the torch's cone, in clear view, is a target of the torch too (the mirror's spot already counts them)
  const sqPeople = (o, d, maxT, now, hit) => { if (!SQ) return; for (const tg of targets(o)) { if (!tg.id.startsWith('person:')) continue;
    if (hit && hit.what === 'person' && tg.id === 'person:' + hit.id) { now[tg.id] = 'torch'; continue; }   // round 10: the beam landed on this very person (shade only: this branch runs where the beam is not in the sun): they are lit, whatever their cut-out's width
    const v = tg.p.clone().sub(o), t = v.dot(d); if (t <= 0 || t > maxT + tg.r + .03 || v.addScaledVector(d, -t).length() >= .02 + t * light.CONE + tg.r) continue;   // inside the cone and no farther than where the beam lands
    const near = tg.p.clone().sub(o).normalize(); if (light.clear(o, tg.p.clone().addScaledVector(near, -.07))) now[tg.id] = 'torch'; } };   // in clear view of the torch: their own cut-out does not hide them from it
  // ---- one update: only when something moved (the pointer, Ingrid, the sun), at most 30 times a second
  // slice 4: it also lists every target the light rests on NOW (state.litNow: id -> 'torch' | 'mirror'); the tick counts how long
  function update() {
    const o = hand(), A = aimPoint(), now = {}; state.aim = A; hide(); state.litNow = now; state.up = false;
    if (held === 'torch') {
      const T = light.torch(o, A, 3); state.hit = T.hit; state.src = null; state.targetHit = null;
      if (!T.hit) { if (R8) R8.torch(o, o.clone().addScaledVector(T.d, 1.2), null, .02 + 1.2 * light.CONE, true); else W.setBeam(rOut, o, o.clone().addScaledVector(T.d, 1.2), .5, .006);
        // nothing within its 30 m: a small thing in the cone still catches the light (a sign against the far snow)
        if (!light.sunOn(o)) { for (const tg of extraTargets(o)) if (tg.by !== 'mirror' && light.inTorch(o, T.d, 3, tg.p, tg.r)) now[tg.id] = 'torch'; sqPeople(o, T.d, 3, now); }
        return; }
      const dist = T.hit.t, inSun = light.sunOn(T.hit.p.clone().addScaledVector(T.hit.n, .02)), r = .02 + dist * light.CONE;   // a torch's cone, about 7 degrees each side
      patch.material.opacity = (inSun ? .06 : .6) * (R8 ? R8.patchK : 1); onSurface(patch, T.hit.p, T.hit.n, r);
      if (R8) R8.torch(o, T.hit.p, T.hit.n, r, inSun); else W.setBeam(rOut, o, T.hit.p, .45, .008);
      if (!inSun) { light.spots.torch = { p: T.hit.p.clone(), r }; if (!K.S.notes.torch) note('torch', 'n.torch'); if (aimed) K.evid?.('src');
        // the town's things in the torch's cone, no farther than where the beam lands and in clear view of it (light.inTorch)
        for (const tg of extraTargets(o)) if (tg.by !== 'mirror' && light.inTorch(o, T.d, dist, tg.p, tg.r)) now[tg.id] = 'torch'; sqPeople(o, T.d, dist, now, T.hit); }
      say(inSun ? 'r5.tool.torchSun' : 'r5.tool.torch');
      return;
    }
    // the small mirror
    const src = source(o); state.src = src;
    if (!src) { state.hit = null; state.targetHit = null; say('r5.tool.mirrorShade');
      if (!shadeSaid) { shadeSaid = true; if (aimed) { K.evid?.('dark'); toast(plain('try.mirror.shade'), 2800); } else gain('returns'); }
      else if (aimed && !K.S.ev?.dark) { K.evid?.('dark'); toast(plain('try.mirror.shade'), 2800); }
      return; }
    const toA = A.clone().sub(o).normalize(), n = src.clone().add(toA); if (n.lengthSq() < 1e-6) return; n.normalize();
    const d = src.clone().negate(), rr = light.bounce(d, n), hit = light.cast(o.clone().addScaledVector(rr, .02), rr, 6); state.hit = hit; state.up = rr.y > .3;   // flashing the light up (a window, a roof): her arm goes up
    W.setBeam(rIn, o.clone().addScaledVector(src, .8), o, .92, .011); R8?.ray(rIn);
    if (angles) W.setBeam(rNorm, o, o.clone().addScaledVector(n, .25), .9, .008);
    const box = $('#hAngBox'); if (box) box.innerHTML = angles ? K.angleArt(Math.acos(Math.min(1, src.dot(n))) * 180 / Math.PI) : '';
    if (!hit) { W.setBeam(rOut, o, o.clone().addScaledVector(rr, 1.6), .92, .011); R8?.ray(rOut); say('r5.tool.mirror'); state.targetHit = null; return; }
    const r = .035 + hit.t * .012; onSurface(spot, hit.p, hit.n, r); onSurface(glow, hit.p, hit.n, r * 2.2);
    W.setBeam(rOut, o, hit.p, .92, .011); R8?.ray(rOut); R8?.mirror(o, hit.p, hit.n, r); light.spots.hand = { p: hit.p.clone(), r }; if (aimed) K.evid?.('src');
    say('r5.tool.mirror');
    // a target in the light NOW: the ring, a villager, a marker, a thing of the town's. It counts only once the light has rested on it
    // for LIT_HOLD seconds (the tick), never for a spot sweeping past
    const all = targets(o).concat(extraTargets(o).filter(t => t.by !== 'torch'));
    for (const t of all) if ((hit.what === 'person' && t.id === 'person:' + hit.id) || hit.p.distanceTo(t.p) < t.r + r * .5) now[t.id] = 'mirror';
    state.targetHit = all.find(t => now[t.id])?.id || null;
  }
  // a rest: the light stayed on one target for LIT_HOLD seconds. "Was lit once" (K.S.x.litOnce, kept for the day) is apart from "is lit now"
  function rested(id, kind) {
    if (SQ) { for (const f of sqRest) f(id, kind); return; }   // SQ: nothing is counted, opened or saved by a rest
    const once = (K.S.x.litOnce ||= {}); if (once[id] == null) { once[id] = K.S.t; save(); }
    if (kind === 'mirror' && /^(ring|person:|marker:)/.test(id) && aimed && !K.holds('reflect')) {
      sfx('good'); K.S.x.hand = true; note('mirror', 'n.mirror'); K.tried?.('reflect'); const g = gain('reflect', true); K.log?.('hand'); save();
      toast(plain('r5.tool.hit') + (g === true ? ' ' + plain('saved') : ''), 3000, 'good'); ring.visible = false; state.ring = null;
    }
    for (const f of restFns) f(id, kind);
  }
  let sayK = '';
  function say(k) { if (k === sayK) return; sayK = k; const el = $('#dToolSay'); if (el) el.innerHTML = h(k); }
  // is the tool to be shown now? not while a card, a sheet or a scene owns the screen
  const free = () => held && $('#dock').hidden && $('#sheet').hidden && !walker.st.hold && !K.busy;
  // step 1: listeners (the light watcher) hear every update of her light; nothing here changes what she sees
  const updFns = [], told = () => { for (const f of updFns) f(); };
  let wasOn = false; light.ids?.add('ring');
  W.tick.push((dt, t) => {
    if (!held) { for (const k in acc) delete acc[k]; if (wasOn) { wasOn = false; told(); } return; }
    if (!free()) { if (spot.visible || patch.visible || rIn.visible || rOut.visible) hide(); state.litNow = {}; for (const k in acc) delete acc[k]; bar.hidden = true; lastP.set(1e9, 0, 0); if (wasOn) { wasOn = false; told(); } return; }
    if (bar.hidden) { drawBar(); dirty = true; }
    const P = walker.P; if (Math.abs(P.x - lastP.x) + Math.abs(P.z - lastP.z) > .02) { dirty = true; lastP.set(P.x, 0, P.z); if (held === 'mirror' && state.ring && state.ring.p.distanceTo(her()) > 1.6) placeRing(); }
    if (!lastS.equals(W.sunV)) { dirty = true; lastS.copy(W.sunV); }
    if (dirty && t - lastT > 1 / 30) { dirty = false; lastT = t; update(); wasOn = true; told(); }
    // how long the light has rested on each target: reset the moment it leaves
    for (const k in acc) if (!state.litNow[k]) delete acc[k];
    for (const k in state.litNow) { const a = acc[k] || (acc[k] = { s: 0, done: false }); a.s += Math.min(dt, .1); if (!a.done && a.s >= LIT_HOLD) { a.done = true; rested(k, state.litNow[k]); } }
  });
  // ---- input: keys 1-3 pick the bag's slots, Escape puts away; the pointer aims (hovering over the 3D view)
  addEventListener('pointermove', e => { if (!held || e.pointerType === 'touch') return; const c = W.renderer.domElement; if (e.target !== c) return; const b = c.getBoundingClientRect(); ndc = { x: (e.clientX - b.left) / b.width * 2 - 1, y: -(e.clientY - b.top) / b.height * 2 + 1 }; aimed = true; dirty = true; state.lastAim = performance.now(); });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === 'Escape' && held) { put(null); return; }
    const i = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code]; if (i === undefined) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'range') return;
    if (!$('#dock').hidden || !$('#sheet').hidden || K.busy || K.mode !== 'hub' || document.body.classList.contains('d-room-open')) return;   // slice 5: not inside a room
    const k = K.S.bag[i]; if (!k) return; e.preventDefault(); slot(k);
  });
  // a bag slot: the two tools go to her hand; the other things open their card as before
  function slot(k) { if (TOOLS.includes(k)) put(k); else K.thingCard(k); }
  // her picture while she stands with the small mirror: held, steered (the pointer moved in the last 0.7 s) or flashed up
  const pose = () => held === 'torch' ? 'torch' : held !== 'mirror' ? null : state.up && free() ? 'pose-mirror-up' : performance.now() - state.lastAim < 700 && free() ? 'pose-mirror-tilt' : 'pose-mirror-hold';
  return { put, slot, get held() { return held; }, state, pose, LIT_HOLD, update: () => { dirty = true; }, addTargets: f => { extraFns.push(f); }, onRest: f => { restFns.push(f); }, sqRest: f => { sqRest.push(f); }, sqAim: f => { sqAim = f; }, onUpdate: f => { updFns.push(f); }, newDay() { shadeSaid = false; put(null); } };
}
