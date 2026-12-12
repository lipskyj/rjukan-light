// Painted street kit (2026-12-02, brief side-session-notes/.../painted-street-build-brief_2026-12-02.md). Jonatan's rule: one door and one
// window on each front. The richness comes from the rest: ink plank lines painted on the walls (a drawn pattern, not a photo), two colour
// blocks, a porch on two posts with a stoop, a window box or shutters, eave-to-street or gable-to-street, 1-3 storeys, one small window on
// each side wall, a chimney (smoke from the game's own sprite), snow drifts along the walls, fences between the yards.
// Every house is ONE parameter line. All houses of a street are merged into one mesh per material (a whole street is ~12 draw calls).
// 1 unit = 10 m. A house's front is at local z = 0 facing +z, the body behind it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COL = { ochre: 0xc8923a, red: 0x9a2f23, white: 0xf1ece2, green: 0x2f4a3a, snow: 0xe9e6da, navy: 0x17365e, ink: 0x0a1020, gold: 0xe2a93b, stone: 0x86827c, blue: 0x3f5f7f, navyWall: 0x2c5684, greenWall: 0x47735a };
export const STOREY = .28, PLINTH = .05, RECESS = .03;

// the plank pattern: vertical ink lines every board (2.5 m of wall = 10 boards), drawn on a small canvas; multiplied by each wall's colour
let plankTex = null;
function planks() {
  if (plankTex) return plankTex;
  const c = document.createElement('canvas'); c.width = 32; c.height = 4; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 32, 4); x.fillStyle = 'rgba(10,16,32,.62)'; x.fillRect(0, 0, 3, 4); x.fillStyle = 'rgba(10,16,32,.12)'; x.fillRect(3, 0, 2, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(1 / .025, 1);
  return (plankTex = t);
}
// world-scale UVs: u runs along the wall (x or z), v up; on flat tops u = x, v = z. Plank lines stay 25 cm apart on every wall.
function wallUV(g) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.crossVectors(b.sub(a), c.sub(a)).normalize();
    for (let k = 0; k < 3; k++) { const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k);
      const [u, v] = Math.abs(n.y) > .7 ? [x, z] : Math.abs(n.x) > Math.abs(n.z) ? [z, y] : [x, y]; uv[(i + k) * 2] = u; uv[(i + k) * 2 + 1] = v; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

export class Kit {
  constructor() { this.parts = new Map(); this.boxes = []; this.smoke = []; this.n = 0; }
  // key: 'w:<hex>' planked wall, 'p:<hex>' plain paint, 'lit' / 'dark' window glass
  push(key, geo, m) { let g = geo.index ? geo.toNonIndexed() : geo; for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
    if (key.startsWith('w:')) wallUV(g); if (m) g.applyMatrix4(m); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    (this.parts.get(key) || this.parts.set(key, []).get(key)).push(g); }
  build() {
    const grp = new THREE.Group(), mats = {};
    for (const [key, list] of this.parts) {
      let m;
      if (key === 'lit') m = new THREE.MeshBasicMaterial({ color: COL.gold });
      else if (key === 'dark') m = new THREE.MeshStandardMaterial({ color: COL.navy, roughness: .35, metalness: 0 });
      else { const hex = +key.slice(2); m = new THREE.MeshStandardMaterial({ color: hex, roughness: .92, metalness: 0, flatShading: true, map: key[0] === 'w' ? planks() : null }); }
      const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.name = 'kit-' + key; mesh.castShadow = key !== 'lit' && key !== 'dark'; mesh.receiveShadow = true; grp.add(mesh); mats[key] = mesh;
    }
    grp.userData.meshes = mats; return grp;
  }
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const T = (x, y, z, rx = 0, rz = 0, ry = 0) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE);
const rect = (x0, y0, x1, y1, path = false) => { const s = path ? new THREE.Path() : new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; };

// p: { w, d, storeys 1-3, lower, upper, trim, roof, doorCol, door -1 left / 1 right, gable (gable to the street), pitch, porch, win: 'shutters' | 'box' | null,
//      winCol (shutters / box colour), lit, chimney -1..1 or null, smoke }
// M: the house's place in the street (position + ry). Returns { foot: [x, z, w, h, ry, d] boxes for the walls (houseAt format), top: chimney top or null }
export function house(kit, p, M) {
  const { w, d = .92, storeys = 2, lower, upper = lower, trim = COL.white, roof = COL.navy, doorCol = roof, door = 1, gable = false, pitch = gable ? 1.0 : .8 } = p;
  const lowTop = PLINTH + STOREY, h = PLINTH + storeys * STOREY, rise = pitch * (gable ? w : d) / 2;
  const at = m => new THREE.Matrix4().multiplyMatrices(M, m);
  const box = (key, sx, sy, sz, x, y, z, rx = 0, rz = 0, lo = null) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (lo) g.translate(...lo); kit.push(key, g, at(T(x, y, z, rx, rz))); };
  const W = hex => 'w:' + hex, P = hex => 'p:' + hex;
  // ---- the door and the one window ----
  const dw = .11, dh = .22, dx = door * (w / 2 - .17), ww = .2, wh = .15;
  const shut = p.win === 'shutters', wxMax = shut ? w / 2 - .035 - (ww / 2 + .02 + ww * .42) : w / 2 - .1;
  const wx = gable && storeys > 1 ? 0 : -door * Math.min(w / 2 - .19, .2, wxMax), wy = storeys > 1 ? lowTop + STOREY * (storeys - 2) + STOREY * .55 : PLINTH + .15;
  // ---- the front: two colour blocks cut by the door and the window (gable fronts carry the gable triangle in the upper block) ----
  const sLow = rect(-w / 2, -.12, w / 2, lowTop); sLow.holes.push(rect(dx - dw / 2, .012, dx + dw / 2, .012 + dh, true));
  if (storeys === 1) sLow.holes.push(rect(wx - ww / 2, wy - wh / 2, wx + ww / 2, wy + wh / 2, true));
  kit.push(W(lower), new THREE.ExtrudeGeometry(sLow, { depth: RECESS, bevelEnabled: false }), at(T(0, 0, -RECESS)));
  if (storeys > 1 || gable) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, lowTop); s.lineTo(w / 2, lowTop); if (storeys > 1) s.lineTo(w / 2, h); if (gable) s.lineTo(0, h + rise); if (storeys > 1) s.lineTo(-w / 2, h); s.closePath();
    if (storeys > 1) s.holes.push(rect(wx - ww / 2, wy - wh / 2, wx + ww / 2, wy + wh / 2, true));
    kit.push(W(upper), new THREE.ExtrudeGeometry(s, { depth: RECESS, bevelEnabled: false }), at(T(0, 0, -RECESS)));
  }
  // ---- the body behind the front, the side walls in the two colours; the attic under the roof ----
  const bd = d - RECESS, bz = -RECESS - bd / 2;
  box(W(lower), w, lowTop + .12, bd, 0, (lowTop - .12) / 2, bz);
  if (storeys > 1) box(W(upper), w, h - lowTop, bd, 0, lowTop + (h - lowTop) / 2, bz);
  { const tri = new THREE.Shape();
    if (gable) { tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, rise); tri.closePath(); const g = new THREE.ExtrudeGeometry(tri, { depth: bd - .004, bevelEnabled: false }); kit.push(W(upper), g, at(T(0, h, -d + .002))); }
    else { tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise); tri.closePath(); const g = new THREE.ExtrudeGeometry(tri, { depth: w - .004, bevelEnabled: false }); g.rotateY(-Math.PI / 2); kit.push(W(upper), g, at(T(w / 2 - .002, h, -d / 2))); } }
  // a stone plinth along the front and the sides (cut at the door)
  { const L = dx - dw / 2 - .012 + w / 2, R = w / 2 - (dx + dw / 2 + .012); box(P(COL.stone), L, PLINTH + .1, .012, -w / 2 + L / 2, (PLINTH - .1) / 2, .006); box(P(COL.stone), R, PLINTH + .1, .012, w / 2 - R / 2, (PLINTH - .1) / 2, .006);
    for (const sx of [-1, 1]) box(P(COL.stone), .012, PLINTH + .1, d, sx * (w / 2 + .006), (PLINTH - .1) / 2, -d / 2); }
  // ---- what is seen in the openings: the door (planked) and the window glass ----
  box(W(doorCol), dw, dh, .01, dx, .012 + dh / 2, -RECESS + .006);
  kit.push(p.lit ? 'lit' : 'dark', new THREE.PlaneGeometry(ww, wh), at(T(wx, wy, -RECESS + .004)));
  // ---- trim: corner boards, the band between the colour blocks, the eave board, window frame and cross, door frame ----
  const Tr = P(trim);
  for (const sx of [-1, 1]) box(Tr, .026, h + .12, .026, sx * (w / 2 - .008), (h - .12) / 2, .004);
  box(Tr, w + .01, .02, .02, 0, lowTop, .006);
  if (gable) { const ang = Math.atan2(rise, w / 2), L = Math.hypot(w / 2, rise) + .03; for (const s of [-1, 1]) box(Tr, L, .022, .022, s * w / 4, h + rise / 2, .008, 0, -s * ang); }
  else box(Tr, w + .02, .028, .028, 0, h - .012, .008);
  box(Tr, ww + .03, .016, .022, wx, wy - wh / 2 - .006, .006); box(Tr, ww + .03, .014, .018, wx, wy + wh / 2 + .006, .004);
  for (const sx of [-1, 1]) box(Tr, .014, wh + .02, .016, wx + sx * (ww / 2 + .006), wy, .004);
  box(Tr, .01, wh, .008, wx, wy, -RECESS + .008); box(Tr, ww, .01, .008, wx, wy + .01, -RECESS + .008);
  for (const sx of [-1, 1]) box(Tr, .014, dh + .016, .016, dx + sx * (dw / 2 + .006), .012 + dh / 2, .004);
  box(Tr, dw + .03, .014, .018, dx, .012 + dh + .007, .004);
  // shutters folded back, or a window box with snow on it
  const wc = p.winCol ?? COL.green;
  if (shut) for (const sx of [-1, 1]) { box(W(wc), ww * .42, wh + .01, .012, wx + sx * (ww / 2 + .02 + ww * .21), wy, .008); }
  if (p.win === 'box') { box(W(wc), ww + .04, .032, .04, wx, wy - wh / 2 - .03, .022); box(P(COL.snow), ww + .044, .01, .044, wx, wy - wh / 2 - .009, .022); }
  // ---- the porch: a stoop, two posts and a canopy with snow; or a small hood over the door and one step ----
  const foot = [];
  if (p.porch) {
    box(P(COL.stone), dw + .12, .03, .11, dx, .015, .055); box(P(COL.snow), dw + .12, .006, .1, dx, .032, .055);
    const top = .012 + dh + .055;
    for (const sx of [-1, 1]) { box(Tr, .014, top - .03, .014, dx + sx * (dw / 2 + .045), .03 + (top - .03) / 2, .1); foot.push([dx + sx * (dw / 2 + .045), .1, .03, .03]); }
    box(P(roof), dw + .14, .014, .13, dx, top + .012, .055, .22); box(P(COL.snow), dw + .13, .012, .11, dx, top + .026, .05, .22);
  } else {
    box(Tr, dw + .06, .012, .05, dx, .012 + dh + .03, .022, .12); box(P(COL.snow), dw + .06, .008, .046, dx, .012 + dh + .04, .022, .12);
    box(P(COL.stone), dw + .05, .02, .05, dx, .01, .025); box(P(COL.snow), dw + .05, .005, .045, dx, .022, .025);
  }
  // ---- one small window on each side wall (always dark: the one lit window is the front's) ----
  { const sy = storeys > 1 ? lowTop + STOREY * .55 : PLINTH + .15, sz = -d * .55, sw = .09, sh = .1;
    for (const sx of [-1, 1]) { const x = sx * (w / 2 + .002);
      kit.push('dark', new THREE.PlaneGeometry(sw, sh), at(T(x, sy, sz, 0, 0, sx * Math.PI / 2)));
      box(Tr, .012, .012, sw + .024, x + sx * .004, sy - sh / 2 - .006, sz); box(Tr, .012, .012, sw + .024, x + sx * .004, sy + sh / 2 + .006, sz);
      for (const k of [-1, 1]) box(Tr, .012, sh, .012, x + sx * .004, sy, sz + k * (sw / 2 + .006)); box(Tr, .006, sh, .006, x + sx * .003, sy, sz); } }
  // ---- the roof: two slopes and their snow, which leaves a strip of the roof's colour at the eaves ----
  const ov = .07;
  if (gable) { const ang = Math.atan2(rise, w / 2), run = w / 2 + ov, L = run / Math.cos(ang), len = d + ov + .05, cz = -d / 2 + (.05 - ov) / 2;
    for (const s of [-1, 1]) { const cx = s * run / 2, cy = h + rise / 2 - (ov / 2) * Math.tan(ang);
      box(P(roof), L, .03, len, cx, cy, cz, 0, -s * ang); const Ls = L * .84; box(P(COL.snow), Ls, .03, len - .02, cx, cy, cz, 0, -s * ang, [-s * (L - Ls) / 2, .022, 0]); } }
  else { const ang = Math.atan2(rise, d / 2), run = d / 2 + ov, L = run / Math.cos(ang), rw = w + .1;
    for (const s of [-1, 1]) { const cz = -d / 2 + s * run / 2, cy = h + rise / 2 - (ov / 2) * Math.tan(ang);
      box(P(roof), rw, .03, L, 0, cy, cz, s * ang); const Ls = L * .84; box(P(COL.snow), rw - .02, .03, Ls, 0, cy, cz, s * ang, 0, [0, .022, -s * (L - Ls) / 2]); } }
  // ---- the chimney (a brick red stack, snow cap), its top for the smoke ----
  let top = null;
  if (p.chimney != null) {
    const cx = p.chimney * w * (gable ? .22 : .3), cz = gable ? -d * .62 : -d / 2 - .11, ang = Math.atan2(rise, (gable ? w : d) / 2);
    const roofY = h + rise - (gable ? Math.abs(cx) : Math.abs(cz + d / 2)) * Math.tan(ang), ty = roofY + .15;
    box(W(trim === COL.red ? COL.ochre : COL.red), .07, ty - h, .07, cx, h + (ty - h) / 2, cz); box(P(COL.ink), .085, .02, .085, cx, ty, cz); box(P(COL.snow), .08, .012, .08, cx, ty + .015, cz);
    top = new THREE.Vector3(cx, ty + .03, cz).applyMatrix4(M);
  }
  // ---- snow drifts along the walls (half rolls, cut at the door) ----
  const drift = (len, x, z, ry) => { if (len < .04) return; const g = new THREE.CylinderGeometry(.045, .045, len, 7, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.scale(1, .7, 1.3); kit.push(P(COL.snow), g, at(T(x, .0, z, 0, 0, ry))); };
  { const a = -w / 2 - .01, b = dx - dw / 2 - (p.porch ? .08 : .04), c = dx + dw / 2 + (p.porch ? .08 : .04), e = w / 2 + .01; drift(b - a, (a + b) / 2, .02, 0); drift(e - c, (c + e) / 2, .02, 0);
    for (const sx of [-1, 1]) drift(d * .9, sx * (w / 2 + .02), -d / 2, Math.PI / 2); }
  // ---- footprint: the walls and the porch posts, in the street's frame ----
  const ry = Math.atan2(M.elements[8], M.elements[10]), o = new THREE.Vector3();
  const out = [];
  o.set(0, 0, -d / 2).applyMatrix4(M); out.push([o.x, o.z, w + .02, h + rise, ry, d]);
  for (const [x, z, fw, fd] of foot) { o.set(x, 0, z).applyMatrix4(M); out.push([o.x, o.z, fw, dh, ry, fd]); }
  kit.n++;
  return { foot: out, top };
}

// a fence of posts and two rails from x0 to x1 along local x at local z (in the street's frame M): returns its footprint box
export function fence(kit, x0, x1, z, hex, M, gate = null) {
  const at = m => new THREE.Matrix4().multiplyMatrices(M, m), key = 'w:' + hex, L = x1 - x0, n = Math.max(2, Math.round(L / .1) + 1);
  const box = (sx, sy, sz, x, y, z2) => kit.push(key, new THREE.BoxGeometry(sx, sy, sz), at(T(x, y, z2)));
  const sn = (sx, x, y, z2) => kit.push('p:' + COL.snow, new THREE.BoxGeometry(sx, .005, .014), at(T(x, y, z2)));
  const segs = gate ? [[x0, gate - .06], [gate + .06, x1]] : [[x0, x1]];
  for (const [a, b] of segs) { if (b - a < .03) continue; const m = Math.max(2, Math.round((b - a) / .1) + 1);
    for (let i = 0; i < m; i++) { const x = a + (b - a) * i / (m - 1); box(.012, .1, .012, x, .05, z); kit.push('p:' + COL.snow, new THREE.BoxGeometry(.014, .006, .014), at(T(x, .103, z))); }
    for (const y of [.035, .075]) { box(b - a, .01, .006, (a + b) / 2, y, z + .007); sn(b - a, (a + b) / 2, y + .007, z + .007); }
    // pickets between the posts: the painted fence of a Norwegian yard
    const k = Math.round((b - a) / .025); for (let i = 1; i < k; i++) { if (i % 4 === 0) continue; box(.008, .085, .004, a + (b - a) * i / k, .046, z + .012); } }
  const o = new THREE.Vector3(x0 + L / 2, 0, z).applyMatrix4(M), ry = Math.atan2(M.elements[8], M.elements[10]);
  return gate ? segs.map(([a, b]) => { const p = new THREE.Vector3((a + b) / 2, 0, z).applyMatrix4(M); return [p.x, p.z, b - a, .1, ry, .02]; }) : [[o.x, o.z, L, .1, ry, .02]];
}
