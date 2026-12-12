// The café's dining room, in metres (square hub, slice 1). Brought over from v3 (C:/Dev/rjukan-v3-3d/src/rooms.js, "the restaurant"):
// the same room, the same light, the same numbers. Furniture: Poly Haven CC0 models (public/models/cafe); walls and floors: Poly Haven CC0
// textures (public/tex/cafe). The light is real: three bulbs fed by the generator in the corner, the candle on the big table, a faint
// morning from the window, and Ingrid's torch. luxAt(p) is the room's one light rule: inverse square from every source that is on, the
// dark nook (no window, round the corner) gets almost nothing from the bulbs. The meter and every check read only this.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const V = (...a) => new THREE.Vector3(...a);
const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
const cache = {};
const model = name => (cache[name] ||= new Promise(res => gl.load(asset('models/cafe/' + name + '.glb'), g => res(g.scene), undefined, () => { console.warn('café model missing', name); res(new THREE.Group()); })));
const TL = new THREE.TextureLoader();
const texCache = {};
function pbr(id, rx = 1, ry = 1, o = {}) {                 // a tiling CC0 material (its colour space set once the picture is in: set before, three warns while it loads)
  const ld = (k, srgb) => { const key = id + k + rx + ry; if (texCache[key]) return texCache[key]; const t = TL.load(asset(`tex/cafe/${id}_${k}.webp`), x => { if (srgb) { x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return texCache[key] = t; };
  return new THREE.MeshStandardMaterial({ map: ld('d', true), normalMap: ld('n'), roughnessMap: ld('r'), roughness: 1, ...o });
}
// place a model: position, turn, optional target size (largest side, m); it stands on y
async function put(parent, name, x, y, z, ry = 0, o = {}) {
  const src = await model(name), m = src.clone(true);
  if (o.size) { const b = new THREE.Box3().setFromObject(m), s = b.getSize(V()); m.scale.multiplyScalar(o.size / Math.max(s.x, s.y, s.z)); }
  const b = new THREE.Box3().setFromObject(m), c = b.getCenter(V());
  const g = new THREE.Group(); m.position.set(-c.x, -b.min.y, -c.z); g.add(m); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  g.userData.size = b.getSize(V()); g.userData.model = name; return g;
}
// a wall with rectangular holes (windows, doors): a flat shape facing +z, textured in metres
function wall(w, h, holes, mat) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const [x0, y0, x1, y1] of holes) { const p = new THREE.Path(); p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.lineTo(x0, y0); s.holes.push(p); }
  const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);   // 2 m per tile
  return new THREE.Mesh(g, mat);
}
// a painted window frame with mullions, a sill and glass; the view behind it is the game's own picture of the square
function windowFrame(x0, y0, x1, y1, mat, view) {
  const g = new THREE.Group(), w = x1 - x0, h = y1 - y0, t = .07, d = .16, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const bar = (bw, bh, bd, x, y, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); g.add(m); return m; };
  bar(w + t * 2, t, d, cx, y1 + t / 2); bar(w + t * 2, t, d, cx, y0 - t / 2); bar(t, h, d, x0 - t / 2, cy); bar(t, h, d, x1 + t / 2, cy);
  bar(.045, h, .06, cx, cy); bar(w, .045, .06, cx, y0 + h * .62); bar(w + .3, .05, .26, cx, y0 - .07, .1);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .1, depthWrite: false }));
  glass.position.set(cx, cy, -.02); glass.userData.noPick = true; g.add(glass);
  const v = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, h * 1.5), view); v.position.set(cx, cy, -.9); v.userData.noPick = true; g.add(v);
  return g;
}
let glowT = null;
function glowTex() {
  if (glowT) return glowT; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  glowT = new THREE.CanvasTexture(cv); glowT.colorSpace = THREE.SRGBColorSpace; return glowT;
}
const glow = (color, size, opacity = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); s.userData.noPick = true; return s; };

// the two places she looks from: the room (the big table, the bulbs, the generator) and the dark nook, close up (as in v3)
export const VIEWS = {
  room: { eye: [0, 1.55, 2.65], yaw: Math.PI, pitch: -.1, fov: 62 },
  corner: { eye: [-3.45, 1.0, -.3], yaw: Math.PI + 1.3, pitch: -.3, fov: 54 },   // slice 1: the cat off to one side of the dark, not in the middle: she has to search
};
export const dirOf = (yaw, pitch) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
const TORCH_CONE = 13 * Math.PI / 180;

export function buildCafe() {
  const sc = new THREE.Scene(), W = 8, D = 6, HH = 3.1; sc.background = new THREE.Color(0x05070b);
  const NZ0 = -2.0, NZ1 = -.4, NZC = (NZ0 + NZ1) / 2, NL = NZ1 - NZ0;      // the nook's opening in the left wall (z)
  const R = { scene: sc, s: { gen: 1, candle: 1, torch: false, extra: false, bulbs: [1, 1, 1] }, ticks: [], jobs: [] };
  const plank = pbr('blue_painted_planks', 1, 1, { side: THREE.DoubleSide }),   /* slice 1: two-sided, so a wall seen from the nook is never a black hole */ floorM = pbr('old_wood_floor', W / 2.2, D / 2.2), ceilM = pbr('dark_wooden_planks', W / 2, D / 2), trim = pbr('wood_table_worn', 1, 1, { color: 0xd9cdb6 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorM); floor.rotation.x = -Math.PI / 2; floor.userData.surface = 'floor'; sc.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.y = HH; sc.add(ceil);
  for (const x of [-2.6, 0, 2.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .24, D), pbr('dark_wooden_planks', .2, 2)); b.position.set(x, HH - .12, 0); sc.add(b); }   // ceiling beams
  const back = wall(W, HH, [[-1.3, 1.0, 1.3, 2.3], [-2.55, 0, -1.6, 2.1]], plank); back.position.set(0, 0, -D / 2); sc.add(back);
  const front = wall(W, HH, [], plank); front.rotation.y = Math.PI; front.position.set(0, 0, D / 2); sc.add(front);
  const left = wall(D, HH, [[-NZ1, 0, -NZ0, 2.2]], plank); left.rotation.y = Math.PI / 2; left.position.set(-W / 2, 0, 0); sc.add(left);
  const right = wall(D, HH, [[1.6, 0, 2.6, 2.15]], plank); right.rotation.y = -Math.PI / 2; right.position.set(W / 2, 0, 0); sc.add(right);
  const wains = pbr('wood_table_worn', 4, .5, { color: 0x6b4a33 });
  const seg = (x, z0, z1, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, .9), wains); p.position.set(x, .45, (z0 + z1) / 2); p.rotation.y = ry; sc.add(p); };
  for (const [x0, x1] of [[-W / 2, -2.55], [-1.6, W / 2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, .9), wains); p.position.set((x0 + x1) / 2, .45, -D / 2 + .01); sc.add(p); }
  seg(-W / 2 + .01, -D / 2, NZ0, Math.PI / 2); seg(-W / 2 + .01, NZ1 + 1.4, D / 2, Math.PI / 2);   /* no panelling right beside the nook: from the cat's corner view it filled half the screen as a black block (Duzz, 2026-12-07) */ seg(W / 2 - .01, -D / 2, -2.6, -Math.PI / 2); seg(W / 2 - .01, -1.6, D / 2, -Math.PI / 2);
  const view = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false });
  TL.load(asset('img/hub/cafe-view.webp'), t => { t.colorSpace = THREE.SRGBColorSpace; view.map = t; view.needsUpdate = true; });
  const win = windowFrame(-1.3, 1.0, 1.3, 2.3, trim, view); win.position.z = -D / 2 + .04; sc.add(win);
  // the dark nook beyond the left wall (no window, far from the bulbs): where the cat hides
  const NW = 1.9;
  const nf = new THREE.Mesh(new THREE.PlaneGeometry(NW, NL), floorM); nf.rotation.x = -Math.PI / 2; nf.position.set(-W / 2 - NW / 2, .001, NZC); nf.userData.surface = 'nook'; sc.add(nf);
  const nb = wall(NW, HH, [], plank); nb.position.set(-W / 2 - NW / 2, 0, NZ0); sc.add(nb);
  const nfw = wall(NW, HH, [], plank); nfw.rotation.y = Math.PI; nfw.position.set(-W / 2 - NW / 2, 0, NZ1); sc.add(nfw);
  const ne = wall(NL, HH, [], plank); ne.rotation.y = Math.PI / 2; ne.position.set(-W / 2 - NW, 0, NZC); ne.userData.surface = 'nook'; sc.add(ne);
  const nc = new THREE.Mesh(new THREE.PlaneGeometry(NW, NL), ceilM); nc.rotation.x = Math.PI / 2; nc.position.set(-W / 2 - NW / 2, HH, NZC); sc.add(nc);
  // the kitchen beyond its door: warm light
  const kit = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshStandardMaterial({ color: 0x7a5236, emissive: 0xffa458, emissiveIntensity: .25, roughness: .9 })); kit.rotation.y = -Math.PI / 2; kit.position.set(W / 2 + .9, 1.2, -2.1); sc.add(kit);
  const door = new THREE.Mesh(new THREE.BoxGeometry(.05, 2.1, .95), pbr('dark_wooden_planks', .5, 1)); door.position.set(W / 2 - .35, 1.05, -2.45); door.rotation.y = -.9; sc.add(door);
  { const bd = new THREE.Mesh(new THREE.BoxGeometry(.95, 2.1, .05), pbr('dark_wooden_planks', .5, 1)); bd.position.set(-2.075, 1.05, -D / 2 - .01); sc.add(bd);
    const fr = pbr('wood_table_worn', 1, 1, { color: 0x5a3f2a }); for (const [w, h, x, y] of [[.08, 2.18, -2.6, 1.09], [.08, 2.18, -1.55, 1.09], [1.13, .08, -2.075, 2.14]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .12), fr); m.position.set(x, y, -D / 2 + .03); sc.add(m); } }
  // lights: a faint blue morning from the window, the three bulbs, the candle
  const amb = new THREE.HemisphereLight(0x6f86b0, 0x2a2018, .16); sc.add(amb);
  const wl = new THREE.SpotLight(0x8fa8d8, 7, 9, .9, .9, 1.5); wl.position.set(0, 1.7, -D / 2 - .2); wl.target.position.set(0, 0, 1); sc.add(wl, wl.target);
  R.bulbAt = [-2.3, 0, 2.3].map(x => V(x, 2.05, -.7));
  const bulbL = R.bulbAt.map(p => { const l = new THREE.PointLight(0xffc98a, 9, 0, 2); l.position.copy(p).add(V(0, -.05, 0)); sc.add(l); return l; });
  const bulbGlow = R.bulbAt.map(p => { const g = glow(0xffd59a, .55, .9); g.position.copy(p).add(V(0, -.04, 0)); sc.add(g); return g; });
  const bulbMats = [];
  R.candleAt = V(0, .98, -.7);
  const cl = new THREE.PointLight(0xff9c45, 1.2, 0, 2); cl.position.copy(R.candleAt).add(V(0, .12, 0)); sc.add(cl);
  const flame = glow(0xffb050, .09, 1); flame.position.copy(R.candleAt).add(V(0, .085, 0)); sc.add(flame);
  const halo = glow(0xff8a30, .55, .32); halo.position.copy(flame.position); sc.add(halo);
  // a wax candle (lathe: drips and a melted lip) in a wooden candlestick
  const prof = [[0, 0], [.021, 0], [.021, .12], [.0225, .135], [.019, .143], [.012, .141], [.004, .146], [0, .146]].map(([x, y]) => new THREE.Vector2(x, y));
  const waxM = new THREE.MeshStandardMaterial({ color: 0xf3ead6, roughness: .55, emissive: 0xff9a40, emissiveIntensity: .12 });
  const wax = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), waxM);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0012, .012, 6), new THREE.MeshBasicMaterial({ color: 0x1a120c })); wick.position.y = .152; wax.add(wick);
  R.ticks.push((dt, t) => { const f = .85 + Math.sin(t * 13) * .06 + Math.sin(t * 29.3) * .05 + Math.sin(t * 4.1) * .04, on = R.s.candle;
    cl.intensity = on ? 1.25 * f : 0; flame.visible = halo.visible = !!on; flame.scale.set(.06 * f, .1 * f, 1); halo.material.opacity = .3 * f; waxM.emissiveIntensity = on ? .12 : 0;
    for (const e of R.extraFlames) { e.scale.set(.05 * f, .085 * f, 1); } });
  R.genAt = V(2.85, .35, -2.25);
  R.catAt = V(-W / 2 - 1.05, 0, NZC - .05);
  R.extraFlames = [];
  R.pickables = [];                                        // what a click can land on (the meter stands there)
  R.genG = null; R.bulbG = [];
  R.bulbOn = i => !!(R.s.gen && R.s.bulbs[i]);           // round 2: a bulb shines when the generator runs and its own switch is on
  R.litN = () => R.s.bulbs.filter((x, i) => R.bulbOn(i)).length;
  R.ready = (async () => {
    const t1 = await put(sc, 'painted_wooden_table', 0, 0, -.7, 0);
    const tTop = t1.userData.size.y; R.tableTop = tTop;
    const cs = await put(sc, 'wooden_candlestick', 0, tTop, -.7, 0, { size: .14 });
    wax.position.set(0, tTop + Math.min(.12, cs.userData.size.y) - .01, -.7); sc.add(wax);
    cl.position.y = wax.position.y + .17; flame.position.y = halo.position.y = wax.position.y + .175; R.candleAt.set(0, wax.position.y + .1, -.7);
    const tables = await Promise.all([put(sc, 'painted_wooden_chair_01', -1.5, 0, -.7, Math.PI / 2), put(sc, 'painted_wooden_chair_02', .62, 0, -1.45, 0) /* slice 1: off the table's right end, so the generator in the corner is in plain view */, put(sc, 'painted_wooden_chair_01', -.55, 0, -1.45, 0),
      put(sc, 'painted_wooden_table', -2.0, 0, 1.25, Math.PI / 2), put(sc, 'painted_wooden_chair_02', -2.75, 0, 1.25, Math.PI / 2), put(sc, 'painted_wooden_chair_01', -1.25, 0, 1.25, -Math.PI / 2),
      put(sc, 'painted_wooden_table', 2.2, 0, .9, Math.PI / 2), put(sc, 'painted_wooden_chair_02', 2.95, 0, .9, -Math.PI / 2), put(sc, 'painted_wooden_chair_01', 1.45, 0, .9, Math.PI / 2),
      put(sc, 'jug_01', -1.85, tTop, 1.35, 0, { size: .2 }), put(sc, 'wooden_bowl_01', 2.3, tTop, .8, 0, { size: .22 }), put(sc, 'wooden_bowl_01', .25, tTop, -.55, 0, { size: .16 }),
      put(sc, 'painted_wooden_cabinet', 1.2, 0, -D / 2 + .3, 0), put(sc, 'scandinavian_masonry_heater', -3.3, 0, 2.35, Math.PI * .75),
      put(sc, 'painted_wooden_shelves', -3.42, 0, -D / 2 + .22, 0)]);
    R.pickables.push(floor, nf, t1, tables[3], tables[6], tables[12]);
    // plates on the right wall
    for (const [i, z] of [-.95, -.25, .45].entries()) { const p = await put(sc, 'carved_wooden_plate', W / 2 - .06, 1.62 + (i === 1 ? .12 : 0), z, 0, { size: .38 }); p.rotation.set(0, -Math.PI / 2, 0); p.children[0].rotation.x = Math.PI / 2; p.children[0].position.set(0, 0, 0); }
    // the generator in the back corner, with its cable up the wall and along the beam to the bulbs
    const gen = R.genG = await put(sc, 'portable_generator', 2.85, 0, -2.3, -Math.PI / 2 + .3); R.genAt.y = gen.userData.size.y * .6;
    const path = new THREE.CatmullRomCurve3([V(3.1, .45, -2.35), V(3.9, .5, -2.6), V(3.95, 2.9, -2.6), V(2.6, 2.95, -1.2), V(2.4, 2.95, -.7), V(-2.3, 2.95, -.7)], false, 'catmullrom', .2);
    sc.add(new THREE.Mesh(new THREE.TubeGeometry(path, 120, .012, 6), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .6 })));
    // the bulbs: bare bulbs on cords
    for (const [i, p] of R.bulbAt.entries()) {
      const b = await put(sc, 'lightbulb_01', p.x, p.y - .06, p.z, 0, { size: .13 }); b.rotation.z = Math.PI; b.position.y = p.y + .07; R.bulbG[i] = b;   // round 2: each bulb is clicked on its own
      b.traverse(n => { if (n.isMesh && /glass/i.test(n.material.name)) { n.material = n.material.clone(); n.material.emissive = new THREE.Color(0xffd9a0); n.material.emissiveIntensity = 2.2; bulbMats[i] = n.material; } });
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, HH - p.y - .1, 6), new THREE.MeshStandardMaterial({ color: 0x111111 })); cord.position.set(p.x, (HH + p.y + .1) / 2, p.z); sc.add(cord);
    }
    // the cat in the nook: a cut-out with dark fur (in the beam it stays a shadow); its eyes send the torch light back
    const ct = await new Promise(r => TL.load(asset('img/hub/cat.webp'), r, undefined, () => r(null)));
    if (ct) { ct.colorSpace = THREE.SRGBColorSpace; const h = .42, w = h;
      const cat = R.cat = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: ct, color: 0x1e1e22, alphaTest: .5, roughness: 1, side: THREE.DoubleSide }));
      cat.position.copy(R.catAt).add(V(0, h / 2, 0)); cat.rotation.y = Math.PI / 2 + .3; sc.add(cat);
      R.eyes = [[.47, .2], [.575, .2]].map(([u, v]) => { const e = glow(0xd8ff8a, .045, 0); e.position.set((u - .5) * w, (.5 - v) * h, .012); cat.add(e); return e; }); }
    await Promise.all(R.jobs);
  })();
  R.eyeWorld = () => (R.eyes || []).map(e => e.getWorldPosition(V()));
  // later visits: the cook keeps a candle on every table (she remembers what was found here)
  R.extraCandles = async () => {
    if (R.s.extra) return; R.s.extra = true; await R.ready;
    for (const [x, z] of [[-2.0, 1.25], [2.2, .9]]) {
      const cs = await put(sc, 'wooden_candlestick', x, R.tableTop, z, 0, { size: .14 });
      const w2 = wax.clone(); w2.position.set(x, R.tableTop + Math.min(.12, cs.userData.size.y) - .01, z); sc.add(w2);
      const f = glow(0xffb050, .08, 1); f.position.set(x, w2.position.y + .175, z); sc.add(f); R.extraFlames.push(f);
      const l = new THREE.PointLight(0xff9c45, 1.0, 0, 2); l.position.set(x, w2.position.y + .17, z); sc.add(l);
    }
  };
  // the torch: a spot from her hand, aimed where the pointer meets the room
  const torch = R.torch = new THREE.SpotLight(0xfff0cc, 0, 9, TORCH_CONE, .45, 1.6); sc.add(torch, torch.target);
  R.dimNook = false;
  R.setLights = () => {
    bulbL.forEach((l, i) => { const b = R.bulbOn(i); l.intensity = b ? (R.dimNook ? .06 : 9) : 0; bulbGlow[i].visible = b; if (bulbMats[i]) bulbMats[i].emissiveIntensity = b ? 2.2 : 0; });
    const k = R.litN() / 3; wl.intensity = R.dimNook ? .05 : 2.2 + 4.8 * k; amb.intensity = R.dimNook ? .012 : .08 + .08 * k;   // round 2: each bulb on its own; slice 1: the bulbs out, the room really dark round the candle; the nook near black
  };
  // the generator rumbles while it runs
  R.ticks.push((dt, t) => { if (R.genG) R.genG.position.x = 2.85 + Math.sin(t * 90) * .0025 * (R.s.gen ? 1 : 0); });
  // the torch's own reading: inside its cone, in clear view of her hand
  R.inBeam = p => { if (!R.s.torch) return 0; const d = p.clone().sub(torch.position), dist = d.length(); const ax = torch.target.position.clone().sub(torch.position).normalize(); return d.normalize().dot(ax) > Math.cos(TORCH_CONE) ? 1 / Math.max(.25, dist * dist) : 0; };
  // lux at a point (metres): inverse square from every lit source, plus the window's grey morning (v3's numbers, measured there)
  R.luxAt = p => {
    let s = .2;
    R.bulbAt.forEach((b, i) => { if (R.bulbOn(i)) s += 100 / Math.max(.25, b.distanceToSquared(p)); });
    if (R.s.candle) s += 1.0 / Math.max(.012, R.candleAt.distanceToSquared(p));
    if (R.s.extra) for (const [x, z] of [[-2.0, 1.25], [2.2, .9]]) s += .8 / Math.max(.012, V(x, R.candleAt.y, z).distanceToSquared(p));
    if (p.x < -W / 2 - .05) s *= .03;                         // the nook is round the corner
    s += 60 * R.inBeam(p);
    return s;
  };
  R.W = W; R.nookX = -W / 2;
  R.tick = (dt, t) => { for (const f of R.ticks) f(dt, t); };
  R.setLights();
  return R;
}
