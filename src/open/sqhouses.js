// Code-built wooden houses in place of the valley's picture houses (only with ?sq=1, hooked from index.js).
// Round 2 (2026-12-11): a port of "Rjukan: World of Light" buildBuilding (C:\Dev\rjukan-world-of-light, src/world/buildings.ts),
// the valley Jonatan named: "here we had quite a good valley with houses that are just to have in the escenografia".
// As that game draws a house: one body, gable to the street (a pentagon extruded back), painted vertical planks, a stone
// foundation, white corner boards, a roof of two dark fascia slabs each under a snow slab (pitch: roof height .42 of the width),
// windows 1.0 x 1.3 m in a white frame with a cross, dark glass, on all four walls, a 1.1 x 2.1 m door with a stone step,
// a stone chimney. Its palette (PAINT) and storeys (2.9 m). Scenery only: no working doors, no insides.
// Added only where round 1's blind A/B critic still applies: snow with a wind-sculpted normal map (WoL's own snowNormal)
// instead of a blank white slab, a few windows with a soft warm light instead of cartoon yellow, part 4's stage light dims them.
// Placement, hiding, instancing and ?oldhouses=1 stay from round 1. A wide footprint becomes a row of 2-3 houses
// (WoL lots are 7-11 m wide). 1 unit = 10 m. Places and footprints stay (places.js keeps her out, unchanged).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { H } from '../world.js';

// World of Light: config/town.ts PAINT, buildings.ts trim, fascia, doors, glass
const PAINT = [0x8e2f25, 0x9b3a2a, 0xc9a24a, 0xe9e2cf, 0xd8c48f, 0x7d8f6a, 0xb8c2c8, 0xa65d3a, 0xf0ead8];
const FAM = { 1: [0x8e2f25, 0x9b3a2a, 0xa65d3a], 2: [0xc9a24a, 0xd8c48f], 0: [0xe9e2cf, 0xf0ead8, 0xb8c2c8, 0x7d8f6a] };
const TRIM = 0xf3efe6, FASCIA = 0x4a3528, SNOW = 0xf2f6fb, DOORS = [0x2d4a5e, 0x3f5b3a, 0x5a2b24, 0x2a2f3a];
const FLOOR = .29, NEAR = 70;          // WoL FLOOR_H 2.9 m; full detail inside 700 m of the town
const WB = [.9, 1.15, 1.45];           // width buckets (9, 11.5, 14.5 m): each built with its own roof pitch, scaled a little per house

const hash = (x, z, k = 0) => { const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const T = (x, y, z, rx = 0, rz = 0, ry = 0) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);

// ---- WoL engine/textures.ts, ported: planks (white, tinted per house), stone, snowNormal ----
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
let R = 1; const rnd = () => { R = (R * 16807) % 2147483647; return (R - 1) / 2147483646; };
const TX = {};
function planks() {   // 256 px = 2.5 m, boards of 28 px (27 cm), a dark groove, a light edge, grain
  if (TX.p) return TX.p; R = 7; const [c, g] = cv(256, 256); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 28) { const sh = (rnd() * 2 - 1) * 18; g.fillStyle = `rgba(${sh > 0 ? 255 : 0},${sh > 0 ? 255 : 0},${sh > 0 ? 255 : 0},${Math.abs(sh) / 255})`; g.fillRect(i, 0, 28, 256);
    g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(i, 0, 2, 256); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(i + 2, 0, 1, 256); }
  for (let k = 0; k < 900; k++) { const x = rnd() * 256, y = rnd() * 256; g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.05})`; g.fillRect(x, y, 1, 6 + rnd() * 20); }
  return (TX.p = tex(c));
}
function stone() {
  if (TX.s) return TX.s; R = 11; const [c, g] = cv(256, 256); g.fillStyle = '#4b4845'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256;) { const h = 22 + rnd() * 14; for (let x = -rnd() * 30; x < 256;) { const w = 30 + rnd() * 40; g.fillStyle = '#8d8a85'; g.globalAlpha = .75 + rnd() * .25; g.beginPath(); g.roundRect(x + 2, y + 2, w - 4, h - 4, 5); g.fill(); x += w; } y += h; }
  g.globalAlpha = 1; return (TX.s = tex(c));
}
function snowNormal() {   // tileable multi-octave lattice noise -> normal map (WoL Textures.snowNormal)
  if (TX.n) return TX.n; const S = 256;
  const oc = [8, 16, 32, 64, 128].map((P, k) => { R = 101 + k; return { P, g: Float32Array.from({ length: P * P }, rnd), a: 1 / Math.pow(1.7, k) }; });
  const lat = (o, x, y) => { const fx = x / S * o.P, fy = y / S * o.P, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, P = o.P, G = (a, b) => o.g[((b % P + P) % P) * P + ((a % P + P) % P)];
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return (G(i, j) * (1 - su) + G(i + 1, j) * su) * (1 - sv) + (G(i, j + 1) * (1 - su) + G(i + 1, j + 1) * su) * sv; };
  const hf = (x, y) => oc.reduce((s, o) => s + o.a * lat(o, x, y), 0);
  const [c, g] = cv(S, S), img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const hx = hf((x + 1) % S, y) - hf((x - 1 + S) % S, y), hy = hf(x, (y + 1) % S) - hf(x, (y - 1 + S) % S);
    let nx = -hx * 1.6, ny = -hy * 1.6, nz = 1; const l = Math.hypot(nx, ny, nz); const i = (y * S + x) * 4; img.data[i] = (nx / l * .5 + .5) * 255; img.data[i + 1] = (ny / l * .5 + .5) * 255; img.data[i + 2] = nz / l * 255; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  // added (round 1's critic: "big blank white roofs"): a colour map from the same noise, wind-drift greys between 86 and 100 %
  const [c2, g2] = cv(S, S), im2 = g2.createImageData(S, S); let lo = 9, hi = -9; const hv = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = hf(x, y); hv[y * S + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < S * S; i++) { const t = (hv[i] - lo) / (hi - lo), v = .86 + .14 * t; im2.data[i * 4] = v * 236; im2.data[i * 4 + 1] = v * 242; im2.data[i * 4 + 2] = v * 250; im2.data[i * 4 + 3] = 255; }
  g2.putImageData(im2, 0, 0); TX.sc = tex(c2);
  return (TX.n = tex(c, false));
}
function glassTex(lit) {   // added: the sky in the glass (dark at the foot), or a soft lamp behind a curtain; no flat black, no cartoon yellow
  const k = lit ? 'gl' : 'gd'; if (TX[k]) return TX[k]; const [c, g] = cv(64, 80);
  const gr = g.createLinearGradient(0, 0, 0, 80);
  if (lit) { gr.addColorStop(0, '#f6c98a'); gr.addColorStop(1, '#b8743a'); } else { gr.addColorStop(0, '#8a9cb2'); gr.addColorStop(.45, '#3c4c60'); gr.addColorStop(1, '#1a2430'); }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 80);
  if (lit) { g.fillStyle = 'rgba(120,60,30,.55)'; g.fillRect(0, 0, 13, 80); g.fillRect(51, 0, 13, 80); }   // curtains drawn to the sides
  else { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(8, 80); g.lineTo(30, 0); g.lineTo(42, 0); g.lineTo(20, 80); g.fill();   // a sky glint
    g.fillStyle = 'rgba(230,225,210,.35)'; g.fillRect(0, 0, 9, 80); g.fillRect(55, 0, 9, 80); }   // pale curtains at the sides
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return (TX[k] = t);
}
function boxUV(g, s) {   // world-scale UVs: u along the face, v up (or across, on a top face); s repeats per unit
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.crossVectors(b.sub(a), c.sub(a)).normalize();
    for (let k = 0; k < 3; k++) { const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k); const [u, v] = Math.abs(n.y) > .7 ? [x, z] : Math.abs(n.x) > Math.abs(n.z) ? [z, y] : [x, y]; uv[(i + k) * 2] = u * s; uv[(i + k) * 2 + 1] = v * s; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

// one house kind (width bucket wb, floors fl) as merged geometries per material. Front (gable, door) at z = 0 facing +z, body to z = -1.
function buildType(wb, fl, near) {
  const L = { wall: [], stone: [], fix: [], snow: [], glass: [], lit: [] }, w = wb, d = 1, wallH = fl * FLOOR + .02, roofH = Math.min(w * .42, .5);
  const add = (k, g, m, col) => { g = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (m) g.applyMatrix4(m);
    if (k === 'wall') boxUV(g, 5); else if (k === 'stone') boxUV(g, 3.2); else if (k === 'snow') boxUV(g, 1.6);
    if (k === 'fix') { const c = new THREE.Color(col), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    L[k].push(g); };
  const box = (k, sx, sy, sz, x, y, z, col, rz = 0, at = null) => { const m = T(x, y, z, 0, rz); add(k, new THREE.BoxGeometry(sx, sy, sz), at ? at.clone().multiply(m) : m, col); };
  const pl = (k, sx, sy, x, y, z, col, at) => add(k, new THREE.PlaneGeometry(sx, sy), at.clone().multiply(T(x, y, z)), col);
  // foundation: WoL w + .3 m, d + .3 m, .35 m out of the ground; here it runs 4 m down so a slope never shows under it
  box('stone', w + .02, .42, d + .02, 0, .018 - .21, -d / 2);   // critic: base fully exposed -> 18 cm out of the snow
  // the body: WoL houseBody, a pentagon (walls + gable) extruded along the depth
  { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, wallH); s.lineTo(0, wallH + roofH); s.lineTo(-w / 2, wallH); s.closePath();
    add('wall', new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), T(0, 0, -d)); }
  // white corner boards, 22 cm
  for (const sx of [-1, 1]) for (const sz of [0, -d]) box('fix', .022, wallH, .022, sx * w / 2, wallH / 2, sz, TRIM);
  // the roof: on each side a dark fascia slab (18 cm) and a snow slab (32 cm) over it, 70 cm longer than the slope, 1 m deeper than the house
  const pitch = Math.atan2(roofH, w / 2), slab = Math.hypot(w / 2, roofH) + .07;
  for (const s of [-1, 1]) for (const [k, th, dz, dy, col] of [['fix', .018, d + .1, 0, FASCIA], ['snow', .032, d + .095, .022, SNOW]]) {
    box(k, slab + (k === 'snow' ? .005 : 0), th, dz, s * w / 4 + s * .008 + Math.sin(pitch) * dy * s, wallH + roofH / 2 + .012 + Math.cos(pitch) * dy, -d / 2, col, -s * pitch); }
  // windows: WoL 1.0 x 1.3 m, a frame of +24 cm, dark glass, a cross; front and back floor(w / 2.7 m), each side floor(d / 4 m); not over the door
  const ww = .11, wh = .15; let wn = 0;   // critic: windows too small, stickers -> 1.1 x 1.5 m, a frame that stands out, a sill
  const win = (face, a, y) => {
    const at = face === 'f' ? T(a, y, .006) : face === 'b' ? T(-a, y, -d - .006, 0, 0, Math.PI) : face === 'r' ? T(w / 2 + .006, y, a, 0, 0, Math.PI / 2) : T(-w / 2 - .006, y, a, 0, 0, -Math.PI / 2);
    const lit = hash(a * 3.3 + wn * 1.7, y * 7, wb * 5 + fl) < .32; wn++;   // about 1 in 3 windows with a soft warm light
    if (near) { for (const [sx, sy, x, y2] of [[.016, wh + .032, -(ww + .016) / 2, 0], [.016, wh + .032, (ww + .016) / 2, 0], [ww, .016, 0, (wh + .016) / 2]]) pl('fix', sx, sy, x, y2, .012, TRIM, at);   // flat bars, a little proud of the glass
      box('fix', ww + .05, .014, .035, 0, -wh / 2 - .007, .016, TRIM, 0, at); }   // the sill: real depth
    else pl('fix', ww + .032, wh + .032, 0, 0, .001, TRIM, at);
    pl(lit ? 'lit' : 'glass', ww, wh, 0, 0, .004, 0, at);
    if (near) { pl('fix', .006, wh, 0, 0, .0101, TRIM, at); pl('fix', ww, .006, 0, 0, .0101, TRIM, at); }
  };
  const nF = Math.max(2, Math.floor(w * 10 / 2.3)), nS = Math.max(1, Math.floor(d * 10 / 4));
  for (let f = 0; f < fl; f++) { const y = .155 + f * FLOOR;
    for (let i = 0; i < nF; i++) { const x = -w / 2 + w / nF * (i + .5); if (!(f === 0 && Math.abs(x) < .1)) win('f', x, y); win('b', x, y); }
    for (let i = 0; i < nS; i++) { const z = -d + d / nS * (i + .5); win('r', z, y); win('l', z, y); } }
  // added: one attic window in each gable (WoL leaves the gable blank; a Rjukan house of the time has one)
  if (near) { win('f', 0, wallH + roofH * .32); win('b', 0, wallH + roofH * .32); }
  // the door (scenery: it does not open) and its stone step
  const dc = DOORS[Math.round(wb * 7 + fl) % 4];
  box('fix', .11, .21, .012, 0, .105, .006, dc); box('fix', .14, .015, .02, 0, .218, .01, TRIM); for (const sx of [-1, 1]) box('fix', .014, .22, .02, sx * .062, .11, .01, TRIM);   // a door frame
  if (near) { box('stone', .19, .03, .09, 0, .0, .045); box('stone', .15, .03, .05, 0, .03, .025);   // two steps
    const cp = .35; box('fix', .2, .012, .13, 0, 0, 0, FASCIA, 0, T(0, .262, .065, cp)); box('snow', .21, .018, .135, 0, .014, 0, 0, 0, T(0, .262, .065, cp));   // a canopy over the door
    for (const sx of [-1, 1]) box('fix', .01, .01, .09, 0, 0, 0, TRIM, 0, T(sx * .085, .235, .035, -.6)); }
  // the stone chimney, on the back half of the right slope
  { const lx = w * .12, ly = wallH + roofH * (1 - .24) + .05; box('fix', .08, .26, .08, lx, ly, -d / 2 + .1, 0x7e3a2c); box('fix', .095, .02, .095, lx, ly + .13, -d / 2 + .1, 0x2a2624); box('snow', .09, .02, .09, lx, ly + .15, -d / 2 + .1); }   // critic: no real chimney -> brick, near the ridge, seen from the road
  const out = {}; for (const k in L) out[k] = L[k].length ? mergeGeometries(L[k]) : null; return out;
}

export function makeSqHouses(W) {
  const q = new URLSearchParams(location.search); let old = q.get('oldhouses') === '1'; try { old ||= new URLSearchParams(top.location.search).get('oldhouses') === '1'; } catch (e) { /* another origin */ }
  const info = window.__sqh = { old, n: 0, near: 0, far: 0, tris: 0, hidden: { town: 0, ring: 0, fronts: 0 }, port: 'wol' };
  if (old) return info;
  const list = [];   // { x, z (front centre), cx, cz (footprint centre), ry, w, d, h, kind }
  // the town rows: footprint centred on (x, z); the front turns to the nearer street
  const town = W.houseAt || [];
  town.forEach(([x, z, w, h, ry, d = 1], i) => { if (Math.abs(Math.sin(ry)) < .5 && z > (Math.abs(z - 9.5) < Math.abs(z + 9.5) ? 9.5 : -9.5)) ry += Math.PI;
    const o = new THREE.Vector3(0, 0, d / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); list.push({ x: x + o.x, z: z + o.z, cx: x, cz: z, ry, w, d, h, src: 'town', i }); });
  // the ring round the old square: the front where the picture was, the box behind it (not the cafe: a sign the game names)
  for (const h of W.ringHouses || []) if (h.kind !== 3) list.push({ x: h.x, z: h.z, cx: h.x - Math.sin(h.ry) * h.d / 2, cz: h.z - Math.cos(h.ry) * h.d / 2, ry: h.ry, w: h.w * .96, d: h.d, h: .66, src: 'ring', kind: h.kind });
  // the three picture houses of buildFacades (red, white, ochre), found as their groups load
  const fronts = []; const findFronts = () => { for (const o of W.scene.children) { if (!o.isGroup || o.children.length !== 4 || o.userData.sqh) continue; const src = o.children[3].material?.map?.image?.src || '';
      const m = src.match(/house-(red|white|ochre)\.webp/); if (!m) continue; o.userData.sqh = true; fronts.push(o); } };
  findFronts();
  const groups = new Map(), Y = new THREE.Vector3(0, 1, 0);
  // one footprint -> one house, or a row of 2-3 (WoL lots 7-11 m): each gable to the street, its own colour and storeys
  const place = (hse) => { const r = Math.hypot(hse.cx, hse.cz), near = r < NEAR, n = Math.max(1, Math.round(hse.w / 1.25)), sub = hse.w / n, ww = n > 1 ? sub * .86 : hse.w;
    const cs = Math.cos(hse.ry), sn = Math.sin(hse.ry);
    for (let j = 0; j < n; j++) { const ox = -hse.w / 2 + sub * (j + .5), fx = hse.x + cs * ox, fz = hse.z - sn * ox, k = hash(fx, fz, 2);
      const b = WB.reduce((bi, v, i) => Math.abs(Math.log(ww / v)) < Math.abs(Math.log(ww / WB[bi])) ? i : bi, 0);
      const fl = ww > 1.25 && hash(fx, fz, 5) < .35 ? 3 : 2;   // critic: one-storey sheds read as barns -> two storeys, some wide ones three
      const fam = FAM[hse.kind] || PAINT, col = fam[Math.floor(k * fam.length)];
      // stand it on the highest corner of its footprint (WoL baseY), the foundation shows on the low side
      let y = -1e9; for (const [lx, lz] of [[-ww / 2, 0], [ww / 2, 0], [-ww / 2, -hse.d], [ww / 2, -hse.d], [0, -hse.d / 2]]) y = Math.max(y, H(fx + cs * lx + sn * lz, fz - sn * lx + cs * lz));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(fx, y, fz), new THREE.Quaternion().setFromAxisAngle(Y, hse.ry), new THREE.Vector3(ww / WB[b], 1, hse.d));
      const key = b + '|' + fl + '|' + (near ? 'n' : 'f'); (groups.get(key) || groups.set(key, []).get(key)).push({ m, col }); near ? info.near++ : info.far++; } };
  for (const hse of list) place(hse);
  const root = new THREE.Group(); root.name = 'sq-houses'; root.userData.dyn = true; W.scene.add(root);
  const pT = planks(); const mats = {
    wall: new THREE.MeshStandardMaterial({ map: pT, roughness: .82 }),
    stone: new THREE.MeshStandardMaterial({ map: stone(), roughness: .95 }),
    fix: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, normalMap: snowNormal(), map: TX.sc, normalScale: new THREE.Vector2(1.2, 1.2) }),
    glass: new THREE.MeshStandardMaterial({ map: glassTex(false), roughness: .15, metalness: .1 }),
    lit: new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: .3, emissive: 0xffffff, emissiveMap: glassTex(true), emissiveIntensity: .55 }) };
  Object.defineProperty(info, "mats", { value: mats });
  // part 4: when the stage lamp is on only it lights the scene, as world.js setStage does to the picture fronts
  const base = {}; for (const k in mats) base[k] = mats[k].color.getHex();
  const stage0 = W.setStage; W.setStage = function (color) { stage0.call(this, color); for (const k in mats) mats[k].color.setHex(base[k]).multiplyScalar(color ? .12 : 1); mats.lit.emissiveIntensity = color ? 0 : .55; };
  if (W.stageLight?.intensity) W.setStage(W.stageLight.color);
  const c = new THREE.Color();
  info.n = list.length;
  // hide the old ones. The town rows: the instances of the six meshes before the town's windows, and those windows.
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), p = new THREE.Vector3();
  const inFoot = (x, z) => town.some(([hx, hz, w, , ry, d = 1]) => { const dx = x - hx, dz = z - hz, c2 = Math.cos(ry), s2 = Math.sin(ry); return Math.abs(dx * c2 - dz * s2) < w / 2 + .12 && Math.abs(dx * s2 + dz * c2) < d / 2 + .12; });
  { const sc = W.scene.children, wi = sc.indexOf(W.townWindows);
    if (wi >= 6) { for (const o of sc.slice(wi - 6, wi)) { if (!o.isInstancedMesh) continue;
        if (o.count === town.length) for (let i = 0; i < o.count; i++) o.setMatrixAt(i, zero);
        else for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); if (inFoot(p.x, p.z)) o.setMatrixAt(i, zero); }
        o.instanceMatrix.needsUpdate = true; info.hidden.town++; }
      if (W.winAll) { W.winAll.forEach((mm, i) => { p.setFromMatrixPosition(mm); if (inFoot(p.x, p.z)) W.winAll[i] = zero; }); W.alive(W.aliveN ?? 2); } } }
  // the ring and the facades load their pictures late: look for them a few times
  let tries = 0; const later = () => { findFronts();
    for (const f of fronts) if (f.visible) { f.visible = false; info.hidden.fronts++;
      const face = f.children[3], w = face.geometry.parameters.width * Math.abs(face.scale.x); place({ x: f.position.x, z: f.position.z, cx: f.position.x - Math.sin(f.rotation.y) * .55, cz: f.position.z - Math.cos(f.rotation.y) * .55, ry: f.rotation.y, w, d: 1.1, h: .66, kind: /red/.test(face.material.map.image.src) ? 1 : /ochre/.test(face.material.map.image.src) ? 2 : 0 }); f.userData.sqhPlaced = true; rebuildSoon(); }
    const sc = W.scene.children;
    for (let i = 0; i < sc.length; i++) { const o = sc[i]; if (!o.isInstancedMesh || o.geometry.type !== 'PlaneGeometry' || o.userData.sqhGone) continue; const src = o.material?.map?.image?.src || '';
      if (!/img\/v02\/house-(white|red|ochre)\.webp/.test(src)) continue; for (const b of sc.slice(i, i + 4)) if (b.isInstancedMesh) { b.visible = false; b.userData.sqhGone = true; } info.hidden.ring++; }
    if (++tries < 40 && (info.hidden.ring < 3 || info.hidden.fronts < 3)) setTimeout(later, 500); };
  // the facade houses join the same kinds; the meshes are made again once, after the last one is found
  const cache = new Map();
  function rebuildAll() { for (const im of [...root.children]) if (im.isInstancedMesh) root.remove(im); info.tris = 0; info.draws = 0;
    for (const [key, items] of groups) { const [b, fl, nf] = key.split('|'), near = nf === 'n';
      const g = cache.get(key) || cache.set(key, buildType(WB[+b], +fl, near)).get(key);
      for (const k in mats) { if (!g[k]) continue; const im = new THREE.InstancedMesh(g[k], mats[k], items.length); im.name = 'sqh-' + k + '-' + key; im.userData.dyn = true;
        items.forEach((it, i) => { im.setMatrixAt(i, it.m); if (k === 'wall') im.setColorAt(i, c.setHex(it.col)); }); im.castShadow = near && k !== 'lit' && k !== 'glass'; im.receiveShadow = k !== 'lit';
        im.computeBoundingSphere(); root.add(im); info.draws++; info.tris += g[k].attributes.position.count / 3 * items.length; } } }
  let lateT = 0; function rebuildSoon() { clearTimeout(lateT); lateT = setTimeout(rebuildAll, 300); }
  rebuildAll(); setTimeout(later, 300);
  info.rebuild = rebuildAll;
  return info;
}
