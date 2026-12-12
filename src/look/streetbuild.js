// Painted street build (2026-12-02, Jonatan: "not a round, build a street"; brief painted-street-build-brief_2026-12-02.md). NOT game content:
// streetbuild.html is its own page (STREET=1 vite build adds it). The street that leaves the square at its north-east corner and runs east
// (the road at z -9.5, 110 m): 17 colour-block houses from the kit (src/look/kit.js), nine on the north side and eight on the south, all
// facing the street; fences between the yards, street lamps on both sides, Library props painted flat; Ingrid walks it with WASD / arrows.
// Today's picture houses on that stretch are hidden (their instance matrices zeroed); the square, its named fronts, the cafe and the station
// are untouched. Same seed: the same town every load. N swaps the new street and today's, P painted and photoreal.
// ?palette=real the earlier colours (default: unreal; K flips), ?street=old today's houses, ?look=0 photoreal, ?snap=0 no palette snap, ?n=1 only the first house (the thin slice), ?auto=1 Ingrid walks the street.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

{ let s = 1943; Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// never touch the game's save: ignore every 'rjukan-*' localStorage write
{ const set = Storage.prototype.setItem, rem = Storage.prototype.removeItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('rjukan-')) return; return set.call(this, k, v); }; Storage.prototype.removeItem = function (k) { if (String(k).startsWith('rjukan-')) return; return rem.call(this, k); }; }
const { World, H } = await import('../world.js'); const { Cam } = await import('../cam.js');
const { makeWalker } = await import('../open/walk.js'); const { buildObstacles, addSolids } = await import('../open/places.js');
const { walkFix } = await import('../open/walkfix.js'); const { S, reset } = await import('../open/state.js');
const { Kit, house, fence, COL } = await import('./kit.js');

const q = new URLSearchParams(location.search), $ = s => document.querySelector(s), el = $('#gl');
if (q.get('shot') === '1') document.body.classList.add('shot');
const world = new World(el); const cam = new Cam(world, el); world.setMoon(-45, 42);
world.alive(4); world.showMirrors(true); for (const M of world.mirrors) { M.on = false; world.updateMirror(M); } world.setSun(335, 14);
// the painted grade's colour for this street (Jonatan 2026-12-02: "colors are very opaque"): brighter and fully saturated by default; ?bright=0 the grade as in the game
const GR = { bright: { sat: +(q.get('sat') ?? 1.2), shade: +(q.get('shade') ?? .03), lift: +(q.get('lift') ?? 2.1) }, game: { sat: .68, shade: .28, lift: 1 } };
let BRIGHT = q.get('bright') !== '0'; const GRADE = { ...(BRIGHT ? GR.bright : GR.game) };
const SNAP = q.has('snap') ? +q.get('snap') : .8;
if (q.has('hour')) world.setSun(335, +q.get('hour'));
world.setAD({ look: q.get('look') != null ? +q.get('look') : 3, snap: SNAP, ...GRADE });

// ---- the street: road centre z -9.5 (PLAN.streets.z -95 m), the fronts 11.5 m either side of it ----
const ZC = -9.5, ZN = ZC - 1.15, ZS = ZC + 1.15;
const t0 = performance.now();
// one line per house: w (front width), storeys, the two colour blocks, trim, roof, door side, gable-to-street, porch, window extra, lit, chimney
const { ochre: O, red: R, white: Wh, green: G, navy: N, blue: B, navyWall: NW, greenWall: GW } = COL;
const NORTH = [ // west → east, front facing the street (south)
  { w: .78, storeys: 2, lower: R, upper: R, trim: Wh, roof: N, door: 1, porch: 1, win: 'box', winCol: GW, lit: 1, chimney: -.6 },
  { w: .7, storeys: 2, lower: GW, upper: O, trim: Wh, roof: R, door: -1, gable: 1, win: 'shutters', winCol: GW, chimney: .5 },
  { w: .86, storeys: 2, lower: Wh, upper: Wh, trim: G, roof: R, door: 1, porch: 1, win: 'shutters', winCol: GW, chimney: null },
  { w: .72, storeys: 1, lower: O, upper: O, trim: Wh, roof: G, door: -1, gable: 1, win: 'box', winCol: R, chimney: .4 },
  { w: .9, storeys: 3, lower: NW, upper: R, trim: Wh, roof: N, doorCol: O, door: 1, porch: 1, chimney: -.3 },
  { w: .74, storeys: 2, lower: Wh, upper: GW, trim: O, roof: R, door: -1, win: 'box', winCol: R, lit: 1, chimney: .6 },
  { w: .8, storeys: 2, lower: B, upper: B, trim: Wh, roof: R, door: 1, gable: 1, porch: 1, win: 'shutters', winCol: Wh, chimney: -.5 },
  { w: .7, storeys: 1, lower: R, upper: R, trim: Wh, roof: N, door: -1, win: 'box', winCol: GW, chimney: .3 },
  { w: .84, storeys: 2, lower: O, upper: Wh, trim: R, roof: G, door: 1, porch: 1, win: 'shutters', winCol: R, chimney: .5 },
];
const SOUTH = [ // west → east, front facing the street (north)
  { w: .74, storeys: 2, lower: Wh, upper: Wh, trim: R, roof: N, door: -1, gable: 1, porch: 1, win: 'box', winCol: R, chimney: .4 },
  { w: .84, storeys: 2, lower: O, upper: O, trim: Wh, roof: R, door: 1, win: 'shutters', winCol: GW, chimney: -.5 },
  { w: .7, storeys: 1, lower: GW, upper: GW, trim: Wh, roof: R, door: -1, porch: 1, win: 'box', winCol: O, lit: 1, chimney: .5 },
  { w: .8, storeys: 3, lower: R, upper: Wh, trim: N, roof: N, doorCol: G, door: 1, gable: 1, win: 'shutters', winCol: R, chimney: null },
  { w: .72, storeys: 2, lower: NW, upper: O, trim: Wh, roof: G, door: -1, porch: 1, win: 'box', winCol: R, chimney: -.4 },
  { w: .88, storeys: 2, lower: Wh, upper: R, trim: Wh, roof: N, door: 1, win: 'shutters', winCol: NW, chimney: .6 },
  { w: .74, storeys: 2, lower: O, upper: GW, trim: Wh, roof: R, door: -1, gable: 1, porch: 1, win: 'box', winCol: Wh, lit: 1, chimney: -.3 },
  { w: .82, storeys: 1, lower: R, upper: R, trim: Wh, roof: N, door: 1, porch: 1, win: 'shutters', winCol: GW, chimney: .4 },
];
const GAPS = [.34, .36, .38, .36, .35, .36, .35, .38, .4]; // the yards between the houses (3.4-4 m)
const ONLY = q.has('n') ? +q.get('n') : 99;
// ---- the colours: 'unreal' (Jonatan 2026-12-02: "truly not real like pink/violet/yellow/black, so the intention of hyperrealism is not there";
// brief painted-street-unreal-brief_2026-12-02.md) or 'real' (the painted street as it was). Same houses, same places; K flips and rebuilds.
// One map from the street's colours; roofs go black or violet, doors yellow or pink; the kit's own colours (snow, stone, ink, glass) swap with COL.
const COL0 = { ...COL };
const UCOL = { ochre: 0xf2c418, red: 0xff5fa8, white: 0xf7eaf2, green: 0x7b3fc0, snow: 0xf6f0fa, navy: 0x241838, ink: 0x120a18, gold: 0xffc23a, stone: 0x4a3360, blue: 0xb48ee0, navyWall: 0x1d1626, greenWall: 0x8e52d6 };
const UMAP = new Map([[O, UCOL.ochre], [R, UCOL.red], [Wh, UCOL.white], [G, UCOL.green], [GW, UCOL.greenWall], [N, 0x16101c], [NW, UCOL.navyWall], [B, UCOL.blue]]);
const UROOF = new Map([[N, 0x16101c], [R, 0x6a32b0], [G, 0x16101c]]);
let PAL = q.get('palette') === 'real' ? 'real' : 'unreal';
const um = h => UMAP.get(h) ?? h;
function paramsFor(p) {
  if (PAL !== 'unreal') return p;
  const lower = um(p.lower), upper = um(p.upper ?? p.lower);
  const door = p.doorCol != null ? (um(p.doorCol) === lower ? UCOL.red : um(p.doorCol)) : (lower === UCOL.ochre || upper === UCOL.ochre ? UCOL.red : UCOL.ochre);
  return { ...p, lower, upper, trim: um(p.trim), roof: UROOF.get(p.roof) ?? um(p.roof), doorCol: door, winCol: p.winCol != null ? um(p.winCol) : p.winCol };
}
// the houses' places: computed once (collisions, props and the lots never move); the meshes are rebuilt from them on every palette switch
const feet = [], tops = [], lots = [], HOUSES = [];
function side(list, x0, zFront, ry) {
  let x = x0; const out = [];
  list.forEach((p, i) => { const cx = x + p.w / 2; out.push({ p, cx }); x += p.w + GAPS[(i + (ry ? 3 : 0)) % GAPS.length]; });
  for (const { p, cx } of out) { if (HOUSES.length >= ONLY) break; const M = new THREE.Matrix4().compose(new THREE.Vector3(cx, H(cx, zFront), zFront), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
    HOUSES.push({ p, M }); lots.push({ x0: cx - p.w / 2, x1: cx + p.w / 2, zFront, ry, p }); }
  return out;
}
side(NORTH, 9.2, ZN, 0); side(SOUTH, 10.2, ZS, Math.PI);
// fences across each yard, set back 0.6 m behind the front line, a gate in every other one; the colour of the house to the west's trim
const FC = [Wh, R, Wh, G, Wh, O], FENCES = [];
for (const zf of [ZN, ZS]) {
  const row = lots.filter(l => l.zFront === zf).sort((a, b) => a.x0 - b.x0), ry = row[0]?.ry ?? 0;
  const M = new THREE.Matrix4().compose(new THREE.Vector3(0, 0, zf), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
  const sgn = ry ? -1 : 1; // in the south row local x runs west (the frame is turned half round)
  for (let i = 0; i + 1 < row.length; i++) { const a = row[i].x1 + .015, b = row[i + 1].x0 - .015; if (b - a < .1) continue;
    const la = sgn > 0 ? a : -b, lb = sgn > 0 ? b : -a; FENCES.push([la, lb, FC[i % FC.length] === row[i].p.lower ? Wh : FC[i % FC.length], M, i % 2 ? (la + lb) / 2 : null]); }
}
let kit, tHouses = 0;
function buildStreet(first) {
  Object.assign(COL, COL0, PAL === 'unreal' ? UCOL : {});
  kit = new Kit(); const t1 = performance.now();
  for (const { p, M } of HOUSES) { const r = house(kit, paramsFor(p), M); if (first) { feet.push(...r.foot); if (r.top && p.chimney != null) tops.push(r.top); } }
  tHouses = performance.now() - t1;
  for (const [la, lb, hex, M, gate] of FENCES) { const f = fence(kit, la, lb, -.06, PAL === 'unreal' ? um(hex) : hex, M, gate); if (first) feet.push(...f); }
  const g = kit.build(); g.name = 'painted-street'; g.userData.walkOn = true; /* walls block her through their own boxes (feet), not through addSolids */ return g;
}
let street = buildStreet(true); world.scene.add(street);
const tKit = performance.now() - t0;
// lit windows: about one in four (Norway in 1943 was under blackout orders; how strictly a valley town kept them is a guess to check)
let litMesh = street.userData.meshes.lit, litM = litMesh?.material; const darkM = new THREE.MeshStandardMaterial({ color: COL.navy, roughness: .35 });
world.tick.push(() => { if (litMesh) litMesh.material = (world.day01 ?? 1) < .6 ? litM : darkM; });
// chimney smoke: cut (2026-12-02). Three tries (the game's sprite cloned, then its own sprites) placed and animated puffs that never showed in the
// render, in either look; not found why in time. The chimneys stay; window._puffs stays empty so the toggles and QA still run.
window._puffs = [];

// ---- the props' final positions: ONE table (position, scale, lift, footprint). It feeds both the prop placing below and the collision boxes pushed into `feet`
// here, before buildObstacles (props load later, and addSolids skips anything under 0.6 m, so each small prop gets an explicit box) ----
const rowN = lots.filter(l => l.zFront === ZN).sort((a, b) => a.x0 - b.x0), rowS = lots.filter(l => l.zFront === ZS).sort((a, b) => a.x0 - b.x0);
const cxL = l => (l.x0 + l.x1) / 2;
const doorX = l => { const lx = l.p.door * (l.p.w / 2 - .17); return l.ry ? cxL(l) - lx : cxL(l) + lx; }; // the door centre in world x (the south row is turned by PI)
const clear = (l, x) => { const d = doorX(l); if (Math.abs(x - d) >= .27) return x; const c = [d + .27, d - .27].filter(v => v > l.x0 + .04 && v < l.x1 - .04); return c.length ? c.reduce((a, b) => Math.abs(a - x) < Math.abs(b - x) ? a : b) : x; };
const gapMid = (row, i) => row[i] && row[i + 1] ? (row[i].x1 + row[i + 1].x0) / 2 : null;
// row: [file, x, z, ry, lift, scale, boxW, boxD]  (box 0 = tall enough for addSolids, or no box)
const PT = [];
if (ONLY > 2) {
  const N = i => rowN[i], S = i => rowS[i], add = (...r) => { if (r[1] != null && !Number.isNaN(r[1])) PT.push(r); };
  // street lamps: the middle of the yard gaps 0, 3, 6 on the north row and 1, 4, 6 on the south row, at the road's edge
  for (const i of [0, 3, 6]) add('street_lamp_01.glb', gapMid(rowN, i), ZC - .98, 0, 0, .1, 0, 0);
  for (const i of [1, 4, 6]) add('street_lamp_01.glb', gapMid(rowS, i), ZC + .98, Math.PI, 0, .1, 0, 0);
  if (N(2)) add('painted_wooden_bench.glb', clear(N(2), cxL(N(2)) - .22), ZN + .17, 0, 0, .1, .2, .06);
  if (S(5)) add('painted_wooden_bench.glb', clear(S(5), cxL(S(5)) + .2), ZS - .17, Math.PI, 0, .1, .2, .06);
  add('wooden_barrels_01.glb', gapMid(rowN, 2), ZN + .12, .6, 0, .07, .16, .16); // in front of the fence of north gap 2 (no gate)
  if (S(1)) { add('wooden_crate_01.glb', cxL(S(1)) - .52, ZS - .12, .2, 0, .1, .08, .08); add('wooden_crate_01.glb', cxL(S(1)) - .52, ZS - .12, -.1, .034, .1, 0, 0); }
  if (N(6)) add('wooden_crate_01.glb', cxL(N(6)) + .52, ZN + .1, .3, 0, .1, .08, .08);
  if (N(0)) add('wooden_bucket_01.glb', clear(N(0), cxL(N(0)) - .2), ZN + .1, 0, 0, .1, .07, .07);
  if (S(6)) add('wooden_bucket_01.glb', clear(S(6), cxL(S(6)) + .21), ZS - .1, 0, 0, .1, .07, .07);
  if (N(7)) add('wooden_ladder.glb', N(7).x1 - .12, ZN + .05, 0, 0, .1, .1, .04); // 8th from the west, 0.05 in front of its front, 0.12 inside its east edge
  if (S(3)) { const l = S(3), dl = l.p.door * (l.p.w / 2 - .17), lx = dl - l.p.door * .32; add('painted_wooden_stool.glb', cxL(l) - lx, ZS - .08, 2.6, 0, .1, .07, .07); } // 4th from the west, window side, >= .25 from the door
  if (N(8)) { add('tree_stump_01.glb', cxL(N(8)) - .55, ZN + .14, .4, 0, .06, .1, .1); add('hatchet.glb', cxL(N(8)) - .55, ZN + .14, 1.1, .03, .1, 0, 0); }
  for (const r of PT) if (r[6] > 0) feet.push([r[1], r[2], r[6], .1, 0, r[7]]);
}
// ---- today's picture houses on this stretch: found, kept out of the walls list, and hidden while the new street shows ----
const goneTest = h => (h.z > -12.1 && h.z < -10.6 && h.x > 8.8 && h.x < 20.6) || (h.z > -7.3 && h.z < -5 && h.x > 11 && h.x < 20.6);
const gone = world.ringHouses.filter(goneTest);
{ const all = world.ringHouses, n0 = world.houseAt.length; world.ringHouses = all.filter(h => !goneTest(h)); world.houseAt.push(...feet); buildObstacles(world); world.houseAt.length = n0; world.ringHouses = all; }
walkFix(world); world.solidsN = addSolids(world);

// ---- props from the shared Library (Poly Haven CC0 shapes in public/models/lib), each material painted one flat colour ----
const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
const lighten = c => c.setRGB(Math.min(1, c.r * 1.8), Math.min(1, c.g * 1.8), Math.min(1, c.b * 1.8)); // props read black in the painted grade: mean colour x1.8
const meanOf = m => lighten(meanOf0(m));
const meanOf0 = m => { const c = new THREE.Color(m.color ?? 0xffffff); const im = m.map?.image; if (!im) return c;
  try { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace).multiply(c); } catch { return c; } };
const props = new THREE.Group(); props.name = 'street-props'; world.scene.add(props);
// unreal colours for the props: one palette colour per prop (its second material a shade darker), not the texture's colour
const PROPCOL = { 'street_lamp_01.glb': 0x1d1626, 'painted_wooden_bench.glb': 0xf2c418, 'wooden_barrels_01.glb': 0xff5fa8, 'wooden_crate_01.glb': 0x8e52d6, 'wooden_bucket_01.glb': 0xb48ee0,
  'wooden_ladder.glb': 0xf2c418, 'painted_wooden_stool.glb': 0xff5fa8, 'tree_stump_01.glb': 0x7b3fc0, 'hatchet.glb': 0x1d1626 };
function propColour(m) { const u = m.userData; if (!u?.orig) return; const c = PAL === 'unreal' && PROPCOL[u.file] != null ? new THREE.Color(PROPCOL[u.file]).multiplyScalar(u.i % 2 ? .72 : 1) : u.orig; m.color.copy(c); m.emissive.copy(c).multiplyScalar(.12); }
const flat = new Map(); const FILES = [];
let propsLeft = 0, propsSolid = false;
function place(file, at, { s = .1, lift = 0, paint = null } = {}) {
  propsLeft++; FILES.push(file);
  gl.load('models/lib/' + file, ({ scene }) => {
    scene.traverse(o => { if (!o.isMesh) return; const k = (o.material.name || '') + file; const glass = /glass|bulb|light/i.test(o.material.name || '') || (o.material.emissive && o.material.emissive.getHex() > 0);
      if (glass) { o.material = new THREE.MeshBasicMaterial({ color: COL.gold }); return; }
      let m = flat.get(k); if (!m) { const col = paint ?? meanOf(o.material); m = new THREE.MeshStandardMaterial({ color: col, emissive: col.clone().multiplyScalar(.12), roughness: .9, metalness: 0, flatShading: true });
        m.userData = { orig: col.clone(), file, i: [...flat.values()].filter(x => x.userData.file === file).length }; flat.set(k, m); propColour(m); } o.material = m; o.castShadow = o.receiveShadow = true; });
    for (const [x, z, ry = 0, l2 = lift] of at) { const c = scene.clone(); c.scale.setScalar(s); c.position.set(x, H(x, z) + l2, z); c.rotation.y = ry; props.add(c); }
    done();
  }, undefined, e => { console.warn('prop', file, e?.message); done(); });
}
function done() { if (--propsLeft) return; const v = props.visible; props.visible = true; world.solidsN += addSolids({ scene: props, terrain: world.terrain }); props.visible = v; propsSolid = true; }
if (ONLY > 2) { const byFile = new Map(); for (const r of PT) { if (!byFile.has(r[0])) byFile.set(r[0], { s: r[5], at: [] }); byFile.get(r[0]).at.push([r[1], r[2], r[3], r[4]]); }
  for (const [f, { s: sc, at }] of byFile) place(f, at, { s: sc }); }

// ---- hide / show today's houses on the stretch (instanced: one batch of 3-4 meshes per picture kind) ----
const KINDS = ['house-white', 'house-red', 'house-ochre', 'cafe'], hidden = [];
let ringReady = false;
function findRing() {
  const ch = world.scene.children, found = [];
  ch.forEach((o, i) => { const src = o.isInstancedMesh && o.material?.emissiveMap && o.material.map?.image?.src; if (!src) return; const k = KINDS.findIndex(n => src.includes('img/v02/' + n + '.webp')); if (k >= 0) found.push({ k, meshes: ch.slice(i, i + 4).filter(m => m.isInstancedMesh) }); });
  if (found.length < KINDS.length) return false;
  for (const r of gone) { const f = found.find(F => F.k === r.kind), idx = world.ringHouses.filter(h => h.kind === r.kind).indexOf(r); if (!f || idx < 0) continue;
    for (const m of f.meshes) { const mm = new THREE.Matrix4(); m.getMatrixAt(idx, mm); hidden.push({ m, idx, mm }); } }
  return (ringReady = true);
}
let mode = q.get('street') === 'old' ? 'old' : 'new';
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
function setStreet(m) {
  mode = m; street.visible = props.visible = m === 'new'; for (const s of window._puffs || []) s.visible = m === 'new';
  for (const { m: im, idx, mm } of hidden) { im.setMatrixAt(idx, m === 'new' ? zero : mm); im.instanceMatrix.needsUpdate = true; }
  for (const h of hidden) h.m.computeBoundingSphere?.();
  $('#streetBtn').textContent = m === 'new' ? 'רחוב: חדש · N' : 'רחוב: היום · N';
}
const tw = performance.now();
const wait = setInterval(() => {
  if (findRing()) { clearInterval(wait); setStreet(mode); document.body.dataset.ready = '1'; }
  else if (performance.now() - tw > 15000) { clearInterval(wait); console.warn('street: picture houses did not load'); setStreet(mode); document.body.dataset.ready = 'timeout'; }
}, 200);

// ---- Ingrid: at the square end of the street, facing east along it ----
reset(); S.pos = [8.7, ZC + .1, Math.PI / 2];
const walker = makeWalker({ world, cam }, { stickEl: $('#stick'), knobEl: $('#knob'), onMove: (kind, w) => { if (kind === 'reached' && w?.id === 'end') document.body.dataset.walked = '1'; } });
world.walkerP = walker.P;
if (q.get('auto') === '1') setTimeout(() => walker.goTo(19.6, ZC, { r: .3, id: 'end' }), 2500);

// ---- toggles ----
const showLook = () => { $('#lookBtn').textContent = world.ad.look ? 'מראה: מצויר · P' : 'מראה: פוטוריאלי · P'; };
const toggleLook = () => { world.setAD({ look: world.ad.look ? 0 : 3, snap: BRIGHT ? SNAP : .6, ...GRADE }); showLook(); };
$('#lookBtn').onclick = toggleLook; $('#streetBtn').onclick = () => setStreet(mode === 'new' ? 'old' : 'new');
const toggleGrade = () => { BRIGHT = !BRIGHT; Object.assign(GRADE, BRIGHT ? GR.bright : GR.game); world.setAD({ snap: BRIGHT ? SNAP : .6, ...GRADE }); $('#gradeBtn').textContent = BRIGHT ? 'צבע: בהיר · C' : 'צבע: כמו במשחק · C'; };
$('#gradeBtn').onclick = toggleGrade;
// ---- the palette switch (K): the street's meshes rebuilt, the props recoloured, the painted filter's snap colours, its shadow tint, the sky and the fog ----
const v3 = h => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255); // display values, as painted.js
const PU = world.paint?.uniforms, PU0 = PU && { pal: PU.pal.value.map(v => v.clone()), cNavy: PU.cNavy.value.clone(), cSlate: PU.cSlate.value.clone(), cPaper: PU.cPaper.value.clone(), cInk: PU.cInk.value.clone() };
// snap colours: yellow, pink, pale, violet, snow, black, (ink, skipped), gold, (sky, skipped); the shader skips greys, so pale/snow/black keep their own brightness
const UPAL = { pal: [0xf2c418, 0xff5fa8, 0xf7eaf2, 0x7b3fc0, 0xf3e9fa, 0x1d1626, 0x120a18, 0xffc23a, 0xc58bd8].map(v3), cNavy: v3(0x3a1c5c), cSlate: v3(0xd99ac8), cPaper: v3(0xfbeef6), cInk: v3(0x120a18) };
function skyColours() { if (PAL !== 'unreal') return; const d = world.day01 ?? 1, u = world.skyU;
  u.top.value.setHSL(.76, .62, .16 + .2 * d); u.hor.value.setHSL(.92, .72, .4 + .32 * d); world.scene.fog.color.copy(u.hor.value); world.hemi.color.setHSL(.82, .35, .66 + .16 * d); }
(world.onSun ||= []).push(skyColours);
function setPalette(pal) {
  PAL = pal; const vis = street.visible;
  world.scene.remove(street); street.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== darkM) o.material.dispose(); } });
  street = buildStreet(false); street.visible = vis; world.scene.add(street);
  litMesh = street.userData.meshes.lit; litM = litMesh?.material; darkM.color.set(COL.navy);
  for (const m of flat.values()) propColour(m);
  if (PU) { const src = pal === 'unreal' ? UPAL : PU0; PU.pal.value = src.pal.map(v => v.clone()); for (const k of ['cNavy', 'cSlate', 'cPaper', 'cInk']) PU[k].value.copy(src[k]); }
  world.setSun(world.day, world.hour); // the world's own sky first, then skyColours() (onSun) for the unreal one
  $('#palBtn').textContent = pal === 'unreal' ? 'צבע: לא מציאותי · K' : 'צבע: הקודם · K';
}
$('#palBtn').onclick = () => setPalette(PAL === 'unreal' ? 'real' : 'unreal');
setPalette(PAL);
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyK') setPalette(PAL === 'unreal' ? 'real' : 'unreal'); if (e.code === 'KeyC') toggleGrade(); if (e.code === 'KeyP') toggleLook(); if (e.code === 'KeyN') setStreet(mode === 'new' ? 'old' : 'new'); }); showLook();
setTimeout(() => $('#help')?.classList.add('off'), 9000);

const at = (p, t, fov = 55) => { walker.st.hold = true; cam.stop(); cam.mode = 'free'; const c = world.camera; c.position.set(...p); c.lookAt(new THREE.Vector3(...t)); c.fov = fov; c.updateProjectionMatrix(); };
let tris = 0; street.traverse(o => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; });
window.ST = { PT, GRADE, SNAP, world, cam, THREE, H, at, walker, setStreet, setPalette, lots, feet, ZC, ZN, ZS, get street() { return street; }, get palette() { return PAL; }, props, FILES, gone, cost: { houses: kit.n, meshes: street.children.length, tris: Math.round(tris), msHouses: Math.round(tHouses), msKit: Math.round(tKit) },
  get mode() { return mode; }, get ringReady() { return ringReady; }, get propsSolid() { return propsSolid; } };
