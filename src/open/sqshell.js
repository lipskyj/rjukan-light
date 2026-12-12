// Round 5 (rjukan-v3-3d docs/square-world-build_2026-12-10.md): the town's outer sides, seen from the valley (only with ?v3=1&sq=1).
// The scan (sqtown.js) knows its houses only from inside the square: from the valley they were a blue-white blur. So behind each row of
// the scan's houses stand real houses: walls dressed with the scan's own fronts of that row (pictures taken once with a far, narrow camera:
// rjukan-v3-3d qa-fixes/sw/front-capture.mjs -> public/sqtown/front-<row>.jpg), snowy gabled roofs and a chimney each. They stand at the
// row's outer side, so from inside the square and the street the scan's own fronts are what she sees; and they are shown only while the
// camera is outside the town (k: 1 inside, 0 outside; a short fade). While they show, the scan's blurred backs and loose ends behind
// each row are cut away (a splat edit, the same way as the street's far house in sqtown.js).
import * as THREE from 'three';
import { SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from '@sparkjsdev/spark';
import { H } from '../world.js';

// the rows, in metres (x east, z south), as captured: [name, front line (towards the plaza), outer line, outward normal [nx, nz], axis, from, to, house depth]
// crops: [u0, u1 (metres along the captured strip), eave, ridge (metres), gable (the picture shows a gable end: the ridge runs inwards)]
const ROWS = [
  ['east', 9, 21.2, [1, 0], 'z', -31, 12.9, 10, [[24.8, 28.3, 5.8, 7.8], [28.3, 35, 6.5, 8.8], [35, 43.8, 6.1, 8.5]]],
  ['north', -16, -33, [0, -1], 'x', -36, 9, 10, [[20, 28.3, 6, 9.2], [28.3, 35, 5.3, 8.5], [40, 45, 6, 9.7, 1]]],
  ['west', -15, -48, [-1, 0], 'z', -18, 12, 11, [[0, 12.5, 7.6, 11.8, 1], [12.5, 18.75, 5.5, 7.6], [20.4, 30, 5.1, 8]]],
  ['sw', 11, 20, [0, 1], 'x', -36, -9, 9, [[0.8, 10.5, 5.8, 8.3], [18, 26.2, 5.8, 8.3]]],
  ['south', 19.6, 36, [0, 1], 'x', -36, 23.6, 10, [[25, 28.75, 6.2, 8.3], [28.75, 35.4, 6, 8.5], [35.4, 45.4, 5.75, 8.25], [47.5, 55.4, 6.6, 8.7]]],
  ['se', 17.4, 34, [1, 0], 'z', 17.4, 36, 10, [[0, 8.3, 6.1, 9.5, 1]]]];
const STRIP = 14, Y0 = -1, OV = .5;   // the strips: 14 m tall from 1 m under the plaza; roof overhang
// the town, in metres: the camera inside this box is "in the town" (the scan's own fronts are in front of these walls there)
export const TOWN_BOX = [-49, 35, -34, 37];
// what of the scan stays while the walls stand (metres, x0 x1 z0 z1): the plaza with 3.5 m of each row's front, and the street out
const KEEP = [[-18.5, 12.5, -19.5, 23.1], [9, 34.6, 12, 19]];

const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); t.anisotropy = 4; return t; };
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
// snow on a roof: soft drifts along the slope, faint ridges of the boards under it, a few darker patches where it is thin
const snowTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e9eef6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const v = 222 + rnd() * 30 | 0; g.fillStyle = `rgba(${v - 8},${v - 3},${v + 4},.35)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 14, 1 + rnd() * 4, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(150,165,190,.12)'; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x + rnd() * 2, 0); g.lineTo(x + rnd() * 2, h); g.stroke(); } });
const brickTex = () => canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#5a3a32'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 8 - 8; x < w; x += 16) { const v = 90 + rnd() * 40 | 0; g.fillStyle = `rgb(${v + 30},${v - 20},${v - 30})`; g.fillRect(x + 1, y + 1, 14, 6); } });

export function buildShell(W, h) {
  const root = new THREE.Group(); root.scale.setScalar(.1); root.name = 'sq-shell'; root.userData.noPick = true; root.userData.sqShell = true; W.scene.add(root);   // sqShell: sqtown.js's veil leaves it alone
  const snow = new THREE.MeshStandardMaterial({ map: snowTex(), color: 0xf2f5fa, roughness: .95 });
  const brick = new THREE.MeshStandardMaterial({ map: brickTex(), roughness: .9 }), cap = new THREE.MeshStandardMaterial({ map: snow.map, roughness: .95 });
  const mats = [snow, brick, cap], roofP = [], roofU = [], chim = [];
  const loader = new THREE.TextureLoader(), cuts = [];
  for (const [name, front, outer, [nx, nz], ax, a0, a1, depth, crops] of ROWS) {
    const tex = loader.load(`sqtown/front-${name}.jpg`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    // the scan's light is baked into its pictures: they keep most of their own light (emissive), the valley's sun adds a little shading
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0x9a9a9a, color: 0x606060, roughness: .9 }); mats.push(mat);
    const P = [], U = [], len = 1 / STRIP;
    const pt = (s, t, y) => ax === 'z' ? [outer - nx * t, y, s] : [s, y, outer - nz * t];
    const quad = (a, b, c, d, ua, ub, uc, ud) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); U.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
    const tri = (a, b, c, ua, ub, uc) => { P.push(...a, ...b, ...c); U.push(...ua, ...ub, ...uc); };
    // the strip's width in metres, for u; v: metres above the plaza
    const rowLen = a1 - a0, stripW = { east: 43.9, north: 45, west: 30, sw: 27, south: 59.6, se: 10.4 }[name];
    const vv = y => (y - Y0) * len, uu = m => m / stripW;
    // the viewer outside, facing the wall, has the axis growing to the right when r > 0: the picture is laid so it reads as it was taken
    const r = ax === 'z' ? -nx : nz;
    let s = a0, i = 0;
    while (s < a1 - 1.5) {
      const [u0, u1, eave, ridge, gable] = crops[i++ % crops.length]; let w = u1 - u0; if (s + w > a1 || a1 - (s + w) < 3) w = a1 - s;
      const q0 = (i % 2) * .8, D = depth - q0, pq = (s, t, y) => pt(s, t + q0, y);   // every other house stands 80 cm back: the row is not one long wall
      const s0 = s, s1 = s + w, b = Math.min(...[[s0, 0], [s1, 0], [s0, D], [s1, D]].map(([q, t]) => H(...pq(q, t, 0).filter((_, k) => k !== 1).map(v => v / 10)) * 10)) - .6;
      const L = (q) => r > 0 ? uu(u0 + (q - s0) / w * (u1 - u0)) : uu(u1 - (q - s0) / w * (u1 - u0));   // u at a point along the axis
      // the long walls (outer and inner face): the row's own picture
      for (const t of [0, D]) quad(pq(s0, t, b), pq(s1, t, b), pq(s1, t, eave), pq(s0, t, eave), [L(s0), vv(0)], [L(s1), vv(0)], [L(s1), vv(eave)], [L(s0), vv(eave)]);
      // the end walls: the picture's first metres, as wide as the house is deep
      const ue = uu(u0), ue1 = uu(u0 + Math.min(u1 - u0, D));
      for (const q of [s0, s1]) quad(pq(q, 0, b), pq(q, D, b), pq(q, D, eave), pq(q, 0, eave), [ue, vv(0)], [ue1, vv(0)], [ue1, vv(eave)], [ue, vv(eave)]);
      const slope = (ridge - eave) / (gable ? w / 2 : D / 2), drop = OV * slope;
      if (!gable) {   // the ridge runs along the row; the two gables at the house's ends are boarded like its walls
        for (const q of [s0, s1]) tri(pq(q, 0, eave), pq(q, D, eave), pq(q, D / 2, ridge), [ue, vv(eave - 2)], [ue1, vv(eave - 2)], [(ue + ue1) / 2, vv(ridge - 2)]);
        roofP.push([pq(s0 - OV, -OV, eave - drop), pq(s1 + OV, -OV, eave - drop), pq(s1 + OV, D / 2, ridge), pq(s0 - OV, D / 2, ridge)], [pq(s1 + OV, D + OV, eave - drop), pq(s0 - OV, D + OV, eave - drop), pq(s0 - OV, D / 2, ridge), pq(s1 + OV, D / 2, ridge)]);
        roofU.push([w + 2 * OV, D / 2 + OV], [w + 2 * OV, D / 2 + OV]);
      } else {   // the picture shows a gable end (the church, the south-east house): the ridge runs inwards and the outer wall carries the full gable
        const sm = (s0 + s1) / 2;
        for (const t of [0, D]) tri(pq(s0, t, eave), pq(s1, t, eave), pq(sm, t, ridge), [L(s0), vv(eave)], [L(s1), vv(eave)], [L(sm), vv(ridge)]);
        roofP.push([pq(s0 - OV, -OV, eave - drop), pq(sm, -OV, ridge), pq(sm, D + OV, ridge), pq(s0 - OV, D + OV, eave - drop)], [pq(sm, -OV, ridge), pq(s1 + OV, -OV, eave - drop), pq(s1 + OV, D + OV, eave - drop), pq(sm, D + OV, ridge)]);
        roofU.push([D + 2 * OV, w / 2 + OV], [D + 2 * OV, w / 2 + OV]);
      }
      if (!gable || w < 10) chim.push(pq(s0 + w * (.3 + rnd() * .4), D * (.3 + rnd() * .2), ridge - .6));
      s = s1;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.material.side = THREE.DoubleSide; root.add(m);
    // the scan's own blurred backs of this row: from 3.5 m behind its fronts out to 8 m past the new walls
    const f1 = front + Math.sign(outer - front) * 3.5, f2 = outer + Math.sign(outer - front) * 8;
    cuts.push(ax === 'z' ? [Math.min(f1, f2), Math.max(f1, f2), a0 - 2, a1 + 2] : [a0 - 2, a1 + 2, Math.min(f1, f2), Math.max(f1, f2)]);
  }
  // the roofs: one mesh, snow running down each slope
  { const P = [], U = []; roofP.forEach(([a, b, c, d], k) => { const [uw, uh] = roofU[k].map(v => v / 4); P.push(...a, ...b, ...c, ...a, ...c, ...d); U.push(0, 0, uw, 0, uw, uh, 0, 0, uw, uh, 0, uh); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, snow); snow.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; root.add(m); }
  // a chimney on each house: brick, with a cap of snow
  { const cg = new THREE.BoxGeometry(.8, 2.2, .8).translate(0, 1.1, 0), kg = new THREE.BoxGeometry(1.05, .25, 1.05).translate(0, 2.3, 0);
    const ci = new THREE.InstancedMesh(cg, brick, chim.length), ki = new THREE.InstancedMesh(kg, cap, chim.length), m4 = new THREE.Matrix4();
    chim.forEach((p, k) => { m4.makeTranslation(...p); ci.setMatrixAt(k, m4); ki.setMatrixAt(k, m4); }); root.add(ci, ki); }
  // the cut of the scan's backs, while outside (MULTIPLY: opacity 1 keeps the splats, 0 takes them away)
  // inverted: everything OUTSIDE these boxes goes (the plaza with the rows' fronts, and the street), so loose trees and streaks round the
  // town go too, not only the rows' backs (first look: ghosts stood at the corners and the north road)
  const edit = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: .03, sdfSmooth: 0, invert: true }), boxes = [];
  for (const [x0, x1, z0, z1] of KEEP) { const b = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 1, color: new THREE.Color(1, 1, 1) }); b.position.set((x0 + x1) / 20, 0, (z0 + z1) / 20); b.scale.set((x1 - x0) / 20, 6, (z1 - z0) / 20); edit.add(b); boxes.push(b); }
  W.scene.add(edit);
  let k = 1, kWant = 1; const apply = () => { const o = 1 - k; root.visible = o > .01; for (const m of mats) { const tr = o < .99; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = o; } for (const b of boxes) b.opacity = k; };
  const inTown = (x, z) => x > TOWN_BOX[0] && x < TOWN_BOX[1] && z > TOWN_BOX[2] && z < TOWN_BOX[3];
  const shell = { root, cuts,
    // camera at (x, z) in units: inside the town the walls go and the scan is whole; outside the walls stand and the scan's backs go
    at(x, z, dt = .016, now = false) { kWant = inTown(x * 10, z * 10) ? 1 : 0; if (now) k = kWant; else k += Math.sign(kWant - k) * Math.min(Math.abs(kWant - k), dt / .35); apply(); return k; } };
  apply(); h.shell = shell; return shell;
}
