// Round 5, slice 6 (docs/open-world-plan.md "Round 5, slice 6", item D): exploring pays. Finds she meets by wandering, each answered
// by the world (the light rule, src/open/light.js), each named in one line only after she has seen it; no card, no quiz.
//  1. Her own shadow: wherever direct light really reaches her (light.reading: the sun, or the big mirror's light in the square) a
//     shadow of her own picture lies on the snow, on the side away from that light; in the shade there is none. The first step from
//     shade into the sun brings a soft notice she may open.
//  2. The cart: the delivery hand cart (props2/cart-*) crosses the square on a routine she can see coming (out from the west lane,
//     a stop in the middle, on to the east). It stands in the rule as a blocker (light.extra): in the big mirror's light its shadow
//     lies on the patch along the beam, and a point behind it reads 'shade'. She may wait, or ask for it to be moved on.
//  3. Two benches at viewpoints (the square's edge, the ridge path): "sit and watch for an hour" (60 minutes, shown before the tap)
//     plays the hour as a time-lapse of the mountain's shadow edge; she may mark first where the edge will be. Marked first, "the sun
//     moves" is seen by her own eyes (slice 7: held only at the big mirror).
import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { H, rayTerrain } from '../world.js';
import { $, RM, toast } from '../ui.js';
import { sfx } from '../audio.js';
import { ground, openness, PLACES } from './places.js';
import { contact, contactOpacity } from './figure.js';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const lerp = (a, b, t) => a + (b - a) * t;
// the cart's route across the square (units; the square's middle is 0, .4): from the west lane to the east lane, a stop in the middle
const CART = { z: .9, x0: -5.2, x1: 5.2, stop: .3, speed: .32, wait: 9, stopFor: 9, len: .26, high: .225 };   // slice 7: the carter pushes it (R32): a grown-up's height, so the pair reads at about 80 px or more crossing the patch
// the benches: a look at the shadow edge from the square's west edge (up the north wall) and from the ridge path (across the valley)
export const BENCHES = { sq: { x: -2.05, z: 1.75, ry: .5, view: 'peaks' }, ridge: { x: -27, z: 84, ry: 2.6, view: 'side' } };

export function makeFinds(K) {
  const { W, walker, light, h, plain } = K, S = () => K.S, F = () => (K.S.finds ||= { shadow: false, shadowOpen: false, cart: false, cartSeen: false, bench: {} });
  const V = new THREE.Vector3(), tex = f => { const t = new THREE.TextureLoader().load(asset(f)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  // ---------------------------------------------------------------- 1. her shadow (read every quarter second from the light rule)
  let shT = 0, wasSun = null;
  const herPt = () => V.set(walker.P.x, H(walker.P.x, walker.P.z) + .12, walker.P.z).clone();
  function shadowDir() {
    const p = herPt(), r = light.reading(p);
    if (r === 'sun') { const s = W.sunV; const L = Math.hypot(s.x, s.z) || 1; return { kind: 'sun', x: -s.x / L, z: -s.z / L, len: Math.min(3.2, L / Math.max(.05, s.y)) }; }
    if (r === 'mirror') { const M = K.M2, d = p.clone().sub(M.pos).normalize(), L = Math.hypot(d.x, d.z) || 1; return { kind: 'mirror', x: d.x / L, z: d.z / L, len: Math.min(3.2, L / Math.max(.05, -d.y)) }; }
    return null;
  }
  // the notice: the first step from the shade into direct light, a soft line she may open (one line naming the idea, nothing saved)
  const note = document.createElement('div'); note.className = 'd-find'; note.id = 'dFind'; note.hidden = true; note.setAttribute('role', 'status'); $('#open').append(note);
  let noteT = 0;
  function notice(key, ideaKey, id) {
    note.innerHTML = `<p>${h(key)}</p><button type="button" class="btn" id="dFindOpen" data-find="${id}"><span class="l">${h('r5.find.open')}</span><span class="c">${h('free')}</span></button>`;
    note.hidden = false; note.dataset.find = id; if (!RM) gsap.fromTo(note, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .35 });
    $('#dFindOpen').onclick = () => { sfx('click'); note.innerHTML = `<p class="idea">${h(ideaKey)}</p>`; if (id === 'shadow') F().shadowOpen = true; if (id === 'cart') F().cartOpen = true; K.save(); clearTimeout(noteT); noteT = setTimeout(hideNote, 9000); };
    clearTimeout(noteT); noteT = setTimeout(hideNote, 14000);
  }
  function hideNote() { if (RM) { note.hidden = true; return; } gsap.to(note, { autoAlpha: 0, duration: .3, onComplete: () => { note.hidden = true; } }); }

  // ---------------------------------------------------------------- 2. the cart
  // slice 7: the carter and his cart (the owner's GPT cut-outs R32_carter_cart_*), the picture chosen by the way he walks against the camera
  const views = { side: tex('img/open/props2/carter-cart-side.webp'), front: tex('img/open/props2/carter-cart-front.webp'), back: tex('img/open/props2/carter-cart-back.webp') }; views.angled = views.side;
  const ASP = { side: 622 / 560, front: 595 / 560, back: 542 / 560, angled: 622 / 560 };
  const cartM = new THREE.MeshStandardMaterial({ map: views.side, alphaTest: .45, roughness: .85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: views.side, emissiveIntensity: .25 });
  const cart = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), cartM); cart.castShadow = true; W.scene.add(cart);
  const cartBlob = contact(); W.scene.add(cartBlob);                                       // round 6 Y: the soft contact shadow every figure has (figure.js)
  // its shadow in the big mirror's light: the same picture, dark, laid on the snow along the beam (only where the beam's patch is)
  // round 6, fix round Y (design finding 30): a soft shadow like the people's, not a hard black cut-out: the picture's outline blurred
  // into a dark navy shade (made once the side picture has loaded), lighter, its far end fading out
  const shM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, visible: false });
  (function softShadow() { const im = views.side.image; if (!im || !im.width) { setTimeout(softShadow, 300); return; }
    const c = document.createElement('canvas'); c.width = 160; c.height = 144; const g = c.getContext('2d');
    g.filter = 'blur(5px)'; g.drawImage(im, 8, 6, 144, 138); g.filter = 'none';
    g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(8,16,32)'; g.fillRect(0, 0, 160, 144);
    // the far end (the picture's top: the shadow runs away from the light) fades: a long shadow softens with distance
    g.globalCompositeOperation = 'destination-in'; const fd = g.createLinearGradient(0, 0, 0, 144); fd.addColorStop(0, 'rgba(0,0,0,.25)'); fd.addColorStop(.7, 'rgba(0,0,0,.85)'); fd.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = fd; g.fillRect(0, 0, 160, 144);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; shM.map = t; shM.visible = true; shM.needsUpdate = true; })();
  const shGeo = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0).rotateX(-Math.PI / 2), cartShs = W.mirrors.map(() => { const m = new THREE.Mesh(shGeo, shM); m.renderOrder = 6; m.visible = false; W.scene.add(m); return m; });   // one shadow per big mirror whose light it stands in
  const C = { x: CART.x0, dir: 1, phase: 'wait', t: 0, skip: false, cuts: 0 };
  const block = { x: C.x, z: CART.z, r: .055, y0: 0, y1: .09, id: 'cart' }; light.extra.push(block); light.ids?.add('cart');   // step 1: the cart is a row in src/data/objects.json (OBJ_CART: opaque, mobile)
  function cartView() {
    const cp = W.camera.position, tx = cp.x - C.x, tz = cp.z - CART.z, L = Math.hypot(tx, tz) || 1, c = (C.dir * tx) / L;   // facing +x or -x
    const v = c > .8 ? 'front' : c < -.8 ? 'back' : Math.abs(c) > .4 ? 'angled' : 'side';
    if (cartM.map !== views[v]) { cartM.map = cartM.emissiveMap = views[v]; cartM.needsUpdate = true; }
    // the side and the angled pictures face the screen's right as drawn
    const right = new THREE.Vector3().setFromMatrixColumn(W.camera.matrixWorld, 0), flip = (right.x * C.dir) >= 0 ? 1 : -1;
    return { v, flip: v === 'front' || v === 'back' ? 1 : flip };
  }
  const cartSize = () => 1.04;   // walk round: true size everywhere
  // the patch: is the cart standing in the big mirror's light now? (the same test the light meter makes: inside the mirror's spot)
  const inLight = M => !!(M && M.on && M.hit && Math.hypot(C.x - M.hit.x, CART.z - M.hit.z) < 1.5);
  function inPatch() { return W.mirrors.some(inLight); }
  // a point just behind the cart on the beam (for the checks and for the line): what the light meter says there
  function behind() { const M = K.M2; if (!M?.hit) return null; const d = new THREE.Vector3(C.x, ground(C.x, CART.z) + .04, CART.z).sub(M.pos).normalize(), Lh = Math.hypot(d.x, d.z) || 1, p = new THREE.Vector3(C.x + d.x / Lh * .14, 0, CART.z + d.z / Lh * .14); p.y = ground(p.x, p.z) + .02; return p; }   // 1.4 m past the cart's middle on the ground, away from the mirror
  function cartTick(dt) {
    C.t += dt;
    if (C.phase === 'wait') { if (C.t > CART.wait) { C.phase = 'roll'; C.t = 0; } }
    else if (C.phase === 'roll') {
      const was = C.x; C.x += C.dir * CART.speed * dt;
      if (!C.stopped && (was - CART.stop) * (C.x - CART.stop) <= 0) { if (C.skip) C.skip = false; else { C.x = CART.stop; C.phase = 'stop'; C.t = 0; C.stopped = true; } }
      if ((C.dir > 0 && C.x >= CART.x1) || (C.dir < 0 && C.x <= CART.x0)) { C.x = C.dir > 0 ? CART.x1 : CART.x0; C.dir *= -1; C.phase = 'wait'; C.t = 0; C.stopped = false; }
    } else if (C.phase === 'stop') { if (C.t > CART.stopFor) { C.phase = 'roll'; C.t = 0; } }
    const k = cartSize(), y = ground(C.x, CART.z), { v, flip } = cartView(), w = CART.high * k * ASP[v];
    cart.position.set(C.x, y, CART.z); cart.scale.set(w * flip, CART.high * k, 1); cart.rotation.y = Math.atan2(W.camera.position.x - C.x, W.camera.position.z - CART.z);
    cartBlob.position.set(C.x, y + (Math.hypot(C.x, CART.z) < 8.2 ? .032 : .012), CART.z); cartBlob.scale.set(Math.abs(w) * .9, 1, CART.high * k * .5); cartBlob.rotation.y = cart.rotation.y; cartBlob.material.opacity = contactOpacity(W.day01) * .85;
    cartM.emissiveIntensity = .25 + .4 * (1 - (W.day01 ?? 1));
    Object.assign(block, { x: C.x, z: CART.z, y0: y, y1: y + CART.high * k * .9, r: CART.len * k * .4 });
    // the shadow on the patch: along the beam's direction on the ground, as long as the beam is low (height / tan(elevation))
    const on = inPatch();
    W.mirrors.forEach((M, i) => { const sh = cartShs[i], lit = inLight(M); sh.visible = lit; if (!lit) return; const d = new THREE.Vector3(C.x, y, CART.z).sub(M.pos).normalize(), Lh = Math.hypot(d.x, d.z) || 1, len = Math.min(4, Lh / Math.max(.08, -d.y)) * CART.high * k;
      sh.position.set(C.x, y + .012, CART.z); sh.rotation.set(0, Math.atan2(-d.x, -d.z), 0); sh.scale.set(CART.len * k * 1.05, 1, len); });
    if (on) {
      if (!C.inP) { C.inP = true; C.cuts++; } } else C.inP = false;
    light.events?.cart(on, W.mirrors.findIndex(inLight));   // step 1: EVT_BEAM_BLOCKED / EVT_BEAM_CLEAR, only when it changes
    // the first time she sees it cut the patch (near enough to see it): a notice she may open
    if (on && !F().cart && Math.hypot(walker.P.x - C.x, walker.P.z - CART.z) < 6) { F().cart = true; K.save(); notice('r5.find.cart', 'r5.find.cart.idea', 'cart'); }
  }
  // asking for it to be moved on: near the cart while it stands, a button (free); the cart rolls on at once
  const ask = document.createElement('div'); ask.className = 'd-near d-near-cart'; ask.hidden = true; $('#open').append(ask);
  let askOn = false;
  function askTick() {
    const want = C.phase === 'stop' && K.mode === 'hub' && !K.busy && $('#dock').hidden && $('#sheet').hidden && !walker.st.hold && Math.hypot(walker.P.x - C.x, walker.P.z - CART.z) < 1.4;
    if (want === askOn) return; askOn = want; ask.hidden = !want;
    if (want) { ask.innerHTML = `<button type="button" class="btn primary" id="dCartAsk"><span class="l">${h('r5.find.cartAsk')}</span><span class="c">${h('free')}</span></button>`; $('#dCartAsk').onclick = () => { sfx('click'); C.phase = 'roll'; C.t = 0; toast(plain('r5.find.cartOn'), 2200); askOn = false; ask.hidden = true; }; }
  }

  // ---------------------------------------------------------------- 3. the benches at the viewpoints
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  for (const id in BENCHES) { const b = BENCHES[id]; b.y = ground(b.x, b.z); gl.load(asset('models/lib/painted_wooden_bench.glb'), ({ scene: m }) => { m.scale.setScalar(.1);   /* walk round: the model's own metres (was 1.1 times, and 5 times out in the valley) */ m.position.set(b.x, b.y, b.z); m.rotation.y = b.ry; m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); W.scene.add(m); b.mesh = m; }, undefined, () => {}); }
  // sitting: her seated picture (R25, with its own bench) takes the bench's place while she watches
  let sitting = null;
  function sitDown(id) { const b = BENCHES[id]; sitting = id; walker.teleport(b.x, b.z); walker.st.heading = walker.st.yaw = b.ry + Math.PI; if (b.mesh) b.mesh.visible = false; }
  function standUp() { if (!sitting) return; const b = BENCHES[sitting]; if (b.mesh) b.mesh.visible = true; sitting = null; }
  const sit = document.createElement('div'); sit.className = 'd-near d-near-bench'; sit.hidden = true; $('#open').append(sit);
  let sitAt = null, mark = null, marking = false;
  const flag = new THREE.Group(); { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.6, 6).translate(0, .8, 0), new THREE.MeshBasicMaterial({ color: 0x17365e })), cloth = new THREE.Mesh(new THREE.PlaneGeometry(.9, .55).translate(.45, 1.3, 0), new THREE.MeshBasicMaterial({ color: 0x00aeef, side: THREE.DoubleSide })); flag.add(pole, cloth); } flag.visible = false; W.scene.add(flag);
  function benchTick() {
    let at = null; if (K.mode === 'hub' && !K.busy && $('#dock').hidden && $('#sheet').hidden && !walker.st.hold) for (const id in BENCHES) { const b = BENCHES[id]; if (Math.hypot(walker.P.x - b.x, walker.P.z - b.z) < .7 * lerp(1, 4.4, openness(b.x, b.z))) at = id; }
    if (at === sitAt) return; sitAt = at; sit.hidden = !at;
    if (at) { sit.innerHTML = `<button type="button" class="btn primary" id="dSit" data-bench="${at}"><span class="l">${h('r5.bench2.sit')}</span><span class="c">${S().won ? h('free') : h('min', { n: 60 })}</span></button>`; $('#dSit').onclick = () => { sfx('click'); seat(at); }; }
  }
  function seat(id) {
    const b = BENCHES[id]; sit.hidden = true; sitAt = null; sitDown(id); K.view(b.view);
    if (S().won) { K.card({ text: h('r5.bench2.won'), btns: [{ l: h('next'), cls: 'go', f: K.hub }] }); return; }
    K.card({ text: h('r5.bench2.ask'), btns: [{ l: h('r5.bench2.mark'), id: 'bench-mark', cls: 'go', cost: 0, f: () => startMark(id) }, { l: h('r5.bench2.watch'), id: 'bench-watch', cost: 60, f: () => watch(id, false) }, { l: h('back'), id: 'bench-back', f: K.hub }] });
  }
  // marking: the next click on the valley puts a flag where she thinks the shadow edge will be in an hour (the world's own ray to the ground)
  function startMark(id) {
    K.closeCard(); marking = id; mark = null; flag.visible = false; toast(plain('r5.bench2.markHow'), 4000);
  }
  W.renderer.domElement.addEventListener('pointerup', e => {
    if (!marking) return; const r = W.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), W.camera);
    const hit = rayTerrain(ray.ray.origin, ray.ray.direction, 900, .5); if (!hit) return;
    const id = marking; marking = false; mark = hit.clone(); flag.position.copy(mark); flag.scale.setScalar(Math.max(1, W.camera.position.distanceTo(mark) / 40)); flag.visible = true; sfx('found');
    K.card({ text: h('r5.bench2.marked'), btns: [{ l: h('r5.bench2.watch'), id: 'bench-watch', cost: 60, cls: 'go', f: () => watch(id, true) }, { l: h('back'), id: 'bench-back', f: () => { flag.visible = false; mark = null; K.hub(); } }] });
  });
  function watch(id, marked) {
    const before = mark ? light.sunOn(mark.clone().setY(mark.y + .12)) : null;
    K.closeCard(); K.spend(60, () => {
      const f = F(); f.bench[id] = (f.bench[id] || 0) + 1;
      let line = 'r5.bench2.res', v = {};
      if (marked && mark) { const now = light.sunOn(mark.clone().setY(mark.y + .12)); line = now === before ? 'r5.bench2.res.same' : now ? 'r5.bench2.res.lit' : 'r5.bench2.res.shade'; }
      const n = marked ? K.gain('moves', 'saw') : false;   // slice 7: "the sun moves" is held only at the big mirror; a mark here makes it seen by her own eyes
      K.card({ text: h(line, v), extra: marked && n ? `<p class="d-info seen">${h('r5.seenToast')}</p>` : `<p class="d-info">${h('r5.bench2.next')}</p>`, btns: [{ l: h('next'), id: 'bench-done', cls: 'go', f: () => { flag.visible = false; mark = null; K.hub(); } }] });
    }, { dur: RM ? 0 : 6 });
  }

  // ---------------------------------------------------------------- the frame
  W.tick.push((dt, t) => {
    cartTick(Math.min(dt, .1)); askTick(); benchTick(); if (sitting && K.mode === 'hub' && !walker.st.hold && !marking) standUp();
    if (t - shT > .25) {
      shT = t; const d = S().started ? shadowDir() : null; walker.shadowDir = d;
      const sun = !!d; if (wasSun === false && sun && !F().shadow && K.mode === 'hub') { F().shadow = true; K.save(); notice('r5.find.shadow', 'r5.find.shadow.idea', 'shadow'); } wasSun = sun;
    }
  });
  return {
    get cart() { return { x: C.x, z: CART.z, phase: C.phase, dir: C.dir, inPatch: inPatch(), cuts: C.cuts, shadow: cartShs.some(m => m.visible), behind: behind()?.toArray() || null, behindRead: (() => { const p = behind(); return p ? light.reading(p) : null; })() }; },
    cartDev(o) { Object.assign(C, o); }, get sitting() { return sitting; }, get sitPose() { return sitting ? 'sit-back' : null; }, get shadow() { return walker.shadowDir; }, get finds() { return F(); }, get mark() { return mark?.toArray() || null; }, get marking() { return marking; }, BENCHES,
  };
}
