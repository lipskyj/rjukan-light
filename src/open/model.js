// Round 5, slice 6: the valley model on the workshop bench (docs/open-world-plan.md "Round 5, slice 6"; proposal S04 "The miniature valley").
// A second station on the engineer's bench: a cut-away model of THIS valley, built from the game's own terrain heights (world.js H) at
// 1 : 4170 (0.24 mm a unit, the same scale up and across), the town's square marked, a few tiny houses, a small lamp as the model's sun.
// Everything lit is the room light rule (light.js makeRoomLight with a directional lamp and the model's height field): the model's shadow
// edge is lampAt() on every vertex, the tiny mirror's patch is solve(). The model never touches the real valley (no W.setSun, no W.*
// write); the lamp is labelled a model sun. One house slides in a groove across the mirror's path to the square.
// Round 5, slice 7 ("the rooms"): a real question, not a demonstration. The lamp-sun no longer slides freely under her hand: it moves on
// along its arc only after she has marked on the model where the mirror's patch will be at the end; the house slides into the mirror's
// path only after she has said whether the square stays lit. Both predictions are logged (S.model.pred). The slopes are painted with the
// game's own rock, forest and snow pictures and carry height lines (a plaster relief look); the patch is big enough to read (about 30 px
// at 1366x768). Help: as in the rooms (no hint before a try, a try between steps, "show me" plays and then puts everything back).
import * as THREE from 'three';
import gsap from 'gsap';
import { H } from '../world.js';
import { RM } from '../ui.js';
import { sfx } from '../audio.js';
import { makeRoomLight } from './light.js';
import { buildObstacles } from './places.js';
import { LIT_HOLD } from './tools.js';

const D2R = Math.PI / 180, V = (...a) => new THREE.Vector3(...a), clamp = THREE.MathUtils.clamp;
const SC = .0024, XC = 0, ZC = 22, X0 = -50, X1 = 50, Z0 = -95, Z1 = 140, NX = 118, NZ = 51;   // world units -> metres; the cut (x, z in units); grid
const EL = [4, 62], EL0 = 10, STEP = 12;              // the lamp's arc (degrees above the horizon), its start (the winter noon sun here), one run
const HIT_R = 6;                                      // the model square's radius in world units (the big mirror's "in the square", day.js)
const MSIZE = .007, MARK_OK = .016;                   // the tiny mirror's size (metres; its patch reads ~30 px); a mark this close is right
// world (x, z) -> model (mx, mz): the model is turned so north-south runs left-right on the bench (south, the sun's side, on the right)
const toM = (x, z) => ({ x: (z - ZC) * SC, z: -(x - XC) * SC });
const fromM = (mx, mz) => ({ x: XC - mz / SC, z: ZC + mx / SC });
export const lampDir = el => V(Math.cos(el * D2R), Math.sin(el * D2R), 0);    // from the model toward its sun (the real sun at noon is due south)
export const normalOf = (yaw, tilt) => V(Math.sin(yaw * D2R) * Math.cos(tilt * D2R), Math.sin(tilt * D2R), Math.cos(yaw * D2R) * Math.cos(tilt * D2R));
const anglesOf = n => ({ yaw: Math.atan2(n.x, n.z) / D2R, tilt: Math.asin(clamp(n.y, -1, 1)) / D2R });

export function makeModel(K, R) {
  const { h, plain } = K, W = K.W;
  const MS = () => { const s = (K.S.model ||= { el: EL0, mirror: null, yaw: 0, tilt: 60, house: 1, tool: 'sun', path: false, done: false, help: 'alone', hint: 0, rest: 0, moves: 0, blocksSaid: false });
    s.pred ||= { sun: [], house: [] }; s.tries ??= 0; s.hintAt ??= 0; if (s.mark === undefined) s.mark = null; return s; };
  const plans = () => (K.S.plans ||= []);
  // ---- the height table (the game's own terrain), metres, row-major over (mx, mz)
  const mx0 = (Z0 - ZC) * SC, mx1 = (Z1 - ZC) * SC, mz0 = -(X1 - XC) * SC, mz1 = -(X0 - XC) * SC;
  const HT = new Float32Array(NX * NZ); let top = 0;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const mx = mx0 + (mx1 - mx0) * i / (NX - 1), mz = mz0 + (mz1 - mz0) * j / (NZ - 1), w = fromM(mx, mz), y = H(w.x, w.z) * SC; HT[j * NX + i] = y; top = Math.max(top, y); }
  function hM(mx, mz) {
    const fi = clamp((mx - mx0) / (mx1 - mx0) * (NX - 1), 0, NX - 1.001), fj = clamp((mz - mz0) / (mz1 - mz0) * (NZ - 1), 0, NZ - 1.001), i = fi | 0, j = fj | 0, a = fi - i, b = fj - j;
    return (HT[j * NX + i] * (1 - a) + HT[j * NX + i + 1] * a) * (1 - b) + (HT[(j + 1) * NX + i] * (1 - a) + HT[(j + 1) * NX + i + 1] * a) * b;
  }
  const e = .002, nM = (x, z) => V(hM(x - e, z) - hM(x + e, z), 2 * e, hM(x, z - e) - hM(x, z + e)).normalize();
  // ---- the set the rule reads: the field, the square (the target), the houses (one slides), the mirror
  const sq = toM(0, .4), sqY = hM(sq.x, sq.z), R_SQ = HIT_R * SC;
  const box = (id, x, y0, y1, z, hw, hd) => ({ id, x, z, hw, hd, s: 0, c: 1, y0, y1 });
  const target = box('target', sq.x, sqY - .0008, sqY + .0012, sq.z, R_SQ, R_SQ);
  const M2 = W.mirrors[1], ledge = toM(M2.pos.x, M2.pos.z);
  // the groove: across the line from the ledge to the square, on the square's near edge (a house there stands in the light's way)
  const u = new THREE.Vector2(ledge.x - sq.x, ledge.z - sq.z).normalize(), perp = new THREE.Vector2(-u.y, u.x), GC = { x: sq.x + u.x * .011, z: sq.z + u.y * .011 }, GL = .034;
  const HW = .0055, HH = .016;
  const grooveAt = v => ({ x: GC.x + perp.x * GL * v, z: GC.z + perp.y * GL * v });
  const slideBox = box('house', 0, 0, 0, 0, HW, HW), mirrorBox = { id: 'mirror', off: true, x: 0, z: 0, hw: 0, hd: 0, s: 0, c: 1, y0: 0, y1: 0 };
  // a few tiny houses where the town's real houses stand nearest the square (model houses are bigger than true scale, as on any model)
  const town = buildObstacles(W).filter(b => b.tall > 0).map(b => ({ b, d: Math.hypot(b.x, b.z) })).sort((a, c) => a.d - c.d);
  const fixed = []; for (const { b } of town) { const m = toM(b.x, b.z); if (fixed.some(f => Math.hypot(f.x - m.x, f.z - m.z) < .02) || Math.hypot(m.x - GC.x, m.z - GC.z) < .028 || Math.hypot(m.x - sq.x, m.z - sq.z) < .02) continue; fixed.push(m); if (fixed.length >= 5) break; }
  const houseBoxes = fixed.map((m, i) => { const y = hM(m.x, m.z); return box('h' + i, m.x, y - .001, y + HH, m.z, HW, HW); });
  const set = { boxes: [target, slideBox, mirrorBox, ...houseBoxes], lamp: { dir: lampDir(EL0), on: true }, mirror: { p: V(), n: V(0, 1, 0), size: MSIZE }, spread: .014, reach: 1.2,
    field: { h: hM, n: nM, x0: mx0, x1: mx1, z0: mz0, z1: mz1, top: top + .001, step: .0025 } };
  const rule = makeRoomLight(set);

  // ---- the scene: the R19 bench photo as the backdrop, the model on its board, seen from above the bench
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(31, 16 / 9, .02, 10);
  cam.position.set(0.06, .44, .74); cam.lookAt(0.05, .0, -.02);   // R8d: a little lower and further (the patch still ~30 px at 1366x768)
  const blank = new THREE.DataTexture(new Uint8Array([200, 205, 215, 255]), 1, 1); blank.needsUpdate = true;
  const softT0 = stops => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [a, c] of stops) r.addColorStop(a, c); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tl = new THREE.TextureLoader(), tex = (f, rep = true, uni) => { const t = tl.load(K.asset(f), () => { if (uni) uni.value = t; R.dirty(); }); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  // R8d (design audit 27): the backdrop is the owner's empty bench (R19), softened like a close-up's depth of field, so the model stands on
  // the bench as a crafted object: a plaster relief on a wooden plinth, the R42 model houses, a small brass lamp on a brass arc
  const bg = tex('img/open/model/bench.webp', false); scene.background = bg;
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x40332a, 1.9));
  // the terrain: painted with the game's own slope pictures (snow on the flat, rock on the steep, the spruce band low on the walls, the river)
  // by weights per vertex, height lines every 50 m like a plaster relief, times the rule's light per vertex (lit, or in the model's shade)
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(NX * NZ * 3), light = new Float32Array(NX * NZ * 3), wts = new Float32Array(NX * NZ * 4), nrm = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, mx = mx0 + (mx1 - mx0) * i / (NX - 1), mz = mz0 + (mz1 - mz0) * j / (NZ - 1), y = HT[k], n = nM(mx, mz), w = fromM(mx, mz);
    pos.set([mx, y, mz], k * 3); nrm.push(n);
    const steep = 1 - n.y, hU = y / SC;
    let fo = hU > 4 && hU < 40 && steep > .08 ? clamp((steep - .08) * 5, 0, .85) : 0, ro = steep > .32 ? clamp((steep - .32) * 4, 0, 1) : 0, ri = Math.abs(w.z - 16) < 1.2 && Math.abs(w.x) < 60 ? 1 : 0;
    ro = Math.max(ro, steep > .2 ? .35 : 0); const sn = Math.max(0, 1 - fo - ro);
    wts.set(ri ? [0, 0, 0, 1] : [sn, ro, fo, 0], k * 4);
  }
  const idx = []; for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; idx.push(a, c, b, b, c, d); }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('light', new THREE.BufferAttribute(light, 3)); geo.setAttribute('wts', new THREE.BufferAttribute(wts, 4));
  const terrainMat = new THREE.ShaderMaterial({
    uniforms: { tSnow: { value: blank }, tRock: { value: blank }, tForest: { value: blank } },
    vertexShader: `attribute vec3 light; attribute vec4 wts; varying vec3 vL; varying vec4 vW; varying vec2 vUv; varying float vH;
      void main(){ vL = light; vW = wts; vUv = position.xz / 0.07; vH = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tSnow, tRock, tForest; varying vec3 vL; varying vec4 vW; varying vec2 vUv; varying float vH;
      void main(){ vec3 s = texture2D(tSnow, vUv * .6).rgb * vec3(.98, 1., 1.04), r = texture2D(tRock, vUv).rgb, f = texture2D(tForest, vUv * 1.4).rgb;
        vec3 c = (s * vW.x + r * vW.y + f * vW.z + vec3(.12, .22, .32) * vW.w) / max(.001, vW.x + vW.y + vW.z + vW.w);
        float fh = vH / 0.012, g = abs(fract(fh - .5) - .5) / max(fwidth(fh), 1e-4); c *= 1.0 - .2 * (1.0 - min(g, 1.0));
        gl_FragColor = vec4(c * vL, 1.0);
        #include <colorspace_fragment>
      }` });
  const terrain = new THREE.Mesh(geo, terrainMat); scene.add(terrain);
  for (const [u, f] of [['tSnow', 'snow-clean'], ['tRock', 'slope-rock'], ['tForest', 'slope-forest']]) tex('img/look/' + f + '.webp', true, terrainMat.uniforms[u]);
  // the cut-away sides (rock strata) and the board under the model (a plank board, the R21 picture's wood)
  // R8d: the cut-away sides are cast plaster (the cellar photo's plaster, lightened)
  const plasterT = tex('img/open/rooms/cellar.webp'); plasterT.repeat.set(.03, .03); plasterT.offset.set(.45, .45);   // only the plain plaster of the wall
  const skirt = (() => { const p = [], c = [], uv = []; const edge = (pts) => { for (let q = 0; q < pts.length - 1; q++) { const [a, b] = [pts[q], pts[q + 1]]; p.push(a.x, a.y, a.z, b.x, b.y, b.z, a.x, -.012, a.z, b.x, b.y, b.z, b.x, -.012, b.z, a.x, -.012, a.z); for (const [q2, y] of [[a, a.y], [b, b.y], [a, -.012], [b, b.y], [b, -.012], [a, -.012]]) { uv.push((q2.x + q2.z) / .06, y / .06); c.push(1.85, 1.8, 1.7); } } };
    const row = j => [...Array(NX)].map((_, i) => V(...pos.slice((j * NX + i) * 3, (j * NX + i) * 3 + 3))), colm = i => [...Array(NZ)].map((_, j) => V(...pos.slice((j * NX + i) * 3, (j * NX + i) * 3 + 3)));
    edge(row(NZ - 1)); edge(row(0).reverse()); edge(colm(0)); edge(colm(NX - 1).reverse());
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: plasterT, roughness: .95, side: THREE.DoubleSide })); })();
  scene.add(skirt);
  const wood = tex('img/open/props2/board-front.webp', false); wood.repeat.set(.7, .55); wood.offset.set(.15, .25);
  const board = new THREE.Mesh(new THREE.BoxGeometry(mx1 - mx0 + .05, .03, mz1 - mz0 + .05), new THREE.MeshStandardMaterial({ map: wood, roughness: .7 })); board.position.set((mx0 + mx1) / 2, -.027, (mz0 + mz1) / 2); scene.add(board);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(mx1 - mx0 + .062, .008, mz1 - mz0 + .062), new THREE.MeshStandardMaterial({ map: wood, color: 0x6b4a30, roughness: .6 })); lip.position.set((mx0 + mx1) / 2, -.045, (mz0 + mz1) / 2); scene.add(lip);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(mx1 - mx0 + .2, mz1 - mz0 + .16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softT0([[0, 'rgba(20,12,6,.55)'], [.7, 'rgba(20,12,6,.25)'], [1, 'rgba(20,12,6,0)']]), transparent: true, depthWrite: false })); contact.position.set((mx0 + mx1) / 2, -.049, (mz0 + mz1) / 2 + .01); scene.add(contact);
  // the square: a gold ring on the snow; the tiny houses (painted wooden blocks with a pitched roof, the town's colours)
  const ring = new THREE.Mesh(new THREE.RingGeometry(R_SQ * .8, R_SQ, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: .95, depthWrite: false })); ring.position.set(sq.x, sqY + .0012, sq.z); ring.renderOrder = 3; scene.add(ring);
  // R8d: the houses are the owner's R42 model houses (cut-outs on a little plaster footing), turned to face the camera
  const HPIC = [[1, 172], [5, 190], [3, 171], [2, 184], [6, 181], [4, 170]], hMats = HPIC.map(([n]) => new THREE.MeshStandardMaterial({ map: tex(`img/open/model/house-${n}.webp`, false), alphaTest: .4, roughness: .85, side: THREE.DoubleSide }));
  const footM = new THREE.MeshStandardMaterial({ map: plasterT, color: 0xd8d2c8, roughness: .95 });
  function house(i) {
    const g = new THREE.Group(), hh = HH * 1.15, w = hh * HPIC[i][1] / 200, card = new THREE.Mesh(new THREE.PlaneGeometry(w, hh).translate(0, hh / 2, 0), hMats[i]);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(HW * 1.15, HW * 1.25, .0016, 12).translate(0, .0004, 0), footM);
    card.onBeforeRender = () => { card.rotation.y = Math.atan2(cam.position.x - g.position.x, cam.position.z - g.position.z) - g.rotation.y; };
    g.add(foot, card); return g;
  }
  houseBoxes.forEach((b, i) => { const g = house(i % 5); g.position.set(b.x, b.y0 + .001, b.z); scene.add(g); });
  const moving = house(5); scene.add(moving);
  // where the house will stand for her question: a dashed outline in the groove
  const slot = new THREE.Mesh(new THREE.RingGeometry(HW * 1.25, HW * 1.6, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x00aeef, transparent: true, opacity: .9, depthTest: false })); slot.renderOrder = 9; slot.visible = false; scene.add(slot);
  // the lamp on its brass arc (behind the model): a bulb and its glow; the arc's two ends are the lowest and the highest sun it allows
  const ARC_R = .42, ARC_Z = -.16;
  // R8d: the model's sun is a small brass lamp (a lathe-turned reflector round its bulb) riding on the brass arc; the arc's foot stands in a
  // wooden block. Polished brass reflects the bench photo (as its environment); the wood's grain breaks the polish up a little
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xd8ae62, metalness: 1, roughness: .3, clearcoat: .6, map: wood, side: THREE.DoubleSide });
  tl.load(K.asset('img/open/model/bench.webp'), t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; brass.envMap = t; brass.envMapIntensity = 1.4; brass.needsUpdate = true; R.dirty(); });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(ARC_R, .0028, 8, 72, (EL[1] - EL[0]) * D2R).rotateZ(EL[0] * D2R), brass); arc.position.set(0, 0, ARC_Z); scene.add(arc);
  { const blk = new THREE.Mesh(new THREE.BoxGeometry(.03, .018, .03), new THREE.MeshStandardMaterial({ map: wood, color: 0x7a5434, roughness: .6 })); blk.position.set(ARC_R * Math.cos(EL[0] * D2R), -.033, ARC_Z); scene.add(blk); }
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.0035, .0045, .03, 12).translate(0, -.015, 0), brass); post.position.set(ARC_R * Math.cos(EL[0] * D2R), 0, ARC_Z); scene.add(post);
  const softT = stops => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [a, c] of stops) r.addColorStop(a, c); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const lamp = new THREE.Group(), bulb = new THREE.Mesh(new THREE.SphereGeometry(.0075, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c8 }));
  const shade = new THREE.Group(); { const prof = []; for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new THREE.Vector2(.005 + .013 * Math.sqrt(t), -.011 + .02 * t)); }
    shade.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 28), brass), new THREE.Mesh(new THREE.CylinderGeometry(.0045, .0055, .008, 16).translate(0, -.014, 0), brass), new THREE.Mesh(new THREE.TorusGeometry(.0182, .0011, 6, 32).rotateX(Math.PI / 2).translate(0, .009, 0), brass)); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softT([[0, 'rgba(255,250,230,1)'], [.3, 'rgba(255,220,150,.6)'], [1, 'rgba(255,200,120,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.setScalar(.09); lamp.add(bulb, shade, glow); scene.add(lamp);
  // the tiny mirror on its pin, its patch, the path aid (gold in, cyan out), her mark (a flag)
  const mir = new THREE.Group(); mir.rotation.order = 'YXZ'; const glass = new THREE.Mesh(new THREE.CircleGeometry(MSIZE, 28), new THREE.MeshStandardMaterial({ color: 0xdfefff, metalness: .9, roughness: .08, emissive: 0x6c8aa8, emissiveIntensity: .6 })), back = new THREE.Mesh(new THREE.CircleGeometry(MSIZE * 1.15, 28), new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: .8 }));
  back.rotation.y = Math.PI; back.position.z = -.0004; mir.add(glass, back); const pin = new THREE.Mesh(new THREE.CylinderGeometry(.0008, .0008, .009, 6).translate(0, -.0045, 0), new THREE.MeshStandardMaterial({ color: 0x555555 })); scene.add(mir, pin);
  const mRing = new THREE.Mesh(new THREE.RingGeometry(.016, .018, 36), new THREE.MeshBasicMaterial({ color: 0x00aeef, depthTest: false, transparent: true })); mRing.renderOrder = 9; scene.add(mRing);
  const patch = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: softT([[0, 'rgba(255,255,240,1)'], [.62, 'rgba(255,240,180,.95)'], [.82, 'rgba(255,215,120,.55)'], [1, 'rgba(255,200,100,0)']]), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); patch.renderOrder = 8; patch.visible = false; scene.add(patch);
  const rod = c => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0011, .0011, 1, 6).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: .92 })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; };
  const rIn = rod(0xffb000), rOut = rod(0x00aeef), span = (m, a, b) => { m.position.copy(a); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b)); m.visible = true; };
  const flag = new THREE.Group(); { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.0009, .0009, .026, 6).translate(0, .013, 0), new THREE.MeshBasicMaterial({ color: 0x17365e })), cloth = new THREE.Mesh(new THREE.PlaneGeometry(.013, .009).translate(.0065, .022, 0), new THREE.MeshBasicMaterial({ color: 0x00aeef, side: THREE.DoubleSide })); flag.add(pole, cloth); } flag.visible = false; scene.add(flag);

  // ---- the state -> the set -> the rule's answer (the shadow on every vertex, the patch)
  let sol = null, onT = false, sqLit = false, shadeKey = '', demo = null, run = null;
  function shadeTerrain(dir) {
    const key = dir.y.toFixed(5); if (key === shadeKey) return; shadeKey = key;
    const P = V();
    for (let k = 0; k < NX * NZ; k++) {
      P.set(pos[k * 3], pos[k * 3 + 1] + .0004, pos[k * 3 + 2]); const lit = rule.lampAt(P, 'house'), n = nrm[k];   // the moving house is a block on the model; it does not shade the valley's slopes
      const f = lit ? .72 + .5 * Math.max(0, n.dot(dir)) : .4;
      light[k * 3] = f * (lit ? 1.04 : .8); light[k * 3 + 1] = f * (lit ? 1 : .88); light[k * 3 + 2] = f * (lit ? .9 : 1.25);
    }
    geo.attributes.light.needsUpdate = true;
  }
  function apply() {
    const s = MS(), dir = lampDir(s.el); set.lamp.dir.copy(dir);
    lamp.position.set(ARC_R * Math.cos(s.el * D2R), ARC_R * Math.sin(s.el * D2R), ARC_Z); shade.lookAt(lamp.position.clone().sub(dir)); shade.rotateX(Math.PI / 2);
    const g = grooveAt(s.house), gy = hM(g.x, g.z); Object.assign(slideBox, { x: g.x, z: g.z, y0: gy - .001, y1: gy + HH }); moving.position.set(g.x, gy + .001, g.z);
    shadeTerrain(dir);
    if (s.mirror) { const [x, z] = s.mirror, y = hM(x, z) + .009; set.mirror.p.set(x, y, z); set.mirror.n.copy(normalOf(s.yaw, s.tilt)); mir.position.copy(set.mirror.p); mir.rotation.set(-s.tilt * D2R, s.yaw * D2R, 0); pin.position.copy(set.mirror.p); mir.visible = pin.visible = true; mRing.position.copy(set.mirror.p); mRing.lookAt(cam.position); mRing.visible = !s.moves && !s.done; }
    else { mir.visible = pin.visible = mRing.visible = false; }
    sol = s.mirror ? rule.solve() : null; const P = sol?.patch;
    patch.visible = !!P; if (P) { patch.position.copy(P.p).addScaledVector(P.n, .0006); patch.quaternion.setFromUnitVectors(V(0, 0, 1), P.n); patch.scale.setScalar(P.r); }
    onT = !!P && P.id === 'target';
    if ((s.path || demo) && sol?.toMirror) { span(rIn, set.mirror.p.clone().addScaledVector(dir, .25), set.mirror.p); if (sol.hit) span(rOut, set.mirror.p, sol.hit.p); else rOut.visible = false; } else rIn.visible = rOut.visible = false;
    sqLit = rule.lampAt(V(sq.x, sqY + .0006, sq.z), 'house');
    if (s.mark) { flag.visible = true; const [x, z] = s.mark; flag.position.set(x, hM(x, z), z); } else flag.visible = false;
    if (s.slot != null) { const g2 = grooveAt(s.slot); slot.visible = true; slot.position.set(g2.x, hM(g2.x, g2.z) + .001, g2.z); } else slot.visible = false;
    R.dirty();
  }

  // ---- talking, the bar, the help ladder (on request only, after a try)
  const sayL = (key, mood = 'curious', v) => R.say(key, mood, [], v);
  function idea(key, deedIdea) { const n = deedIdea ? R.gain(deedIdea) : false; R.idea(h(key) + (n === true ? ' ' + h('saved') : '')); }
  const helpReady = s => s.tries >= 1 && s.tries > (s.hintAt || 0) && !s.done && !demo && !run;
  let tryT = 0; const tryLater = () => { clearTimeout(tryT); tryT = setTimeout(() => { MS().tries++; K.save(); R.rebar(); }, 700); };
  function bar() {
    const s = MS(), B = (id, l, o = {}) => `<button type="button" class="btn${o.cls ? ' ' + o.cls : ''}" id="${id}"${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ''}${o.dis ? ' disabled' : ''}><span class="l">${h(l)}</span></button>`;
    const tool = t => B('mT_' + t, 'r5.model.tool.' + t, { pressed: s.tool === t, dis: !!run || !!demo });
    const busy = !!run || !!demo;
    // R8d (design audit 27): the bar holds the three tools and the one main action of the tool in hand (the sun: move it on; the mirror:
    // its light's path, it turns by drag or the arrow keys; the house: the question's two answers, or its two slides). The rest (the sun
    // back to its start, save, reset, help) is a quiet column in the corner (barMore), still one click away
    const steps = s.tool === 'sun' ? B('mRun', 'r5.model.run', { cls: s.mark ? 'primary' : '', dis: busy || s.el >= EL[1] - .01 })
      : s.tool === 'mirror' ? B('mPath', s.path ? 'r5.job.pathOff' : 'r5.job.pathOn', { pressed: s.path, dis: !s.mirror || busy })
      : s.housePred ? B('mHL', 'r5.model.houseA', { dis: busy }) + B('mHR', 'r5.model.houseB', { dis: busy }) : s.done ? B('mHYes', 'r5.model.houseYes', { dis: busy }) + B('mHNo', 'r5.model.houseNo', { dis: busy }) : '';
    return `<div class="g">${tool('sun')}${tool('mirror')}${tool('house')}</div>${steps ? `<div class="g">${steps}</div>` : ''}`;
  }
  function barMore() {
    const s = MS(), busy = !!run || !!demo, B = (id, l, o = {}) => `<button type="button" class="btn" id="${id}"${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ''}${o.dis ? ' disabled' : ''}><span class="l">${h(l)}</span></button>`;
    const helpB = s.tries >= 1 && !s.done ? B('mHelp', s.hint >= 3 ? 'r5.job.showBtn' : 'r5.job.help', { dis: !helpReady(s) }) : '';
    return helpB + (s.tool === 'sun' ? B('mBack', 'r5.model.back', { dis: busy || s.el <= EL0 + .01 }) : '') + (s.tool !== 'mirror' ? B('mPath', s.path ? 'r5.job.pathOff' : 'r5.job.pathOn', { pressed: s.path, dis: !s.mirror || busy }) : '')
      + B('mSave', 'r5.model.save', { dis: !s.mirror || busy }) + B('mReset', 'r5.model.reset', { dis: busy });
  }
  function wire(rebar) {
    const s = MS(), on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = () => { sfx('click'); f(); rebar(); document.getElementById(id)?.focus({ preventScroll: true }); }; };
    for (const t of ['sun', 'mirror', 'house']) on('mT_' + t, () => { s.tool = t; K.save(); apply(); sayL(t === 'sun' ? (s.mark ? 'r5.model.runReady' : 'r5.model.runAsk') : t === 'mirror' ? (s.mirror ? 'r5.model.mirrorTurn' : 'r5.model.mirrorHow') : !s.done ? 'r5.model.houseFirst' : s.housePred ? 'r5.model.houseHow' : houseAsk()); });
    on('mRun', () => { if (!s.mark) { sayL('r5.model.runAsk'); return; } startRun(); });
    on('mBack', () => { if (run || demo) return; s.el = EL0; s.mark = null; apply(); K.save(); sayL('r5.model.backDone'); });
    on('mL', () => { turn(-2, 0, true); tryLater(); }); on('mR', () => { turn(2, 0, true); tryLater(); }); on('mU', () => { turn(0, 2, true); tryLater(); }); on('mD', () => { turn(0, -2, true); tryLater(); });
    on('mHL', () => slideHouse(-.12)); on('mHR', () => slideHouse(.12));
    on('mHYes', () => houseRun(true)); on('mHNo', () => houseRun(false));
    on('mPath', () => { s.path = !s.path; K.save(); apply(); });
    on('mSave', savePlan); on('mReset', reset); on('mHelp', help);
  }
  // ---- prediction 1: the lamp-sun moves on along its arc only after her mark: where will the mirror's patch be at the end?
  function startRun() {
    const s = MS(); if (run || demo || !s.mark) return;
    const from = s.el, to = Math.min(EL[1], s.el + STEP), sqB = sqLit; s.tries++;
    sayL('r5.model.runSet'); const o = { el: from };
    run = gsap.to(o, { el: to, duration: RM ? .01 : 1.6, ease: 'power1.inOut', onUpdate: () => { s.el = o.el; apply(); }, onComplete: () => {
      run = null; s.el = to; apply();
      const P = sol?.patch, [mx, mz] = s.mark, d = P ? Math.hypot(P.p.x - mx, P.p.z - mz) : null, right = d != null && d <= Math.max(MARK_OK, P.r * 1.4);
      s.pred.sun.push({ from: Math.round(from), to: Math.round(to), mark: s.mark.map(v => +v.toFixed(4)), end: P ? [+P.p.x.toFixed(4), +P.p.z.toFixed(4)] : null, d: d == null ? null : +d.toFixed(4), right }); s.pred.sun = s.pred.sun.slice(-8);
      s.mark = null; K.save();
      R.say(P ? (right ? 'r5.model.runRight' : 'r5.model.runOff') : 'r5.model.runNone', right ? 'pleased' : 'curious', []);
      if (sqB !== sqLit) { const el = document.getElementById('rSay'); if (el) el.innerHTML += ' ' + h(sqLit ? 'r5.model.sqSun' : 'r5.model.sqShade'); if (!s.blocksSaid) { s.blocksSaid = true; idea('r5.model.idea.blocks', 'blocks'); } }
      K.save(); R.rebar(); } });
    R.rebar();
  }
  // ---- prediction 2: the house slides to the marked slot in the groove only after she says whether the square stays lit
  function crossing() {   // where the line from the mirror to the square crosses the groove (as a groove place, -1..1)
    const s = MS(); if (!s.mirror) return 0; const [ax, az] = s.mirror, dx = sq.x - ax, dz = sq.z - az, ex = perp.x * GL, ez = perp.y * GL, det = dx * (-ez) - dz * (-ex);
    if (Math.abs(det) < 1e-9) return 0; const rx = GC.x - ax, rz = GC.z - az, v = (dx * rz - dz * rx) / det; return clamp(v, -.95, .95);
  }
  function houseAsk() { const s = MS(); s.slot = crossing(); apply(); return 'r5.model.houseAsk'; }
  function houseRun(yes) {
    const s = MS(); if (run || demo || !s.done) return; const v = s.slot ?? crossing(), from = s.house, o = { v: from };
    run = gsap.to(o, { v, duration: RM ? .01 : 1.2, ease: 'power2.inOut', onUpdate: () => { s.house = o.v; apply(); }, onComplete: () => {
      run = null; s.house = v; apply(); const lit = onT, right = lit === yes; s.housePred = true; s.slot = null; s.tries++;
      s.pred.house.push({ said: yes ? 'lit' : 'dark', lit, right, at: +v.toFixed(3) }); s.pred.house = s.pred.house.slice(-8); K.save(); apply();
      R.say(lit ? 'r5.model.houseLit' : 'r5.model.houseDark', 'curious', []); const el = document.getElementById('rSay'); if (el) el.innerHTML += ' ' + h(right ? 'r5.model.predRight' : 'r5.model.predWrong');
      R.rebar(); } });
    R.rebar();
  }
  function turn(dy, dt, move) { const s = MS(); if (!s.mirror || demo || run) return; s.yaw = ((s.yaw + dy + 540) % 360) - 180; s.tilt = clamp(s.tilt + dt, -30, 89); if (move) s.moves++; apply(); saveSoon(); }
  function slideHouse(d) { const s = MS(), was = onT; if (run || demo) return; s.house = clamp(s.house + d, -1, 1); apply(); saveSoon(); if (sol?.patch?.id === 'house' && was) sayL('r5.model.houseCut', 'curious'); }
  let saveT = 0; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => K.save(), 300); };
  function placeMirror(x, z) {
    const s = MS(); if (x < mx0 + .01 || x > mx1 - .01 || z < mz0 + .01 || z > mz1 - .01) return;
    const first = !s.mirror; s.mirror = [x, z]; s.moves++; s.tries++; apply(); K.save(); R.rebar();
    sayL(sol && sol.why === 'blocked' ? 'r5.model.mirrorShade' : first ? 'r5.model.mirrorTurn' : 'r5.model.mirrorMoved');
  }
  function placeMark(x, z) { const s = MS(); s.mark = [x, z]; apply(); K.save(); sayL('r5.model.runReady'); R.rebar(); }
  function help() {
    const s = MS(); if (!helpReady(s)) return; s.hintAt = s.tries;
    if (s.hint >= 3) { showMe(); return; }
    s.hint++; if (s.help === 'alone') s.help = 'hinted'; R.helpUp('model', s.help); K.S.prof.hints = (K.S.prof.hints || 0) + 1; K.save();
    sayL('r5.model.h' + s.hint);
  }
  // the rule user's answer: the mirror on the ledge, turned halfway between the lamp and the square (at the lamp's height now)
  function solution() { const s = MS(), p = s.mirror ? set.mirror.p.clone() : V(ledge.x, hM(ledge.x, ledge.z) + .009, ledge.z), t = V(sq.x, sqY, sq.z); return anglesOf(lampDir(s.el).add(t.sub(p).normalize()).normalize()); }
  // "show me": the mirror to the lit ledge, turned to the answer, the house out of the way; it holds, then everything goes back as it was
  function showMe() {
    const s = MS(); s.help = 'shown'; R.helpUp('model', 'shown'); K.save(); sayL('r5.model.show');
    const keep = { el: s.el, mirror: s.mirror && s.mirror.slice(), yaw: s.yaw, tilt: s.tilt, house: s.house, path: s.path };
    if (!s.mirror || !rule.lampAt(set.mirror.p, 'mirror')) s.mirror = [ledge.x, ledge.z];
    s.house = 1; if (!rule.lampAt(V(ledge.x, hM(ledge.x, ledge.z) + .009, ledge.z), 'mirror')) s.el = EL0; apply();
    const a = solution(), o = { yaw: s.yaw, tilt: s.tilt }, d = ((a.yaw - o.yaw + 540) % 360) - 180, go = RM ? .01 : 1.4;
    const back = () => { demo = null; Object.assign(s, keep); s.rest = 0; K.save(); apply(); sayL('r5.model.shown'); R.rebar(); };
    demo = gsap.timeline({ onComplete: back }).to(o, { yaw: o.yaw + d, tilt: a.tilt, duration: go, ease: 'power2.inOut', onUpdate: () => { s.yaw = o.yaw; s.tilt = o.tilt; apply(); } }).to({}, { duration: RM ? .4 : 1.8 });
    apply(); R.rebar();
  }
  function stopDemo() { if (demo) demo.progress(1); if (run) run.progress(1); }
  function reset() { const s = MS(); if (demo || run) return; Object.assign(s, { el: EL0, mirror: [ledge.x, ledge.z], yaw: 0, tilt: 60, house: 1, mark: null, slot: null, rest: 0 }); apply(); K.save(); sayL('r5.model.resetDone'); }
  function succeed() {
    const s = MS(); s.rest = 0; if (s.done) return; s.done = true; s.okOnce = true; K.save(); sfx('good'); R.helpUp('model', s.help, true);
    sayL('r5.model.done', 'pleased'); idea('r5.model.idea.reflect', s.help !== 'shown' ? 'reflect' : null); R.rebar();
  }
  // "save this plan": the arrangement, what it did (honestly), a small picture; the journal keeps it, the engineer and Thor mention it later
  function savePlan() {
    const s = MS(); if (!s.mirror) return;
    let pic = ''; try { R.renderNow(); const src = R.canvas(), c = document.createElement('canvas'); c.width = 192; c.height = 108; c.getContext('2d').drawImage(src, 0, 0, 192, 108); pic = c.toDataURL('image/jpeg', .72); } catch {}
    const worked = onT, why = !sol?.toMirror ? (sol?.why === 'back' ? 'back' : 'dark') : sol?.patch?.id === 'house' ? 'house' : onT ? 'ok' : 'miss';
    const P = plans(); P.push({ el: Math.round(s.el), mirror: s.mirror.map(v => +v.toFixed(4)), yaw: +s.yaw.toFixed(1), tilt: +s.tilt.toFixed(1), house: s.house, worked, why, day: K.S.day, t: K.S.t, pic });
    while (P.length > 4) P.shift();
    K.S.planAck = Math.min(K.S.planAck || 0, P.length - 1); K.save(); sfx('found'); sayL(worked ? 'r5.model.savedOk' : 'r5.model.savedNo', 'pleased');
  }

  // ---- input: the pointer on the canvas (rooms.js forwards it), keys
  const ray = new THREE.Raycaster(); let drag = null;
  const pick = (e, rect) => { ray.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1), cam); return ray; };
  function down(e, rect) { if (demo || run) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; }
  function move(e, rect) {
    if (!drag || e.pointerId !== drag.id) return; const s = MS(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved < 4) return;
    if (s.tool === 'mirror' && s.mirror) turn(dx * .3, -dy * .3, false);
    else if (s.tool === 'house' && s.housePred) { const r = pick(e, rect), hit = r.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -(hM(GC.x, GC.z) + .006)), V()); if (hit) { const was = onT; s.house = clamp(((hit.x - GC.x) * perp.x + (hit.z - GC.z) * perp.y) / GL, -1, 1); apply(); saveSoon(); if (sol?.patch?.id === 'house' && was && !drag.cut) { drag.cut = true; sayL('r5.model.houseCut'); } } }
  }
  function up(e, rect) {
    if (!drag || e.pointerId !== drag.id) return; const s = MS(), was = drag; drag = null;
    if (was.moved >= 4) { if (s.tool === 'mirror') { s.moves++; s.tries++; saveSoon(); R.rebar(); } return; }
    const hit = pick(e, rect).intersectObject(terrain)[0]; if (!hit) return;
    if (s.tool === 'sun') placeMark(hit.point.x, hit.point.z);
    else if (s.tool === 'mirror') placeMirror(hit.point.x, hit.point.z);
  }
  function key(e) {
    const s = MS(), f = e.shiftKey ? 5 : 1, k = e.code;
    if (s.tool === 'mirror') { const m = { ArrowLeft: [-f, 0], ArrowRight: [f, 0], ArrowUp: [0, f], ArrowDown: [0, -f] }[k]; if (m) { turn(m[0], m[1], true); tryLater(); return true; } }
    if (s.tool === 'house' && s.housePred && (k === 'ArrowLeft' || k === 'ArrowRight')) { slideHouse(k === 'ArrowLeft' ? -.06 * f : .06 * f); return true; }
    return false;
  }
  function tick(dt) { const s = MS(); if (onT && !demo && !run) { s.rest = (s.rest || 0) + dt; if (s.rest >= LIT_HOLD) succeed(); } else s.rest = 0; }
  function enter() {
    const s = MS(); if (!s.mirror) s.mirror = [ledge.x, ledge.z];
    if (!s.seen) { s.seen = true; R.helpUp('model', s.help); }
    apply(); sayL(s.done ? 'r5.model.again' : 'r5.model.intro', s.done ? 'pleased' : 'curious');
  }
  return {
    scene, cam, apply, bar, barMore, wire, down, move, up, key, tick, enter, stopDemo, get demo() { return !!demo; }, get running() { return !!run; },
    // for the checks: what the rule says now, and where things are on the screen
    read() { const s = MS(); return { el: s.el, sqLit, onT, rest: s.rest, done: s.done, help: s.help, hint: s.hint, tries: s.tries, hintAt: s.hintAt, patch: sol?.patch ? { id: sol.patch.id, r: sol.patch.r, p: sol.patch.p.toArray() } : null, why: sol?.why || '', toMirror: !!sol?.toMirror, mirror: s.mirror, yaw: s.yaw, tilt: s.tilt, house: s.house, tool: s.tool, mark: s.mark, slot: s.slot ?? null, housePred: !!s.housePred, pred: JSON.parse(JSON.stringify(s.pred)), plans: plans().length, demo: !!demo, run: !!run, helpShown: !!document.getElementById('mHelp'), lit: (() => { let n = 0; for (let k = 0; k < NX * NZ; k++) if (light[k * 3 + 1] > .55) n++; return n / (NX * NZ); })() }; },
    // the shadow edge along the model's north-south line through the square: the first lit point going north from the south crest's foot
    edge() { let last = null; for (let i = 0; i < NX; i++) { const mx = mx0 + (mx1 - mx0) * i / (NX - 1), y = hM(mx, sq.z) + .0004; const lit = rule.lampAt(V(mx, y, sq.z), 'house'); if (last !== null && lit !== last) return +mx.toFixed(4); last = lit; } return null; },
    toScreen(p, rect) { const v = V(...p).project(cam); return { x: rect.left + (v.x * .5 + .5) * rect.width, y: rect.top + (-v.y * .5 + .5) * rect.height }; },
    points: () => ({ sq: [sq.x, sqY, sq.z], R_SQ, ledge: [ledge.x, hM(ledge.x, ledge.z), ledge.z], groove: [GC.x, hM(GC.x, GC.z), GC.z], lamp: lamp.position.toArray(), mirror: set.mirror.p.toArray(), house: moving.position.toArray(), patch: sol?.patch ? sol.patch.p.toArray() : null, patchR: sol?.patch?.r || 0 }),
    // the rule user's prediction: where the patch will be after one run, with the mirror as it stands (the same rule, the lamp one step on)
    predictRun() { const s = MS(), keep = s.el; s.el = Math.min(EL[1], s.el + STEP); apply(); const P = sol?.patch ? sol.patch.p.toArray() : null; s.el = keep; apply(); return P; },
    houseWill() { const s = MS(), keep = s.house; s.house = crossing(); apply(); const lit = onT; s.house = keep; apply(); return lit; },
    solution, probe(yaw, tilt) { const s = MS(), keep = [s.yaw, s.tilt]; s.yaw = yaw; s.tilt = tilt; apply(); const r = { onT, hit: sol?.hit?.id || null }; [s.yaw, s.tilt] = keep; apply(); return r; },
    dev(o) { Object.assign(MS(), o); apply(); },
  };
}
