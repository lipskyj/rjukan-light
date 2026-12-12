// Round 5, slice 5: two light jobs indoors (docs/open-world-plan.md, "Round 5, slice 5"; proposal S02 "The portable mirror and the café").
// Round 5, slice 7 ("the rooms", docs/open-world-plan.md): both rooms recomposed after the second learning audit
// (docs/learning-audit-round2_2026-11-24.md, problems 3 and 4).
// 1. The workshop (the white house on the square's east edge): the engineer cannot see the wires at the back of an old radio. The brass
//    lamp is fixed to the bench, and a wide board stands between the lamp and the radio's open back: the lamp's direct light stops on the
//    board (a patch there, the radio in its shadow). Ingrid's small mirror stands low at the front of the bench, off to the side, so the
//    only way is a V: lamp -> mirror -> the radio's back, around the board. She TURNS the mirror (its place is fixed).
// 2. The café (the café front on the square's north side): a different problem. The owner's mirror is screwed to its stand at one fixed
//    angle; what she chooses is WHERE it stands along the counter (six marked places), so the display lamp's light reaches the menu board
//    past the folding screen. Before the lamp goes on she marks on the wall where the light will land; then the lamp shows the real ray.
//    The workshop's answer (an angle) does not help here.
// Both read ONE light rule (light.js makeRoomLight: one ray lamp -> mirror, one bounce, the first thing hit, a finite patch); success is read
// only from that rule's answer, never from a picture. The drawn path is that answer: gold for the lamp's light coming in, cyan for the
// light the mirror sends on. Help: no hint until she has tried once, one more try between hint steps, the steps point at what to look at,
// and "show me" plays the solution and then puts everything back, so the job completes only by her own hand.
// Inside, the valley's clock and its rendering stop (nothing runs while she handles the mirror). Entering and leaving cost no minutes.
import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { $, RM, toast } from '../ui.js';
import { sfx } from '../audio.js';
import { makeRoomLight } from './light.js';
import { LIT_HOLD } from './tools.js';
import { FACE } from './people.js';
import { collide } from './places.js';
import { makeModel } from './model.js';
import { hubMode } from '../hub/flag.js';
import { V3W } from './v3flag.js';   // v3 behind the doors: the café door opens v3's restaurant (v3frame.js), the workshop stays shut   // square hub: the café door opens the dining room (src/hub/cafe.js) instead
import './rooms.css';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const D2R = Math.PI / 180, clamp = THREE.MathUtils.clamp, V = (...a) => new THREE.Vector3(...a);
const TILT = [-35, 80], DRAG = .25;                       // tilt limits (degrees); degrees per pixel of drag
const GOLD = 0xffb000, CYAN = 0x00aeef;                   // the lamp's light coming in; the light the mirror sends on
// the mirror's normal from its two angles: yaw about the vertical (0 = facing the camera), tilt up from the horizontal
export const normalOf = (yaw, tilt) => V(Math.sin(yaw * D2R) * Math.cos(tilt * D2R), Math.sin(tilt * D2R), Math.cos(yaw * D2R) * Math.cos(tilt * D2R));
const anglesOf = n => ({ yaw: Math.atan2(n.x, n.z) / D2R, tilt: Math.asin(clamp(n.y, -1, 1)) / D2R });
// a box for the rule, turned by deg about the vertical (as three's rotation.y: its local +z face then faces (sin, 0, cos))
const box = (id, x, y0, y1, z, hw, hd, deg = 0) => ({ id, x, z, hw, hd, y0, y1, s: Math.sin(deg * D2R), c: Math.cos(deg * D2R), deg });
const faceOf = b => V(b.s, 0, b.c);                        // the box's local +z face (the target's side that must be lit)
const faceMid = b => V(b.x, (b.y0 + b.y1) / 2, b.z).addScaledVector(faceOf(b), b.hd);

// ---- the two sets, in metres (y up, the bench / counter top at y = 0, the camera looking along -z). Matched to the photos by eye
// against an outline overlay (tools/r5d-probe.mjs keeps a screenshot of each); the workshop's layout was searched so that on the screen the
// two legs of the V pass beside the board, never across it (scratch search, slice 7)
const SETS = {
  ws: {
    mode: 'turn', photo: 'img/open/rooms/workshop.webp', who: 'engineer', door: { x: 8.2, z: -4.7 }, outside: { x: 8.05, z: -4.15, face: -Math.PI / 2 },
    cam: { p: [0, .14, .42], look: [0, .14, -1], fov: 70.5 },
    lamp: { p: [-.59, .37, -.5], d: [.79, -.52, .32], cone: 44 * D2R, glow: .05 },
    mirror: { p: [-.06, .06, 0], size: .036, yaw: 0, tilt: 0, clip: true },          // her hand mirror, its handle in a bench hole at the front
    target: box('target', .55, 0, .155, -.55, .1, .04, -40),                             // the radio, its open back toward the front left
    blocker: box('board', -.15, 0, .42, -.65, .23, .015, -60),                           // the wide board, its face toward the lamp and the camera
    boxes: [box('bench', 0, -.9, 0, -.375, 1.15, .375), box('wall', 0, -1, 2.2, -1.2, 3, .05)],
    occluder: [0, -.45, -.375, 2.3, .9, .75],                                            // the photo's bench hides what stands behind it (x, y, z, w, h, d)
    catchers: [{ p: [-.075, .001, -.375], r: [-Math.PI / 2, 0, 0], s: [2.15, .75], o: .5 }, { p: [0, .5, -1.149], r: [0, 0, 0], s: [4, 3], o: .3 }],
    models: [
      { pic: 'board-front', p: [-.15, 0, -.65], ry: -60 * D2R, w: .46, h: .42 },         // R21, a real turned plane (its shadow is true)
      { pic: 'radio-angled', p: [.55, 0, -.55], face: true, w: .24, h: .2, target: true }, // R22, the open back seen from the front left
    ],
    person: { p: [1.16, -.9, -.95], h: 1.74, pic: 'img/open/people2/engineer-pointing.webp' },
    talk: 'right', keys: { ask: 'r5.job.ws.ask', mirror: 'r5.job.ws.mirror', none: 'r5.job.ws.none', h1: 'r5.job.ws.h1', h2: 'r5.job.ws.h2', h3: 'r5.job.ws.h3', show: 'r5.job.ws.show', shown: 'r5.job.ws.shown', done: 'r5.job.ws.done', idea: 'r5.job.ws.idea', again: 'r5.job.ws.again', who: 'r5.job.ws.who', name: 'r5.job.ws.name', door: 'r5.job.ws.door' },
  },
  cafe: {
    mode: 'place', photo: 'img/open/rooms/cafe.webp', who: 'cafe', door: { x: 4.3, z: -7.25 }, outside: { x: 3.75, z: -7.2, face: 0 },
    cam: { p: [0, .05, 0], look: [0, .05 + Math.tan(4.1 * D2R), -1], fov: 61.9 },
    view: [.34, .14, .66],                                                               // framed closer (a crop of the photo with the same camera)
    lamp: { p: [.64, 1.0, -2.3], d: [0, -.8, .6], cone: 52 * D2R, glow: .1 },           // the display lamp shines down on the counter, toward the room
    mirror: { p: [.55, .12, -1.8], size: .036, yaw: -171, tilt: 47 },                  // screwed to its stand: this angle never changes
    places: [.33, .55, .8, 1.05, 1.3, 1.55], start: 1,                                    // the six marked places along the counter (x); she starts at 2
    target: box('target', 1.345, .3, 1.11, -2.575, .5, .02),                            // the menu board on the wall
    blocker: box('screen', 1.4, 0, .39, -2.15, .14, .03),                                // the folding screen on the counter
    boxes: [box('counter', 1.7, -1.05, 0, -2.13, 1.4, .47), box('wall', 0, -1.1, 2.5, -2.65, 4, .05), box('ceiling', 1, 1.9, 2.1, -1.6, 4, 1.2)],
    occluder: [1.7, -.525, -2.13, 2.8, 1.05, .94],
    catchers: [{ p: [1.7, .001, -2.13], r: [-Math.PI / 2, 0, 0], s: [2.8, .94], o: .4 }, { p: [1.5, .9, -2.599], r: [0, 0, 0], s: [3, 2], o: .3 }],
    models: [
      { pic: 'screen-angled', p: [1.4, 0, -2.15], ry: 0, w: .3, h: .393 },
      { f: 'wooden_bucket_01', base: true, p: [0, 0, -1.8], ry: .4, s: .2 },             // the mirror's stand: a small wooden pot, it moves with the mirror
    ],
    person: { p: [2.05, -1.05, -2.42], h: 1.68, pic: 'img/open/people2/cafe-owner-counter.webp' },
    talk: 'left', keys: { ask: 'r5.job.cafe.ask', mirror: 'r5.job.cafe.mirror', h1: 'r5.job.cafe.h1', h2: 'r5.job.cafe.h2', h3: 'r5.job.cafe.h3', show: 'r5.job.cafe.show', shown: 'r5.job.cafe.shown', done: 'r5.job.cafe.done', idea: 'r5.job.cafe.idea', again: 'r5.job.cafe.again', who: 'r5.job.cafe.who', name: 'r5.job.cafe.name', door: 'r5.job.cafe.door' },
  },
};
export const ROOMS = Object.keys(SETS);
const RESULT = { target: 'r5.job.cafe.res.target', screen: 'r5.job.cafe.res.screen', wall: 'r5.job.cafe.res.wall', counter: 'r5.job.cafe.res.counter', ceiling: 'r5.job.cafe.res.ceiling', cone: 'r5.job.cafe.res.dark', back: 'r5.job.cafe.res.back', none: 'r5.job.cafe.res.ceiling' };
const HUB = hubMode();
const MARK_OK = .14;                                       // metres: her mark counts as right when the patch's middle lands this close

export function makeRooms(K) {
  const { walker, people, h, plain } = K, W = K.W;
  const R = () => (K.S.rooms ||= {});
  const st = id => { const s = SETS[id], o = (R()[id] ||= { station: 'repair', yaw: s.mirror.yaw, tilt: s.mirror.tilt, lamp: s.mode === 'turn', place: s.start ?? 0, mark: null, tries: 0, log: [], path: false, done: false, help: 'alone', hint: 0, hintAt: 0, moves: 0, met: false, rest: 0, successes: 0 }); o.place ??= s.start ?? 0; o.tries ??= 0; o.hintAt ??= 0; o.log ??= []; return o; };
  // the villagers stand at their doors outside (the side or back picture shows when the camera is beside or behind them)
  for (const id of ROOMS) { const o = SETS[id].outside, c = collide(o.x, o.z, .04); people.put(SETS[id].who, c.x, c.z); people.face(SETS[id].who, o.face); }

  // ---------------------------------------------------------------- the overlay (built on first entry)
  const el = document.createElement('div'); el.id = 'dRoom'; el.className = 'd-room'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="d-room-stage" id="rStage"><canvas id="rCanvas" aria-hidden="true"></canvas><div class="d-room-places" id="rPlaces" role="group" hidden></div>
    <div class="d-room-talk" id="rTalk"><div class="av" id="rFace"></div><div class="tx"><small id="rWho"></small><p id="rSay" aria-live="polite"></p><p class="d-room-idea" id="rIdea" hidden></p><div class="b" id="rTalkB"></div></div></div>
    <div class="d-room-station" id="rStation" role="group" hidden></div><div class="d-room-exit" id="rExit"></div><div class="d-room-more" id="rMore" role="group" hidden></div><p class="d-room-label" id="rLabel" hidden></p>
    <div class="d-room-bar" id="rBar" role="group"></div></div>`;
  document.body.append(el);
  let probing = false; let cur = null, renderer = null, raf = 0, dirty = true, lastT = 0, demo = null;
  const sets = {};                                   // per room: { scene, camera, rule, objects... }

  function softTex(stops) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [a, c] of stops) r.addColorStop(a, c); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function build(id) {
    if (sets[id]) return sets[id];
    const s = SETS[id], scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(s.cam.fov, 16 / 9, .02, 30);
    cam.position.set(...s.cam.p); cam.lookAt(V(...s.cam.look));
    let ok1, ok2; const ready = Promise.all([new Promise(r => { ok1 = r; }), new Promise(r => { ok2 = r; })]);   // R8d: the photo and the villager's picture loaded
    const bg = new THREE.TextureLoader().load(asset(s.photo), () => { dirty = true; ok1(); }, undefined, () => ok1()); bg.colorSpace = THREE.SRGBColorSpace; scene.background = bg;
    if (s.view) { const [vx, vy, vw] = s.view; cam.setViewOffset(1600, 900, vx * 1600, vy * 900, vw * 1600, vw * 900); bg.repeat.set(vw, vw); bg.offset.set(vx, 1 - vy - vw); }
    cam.updateMatrixWorld();
    const hemi = new THREE.HemisphereLight(0xfff1dc, 0x3a2c20, 2.2); hemi.layers.enable(1); scene.add(hemi);            // the photo's own soft room light on the models
    const fill = new THREE.DirectionalLight(0xdfe8ff, 1.1); fill.position.set(-3, 2, 1); fill.layers.enable(1); scene.add(fill);   // the window's cool daylight
    // the set the rule reads
    const target = Object.assign({}, s.target), blocker = Object.assign({}, s.blocker), mirrorBox = box('mirror', 0, 0, 0, 0, 0, 0); mirrorBox.off = true;
    const set = { boxes: [...s.boxes.map(b => Object.assign({}, b)), blocker, target, mirrorBox], lamp: { p: s.lamp.p, d: V(...s.lamp.d).normalize(), cone: s.lamp.cone, on: true }, mirror: { p: V(...s.mirror.p), n: V(0, 0, 1), size: s.mirror.size }, spread: .045 };
    const rule = makeRoomLight(set);
    // the lamp: a real spot light at the photo's lamp, with shadows, and the bulb's glow
    const spot = new THREE.SpotLight(0xffd6a0, 6, 6, s.lamp.cone, .35, 1.2); spot.position.set(...s.lamp.p); spot.target.position.copy(V(...s.lamp.p).add(set.lamp.d)); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -.0008; spot.shadow.camera.near = .05; scene.add(spot, spot.target);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex([[0, 'rgba(255,248,225,1)'], [.35, 'rgba(255,220,150,.55)'], [1, 'rgba(255,200,120,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: .55 })); glow.scale.setScalar(s.lamp.glow * 3); glow.position.set(...s.lamp.p); scene.add(glow);
    // lamp off: the photo's own lamp light has to go too: the whole room dims (a multiply veil) and the bulb's glow is gone
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: id === 'cafe' ? 0x8e97ab : 0x4a5266, blending: THREE.MultiplyBlending, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true }));
    veil.frustumCulled = false; veil.visible = false; const veilScene = new THREE.Scene(); veilScene.add(veil); const veilCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // invisible surfaces that catch the real shadows on the photo, and an invisible occluder for the bench
    for (const c of s.catchers) { const m = new THREE.Mesh(new THREE.PlaneGeometry(...c.s), new THREE.ShadowMaterial({ opacity: c.o, color: 0x1a1008 })); m.position.set(...c.p); m.rotation.set(...c.r); m.receiveShadow = true; scene.add(m); }
    if (s.occluder) { const [x, y, z, w, hh, d] = s.occluder, m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshBasicMaterial({ colorWrite: false })); m.position.set(x, y, z); m.renderOrder = -1; scene.add(m); }
    // the models: the owner's pictures (cut out) as planes, real GLB models
    const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
    let targetG = null; const base = new THREE.Group(); scene.add(base);
    for (const mo of s.models) {
      const g = new THREE.Group(); g.position.set(...mo.p); if (mo.face) g.rotation.y = Math.atan2(cam.position.x - mo.p[0], cam.position.z - mo.p[2]); else g.rotation.y = mo.ry || 0;
      (mo.base ? base : scene).add(g); if (mo.target) targetG = g;
      if (mo.pic) { const t = new THREE.TextureLoader().load(asset(`img/open/props2/${mo.pic}.webp`), () => { dirty = true; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(mo.w, mo.h).translate(0, mo.h / 2, 0), new THREE.MeshStandardMaterial({ map: t, alphaTest: .45, roughness: .85, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = !!mo.target; g.add(m); continue; }
      gl.load(asset(`models/lib/${mo.f}.glb`), ({ scene: m }) => {
        m.scale.setScalar(mo.s); m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m); m.position.y -= bb.min.y;
        m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; if (mo.base) o.layers.enable(1); }); g.add(m); dirty = true;
      }, undefined, () => {});
    }
    // the mirror: the owner's hand-mirror picture (front and back), turning about the glass's centre. In the workshop its handle stands in a
    // bench hole (what is below the bench top is clipped away)
    const mirror = new THREE.Group(); mirror.position.copy(set.mirror.p); mirror.rotation.order = 'YXZ'; scene.add(mirror);
    const mt = f => { const t = new THREE.TextureLoader().load(asset(`img/open/props2/${f}.webp`), () => { dirty = true; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const MW = .062, MH = MW * 384 / 189, gy = MH * (.5 - 118 / 384);       // the glass's centre is 118 px from the picture's top
    const mGeo = new THREE.PlaneGeometry(MW, MH).translate(0, -gy, 0), clip = s.mirror.clip ? [new THREE.Plane(V(0, 1, 0), 0)] : null;
    const front = new THREE.Mesh(mGeo, new THREE.MeshStandardMaterial({ map: mt('handmirror-front'), alphaTest: .4, roughness: .25, metalness: .1, side: THREE.FrontSide, clippingPlanes: clip }));
    const back = new THREE.Mesh(mGeo, new THREE.MeshStandardMaterial({ map: mt('handmirror-back'), alphaTest: .4, roughness: .5, side: THREE.FrontSide, clippingPlanes: clip })); back.rotation.y = Math.PI;
    front.castShadow = back.castShadow = true; mirror.add(front, back);
    // round 6, C (design audit 29): a real hand mirror. The glass shows a faint, slightly blurred reflection of the room (the photo's window
    // and lamp side, mirrored) that slides as the mirror turns, with the bevel's light and dark rim; between the front and back pictures the
    // frame has its wooden edge (the picture's own outline, extruded), so from the side it is a frame, not a paper paddle
    front.position.z = .0024; back.position.z = -.0024;
    const rcv = document.createElement('canvas'); rcv.width = 128; rcv.height = 176; const rtx = new THREE.CanvasTexture(rcv); rtx.colorSpace = THREE.SRGBColorSpace;
    const gmask = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 88; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 88); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(3, 3, 58, 82, 10); g.fill(); return new THREE.CanvasTexture(c); })();
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(MW * .78, MH * .52), new THREE.MeshBasicMaterial({ map: rtx, alphaMap: gmask, transparent: true, depthWrite: false, clippingPlanes: clip, toneMapped: false }));
    glass.position.set(0, -MH * .01, .0028); glass.renderOrder = 2; mirror.add(glass);
    const rr = (sh, x0, y0, x1, y1, r) => { sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.quadraticCurveTo(x1, y0, x1, y0 + r); sh.lineTo(x1, y1 - r); sh.quadraticCurveTo(x1, y1, x1 - r, y1); sh.lineTo(x0 + r, y1); sh.quadraticCurveTo(x0, y1, x0, y1 - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0); return sh; };
    // round 6, fix round Y (design finding 29): edge-on it read as a brown paddle. The head's edge is now two layers: the wooden back and,
    // in front of it, the glass's own silvered rim (bright, cool, catching the lamp), so from the side it reads as a mirror in a frame
    const headS = () => rr(new THREE.Shape(), -MW * .45, -MH * .31, MW * .45, MH * .29, MW * .1), xo = { bevelEnabled: false, curveSegments: 6 };
    // R8d (item 4): the frame's edge is real wood (the R21 board's grain, the extrude's own UVs are in metres, hence the repeat) and the rim
    // is silvered glass that reflects the room (the room's photo as its environment, a bevel gradient on it), not three bare shapes
    const woodT = new THREE.TextureLoader().load(asset('img/open/props2/board-front.webp'), () => { dirty = true; }); woodT.colorSpace = THREE.SRGBColorSpace; woodT.wrapS = woodT.wrapT = THREE.RepeatWrapping; woodT.repeat.set(9, 26); woodT.anisotropy = 4;
    const wood = new THREE.MeshStandardMaterial({ map: woodT, color: 0xc8916a, roughness: .62, clippingPlanes: clip });
    const bevT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#9fb6c6'); gr.addColorStop(.35, '#f4fbff'); gr.addColorStop(.6, '#c4d6e2'); gr.addColorStop(1, '#7d93a3'); g.fillStyle = gr; g.fillRect(0, 0, 64, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 30); return t; })();
    const glassM = new THREE.MeshPhysicalMaterial({ map: bevT, color: 0xe8f4fa, metalness: .85, roughness: .08, clearcoat: 1, clearcoatRoughness: .05, emissive: 0x6f93aa, emissiveIntensity: .45, clippingPlanes: clip });
    new THREE.TextureLoader().load(asset(s.photo), t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; glassM.envMap = t; glassM.envMapIntensity = 1.3; glassM.needsUpdate = true; dirty = true; });
    const edge = new THREE.Group(), eWood = new THREE.Mesh(new THREE.ExtrudeGeometry([headS(), rr(new THREE.Shape(), -MW * .1, -MH * .66, MW * .1, -MH * .28, MW * .09)], { ...xo, depth: .0026 }).translate(0, 0, -.0022), wood);
    // the glass layer is a little larger than the wooden head, so seen from behind a thin bright rim of glass shows round the wooden back
    const eGlass = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(new THREE.Shape(), -MW * .482, -MH * .334, MW * .482, MH * .308, MW * .19), { ...xo, depth: .0018 }).translate(0, 0, .0004), glassM);
    const eLine = new THREE.Mesh(new THREE.ExtrudeGeometry(headS(), { ...xo, depth: .0003 }).translate(0, 0, .0003), new THREE.MeshStandardMaterial({ map: woodT, color: 0x3a2616, roughness: .8, clippingPlanes: clip }));   // a dark seam between wood and glass
    eWood.castShadow = eGlass.castShadow = true; edge.add(eWood, eLine, eGlass); mirror.add(edge);
    const refl = (yaw, tilt) => { const im = bg.image; if (!im || !im.width) return false; const g = rcv.getContext('2d'), W0 = im.width, H0 = im.height;
      const cx = clamp(.3 - yaw / 150, .14, .86), cy = clamp(.4 - tilt / 170, .22, .78), sw = W0 * .28, sh = sw * 176 / 128;
      g.save(); g.clearRect(0, 0, 128, 176); g.filter = 'blur(1.4px) saturate(.75) brightness(1.1)'; g.translate(128, 0); g.scale(-1, 1);
      g.drawImage(im, cx * W0 - sw / 2, cy * H0 - sh / 2, sw, sh, 0, 0, 128, 176); g.restore();
      g.fillStyle = 'rgba(205,222,238,.2)'; g.fillRect(0, 0, 128, 176);
      const sg = g.createLinearGradient(0, 0, 128, 176); sg.addColorStop(.22, 'rgba(255,255,255,0)'); sg.addColorStop(.36, 'rgba(255,255,255,.3)'); sg.addColorStop(.46, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(0, 0, 128, 176);
      g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(4, 168); g.lineTo(4, 5); g.lineTo(122, 5); g.stroke();
      g.strokeStyle = 'rgba(40,28,16,.5)'; g.beginPath(); g.moveTo(124, 8); g.lineTo(124, 172); g.lineTo(7, 172); g.stroke();
      rtx.needsUpdate = true; return true; };
    // round 6, C (design audit 28): in the café the mirror is drawn about twice as large (the rule's own mirror is unchanged), and in the
    // dark it keeps its light: it and its stand are drawn again over the dark veil (layer 1), with a soft glow behind it
    let halo = null;
    if (id === 'cafe') { mirror.scale.setScalar(1.8); for (const o of [front, back, glass, eWood, eLine, eGlass]) o.layers.enable(1);
      halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex([[0, 'rgba(255,244,220,.9)'], [.45, 'rgba(255,230,190,.35)'], [1, 'rgba(255,220,170,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, opacity: .5 }));
      halo.scale.setScalar(.34); halo.position.set(0, 0, -.03); halo.layers.set(1); mirror.add(halo); }
    // the patch where the rule lands, the light the mirror sends (a second spot light, so the models in it really brighten), the path aid
    const soft = softTex([[0, 'rgba(255,255,240,1)'], [.55, 'rgba(255,238,190,.9)'], [.8, 'rgba(255,220,150,.35)'], [1, 'rgba(255,210,140,0)']]);
    // where the mirror is: a cyan ring round it until she first turns it (workshop)
    const ring = new THREE.Mesh(new THREE.RingGeometry(.05, .054, 48), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: .9, depthTest: false })); ring.renderOrder = 9; ring.position.copy(set.mirror.p); ring.lookAt(cam.position); ring.visible = false; scene.add(ring);
    const disc = (tex, col) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); m.renderOrder = 8; m.visible = false; scene.add(m); return m; };
    const patch = disc(soft, 0xffffff), dpatch = disc(soft, 0xffd27a);
    // round 6, C (design audit 12): the café's menu board. Chalk writing (the menu) that the mirror's light reveals in a warm pool where it
    // lands; the rest of the board stays dark
    let menu = null;
    if (id === 'cafe') {
      const T0 = s.target, bw = T0.hw * 2, bh = T0.y1 - T0.y0, cv = document.createElement('canvas'), mk2 = document.createElement('canvas');
      cv.width = 1024; cv.height = Math.round(1024 * bh / bw); mk2.width = 128; mk2.height = Math.round(128 * bh / bw);
      const tex = new THREE.CanvasTexture(cv), am = new THREE.CanvasTexture(mk2); tex.colorSpace = THREE.SRGBColorSpace;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(bw * .94, bh * .9), new THREE.MeshBasicMaterial({ map: tex, alphaMap: am, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      pl.position.set(T0.x, (T0.y0 + T0.y1) / 2, T0.z + T0.hd + .003); pl.renderOrder = 7; pl.visible = false; scene.add(pl);
      const pool = disc(softTex([[0, 'rgba(255,214,150,.95)'], [.5, 'rgba(255,190,110,.45)'], [1, 'rgba(255,170,90,0)']]), 0xffffff); pool.material.opacity = .75;
      menu = { T0, bw: bw * .94, bh: bh * .9, cv, mk2, tex, am, pl, pool, drawn: false, key: '' };
    }       // the mirror's patch; where the lamp's own light stops (the path aid)
    const mspot = new THREE.SpotLight(0xffd6a0, 5, 4, .1, .6, 1.2); mspot.castShadow = true; mspot.shadow.mapSize.set(512, 512); mspot.shadow.camera.near = .02; scene.add(mspot, mspot.target); mspot.visible = false;
    const rod = (c, r = .0035, op = .92) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthTest: false })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; };
    const k = id === 'cafe' ? 2.4 : 1;                                       // the café is seen from much farther: thicker lines
    const rIn = rod(GOLD, .0035 * k), rOut = rod(CYAN, .0035 * k), rN = rod(0xffffff, .0018 * k, .55), rD = rod(GOLD, .0035 * k);
    const span = (m, a, b) => { m.position.copy(a); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b)); m.visible = true; };
    // her mark on the wall (café): where she thinks the light will land
    const mark = new THREE.Group(); { const mm = new THREE.MeshBasicMaterial({ color: CYAN, depthTest: false, transparent: true }); const r1 = new THREE.Mesh(new THREE.RingGeometry(.045, .058, 40), mm), x1 = new THREE.Mesh(new THREE.PlaneGeometry(.07, .012), mm), x2 = x1.clone(); x1.rotation.z = Math.PI / 4; x2.rotation.z = -Math.PI / 4; for (const m of [r1, x1, x2]) { m.renderOrder = 10; mark.add(m); } } mark.visible = false; const over = new THREE.Scene(); over.add(mark);   // drawn after the lamp-off veil: her mark stays bright in the dark
    // the villager in the room: the same cut-out as outside, standing on the floor behind the bench / beside the counter
    const pz = s.person, fadeTex = (() => { const cv = document.createElement('canvas'); cv.width = 2; cv.height = 128; const g = cv.getContext('2d'), v0 = -pz.p[1] / pz.h, gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, '#000'); gr.addColorStop(Math.min(.98, v0 + .01), '#000'); gr.addColorStop(Math.min(.99, v0 + .12), '#fff'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.fillRect(0, 0, 2, 128); return new THREE.CanvasTexture(cv); })();
    const pm = new THREE.MeshStandardMaterial({ alphaTest: .03, transparent: true, alphaMap: fadeTex, roughness: .9, side: THREE.DoubleSide });
    new THREE.TextureLoader().load(asset(s.person.pic || people.img(s.who)), t => { t.colorSpace = THREE.SRGBColorSpace; pm.map = t; pm.needsUpdate = true; person.scale.set(pz.h * t.image.width / t.image.height, pz.h, 1); dirty = true; ok2(); }, undefined, () => ok2());
    const person = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), pm); person.position.set(...pz.p); person.scale.set(pz.h * .4, pz.h, 1); scene.add(person);
    return (sets[id] = { ready, menu, refl, halo, over, s, scene, cam, set, rule, spot, glow, veil, veilScene, veilCam, base, targetG, mirror, ring, patch, dpatch, mspot, rIn, rOut, rN, rD, span, mark, sol: null, direct: null, onT: false });
  }

  // ---------------------------------------------------------------- the state -> the set -> the rule's answer
  const placeX = (id, i) => SETS[id].places[clamp(i, 0, SETS[id].places.length - 1)];
  function apply(id) {
    const o = sets[id], s = st(id), S0 = o.s;
    if (S0.mode === 'place') { o.set.mirror.p.set(placeX(id, s.place), S0.mirror.p[1], S0.mirror.p[2]); o.base.position.set(o.set.mirror.p.x, 0, 0); }
    o.mirror.position.copy(o.set.mirror.p);
    o.ring.position.copy(o.set.mirror.p); o.ring.visible = S0.mode === 'turn' && !s.moves && !s.done && !demo;
    o.set.lamp.on = s.lamp; o.spot.visible = s.lamp; o.glow.visible = s.lamp; o.veil.visible = !s.lamp;
    if (S0.mode === 'place' && !probing) { s.yaw = S0.mirror.yaw; s.tilt = S0.mirror.tilt; }       // the café's mirror is screwed to its stand
    const n = normalOf(s.yaw, s.tilt); o.set.mirror.n.copy(n); o.mirror.rotation.set(-s.tilt * D2R, s.yaw * D2R, 0);
    const sol = o.sol = o.rule.solve(), P = sol.patch;
    o.patch.visible = !!P; o.mspot.visible = !!P;
    if (P) { o.patch.position.copy(P.p).addScaledVector(P.n, .003); o.patch.quaternion.setFromUnitVectors(V(0, 0, 1), P.n); o.patch.scale.setScalar(P.r); o.mspot.position.copy(o.set.mirror.p); o.mspot.target.position.copy(P.p); o.mspot.angle = Math.atan2(P.r, P.p.distanceTo(o.set.mirror.p)) * 1.1; }
    // on the target: the reflected ray's first hit is the thing to light, on the side that faces the one who needs it
    o.onT = !!P && P.id === 'target' && P.n.dot(faceOf(S0.target)) > .5;
    // the lamp's own straight light toward the thing to light: where does it stop? (the workshop: on the board)
    const lp = V(...S0.lamp.p), tm = faceMid(S0.target), dd = tm.clone().sub(lp).normalize();
    o.direct = s.lamp ? o.rule.cast(lp.clone().addScaledVector(dd, .004), dd, lp.distanceTo(tm) + .2, 'mirror') : null;
    // the path aid: exactly the rule's answer. Gold: the lamp's light in (and its direct light, stopped); cyan: what the mirror sends on
    const show = s.lamp && (s.path || (S0.mode === 'place' && s.lamp));
    if (show) {
      if (sol.toMirror || sol.why === 'back') o.span(o.rIn, lp, o.set.mirror.p); else o.rIn.visible = false;
      if (sol.toMirror && sol.hit) o.span(o.rOut, o.set.mirror.p, sol.hit.p); else o.rOut.visible = false;
      if (S0.mode === 'turn') o.span(o.rN, o.set.mirror.p, o.set.mirror.p.clone().addScaledVector(n, .1)); else o.rN.visible = false;
      if (S0.mode === 'turn' && o.direct) { o.span(o.rD, lp, o.direct.p); o.dpatch.visible = true; o.dpatch.position.copy(o.direct.p).addScaledVector(o.direct.n, .003); o.dpatch.quaternion.setFromUnitVectors(V(0, 0, 1), o.direct.n); o.dpatch.scale.setScalar(.045); }
      else { o.rD.visible = false; o.dpatch.visible = false; }
    } else o.rIn.visible = o.rOut.visible = o.rN.visible = o.rD.visible = o.dpatch.visible = false;
    const rk = s.yaw.toFixed(1) + ',' + s.tilt.toFixed(1); if (o.rk !== rk && o.refl(s.yaw, s.tilt)) o.rk = rk;   // round 6, C: the glass's reflection
    if (o.halo) o.halo.visible = !s.lamp;
    if (o.menu) menuLight(o, s.lamp && o.onT ? P : null);
    o.mark.visible = !!s.mark && S0.mode === 'place'; if (s.mark) { o.mark.position.set(...s.mark); o.mark.position.z += .03; }
    if (id === cur) places();
    dirty = true;
  }

  // round 6, C (design audit 12): the chalk menu, drawn once; the reveal mask follows where the mirror's patch lands on the board
  function menuDraw(M) {
    const g = M.cv.getContext('2d'), w = M.cv.width, hh = M.cv.height, L = plain('r6c.cafe.menu').split('|');
    g.clearRect(0, 0, w, hh); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'round';
    const chalk = (txt, x, y, size) => { g.font = `400 ${size}px 'Secular One', 'Assistant', sans-serif`; for (const [dx, dy, a] of [[0, 0, .9], [1.5, -1, .35], [-1.2, 1.4, .3]]) { g.fillStyle = `rgba(246,244,236,${a})`; g.fillText(txt, x + dx, y + dy); } };
    chalk(L[0], w / 2, hh * .14, 92);
    g.strokeStyle = 'rgba(246,244,236,.75)'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * .3, hh * .23); g.quadraticCurveTo(w * .5, hh * .25, w * .7, hh * .225); g.stroke();
    L.slice(1).forEach((x, i) => chalk(x, w / 2, hh * (.36 + i * .14), 62));
    for (let i = 0; i < 1800; i++) { g.clearRect(Math.random() * w, Math.random() * hh, 2, 2); }   // chalk grain
    M.tex.needsUpdate = true; M.drawn = true;
  }
  function menuLight(o, P) {
    const M = o.menu; if (!P) { M.pl.visible = M.pool.visible = false; M.key = ''; return; }
    if (!M.drawn) { menuDraw(M); document.fonts?.ready.then(() => { menuDraw(M); dirty = true; }); }
    const u = (P.p.x - (M.T0.x - M.bw / 2)) / M.bw, v = (P.p.y - ((M.T0.y0 + M.T0.y1) / 2 - M.bh / 2)) / M.bh, key = u.toFixed(3) + ',' + v.toFixed(3);
    if (key !== M.key) { M.key = key; const g = M.mk2.getContext('2d'), w = M.mk2.width, hh = M.mk2.height, x = u * w, y = (1 - v) * hh, r = w * .5;
      g.fillStyle = '#000'; g.fillRect(0, 0, w, hh); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(.55, '#bbb'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, hh); M.am.needsUpdate = true; }
    M.pl.visible = true; M.pool.visible = true; M.pool.position.copy(P.p).addScaledVector(P.n, .002); M.pool.quaternion.setFromUnitVectors(V(0, 0, 1), P.n); M.pool.scale.setScalar(Math.max(.26, P.r * 2.6));
  }
  // ---------------------------------------------------------------- the loop while inside: render on change; count the rest on the target
  function loop(t) {
    raf = requestAnimationFrame(loop); const dt = lastT ? Math.min(.1, (t - lastT) / 1000) : 0; lastT = t;
    const o = sets[cur], s = st(cur); if (!o) return;
    if (inModel()) { model.tick(dt); if (dirty) { dirty = false; size(); renderer.render(model.scene, model.cam); } return; }
    if (o.onT && !demo && s.lamp) { s.rest = (s.rest || 0) + dt; if (s.rest >= LIT_HOLD) succeed(); } else s.rest = 0;
    if (!o.rk) { const s0 = st(cur); if (o.refl(s0.yaw, s0.tilt)) { o.rk = s0.yaw.toFixed(1) + ',' + s0.tilt.toFixed(1); dirty = true; } }
    if (dirty) { dirty = false; size(); renderer.render(o.scene, o.cam); renderer.autoClear = false; if (o.veil.visible) { renderer.render(o.veilScene, o.veilCam); if (o.halo) { const bgk = o.scene.background; o.scene.background = null; o.cam.layers.set(1); renderer.render(o.scene, o.cam); o.cam.layers.set(0); o.scene.background = bgk; } } if (o.mark.visible) renderer.render(o.over, o.cam); renderer.autoClear = true; }
  }
  function size() {
    const c = renderer.domElement, w = c.clientWidth, hh = c.clientHeight; if (!w || !hh) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5); if (c.width !== Math.round(w * dpr) || c.height !== Math.round(hh * dpr)) renderer.setSize(w, hh, false), renderer.setPixelRatio(dpr);
  }

  // ---------------------------------------------------------------- the talk panel and the bar
  const who = () => SETS[cur].who, k = n => SETS[cur].keys[n];
  function say(key, mood, btns = [], v) {
    $('#rFace').innerHTML = FACE(who(), mood); $('#rWho').innerHTML = h(k('who')); $('#rSay').innerHTML = h(key, v); $('#rSay').dataset.key = key; $('#rFace').dataset.mood = mood;
    $('#rTalkB').innerHTML = btns.map(b => `<button type="button" class="btn${b.cls ? ' ' + b.cls : ''}" id="${b.id}"><span class="l">${h(b.l)}</span></button>`).join('');
    for (const b of btns) $('#' + b.id).onclick = () => { sfx('click'); b.f(); };
  }
  // say a line and add one more short line after it (the café: what happened, then how her mark did)
  function say2(key, mood, key2, v) { say(key, mood, [], v); if (key2) $('#rSay').innerHTML += ' ' + h(key2); }
  const lent = () => !K.inBag('mirror');
  // the workshop's second station, the valley model (src/open/model.js), switched on the same bench
  const inModel = () => cur === 'ws' && st('ws').station === 'model' && !!model;
  const mk = () => (model ||= makeModel(Object.assign({}, K, { asset, esc: x => String(x).replace(/"/g, '&quot;'), h, plain }), MR));
  function station() {
    const el2 = $('#rStation'), s = st(cur); el2.hidden = cur !== 'ws'; $('#rLabel').hidden = !inModel(); if (inModel()) $('#rLabel').innerHTML = h('r5.model.label');
    if (cur !== 'ws') { el2.innerHTML = ''; return; }
    el2.innerHTML = ['repair', 'model'].map(t => '<button type="button" class="btn" id="rSt_' + t + '" aria-pressed="' + (s.station === t) + '"><span class="l">' + h('r5.model.station.' + t) + '</span></button>').join('');
    for (const t of ['repair', 'model']) $('#rSt_' + t).onclick = () => { if (s.station === t || demo || model?.demo) return; sfx('click'); s.station = t; K.save(); $('#rIdea').hidden = true; if (t === 'model') { mk(); model.enter(); } else { apply(cur); intro(); } station(); places(); bar(); dirty = true; $('#rSt_' + t).focus({ preventScroll: true }); };
  }
  let model = null;
  // the model's ideas are held in the workshop: the room's name goes with them (see gainHere)
  const MR = { dirty: () => { dirty = true; }, say: (key, mood, btns, v) => say(key, mood, btns, v), idea: html => { const i = $('#rIdea'); i.innerHTML = html; i.hidden = false; if (!RM) gsap.fromTo(i, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: .4 }); }, helpUp: (d, l) => K.helpUp(d, l), rebar: () => bar(), renderNow: () => { size(); renderer.render(model.scene, model.cam); }, canvas: () => renderer.domElement, gain: (idea) => gainHere(idea, 'ws') };
  // an idea held by a deed in a room: logged with the room's name (S.ideas[id].room), not only the place she stood outside (S.at)
  function gainHere(idea, room) { const n = K.gain(idea, true); if (n === true && K.S.ideas[idea]) { K.S.ideas[idea].room = room; K.save(); } return n; }

  // help: no hint button until she has tried once; one more try between steps; 1-3 point at what to look at, then "show me"
  const tries = s => s.tries || 0;
  const helpReady = s => tries(s) >= 1 && tries(s) > (s.hintAt || 0) && !s.done && !demo;
  // a try in the workshop: one drag of the mirror, or a run of arrow steps followed by a pause (not each single step)
  let tryT = 0; const tryLater = () => { clearTimeout(tryT); tryT = setTimeout(() => { if (!cur) return; st(cur).tries = tries(st(cur)) + 1; K.save(); if (!inModel()) bar(); }, 700); };
  function bar() {
    const more = $('#rMore'); more.hidden = !inModel(); if (!inModel()) more.innerHTML = '';   // R8d: the model's quiet second column
    if (inModel()) { $('#rBar').innerHTML = model.bar(); more.innerHTML = model.barMore?.() || ''; $('#rExit').innerHTML = exitB(false); model.wire(bar); $('#rLeave').onclick = leave; return; }
    const s = st(cur), S0 = SETS[cur], B = (id, l, extra = '', dis = false) => `<button type="button" class="btn${/data-main/.test(extra) ? ' primary' : ''}" id="${id}"${extra}${dis ? ' disabled' : ''}><span class="l">${h(l)}</span></button>`;
    const helpB = tries(s) >= 1 && !s.done ? B('rHelp', s.hint >= 3 ? 'r5.job.showBtn' : 'r5.job.help', ' data-ready="' + helpReady(s) + '"', !helpReady(s)) : '';
    // round 6, C (design audit 11): the next useful action is the one filled button (the lamp before it is on; in the workshop, after a try,
    // the light's path; once solved, the way out); 'leave' is a quiet button in the room's top corner
    const main = s.done ? 'rLeave' : !s.lamp && (S0.mode === 'turn' || s.mark) ? 'rLamp' : S0.mode === 'turn' && tries(s) >= 1 && !s.path ? 'rPath' : '';
    const P = id => id === main ? ' data-main="1"' : '';
    $('#rExit').innerHTML = exitB(main === 'rLeave');
    if (S0.mode === 'turn') {
      $('#rBar').innerHTML = `<div class="g">${B('rYawL', 'r5.job.left')}${B('rYawR', 'r5.job.right')}${B('rTiltU', 'r5.job.up')}${B('rTiltD', 'r5.job.down')}</div>`
        + `<div class="g">${B('rLamp', s.lamp ? 'r5.job.lampOff' : 'r5.job.lampOn', ` aria-pressed="${s.lamp}"${P('rLamp')}`)}${B('rPath', s.path ? 'r5.job.pathOff' : 'r5.job.pathOn', ` aria-pressed="${s.path}"${P('rPath')}`)}${B('rReset', 'r5.job.reset')}</div>`
        + (helpB ? `<div class="g">${helpB}</div>` : '');
      const step = (dy, dt) => () => { turn(dy, dt, true); tryLater(); };
      $('#rYawL').onclick = step(-2, 0); $('#rYawR').onclick = step(2, 0); $('#rTiltU').onclick = step(0, 2); $('#rTiltD').onclick = step(0, -2);
      $('#rPath').onclick = () => { if (demo) return; s.path = !s.path; sfx('click'); K.save(); apply(cur); bar(); $('#rPath').focus({ preventScroll: true }); };
      $('#rReset').onclick = () => { reset(); $('#rReset').focus({ preventScroll: true }); };
    } else {
      $('#rBar').innerHTML = `<div class="g">${B('rPlL', 'r5.job.cafe.moveL', '', s.place <= 0)}${B('rPlR', 'r5.job.cafe.moveR', '', s.place >= S0.places.length - 1)}</div>`
        + `<div class="g">${B('rLamp', s.lamp ? 'r5.job.lampOff' : 'r5.job.lampOn', ` aria-pressed="${s.lamp}"${P('rLamp')}`)}</div>`
        + (helpB ? `<div class="g">${helpB}</div>` : '');
      $('#rPlL').onclick = () => { moveTo(s.place - 1); $('#rPlL')?.focus({ preventScroll: true }); }; $('#rPlR').onclick = () => { moveTo(s.place + 1); $('#rPlR')?.focus({ preventScroll: true }); };
    }
    $('#rLamp').onclick = () => { lamp(!s.lamp); $('#rLamp')?.focus({ preventScroll: true }); };
    if ($('#rHelp')) $('#rHelp').onclick = help; $('#rLeave').onclick = leave;
  }
  function exitB(main) { return `<button type="button" class="btn${main ? ' primary' : ''}" id="rLeave"><span class="l">${h('r5.job.leave')}</span><span class="c z">${h('free')}</span></button>`; }
  // the café's six marked places: buttons on the counter's edge, where the mirror can stand
  function places() {
    const box = $('#rPlaces'), S0 = SETS[cur]; if (!cur || S0.mode !== 'place' || inModel()) { box.hidden = true; box.innerHTML = ''; return; }
    const s = st(cur), o = sets[cur];
    if (!box.children.length) { box.innerHTML = S0.places.map((x, i) => `<button type="button" class="btn d-place" data-i="${i}" aria-label="${plain('r5.job.cafe.placeN', { n: i + 1 })}"><span class="l">${i + 1}</span></button>`).join(''); for (const b of box.children) b.onclick = () => moveTo(+b.dataset.i); }
    const st0 = $('#rStage').getBoundingClientRect();
    for (const b of box.children) { const i = +b.dataset.i, p = V(S0.places[i], 0, -1.66).project(o.cam); b.style.left = ((p.x * .5 + .5) * st0.width) + 'px'; b.style.top = ((-p.y * .5 + .5) * st0.height + 34) + 'px'; b.setAttribute('aria-pressed', String(i === s.place)); b.disabled = !!demo; }
    box.hidden = false;
  }
  function intro() {
    const s = st(cur);
    if (s.done) { say(k('again'), 'pleased'); return; }
    const P = K.S.plans || [];
    if (cur === 'ws' && P.length > (K.S.planAck || 0)) { const last = P[P.length - 1]; K.S.planAck = P.length; K.save(); say('r5.model.ack', 'pleased', [{ id: 'rOk', l: 'r5.job.ok', cls: 'primary', f: () => { s.done ? say(k('again'), 'pleased') : say(k('mirror'), 'curious'); } }], { res: plain(last.worked ? 'r5.model.ack.ok' : 'r5.model.ack.no') }); return; }
    if (cur === 'ws' && lent() && !s.loanSaid) { s.loanSaid = true; s.loan = true; K.save(); say(k('none'), 'worried', [{ id: 'rOk', l: 'r5.job.ok', cls: 'primary', f: () => { if (!s.met) { s.met = true; K.save(); } say('r5.job.loan', 'curious'); } }]); return; }
    if (cur === 'ws' && lent()) s.loan = true;
    if (!s.met) { s.met = true; K.save(); say(k('ask'), 'worried', [{ id: 'rOk', l: 'r5.job.ok', cls: 'primary', f: () => say(k('mirror'), 'curious') }]); return; }
    say(k('mirror'), 'curious');
  }
  function help() {
    const s = st(cur); if (!helpReady(s)) return; sfx('click');
    s.hintAt = tries(s);
    if (s.hint >= 3) { showMe(); return; }
    s.hint++; if (s.help === 'alone') s.help = 'hinted'; K.helpUp('job_' + cur, s.help); K.S.prof.hints = (K.S.prof.hints || 0) + 1; K.save();
    say(k('h' + s.hint), 'curious'); bar();
  }
  // the rule user's answer (also what "show me" plays). Workshop: the angle halfway between the lamp and the radio's back.
  // Café: the place whose ray, by the same rule, lands on the board, and where it lands
  function solution(id = cur) {
    const o = sets[id] || build(id), S0 = SETS[id], L = V(...S0.lamp.p);
    if (S0.mode === 'turn') { const M = o.set.mirror.p, tp = faceMid(S0.target); return anglesOf(L.clone().sub(M).normalize().add(tp.sub(M).normalize()).normalize()); }
    const s = st(id), keep = [s.place, s.lamp]; let best = null;
    s.lamp = true; for (let i = 0; i < S0.places.length && !best; i++) { s.place = i; apply(id); if (o.onT) best = { place: i, at: o.sol.patch.p.toArray() }; }
    [s.place, s.lamp] = keep; apply(id); return best;
  }
  function showMe() {
    const s = st(cur), S0 = SETS[cur], o = sets[cur]; s.help = 'shown'; K.helpUp('job_' + cur, 'shown'); K.save(); say(k('show'), 'curious');
    const keep = { yaw: s.yaw, tilt: s.tilt, lamp: s.lamp, path: s.path, place: s.place, mark: s.mark };
    const back = () => { Object.assign(s, keep); s.rest = 0; demo = null; K.save(); if (cur) { apply(cur); say(k('shown'), 'curious'); bar(); } };
    const hold = RM ? .4 : 1.8, go = RM ? .01 : 1.4;
    if (S0.mode === 'turn') {
      const a = solution(), p = { yaw: s.yaw, tilt: s.tilt }, d = ((a.yaw - p.yaw + 540) % 360) - 180;
      s.lamp = true; s.path = true;
      demo = gsap.timeline({ onComplete: back }).to(p, { yaw: p.yaw + d, tilt: a.tilt, duration: go, ease: 'power2.inOut', onUpdate: () => { s.yaw = p.yaw; s.tilt = p.tilt; apply(cur); } })
        .to({}, { duration: hold }).to(p, { yaw: keep.yaw, tilt: keep.tilt, duration: go * .7, ease: 'power2.inOut', onUpdate: () => { s.yaw = p.yaw; s.tilt = p.tilt; apply(cur); } });
    } else {
      const a = solution(); s.lamp = false; s.mark = null;
      demo = gsap.timeline({ onComplete: back }).call(() => { s.place = a.place; apply(cur); }, null, go * .5).call(() => { s.lamp = true; apply(cur); }, null, go).to({}, { duration: hold }, go);
    }
    apply(cur); bar();
  }
  function reset() { const s = st(cur), S0 = SETS[cur]; if (demo) return; s.yaw = S0.mirror.yaw; s.tilt = S0.mirror.tilt; s.lamp = true; sfx('click'); K.save(); apply(cur); bar(); }
  function turn(dy, dt, move) {
    const s = st(cur); if (demo || SETS[cur].mode !== 'turn') return;
    s.yaw = ((s.yaw + dy + 540) % 360) - 180; s.tilt = clamp(s.tilt + dt, ...TILT); if (move) s.moves++; saveSoon(); apply(cur);
  }
  // the café: move the mirror to another marked place. The lamp goes off while it moves, and her old mark is cleared: a new try
  function moveTo(i) {
    const s = st(cur), S0 = SETS[cur]; if (demo || S0.mode !== 'place') return; i = clamp(i, 0, S0.places.length - 1); if (i === s.place && !s.lamp) return;
    sfx('click'); s.place = i; s.lamp = false; s.mark = null; s.moves++; K.save(); apply(cur); say('r5.job.cafe.markAsk', 'curious', [], { n: i + 1 }); bar();
  }
  // the café: her mark, where she thinks the light will land (a tap on the wall, before the lamp goes on)
  function setMark(p) { const s = st(cur); s.mark = [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]; sfx('click'); K.save(); apply(cur); say('r5.job.cafe.marked', 'curious'); bar(); }
  function lamp(on) {
    const s = st(cur), S0 = SETS[cur]; if (demo) return;
    if (S0.mode === 'place' && on && !s.done && !s.mark) { say('r5.job.cafe.markFirst', 'curious'); return; }   // the café: mark first, then light
    s.lamp = on; sfx('click'); K.save(); apply(cur); bar(); if (!on && S0.mode === 'turn') toast(plain('r5.job.dark'), 2200);
    if (S0.mode === 'place' && on && !s.done) tryCafe();
  }
  // a café try: the lamp on, the world answers; what happened, and how her mark did, logged
  function tryCafe() {
    const s = st(cur), o = sets[cur], q = o.sol, P = q.patch;
    const kind = !q.toMirror ? (q.why === 'back' ? 'back' : 'cone') : !P ? 'none' : P.id === 'target' ? (o.onT ? 'target' : 'wall') : P.id;
    const right = !!P && !!s.mark && V(...s.mark).distanceTo(P.p) <= Math.max(MARK_OK, P.r * 1.6);
    s.tries = tries(s) + 1; s.log = (s.log || []).concat([{ place: s.place + 1, hit: kind, mark: right }]).slice(-12); K.save();
    say2(RESULT[kind] || RESULT.wall, kind === 'target' ? 'pleased' : 'curious', s.mark ? (right ? 'r5.job.cafe.markRight' : 'r5.job.cafe.markOff') : null);
    bar();
  }
  let saveT = 0; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => K.save(), 300); };
  function succeed() {
    const s = st(cur); if (s.done) return;
    s.done = true; s.successes++; K.helpUp('job_' + cur, s.help); sfx('good');
    if (SETS[cur].mode === 'place') { const last = (s.log || [])[s.log.length - 1]; s.predicted = !!last?.mark; const P = (K.S.prof.predict ||= {}); P.cafe = { tries: tries(s), right: (s.log || []).filter(t => t.mark).length, last: s.predicted, help: s.help }; }
    K.save();
    let n = false; if (s.help !== 'shown') n = gainHere('reflect', cur);
    apply(cur); say(k('done'), 'pleased'); const idea = $('#rIdea'); idea.innerHTML = h(k('idea')) + (n === true ? ' ' + h('saved') : ''); idea.hidden = false;
    if (!RM) gsap.fromTo(idea, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: .4 });
    bar();
  }

  // ---------------------------------------------------------------- input inside: drag turns the mirror (workshop), a tap marks (café), keys step
  const ray = new THREE.Raycaster(); let drag = null;
  const ndc = (e, c) => new THREE.Vector2((e.clientX - c.left) / c.width * 2 - 1, -(e.clientY - c.top) / c.height * 2 + 1);
  el.addEventListener('pointerdown', e => {
    if (inModel() && e.target.id === 'rCanvas') { model.down(e, e.target.getBoundingClientRect()); e.target.setPointerCapture?.(e.pointerId); e.preventDefault(); return; }
    if (e.target.id !== 'rCanvas' || !cur || demo) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; e.target.setPointerCapture?.(e.pointerId); e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    if (inModel()) { model.move(e, $('#rCanvas').getBoundingClientRect()); return; }
    if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (SETS[cur].mode === 'turn') turn(dx * DRAG, -dy * DRAG, false);
  });
  const endDrag = e => {
    if (inModel()) { model.up(e, $('#rCanvas').getBoundingClientRect()); return; } if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    const s = st(cur), S0 = SETS[cur];
    if (S0.mode === 'turn') { if (d.moved > 2) { s.moves++; s.tries = tries(s) + 1; saveSoon(); apply(cur); bar(); } return; }
    // the café: a tap (not a drag) with the lamp off marks the wall where she thinks the light will land
    if (d.moved > 6 || s.lamp || s.done) { if (s.lamp && !s.done && d.moved <= 6) say('r5.job.cafe.markLampOn', 'curious'); return; }
    ray.setFromCamera(ndc(e, $('#rCanvas').getBoundingClientRect()), sets[cur].cam);
    const zW = S0.target.z + S0.target.hd, hit = ray.ray.intersectPlane(new THREE.Plane(V(0, 0, 1), -zW), V());
    if (hit && hit.y > -.05 && hit.y < 1.9) setMark(hit);
  };
  el.addEventListener('pointerup', endDrag); el.addEventListener('pointercancel', endDrag);
  addEventListener('keydown', e => {
    if (!cur) { if (e.code === 'KeyE' && near && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !K.town?.prompt) { e.preventDefault(); enter(near); } return; }
    if (e.key === 'Escape') { e.preventDefault(); leave(); return; }
    if (inModel()) { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && model.key(e)) e.preventDefault(); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return;
    if (SETS[cur].mode === 'place') { const m = { ArrowLeft: -1, ArrowRight: 1 }[e.code]; if (m) { e.preventDefault(); moveTo(st(cur).place + m); } return; }
    const f = e.shiftKey ? 5 : 1, m = { ArrowLeft: [-f, 0], ArrowRight: [f, 0], ArrowUp: [0, f], ArrowDown: [0, -f] }[e.code];
    if (m) { e.preventDefault(); turn(m[0], m[1], true); tryLater(); }
  });
  addEventListener('resize', () => { if (cur) places(); });

  // ---------------------------------------------------------------- doors in the town; entering and leaving (no minutes)
  const nearEl = document.createElement('div'); nearEl.className = 'd-near d-near-door'; nearEl.hidden = true; $('#open').append(nearEl);
  let near = null;
  function prompt(id) {
    if (id === near) return; near = id; if (!id) { nearEl.hidden = true; nearEl.innerHTML = ''; return; }
    nearEl.innerHTML = `<button type="button" class="btn primary" id="dDoor" data-room="${id}"><span class="l">${h(SETS[id].keys.door)}</span><span class="c">${h('free')}</span></button>`;
    nearEl.hidden = false; $('#dDoor').onclick = () => enter(id);
  }
  W.tick.push(() => {
    let id = null;
    if (!cur && K.mode === 'hub' && !K.busy && $('#dock').hidden && $('#sheet').hidden && !walker.st.hold && !K.town?.prompt) {
      const P = walker.P; for (const r of ROOMS) { if ((HUB && r === 'cafe') || (V3W && r === 'ws')) continue; const d = SETS[r].door; if (Math.hypot(P.x - d.x, P.z - d.z) < .8) id = r; }   // round 6, C: the same reach as Grandfather's prompt (round B)
    }
    prompt(id);
  });
  let cafeDoor = null, v3Door = null;                                    // square hub: src/hub/cafe.js takes the café's door (a click on the door or the cook too)
  function enter(id) {
    if (HUB && id === 'cafe') { cafeDoor?.(); return; }
    if (V3W) { if (id === 'cafe') v3Door?.('restaurant'); return; }
    if (cur || !SETS[id]) return; prompt(null); sfx('click');
    if (K.tools.held) K.tools.put(null);
    walker.cancelWay(); cur = id;
    if (!renderer) { renderer = new THREE.WebGLRenderer({ canvas: $('#rCanvas'), antialias: true }); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true; }
    build(id); el.hidden = false; el.dataset.room = id; el.dataset.talk = SETS[id].talk; document.body.classList.add('d-room-open');
    W.renderer.setAnimationLoop(null);                       // the valley stops (its clock, its people, its rendering) while she is inside
    $('#rIdea').hidden = true; $('#rPlaces').innerHTML = ''; apply(id);
    if (id === 'ws' && st('ws').station === 'model') { mk(); model.enter(); } else intro();
    K.helpUp('job_' + id, st(id).help); station(); places(); bar(); lastT = 0; dirty = true; raf = requestAnimationFrame(loop);
    // R8d (design audit 37): no navy flash with floating buttons. The street stays on screen while the room's photo and the villager's
    // pictures load and decode; one frame of the room is drawn unseen, then the room and its controls appear together (a short fade;
    // under reduced motion at once). Never held longer than 1.5 s
    gsap.killTweensOf(el); gsap.set(el, { opacity: 0 });
    const faces = [...el.querySelectorAll('#rFace img')].map(i => i.decode().catch(() => {}));
    Promise.race([Promise.all([sets[id].ready, ...faces]), new Promise(r => setTimeout(r, 1500))]).then(() => {
      if (cur !== id) return; size(); if (inModel()) renderer.render(model.scene, model.cam); else dirty = true;
      if (RM) gsap.set(el, { clearProps: 'opacity' }); else gsap.to(el, { opacity: 1, duration: .35, ease: 'power1.out', clearProps: 'opacity' }); });
    $('#rLeave')?.focus({ preventScroll: true });
  }
  function leave() {
    if (!cur) return; if (demo) { demo.progress(1); demo = null; } if (model?.demo) model.stopDemo(); sfx('click');
    cancelAnimationFrame(raf); raf = 0; K.save(); cur = null; gsap.killTweensOf(el); gsap.set(el, { clearProps: 'opacity' }); el.hidden = true; document.body.classList.remove('d-room-open');
    W.renderer.setAnimationLoop(() => W.frame()); K.hub?.();
  }

  return {
    get model() { return model; }, get station() { return cur ? st(cur).station : null; }, mk,
    SETS, enter, leave, set cafeDoor(f) { cafeDoor = f; }, set v3Door(f) { v3Door = f; }, get open() { return cur; }, get near() { return near; }, solution: id => solution(id || cur), normalOf, get demo() { return !!demo; },
    state: id => ({ ...st(id || cur) }),
    // what the rule says now (for the checks): the patch's thing, on target, light at the mirror, why not, the rest so far, the direct light's stop
    read(id) { id = id || cur; const o = sets[id]; if (!o) return null; const q = o.sol, s = st(id), S0 = SETS[id], tm = faceMid(S0.target);
      return { mode: S0.mode, on: q.on, toMirror: q.toMirror, why: q.why, hit: q.hit ? { id: q.hit.id, p: q.hit.p.toArray(), n: q.hit.n.toArray() } : null, patch: q.patch ? { r: q.patch.r, id: q.patch.id, p: q.patch.p.toArray() } : null, onT: o.onT, rest: s.rest, done: s.done, help: s.help, hint: s.hint, tries: tries(s), moves: s.moves, yaw: s.yaw, tilt: s.tilt, lamp: s.lamp, path: s.path, place: s.place, mark: s.mark, log: s.log, predicted: s.predicted,
        rays: { in: o.rIn.visible, out: o.rOut.visible, direct: o.rD.visible, inCol: o.rIn.material.color.getHex(), outCol: o.rOut.material.color.getHex(), drawn: Object.fromEntries(['rIn', 'rOut', 'rD'].filter(n => o[n].visible).map(n => [n, [o[n].position.toArray(), o[n].position.clone().add(V(0, 0, 1).applyQuaternion(o[n].quaternion).multiplyScalar(o[n].scale.z)).toArray()]])) }, patchShown: o.patch.visible, mirror: o.set.mirror.p.toArray(), lampP: S0.lamp.p, target: tm.toArray(), front: faceOf(S0.target).toArray(),
        direct: o.direct ? { id: o.direct.id, p: o.direct.p.toArray() } : null, directClear: o.rule.lampAt(tm.clone().addScaledVector(faceOf(S0.target), .003)), demo: !!demo, helpShown: !!document.querySelector('#rHelp'), places: S0.places, mirrorN: o.set.mirror.n.toArray() }; },
    // for the checks: what the rule answers for given angles (and a café place) without touching the saved state
    probe(id, yaw, tilt, place) { const o = sets[id] || build(id), s = st(id), keep = [s.yaw, s.tilt, s.place, s.lamp]; s.yaw = yaw; s.tilt = tilt; if (place != null) s.place = place; s.lamp = true; probing = true; apply(id); const r = { onT: o.onT, hit: o.sol.hit?.id || null, why: o.sol.why }; probing = false; [s.yaw, s.tilt, s.place, s.lamp] = keep; apply(id); return r; },
    toScreen(p) { const o = sets[cur], v = V(...p).project(o.cam), c = $('#rCanvas').getBoundingClientRect(); return { x: c.left + (v.x * .5 + .5) * c.width, y: c.top + (-v.y * .5 + .5) * c.height }; },
    paint(on) { const o = sets[cur]; o.targetG?.traverse(m => { if (m.isMesh) { m.material.emissive?.set(on ? 0xffffff : 0); m.material.emissiveIntensity = on ? 3 : 1; } }); dirty = true; },   // a bright painted look on the target (it must not count)
    dev(o) { const s = Object.assign(st(cur), o); s.yaw = ((s.yaw + 540) % 360) - 180; apply(cur); },
    get dirtyRender() { return () => { dirty = true; }; },
  };
}
