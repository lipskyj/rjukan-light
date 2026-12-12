// Round 5, slice 4: the town answers her light. The idea met by deed: a lamp (or her torch) makes light; other things only send back the
// light that reaches them, each in its own way (idea "returns": sources against reflectors). Everything reads the one light rule
// (src/open/light.js) through the free tools (src/open/tools.js): a target counts only when the light has RESTED on it (tools.LIT_HOLD).
//  1. Grandfather by a bench in front of the red house on the square's north-west corner. His dark wool glove lies in the dark corner
//     under the bench; a small round reflector tag hangs on a kick-sled beside it. Torch off: the tag is as dull as everything else (it
//     never glows by itself). Torch on it: it flashes back brightly; the dark glove shows only faintly. The glove can be picked up when
//     it has been found (lit for LIT_HOLD) and is lit and within reach. Found before his request: D02. Returned: D04, once, kept in the
//     save (S.gf). Shining on it completes nothing. His request is an offer (D01, "later" is free); a hint only on request (D03), then
//     "show us" (a ring at the corner). Help is logged per deed: alone / hinted / shown (S.prof.help).
//  2. The square's road sign and cat's-eye post answer the torch the same way once the street lamp is off for the day (10:00 to 14:30).
//  3. A village cat that chases the small mirror's spot while a real spot exists, and sits when it is gone. No idea is saved from it.
// The bench is the library's Poly Haven "Painted Wooden Bench" (CC0, meshopt). The glove, the reflector tag and the cat are the owner's
// GPT cut-outs (assets-in/handoff-2026-11-24/generated R07_glove, R07_reflector, R06_cat_*), as WebP in public/img/open/props2/.
// The tag's bright state is the same picture brightened by the light rule, never a second painted picture.
import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { $, RM, toast } from '../ui.js';
import { sfx } from '../audio.js';
import { collide, ground, openness } from './places.js';
import { FACE } from './people.js';
import { SQ } from './sqframe.js';   // round 9 slice 1: in v3's square + world mode Grandfather says only what the picker gives (src/open/sqlife.js talk): no talk prompt and no glove card here
import { contact, contactOpacity } from './figure.js';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const lerp = (a, b, t) => a + (b - a) * t;
// the corner: in front of the red house north-west of the square (its front at z = -6.6), east of the woodpile. 1 unit = 10 m
const BENCH = { x: -5.25, z: -6.28, ry: 0 }, GLOVE = { x: -5.22, z: -6.31 }, GF = { x: -4.72, z: -6.02 }, SLED = { x: -4.98, z: -6.34, ry: -.5 };
const REACH = .45;                                       // how near she must stand to pick the glove up
const PIC = { glove: 'img/open/props2/glove.webp', tag: 'img/open/props2/reflector.webp' };
// the cat's pictures [file, width, height] (they face right): sitting (front, side), two walking frames, crouching, pouncing
const CAT = { sit: ['cat-sit-front', 269, 384], side: ['cat-sit-side', 333, 384], walk1: ['cat-walk-1', 384, 259], walk2: ['cat-walk-2', 384, 245], crouch: ['cat-crouch', 384, 159], pounce: ['cat-pounce', 384, 213] };

export function makeTown(K) {
  const { W, walker, light, people, h, plain } = K;
  const S = () => K.S, G = () => (K.S.gf ||= { asked: false, found: false, carried: false, returned: false, help: 'alone', ideaSaid: false, lampSaid: false });
  const help = () => (K.S.prof.help ||= {});
  const tex = draw => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; draw(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const picTex = url => { const t = new THREE.TextureLoader().load(asset(url)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  // ---------------------------------------------------------------- the bench (a library model), the dark corner, Grandfather
  const corner = new THREE.Group(); corner.position.set(BENCH.x, ground(BENCH.x, BENCH.z), BENCH.z); W.scene.add(corner);
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  gl.load(asset('models/lib/painted_wooden_bench.glb'), ({ scene: m }) => {            // 1.165 x 0.89 x 0.497 m, origin at its base
    m.scale.setScalar(.13); m.rotation.y = BENCH.ry; m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); corner.add(m);
  }, undefined, () => {});
  // the seat is a blocker for the light rule (a thin slab at seat height): light from above stops on it, light from the side goes under
  light.boxes.push({ oid: 'bench', x: BENCH.x, z: BENCH.z, hw: .072, hd: .028, s: Math.sin(BENCH.ry), c: Math.cos(BENCH.ry), y0: ground(BENCH.x, BENCH.z) + .05, y1: ground(BENCH.x, BENCH.z) + .062, tall: .062, id: 'bench' });
  // the covered corner's own shadow: under the seat and into the corner by the woodpile it is darker than the open snow
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 63); r.addColorStop(0, 'rgba(6,10,20,.92)'); r.addColorStop(.6, 'rgba(6,10,20,.78)'); r.addColorStop(1, 'rgba(6,10,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  shade.scale.set(.34, 1, .16); shade.position.set(-.03, .004, -.015); shade.renderOrder = 1; corner.add(shade);
  // Grandfather: a villager like the others (people.js), always on his bench corner in open mode
  people.put('grandfather', GF.x, GF.z); people.face('grandfather', 0);   // slice 5: he faces the square (+z): front, side or back by the camera

  // ---------------------------------------------------------------- the glove (dark wool) under the seat
  const gloveTex = picTex(PIC.glove);                                       // 384 x 267, a dark grey wool glove, lying flat
  const gloveM = new THREE.MeshBasicMaterial({ map: gloveTex, transparent: true, alphaTest: .2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, color: new THREE.Color().setScalar(.07) });
  const GLOVE_W = .07;   // slice 7: about 40 px across from where she lights it (was .045)
  const glove = new THREE.Mesh(new THREE.PlaneGeometry(GLOVE_W, GLOVE_W * 267 / 384).rotateX(-Math.PI / 2).rotateY(.5), gloveM); glove.renderOrder = 2;
  const gY = () => ground(GLOVE.x, GLOVE.z) + .006; glove.position.set(GLOVE.x, gY(), GLOVE.z); W.scene.add(glove);
  // slice 7: a small glint on the wool when her torch rests on it (a soft additive sprite, light, not a shape)
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,252,236,1)'); r.addColorStop(.2, 'rgba(255,240,200,.75)'); r.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }));
  glint.scale.setScalar(.035); glint.position.set(GLOVE.x + .012, gY() + .012, GLOVE.z - .004); glint.visible = false; glint.renderOrder = 9; W.scene.add(glint);
  // the "shown" help: a cyan ring round the corner, only after the children asked twice
  // round 6 B: a soft cyan light on the snow round the corner (was a flat ring)
  const showRing = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(120,220,255,.25)'); r.addColorStop(.55, 'rgba(0,174,239,.75)'); r.addColorStop(.72, 'rgba(0,174,239,.55)'); r.addColorStop(1, 'rgba(0,174,239,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }));
  showRing.position.set(GLOVE.x, gY() + .004, GLOVE.z); showRing.renderOrder = 5; showRing.visible = false; W.scene.add(showRing);

  // ---------------------------------------------------------------- the reflector tag on a kick-sled (the square's own sled, a copy)
  const tagHold = new THREE.Group(); W.scene.add(tagHold);
  // round 6 B: the sled is the owner's sled cut-out (src/open/props.js), not a copy of the square's code sled
  if (W.openProps?.sledAt) { W.openProps.sledAt(SLED.x, SLED.z, SLED.ry); tagHold.position.set(SLED.x + Math.sin(SLED.ry) * -.077, ground(SLED.x, SLED.z) + .097, SLED.z + Math.cos(SLED.ry) * -.077); }   // a 2 m kick-sled (the square's are drawn bigger), the tag on its handle bar
  else tagHold.position.set(BENCH.x + .085, ground(BENCH.x, BENCH.z) + .06, BENCH.z + .01);            // no sled in this world: on the bench's end
  const tagTex = picTex(PIC.tag);                                           // 384 x 234: the round red reflector (lower left) on its leather strap
  // lit by the scene like everything else; in her torch the same picture brightens (emissive from its own map), it never glows by itself
  const tagM = new THREE.MeshStandardMaterial({ map: tagTex, emissiveMap: tagTex, emissive: 0xffffff, emissiveIntensity: 0, transparent: true, alphaTest: .3, roughness: .6, side: THREE.DoubleSide });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(.04, .04 * 234 / 384).translate(.006, -.007, 0), tagM); tagHold.add(tag);   // the strap's end at the handle bar
  const DISC = new THREE.Vector3(-.0032, -.0099, 0);                        // the reflector disc in the tag's own plane
  const tagGlow = (() => { const t = tex(g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,230,1)'); r.addColorStop(.25, 'rgba(255,236,180,.7)'); r.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(.05); s.visible = false; s.renderOrder = 8; s.position.copy(DISC); tag.add(s); return s; })();

  // ---------------------------------------------------------------- the targets her light can rest on (tools.js asks every update)
  const V = new THREE.Vector3();
  const signP = () => W.signFace ? W.signFace.getWorldPosition(new THREE.Vector3()) : null;
  const eyesP = () => W.catEyes ? W.catEyes.localToWorld(new THREE.Vector3(0, .118, .03)) : null;
  ['bench', 'cat', 'town:tag', 'town:glove', 'town:sign', 'town:eyes'].forEach(id => light.ids?.add(id));   // step 1: for the start check (src/data/objects.json)
  K.tools.addTargets(o => {
    const out = [];
    if (o.distanceTo(V.set(BENCH.x, o.y, BENCH.z)) < 4) {
      tag.updateMatrixWorld(); out.push({ id: 'town:tag', p: tag.localToWorld(DISC.clone()), r: .012, by: 'any' });
      if (!G().carried && !G().returned) out.push({ id: 'town:glove', p: glove.position.clone().setY(gY() + .008), r: .026, by: 'any' });
    }
    const sp = signP(), ep = eyesP();
    if (sp && sp.distanceTo(o) < 4) out.push({ id: 'town:sign', p: sp, r: .05, by: 'torch' });
    if (ep && ep.distanceTo(o) < 4) out.push({ id: 'town:eyes', p: ep, r: .035, by: 'torch' });
    return out;
  });
  const litNow = id => K.tools.held === 'torch' && K.tools.state.litNow[id] === 'torch';

  // a rest of the light: the glove is found; the tag (or the sign, the cat's eyes) flashed back. Both seen = the idea, named in one line
    K.tools.onRest((id, kind) => {
    if (kind !== 'torch') return;
    if (id === 'town:glove' && !G().found) { G().found = true; K.save(); sfx('found'); toast(plain('r5.gf.found'), 2600, 'good'); }
    if (id === 'town:glove') G().sawDark = true;
    if (id === 'town:tag' || ((id === 'town:sign' || id === 'town:eyes') && !W.lampOn)) G().sawBright = true;
    K.evid?.('src');                                        // slice 7: a torch that does light things up (one of the two answers for "returns")
    // slice 7: the beam stopped on Grandfather while she aimed at the glove, and she moved until it reached the glove: "blocks" by deed
    if (id === 'town:glove' && G().blocked && !G().around) { G().around = true; K.tried?.('blocks'); const n = K.gain('blocks', true); K.log?.('glove'); K.save(); sayLine(plain('r5f.gf.around') + (n === true ? ' ' + plain('saved') : '')); return; }
    if (G().sawBright && G().sawDark && !G().ideaSaid) { G().ideaSaid = true; K.save(); sayLine(plain('r5.gf.idea')); }
  });
  const sayEl = document.createElement('div'); sayEl.className = 'd-say d-townline'; sayEl.hidden = true; sayEl.setAttribute('role', 'status'); $('#open').append(sayEl);
  function sayLine(t) { sayEl.innerHTML = `<p>${t}</p>`; sayEl.hidden = false; if (!RM) gsap.fromTo(sayEl, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: .35 }); clearTimeout(sayLine.t); sayLine.t = setTimeout(() => { sayEl.hidden = true; }, 7000); }

  // ---------------------------------------------------------------- the street lamp: on at dawn and dusk, off through the day
  // (the round-4 lamp switch at dawn still works before 10:00). While it is off, the sign and the cat's eyes are as dull as the tag
  const LAMP_OFF = [600, 870];
  let scene = false;                                       // the lamp switch scene owns the lamp
  function onTime(t) { if (!scene) W.setLamp(!(t >= LAMP_OFF[0] && t < LAMP_OFF[1])); }

  // ---------------------------------------------------------------- the near prompt: talk to Grandfather, pick up the glove
  const near = document.createElement('div'); near.className = 'd-near'; near.hidden = true; $('#open').append(near);
  let nearK = '';
  function prompt(k) {
    if (k === nearK) return; nearK = k; if (!k) { near.hidden = true; near.innerHTML = ''; return; }
    near.innerHTML = `<button type="button" class="btn primary" id="dNear" data-k="${k}"><span class="l">${h(k === 'talk' ? 'r5.gf.talk' : k === 'give' ? 'r5.gf.give' : 'r5.gf.pick')}</span><span class="c">${h('free')}</span></button>`;
    near.hidden = false; $('#dNear').onclick = () => act(k);
  }
  function act(k) { if (!k || K.busy || K.mode !== 'hub' || !$('#dock').hidden) return; sfx('click'); prompt(null); if (k === 'pick') pick(); else talk(); }
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && nearK && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); act(nearK); } });
  function pick() {
    const g = G(); if (g.carried || g.returned) return;
    g.carried = true; g.found = true; help().gloveFound = g.help; K.helpUp('glove', g.help); K.save(); sfx('found'); glove.visible = false; showRing.visible = false;
    toast(plain('r5.gf.picked'), 3000, 'good');
  }
  // ---------------------------------------------------------------- Grandfather's cards (D01-D05)
  const GFW = (mood = 'neutral') => ({ who: h('r5.gf.who'), av: FACE('grandfather', mood) });   // slice 5: his face with the line's mood
  const back = { l: h('back'), id: 'gf-back', f: () => K.hub() };
  function talk() {
    const g = G();
    if (g.returned) { if (!g.lampSaid) { g.lampSaid = true; K.save(); K.card(Object.assign(GFW('pleased'), { text: h('r5.gf.lamp'), btns: [{ l: h('x.later'), id: 'gf-later', cost: 0, f: () => K.hub() }] })); } else K.card(Object.assign(GFW('neutral'), { text: h('r5.gf.again'), btns: [back] })); return; }
    if (g.carried) {                                       // D02 when found before his request, then the return (D04)
      const give = { l: h('r5.gf.give'), id: 'gf-give', cost: 0, cls: 'go', f: giveBack };
      if (!g.asked) K.card(Object.assign(GFW('pleased'), { text: h('r5.gf.thanks'), btns: [give] })); else giveBack(); return;
    }
    if (!g.asked) { K.card(Object.assign(GFW('worried'), { text: h('r5.gf.ask'), btns: [{ l: h('r5.gf.yes'), id: 'gf-yes', cost: 0, cls: 'go', f: () => { g.asked = true; K.helpUp('glove', g.help); K.save(); K.hub(); } }, { l: h('x.later'), id: 'gf-later', cost: 0, f: () => K.hub() }] })); return; }
    // asked, not found: a hint only on request (D03), then "show us"; each level is logged and may finish the favour
    const btns = [];
    if (g.help === 'alone') btns.push({ l: h('r5.gf.hintBtn'), id: 'gf-hint', cost: 0, f: () => { g.help = 'hinted'; K.helpUp('glove', 'hinted'); K.S.prof.hints++; K.save(); K.card(Object.assign(GFW('curious'), { text: h('r5.gf.hint'), btns: [back] })); } });
    else if (g.help === 'hinted') btns.push({ l: h('r5.gf.showBtn'), id: 'gf-show', cost: 0, f: () => { g.help = 'shown'; K.helpUp('glove', 'shown'); K.save(); showRing.visible = true; K.card(Object.assign(GFW('curious'), { text: h('r5.gf.show'), btns: [back] })); } });
    K.card(Object.assign(GFW('worried'), { text: h(g.help === 'alone' ? 'r5.gf.still' : 'r5.gf.still2'), btns: btns.concat([back]) }));
  }
  function giveBack() {
    const g = G(); if (g.returned) { K.hub(); return; }
    g.returned = true; g.carried = false; g.returns = (g.returns || 0) + 1; K.helpUp('glove', g.help); K.save(); sfx('good');   // returns: a count, for the checks (must stay 1)
    K.card(Object.assign(GFW('pleased'), { text: h('r5.gf.done'), btns: [{ l: h('next'), id: 'gf-done', cls: 'go', f: () => K.hub() }] }));
  }

  // ---------------------------------------------------------------- the cat: chases the small mirror's spot, sits when it is gone
  // the owner's cat pictures (they face right): sitting when there is no spot, two walking frames toward it, crouch then pounce on it
  const catM = Object.fromEntries(Object.entries(CAT).map(([k, [f, w, hh]]) => { const m = new THREE.MeshBasicMaterial({ map: picTex(`img/open/props2/${f}.webp`), alphaTest: .4, side: THREE.DoubleSide }); m.userData = { w, h: hh }; return [k, m]; }));
  const cat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), catM.sit); cat.visible = false; W.scene.add(cat);
  const catBlob = contact(); catBlob.visible = false; W.scene.add(catBlob);              // round 6 B (design finding 30): a soft contact shadow
  const C = { on: false, mode: 'off', x: 0, z: 0, hop: 0, said: false, chased: 0, fx: 1, fz: 0, step: 0, pic: 'sit' };
  function catShow() { const P = walker.P, hd = walker.st.heading || 0, c = collide(P.x + Math.cos(hd) * .5, P.z - Math.sin(hd) * .5, .06); C.x = c.x; C.z = c.z; C.on = true; C.mode = 'sit'; cat.visible = true; }
  // the spot the cat may chase: the small mirror's real spot (the mirror in the sun or in the big mirrors' light), lying on the ground
  function catSpot() {
    if (K.tools.held !== 'mirror') return null; const s = light.patches ? light.patches().find(q => q.source === 'OBJ_HAND_MIRROR') : light.spots.hand, hit = K.tools.state.hit; if (!s || !hit) return null;   // step 1: the cat asks the light rule which patch is her small mirror's
    if (hit.n && hit.n.y < .55) return null;               // on a wall: the cat cannot reach it, it sits and looks
    const P = walker.P; return Math.hypot(s.p.x - P.x, s.p.z - P.z) < 1.4 ? s.p : null;   // slice 6 (F3): only a spot near her, so the cat plays where the camera can see it
  }
  W.tick.push((dt) => {
    // the street lamp may have been set by a scene; a cheap check keeps the sign and the cat's eyes honest
    const lampOff = !W.lampOn;
    // the tag: dull unless her torch rests on it now; the glove: faint under the torch, almost black otherwise
    const tagLit = litNow('town:tag'); tagM.emissiveIntensity = tagLit ? 1.5 : 0; tagGlow.visible = tagLit;
    tag.quaternion.copy(W.camera.quaternion);
    const gLit = litNow('town:glove'); gloveM.color.setScalar(gLit ? .75 : .07); glint.visible = gLit; if (gLit) glint.material.opacity = .55 + .35 * Math.sin(performance.now() / 160);
    // slice 7: aiming the torch at the glove while Grandfather stands in the way: the beam stops on him
    { const th = K.tools.state.hit, a = K.tools.state.aim; const hp = new THREE.Vector3(walker.P.x, ground(walker.P.x, walker.P.z) + .13, walker.P.z), dir = a ? a.clone().sub(hp).normalize() : null, gv = glove.position.clone().sub(hp), along = dir ? gv.dot(dir) : 0, off = dir ? gv.addScaledVector(dir, -along).length() : 9;   // the glove lies on the beam's way, beyond him
      if (K.tools.held === 'torch' && th && th.what === 'person' && th.id === 'grandfather' && dir && along > th.t && off < .12 && !G().carried && !G().returned) { if (!G().blocked) { G().blocked = true; K.save(); toast(plain('r5f.gf.blocked'), 2800); } } }
    // the sign and the cat's eyes while the lamp is off: bright only in her torch
    if (lampOff) {
      const sL = litNow('town:sign'), eL = litNow('town:eyes');
      if (W.signFace) { W.signFace.material.emissiveIntensity = sL ? .9 : 0; const rim = W.sign?.children[2]; if (rim) rim.material.emissiveIntensity = sL ? .6 : 0; }
      if (W.catEyeMat) { W.catEyeMat.emissiveIntensity = eL ? 1.6 : 0; W.catEyeMat.color.setScalar(eL ? 1 : .025); for (const g of W.catEyeGlow || []) g.visible = eL; }
    }
    // the near prompt
    let k = null;
    if (K.mode === 'hub' && !K.busy && $('#dock').hidden && $('#sheet').hidden && !walker.st.hold) {
      const P = walker.P, g = G(), dG = Math.hypot(P.x - GF.x, P.z - GF.z), dL = Math.hypot(P.x - GLOVE.x, P.z - GLOVE.z);
      if (!g.carried && !g.returned && g.found && dL < REACH && litNow('town:glove')) k = 'pick';
      else if (dG < .8 && !SQ) k = g.carried ? 'give' : 'talk';   // round 6 B (design finding 23): from two steps away (was .55: nothing at one step)
    }
    prompt(k);
    K.people?.alt('grandfather', k === 'give' ? 'img/open/people2/grandfather-hand.webp' : null);   // slice 6: he holds out his hand for the glove (R24)
    // the cat
    if (!C.on) { if (K.tools.held === 'mirror' && !walker.st.hold && $('#dock').hidden) catShow(); else return; }
    const P = walker.P, dHer = Math.hypot(P.x - C.x, P.z - C.z);
    if (dHer > 10) { C.on = false; C.mode = 'off'; cat.visible = false; catBlob.visible = false; walker.st.zoom = 1; light.events?.creature('cat', 'off'); return; }   // she went far away: the cat stays home, it comes again with the mirror
    const sp = catSpot(); let tx = null, tz = null, sp2 = 0;
    if (sp) { tx = sp.x; tz = sp.z; sp2 = .9; C.mode = 'chase'; if (!C.said) { C.said = true; toast(plain('r5.cat.chase'), 2200); } }
    else { C.mode = 'sit'; if (dHer > 2.5) { tx = P.x; tz = P.z; sp2 = .6; } }
    const f = openness(C.x, C.z), k2 = .05;   /* walk round: true size (a cat with its tail up, 50 cm; was 85 cm and 4.4 times that in the valley) */   // slice 6 (F3): a little bigger (it read as about 20 px at 1366x768)   // a little big for a cat (as the people are), so it reads beside her
    let moving = false;
    if (tx != null) { const dx = tx - C.x, dz = tz - C.z, L = Math.hypot(dx, dz), stop = C.mode === 'chase' ? .2 : .8;   /* walk round: 2 m from the spot it chases (at true size it sat in the beam and stopped the light: was .41 in the valley) */   // chasing: it stops just beside the spot and pounces (on it, the spot's glow would hide it)
      let arrived = L <= stop * (C.hop > 0 ? 1.8 : 1);
      if (!arrived) { const st = Math.min(L - stop, sp2 * dt), c = collide(C.x + dx / L * st, C.z + dz / L * st, .04), mv = Math.hypot(c.x - C.x, c.z - C.z);
        if (mv < st * .3 && C.mode === 'chase') arrived = true;                  // something in the way: it crouches where it is, as close as it gets
        else { C.x = c.x; C.z = c.z; moving = true; C.fx = dx; C.fz = dz; C.step += mv / k2; C.hop = 0; } }
      if (arrived && C.mode === 'chase') { C.hop += dt; C.chased += dt; } }
    if (C.mode !== 'chase') C.hop = 0;
    // slice 6 (F3): while the cat plays at her spot, the camera eases in to frame it (a crouching cat is small at 10 m); back out after
    { const want = C.mode === 'chase' && C.hop > 0 && f < .2 ? .5 : 1, z0 = walker.st.zoom ?? 1; walker.st.zoom = z0 + (want - z0) * Math.min(1, dt * (RM ? 99 : 2.5)); }
    const camR = new THREE.Vector3().setFromMatrixColumn(W.camera.matrixWorld, 0), side = camR.x * C.fx + camR.z * C.fz < 0 ? -1 : 1;   // the run picture faces right: mirrored when she runs to the screen's left
    // which picture: walking (two frames by the distance walked), at the spot crouch 0.5 s then pounce and crouch in turn, else sitting
    C.pic = moving ? (RM || Math.floor(C.step * 2.2) % 2 ? 'walk1' : 'walk2') : C.mode === 'chase' ? (RM ? 'side' : C.hop < .5 ? 'crouch' : Math.floor((C.hop - .5) / .5) % 3 === 2 ? 'pounce' : 'side') : 'sit';   // slice 6 (F3): at the spot it crouches, then sits up beside it watching (side view, reads at 1366x768) and pounces in turn
    const m = catM[C.pic], u = m.userData, px = k2 / 300, flip = C.pic === 'sit' ? 1 : side;     // 300 px of picture = the cat's walking height
    if (cat.material !== m) cat.material = m;
    cat.scale.set(u.w * px * flip, u.h * px, 1);
    cat.position.set(C.x, ground(C.x, C.z) + (C.pic === 'pounce' ? k2 * .35 : 0), C.z);
    cat.rotation.y = Math.atan2(W.camera.position.x - C.x, W.camera.position.z - C.z);
    light.events?.creature('cat', C.mode);   // step 1: the cat's state on the bus (sit, chase...), only when it changes
    catBlob.visible = cat.visible; catBlob.position.set(C.x, ground(C.x, C.z) + (Math.hypot(C.x, C.z) < 8.2 ? .032 : .01), C.z); catBlob.rotation.y = cat.rotation.y; catBlob.scale.set(Math.abs(cat.scale.x) * .95, 1, k2 * .45 * (C.pic === 'pounce' ? .7 : 1)); catBlob.material.opacity = contactOpacity(W.day01) * (C.pic === 'pounce' ? .6 : 1);
  });

  return {
    onTime, set lampScene(v) { scene = v; }, act, talk, pick,
    get gf() { return G(); }, get cat() { const b = new THREE.Box3().setFromObject(cat), t = W.toScreen(new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2)), u = W.toScreen(new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2)); return { on: C.on, mode: C.mode, pic: C.pic, x: C.x, z: C.z, chased: C.chased, px: cat.visible ? Math.round(Math.abs(u.y - t.y)) : 0 }; },
    get glove() { return { x: GLOVE.x, y: gY(), z: GLOVE.z, visible: glove.visible, lit: litNow('town:glove') }; }, GF, BENCH,
    get tag() { tag.updateMatrixWorld(); return { p: tag.localToWorld(DISC.clone()).toArray(), lit: litNow('town:tag'), color: tagM.emissiveIntensity }; },   // color: the brightening, 0 = only the scene's own light
    get prompt() { return nearK; },
    newDay() { C.on = false; C.said = false; cat.visible = false; catBlob.visible = false; glove.visible = !G().carried && !G().returned; },
    restore() { glove.visible = !G().carried && !G().returned; showRing.visible = G().help === 'shown' && glove.visible; },
  };
}
