// Painted street test (2026-12-02, Jonatan: "a painted world like the Caminito neighbourhood in La Boca; one door, one window, 3D objects
// from libraries, colour/ink/painting"; brief: Projects/2026-Rjukan-Light/docs/painted-street-brief_2026-12-02.md). NOT game content:
// street.html is its own page. The game's world, the painted-realism grade with the palette snap, and ONE street of the town (the row on
// the north side of the square, facing it across the street) rebuilt as six colour-block houses made from parameters, five library props
// painted flat, and Ingrid (the open valley's walker). N swaps the new street and today's picture houses, P the painted and photoreal looks.
// ?street=old starts with today's houses, ?look=0 photoreal, ?snap=0 the painted grade without the palette snap, ?auto=1 Ingrid walks the street.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// the town is laid out with Math.random: seed it, so every load (and every capture) shows the same town
{ let s = 1943; Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// this test page must never touch the game's save: ignore every 'rjukan-*' localStorage write (reset() and the walker's autosave would overwrite the real game state)
{ const set = Storage.prototype.setItem, rem = Storage.prototype.removeItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('rjukan-')) return; return set.call(this, k, v); }; Storage.prototype.removeItem = function (k) { if (String(k).startsWith('rjukan-')) return; return rem.call(this, k); }; }
const { World, H } = await import('../world.js'); const { Cam } = await import('../cam.js');
const { makeWalker } = await import('../open/walk.js'); const { buildObstacles, addSolids } = await import('../open/places.js');
const { walkFix } = await import('../open/walkfix.js'); const { S, reset } = await import('../open/state.js');

const q = new URLSearchParams(location.search), $ = s => document.querySelector(s), el = $('#gl');
if (q.get('shot') === '1') document.body.classList.add('shot');
const world = new World(el); const cam = new Cam(world, el); world.setMoon(-45, 42);
world.alive(4); world.showMirrors(true); for (const M of world.mirrors) { M.on = false; world.updateMirror(M); } world.setSun(335, 14);
const SNAP = q.has('snap') ? +q.get('snap') : .6;
world.setAD({ look: q.get('look') != null ? +q.get('look') : 3, snap: SNAP });

// ---- the street: the six picture houses in the row north of the square (front line z ≈ -11.4, facing the square across the street) ----
const row = world.ringHouses.filter(h => Math.abs(h.ry) < .01 && h.z > -12.4 && h.z < -10.4 && h.x > 4.8 && h.x < 17).sort((a, b) => a.x - b.x).slice(0, 6);
if (row.length < 6) console.warn('street: only ' + row.length + ' picture houses found in the row');
const WIDTH = [.82, .74, .7, .86, .72, .78]; // 7-9 m fronts: one door and one window read as a house (14 m read as a barn, slice 1); the old centres, snowy yards between
const widths = row.map((r, i) => Math.min(r.w * .96, WIDTH[i % 6]));
// the walls follow the new house widths while the obstacles are built (a test-page limit in today's-street mode); the old picture houses get their own width back, their textures still need it
{ const old = row.map(r => r.w); row.forEach((r, i) => { r.w = widths[i]; }); buildObstacles(world); row.forEach((r, i) => { r.w = old[i]; }); }
walkFix(world); world.solidsN = addSolids(world);

// ---- the colour-block house, from parameters (1 unit = 10 m; the front at local z = 0 facing +z, the body behind it, as the ring houses) ----
export const COL = { ochre: 0xc8923a, red: 0x9a2f23, white: 0xf1ece2, green: 0x2f4a3a, snow: 0xe9e6da, navy: 0x17365e, ink: 0x0a1020, gold: 0xe2a93b };
const mats = new Map();
const mat = hex => mats.get(hex) || mats.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: .92, metalness: 0, flatShading: true })).get(hex);
const STOREY = .3, PLINTH = .05, RECESS = .035;
// p: { w, d, storeys, lower, upper, roof, trim, door: -1 left / 1 right, pitch, lit, chimney: -1..1 or null }
export function makeHouse(p) {
  const { w, d = .95, storeys = 2, lower, upper = lower, roof, doorCol = roof, trim, door = 1, pitch = .8, chimney = null } = p;
  const h = PLINTH + storeys * STOREY, parts = new Map(); const add = (geo, hex, m) => { if (m) geo.applyMatrix4(m); const g = geo.index ? geo.toNonIndexed() : geo; (parts.get(hex) || parts.set(hex, []).get(hex)).push(g); };
  const T = (x, y, z, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(1, 1, 1));
  const box = (sx, sy, sz, x, y, z, hex, rx = 0) => add(new THREE.BoxGeometry(sx, sy, sz), hex, T(x, y, z, rx));
  // the door (1.15 m × 2.3 m) on the ground floor at one side, the window (2.2 m × 1.6 m) on the floor above at the other side
  const dw = .115, dh = .23, dx = door * (w / 2 - .2), ww = .22, wh = .16, wxMax = p.shutters ? w / 2 - .028 - .03 - (ww / 2 + .02 + ww * .42) : Infinity, wx = -door * Math.min(w / 2 - .2, .2, wxMax), lowTop = PLINTH + STOREY, wy = storeys > 1 ? lowTop + STOREY * (storeys - 2) + .155 : PLINTH + .17;
  // the front: two colour blocks (ground floor and the floors above) cut by the door and the window; they sit RECESS in front of the body
  const cut = (y0, y1) => { const s = new THREE.Shape(); s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y1); s.lineTo(-w / 2, y1); s.closePath(); return s; };
  const hole = (x0, y0, x1, y1) => { const p2 = new THREE.Path(); p2.moveTo(x0, y0); p2.lineTo(x0, y1); p2.lineTo(x1, y1); p2.lineTo(x1, y0); p2.closePath(); return p2; };
  const sLow = cut(-.12, lowTop); sLow.holes.push(hole(dx - dw / 2, .012, dx + dw / 2, .012 + dh)); if (storeys === 1) sLow.holes.push(hole(wx - ww / 2, wy - wh / 2, wx + ww / 2, wy + wh / 2));
  add(new THREE.ExtrudeGeometry(sLow, { depth: RECESS, bevelEnabled: false }), lower, T(0, 0, -RECESS));
  if (storeys > 1) { const sUp = cut(lowTop, h); sUp.holes.push(hole(wx - ww / 2, wy - wh / 2, wx + ww / 2, wy + wh / 2)); add(new THREE.ExtrudeGeometry(sUp, { depth: RECESS, bevelEnabled: false }), upper, T(0, 0, -RECESS)); }
  // the body behind the front: the side walls carry the two colours too
  box(w, lowTop + .12, d - RECESS, 0, (lowTop - .12) / 2, -RECESS - (d - RECESS) / 2, lower);
  if (storeys > 1) box(w, h - lowTop, d - RECESS, 0, lowTop + (h - lowTop) / 2, -RECESS - (d - RECESS) / 2, upper);
  // what is seen inside the two openings: a door panel and a window plane, set back in the recess
  box(dw, dh, .01, dx, .012 + dh / 2, -RECESS + .006, doorCol);
  const pane = new THREE.PlaneGeometry(ww, wh); pane.translate(wx, wy, -RECESS + .004); const paneG = pane;
  // trim: corner boards, a band between the colour blocks, an eave board, the frame and cross of the window, the door's frame and canopy, a step
  for (const sx of [-1, 1]) box(.028, h + .12, .028, sx * (w / 2 - .008), (h - .12) / 2, .004, trim);
  box(w + .01, .022, .02, 0, lowTop, .006, trim); box(w + .02, .03, .03, 0, h - .012, .008, trim);
  box(ww + .03, .016, .02, wx, wy - wh / 2 - .006, .006, trim); box(ww + .03, .014, .016, wx, wy + wh / 2 + .006, .004, trim);
  for (const sx of [-1, 1]) box(.014, wh + .02, .016, wx + sx * (ww / 2 + .006), wy, .004, trim);
  if (p.shutters) for (const sx of [-1, 1]) box(ww * .42, wh + .01, .012, wx + sx * (ww / 2 + .02 + ww * .21), wy, .008, p.shutters); /* folded-back shutters: the window's second colour */
  box(.01, wh, .008, wx, wy, -RECESS + .008, trim); box(ww, .01, .008, wx, wy + .01, -RECESS + .008, trim);
  for (const sx of [-1, 1]) box(.014, dh + .016, .016, dx + sx * (dw / 2 + .006), .012 + dh / 2, .004, trim);
  box(dw + .06, .012, .05, dx, .012 + dh + .03, .022, trim);
  box(dw + .04, .016, .045, dx, .004, .02, COL.snow);
  // the gable roof, ridge along the street; the snow covers it down to a strip of the roof's own colour at the eaves
  const ov = .07, run = d / 2 + ov, rise = pitch * d / 2, ang = Math.atan2(rise, d / 2), L = run / Math.cos(ang), rw = w + .1;
  for (const s of [-1, 1]) {
    const cz = -d / 2 + s * (run / 2), cy = h + rise / 2 - (ov / 2) * Math.tan(ang);
    box(rw, .03, L, 0, cy, cz, roof, s * ang);
    const Ls = L * .86, off = (L - Ls) / 2; box(rw - .02, .03, Ls, 0, cy + .022 * Math.cos(ang) + off * Math.sin(ang), cz + s * .022 * Math.sin(ang) - s * off * Math.cos(ang), COL.snow, s * ang);
  }
  { const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise); tri.closePath();
    const g = new THREE.ExtrudeGeometry(tri, { depth: w - .004, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(w / 2 - .002, h, -d / 2); add(g, upper); }
  if (chimney != null) { const cx = chimney * w * .3, cz2 = -d / 2 - .12, top = h + rise - .12 * Math.tan(ang) + .16; box(.07, top - h, .07, cx, h + (top - h) / 2, cz2, trim === COL.white ? COL.red : trim); box(.09, .025, .09, cx, top + .012, cz2, COL.snow); }
  // one mesh per colour (a house is 4-6 draw calls)
  const g = new THREE.Group();
  for (const [hex, list] of parts) { const m = new THREE.Mesh(mergeGeometries(list), mat(hex)); m.castShadow = m.receiveShadow = true; g.add(m); }
  const lit = new THREE.MeshBasicMaterial({ color: COL.gold }), dark = new THREE.MeshStandardMaterial({ color: COL.navy, roughness: .4, metalness: 0 });
  const win = new THREE.Mesh(paneG, p.lit ? lit : dark); win.userData = { lit, dark, on: !!p.lit }; g.add(win); g.userData.win = win;
  return g;
}

// the six houses: two colour blocks (ground floor / floors above), a roof colour, a trim colour, from Rjukan's palette
const PARAMS = [
  { lower: COL.red, upper: COL.red, trim: COL.white, roof: COL.navy, door: 1, pitch: .85, lit: 1, chimney: -.6 },
  { lower: COL.green, upper: COL.ochre, trim: COL.white, roof: COL.red, door: -1, pitch: .75, lit: 0, chimney: .5, shutters: COL.green },
  { lower: COL.white, upper: COL.white, trim: COL.green, roof: COL.red, door: 1, pitch: .9, lit: 1, chimney: null, shutters: COL.green },
  { lower: COL.ochre, upper: COL.ochre, trim: COL.white, roof: COL.green, door: -1, pitch: .8, lit: 1, chimney: .4, storeys: 3 },
  { lower: COL.navy, upper: COL.red, trim: COL.white, roof: COL.navy, doorCol: COL.ochre, door: 1, pitch: .7, lit: 0, chimney: -.3 },
  { lower: COL.white, upper: COL.green, trim: COL.ochre, roof: COL.red, door: -1, pitch: .85, lit: 1, chimney: .6 },
];
const N = +(q.get('n') || 6);
const street = new THREE.Group(); street.name = 'painted-street'; world.scene.add(street);
street.visible = false;
const houses = row.slice(0, N).map((r, i) => { const g = makeHouse({ w: widths[i], ...PARAMS[i % PARAMS.length] }); g.position.set(r.x, H(r.x, r.z), r.z); g.rotation.y = r.ry; street.add(g); return g; });
world.tick.push(() => { const dusk = (world.day01 ?? 1) < .6; for (const g of houses) { const w = g.userData.win; w.material = w.userData.on && dusk ? w.userData.lit : w.userData.dark; } });

// ---- five props from the shared Library (Poly Haven CC0 geometry, already copied into public/models/lib), painted flat ----
// each material becomes one flat colour: its texture's mean colour, so the scan's photo detail never reaches the painting
const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
const meanOf = m => { const c = new THREE.Color(m.color ?? 0xffffff); const im = m.map?.image; if (!im) return c;
  try { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace).multiply(c); } catch { return c; } };
const props = new THREE.Group(); props.name = 'street-props'; world.scene.add(props); props.visible = false;
const flat = new Map();
let propsLeft = 5;
// the props block Ingrid once all five are in: addSolids reads them from the scene (they count even while the group is hidden at that moment)
const propDone = () => { if (--propsLeft) return; const v = props.visible; props.visible = true; world.solidsN += addSolids(world); props.visible = v; };
// at: [x, z, ry?, lift?] per position; lift defaults to the options' lift
function place(file, at, { s = .1, ry = 0, lift = 0, paint = null } = {}) {
  gl.load('models/lib/' + file, ({ scene }) => {
    scene.traverse(o => { if (!o.isMesh) return; const k = (o.material.name || '') + file; const glass = /glass|bulb|light/i.test(o.material.name || '') || (o.material.emissive && o.material.emissive.getHex() > 0);
      if (glass) { o.material = new THREE.MeshBasicMaterial({ color: COL.gold }); return; }
      let m = flat.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ color: paint ?? meanOf(o.material), roughness: .9, metalness: 0, flatShading: true }); flat.set(k, m); } o.material = m; o.castShadow = o.receiveShadow = true; });
    for (const [x, z, r2 = ry, l2 = lift] of at) { const c = scene.clone(); c.scale.setScalar(s); c.position.set(x, H(x, z) + l2, z); c.rotation.y = r2; props.add(c); }
    propDone();
  }, undefined, e => { console.warn('prop', file, e?.message); propDone(); });
}
const zf = row.length ? row.reduce((a, r) => a + r.z, 0) / row.length : -11.4, xs = row.map(r => r.x);
const X = i => xs[Math.min(i, xs.length - 1)] ?? 6;
place('street_lamp_01.glb', [[X(1) + .4, zf + .55], [X(4) + .3, zf + .55]], { ry: Math.PI });
place('painted_wooden_bench.glb', [[X(2) - .25, zf + .16]], { ry: 0 });
place('wooden_barrels_01.glb', [[X(0) - .3, zf + .32]], { s: .07, ry: .6 });
place('wooden_crate_01.glb', [[X(3) + .32, zf + .14], [X(3) + .32, zf + .14, .25, .035]], { ry: .1 });
place('wooden_bucket_01.glb', [[X(5) + .22, zf + .12]], {});

// ---- today's street: hide its picture houses (instanced, one batch per picture) while the new street shows ----
const KINDS = ['house-white', 'house-red', 'house-ochre', 'cafe'], hidden = [];
let ringReady = false;
function findRing() {
  const ch = world.scene.children, found = [];
  ch.forEach((o, i) => { const src = o.isInstancedMesh && o.material?.emissiveMap && o.material.map?.image?.src; if (!src) return; const k = KINDS.findIndex(n => src.includes('img/v02/' + n + '.webp')); if (k >= 0) found.push({ k, meshes: ch.slice(i, i + 4).filter(m => m.isInstancedMesh) }); });
  if (found.length < KINDS.length) return false;
  for (const r of row) { const f = found.find(F => F.k === r.kind), idx = world.ringHouses.filter(h => h.kind === r.kind).indexOf(r); if (!f || idx < 0) continue;
    for (const m of f.meshes) { const mm = new THREE.Matrix4(); m.getMatrixAt(idx, mm); hidden.push({ m, idx, mm }); } }
  return (ringReady = true);
}
let mode = q.get('street') === 'old' ? 'old' : 'new';
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
function setStreet(m) {
  mode = m; street.visible = props.visible = m === 'new';
  for (const { m: im, idx, mm } of hidden) { im.setMatrixAt(idx, m === 'new' ? zero : mm); im.instanceMatrix.needsUpdate = true; }
  for (const h of hidden) h.m.computeBoundingSphere?.();
  $('#streetBtn').textContent = m === 'new' ? 'רחוב: חדש · N' : 'רחוב: היום · N';
}
const t0 = performance.now();
const wait = setInterval(() => {
  if (findRing()) { clearInterval(wait); setStreet(mode); document.body.dataset.ready = '1'; }
  else if (performance.now() - t0 > 15000) { clearInterval(wait); console.warn('street: picture houses did not load'); setStreet(mode); document.body.dataset.ready = 'timeout'; }
}, 200);

// ---- Ingrid: the open valley's walker, at the west end of the street, facing along it ----
reset(); S.pos = [X(0) - 1.2, zf + .85, Math.PI / 2];
const walker = makeWalker({ world, cam }, { stickEl: $('#stick'), knobEl: $('#knob'), onMove: (kind, w) => { if (kind === 'reached' && w?.id === 'end') document.body.dataset.walked = '1'; } });
world.walkerP = walker.P;
if (q.get('auto') === '1') setTimeout(() => walker.goTo(X(5) + 1.4, zf + .85, { r: .3, id: 'end' }), 2500);

// ---- toggles ----
const showLook = () => { $('#lookBtn').textContent = world.ad.look ? 'מראה: מצויר · P' : 'מראה: פוטוריאלי · P'; };
const toggleLook = () => { world.setAD({ look: world.ad.look ? 0 : 3, snap: SNAP }); showLook(); };
$('#lookBtn').onclick = toggleLook; $('#streetBtn').onclick = () => setStreet(mode === 'new' ? 'old' : 'new');
addEventListener('keydown', e => { if (e.code === 'KeyP') toggleLook(); if (e.code === 'KeyN') setStreet(mode === 'new' ? 'old' : 'new'); }); showLook();

// at([x,y,z],[tx,ty,tz],fov): a fixed camera for the captures (the walker lets go of the camera while st.hold is set)
const at = (p, t, fov = 55) => { walker.st.hold = true; cam.stop(); cam.mode = 'free'; const c = world.camera; c.position.set(...p); c.lookAt(new THREE.Vector3(...t)); c.fov = fov; c.updateProjectionMatrix(); };
window.ST = { world, cam, THREE, H, at, walker, setStreet, row, houses, zf, xs, makeHouse, get mode() { return mode; }, get ringReady() { return ringReady; } };
