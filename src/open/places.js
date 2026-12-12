// The seven places of the open valley and what Ingrid cannot walk through. 1 unit = 10 m, +z = south (the ridge), -z = north (the mirrors).
// Every place stands at something the valley already has (plan.js): no new buildings.
import * as THREE from 'three';
import { PLAN, u } from '../plan.js';
import { H, CREST_Z, bankProfile, BANK_R } from '../world.js';

const C = PLAN.candleHouse, V = PLAN.vemork, M = PLAN.mirrors, K = PLAN.cable;
// x, z = where the marker stands; r = how close counts as "arrived"; far = seen from across the valley (a taller column)
export const PLACES = {
  home: { x: u(C.window.x) + .1, z: u(C.z) + u(C.d) / 2 + 1.5, r: .8 },                 // in front of the candle-window house (Ingrid's home in part 4)
  square: { x: 0, z: .4, r: 1.1 },
  school: { x: u(PLAN.fronts[3].x) - 1.5, z: u(PLAN.fronts[3].z) - 1.1, r: .8 },          // the ochre house on the east edge of the square: since the day loop, the grocery cellar (1.1 north of its door: a square prop stands at the door line)
  // the south ridge that hides the sun. The spot is one that really stands in the sun through a December day (tools/open-probe.mjs):
  // right above the square the crest is in the shade of the ground behind it and of Gaustatoppen
  ridge: { x: -42, z: CREST_Z + 4, r: 2.2, far: true },
  vemork: { x: u(V.x), z: u(V.z) + u(V.depth) / 2 + 2.6, r: 1.8, far: true },             // in front of the power station hall
  mirror: { x: 0, z: u(M.z) + 4.2, r: 1.6, far: true },                                   // on the ledge below the three mirrors
  cable: { x: u(K.x), z: u(K.to) + 2.6, r: 1.6, far: true },                              // the top station of Krossobanen
};
// where the camera turns to when she arrives (the thing worth seeing there): the house fronts, the hall, the station, the three
// mirrors above her; from the ridge, the town down in the valley
const LOOK = { home: [u(C.x), u(C.z)], school: [u(PLAN.fronts[3].x), u(PLAN.fronts[3].z)], vemork: [u(V.x), u(V.z)], cable: [u(K.x), u(K.to)], mirror: [0, u(M.z)], ridge: [0, 0] };
for (const k in LOOK) PLACES[k].look = LOOK[k];
// the three plank bridges over the river: she walks on the deck, not under it. Walk round (2026-11-30, picture 7): footbridges at true
// scale (src/open/props.js draws them from these numbers): a deck 2.4 m wide and 50 m long from bank to bank, rails 1.1 m high
export const BRIDGES = [-52, 0, 52], RZ = u(PLAN.river.z), BR = { half: .12, len: 2.5, rail: .11 };
// the ice (world.js buildRiver): nobody stands on it; the deck's height at a point along it (level with the banks, a little arched)
export const RIVER = { half: 1.3 };
export const deckY = dz => H(0, RZ + BR.len) + .03 + .05 * (1 - (dz / BR.len) ** 2);
// ---- the ground under her feet is the ground that is DRAWN: the terrain mesh's own triangles (world.js rows), not the formula H
let TG = null;
export function setTerrain(mesh) {
  const g = mesh?.geometry, rows = g?.userData.rows; if (!rows) return;
  const p = g.attributes.position.array, nx = g.userData.nx, x0 = p[0], dx = p[3] - p[0];
  TG = { p, nx, x0, dx, rows };
}
export function meshH(x, z) {
  if (!TG) return H(x, z);
  const { p, nx, x0, dx, rows } = TG; let i = Math.floor((x - x0) / dx); i = Math.max(0, Math.min(nx - 1, i));
  let lo = 0, hi = rows.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m] <= z) lo = m; else hi = m; }
  const j = lo, u = Math.max(0, Math.min(1, (x - (x0 + i * dx)) / dx)), v = Math.max(0, Math.min(1, (z - rows[j]) / (rows[j + 1] - rows[j])));
  const y = (ii, jj) => p[(jj * (nx + 1) + ii) * 3 + 1], ha = y(i, j), hb = y(i, j + 1), hc = y(i + 1, j + 1), hd = y(i + 1, j);
  return u + v <= 1 ? ha + (hd - ha) * u + (hb - ha) * v : hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);   // PlaneGeometry's two triangles (a,b,d), (b,c,d)
}
// round 6 B (design finding 5): the plough's snow piles round the square (world.js, an instanced half-sphere each). Nobody sinks into
// one: the ground under a pile is the pile's own top. props.js fills BANKS from the world's piles: [x, z, along x, height, along z]
const BANKS = [];
// walk round: and the drawn piles themselves (props.js passes the mesh): feet stand on the drawn pile, not on its formula (the sphere's
// facets were up to 8 cm off it). A ray down onto the pile, remembered per centimetre
let BMESH = null; const bRay = new THREE.Raycaster(), bDown = new THREE.Vector3(0, -1, 0), bO = new THREE.Vector3(), bCache = new Map();
export function setBanks(list, mesh = null) { BANKS.length = 0; BANKS.push(...list); BMESH = mesh; bCache.clear(); }
function bankY(x, z) {
  let top = -1e9;
  // round 6: the piles are drifts now (world.js bankProfile: the ellipsoid to 0.8 of the radius, then a flat tail to BANK_R), so feet follow the drift
  for (const [bx, bz, a, h, b] of BANKS) { const u = (x - bx) / a, v = (z - bz) / b, r = Math.sqrt(u * u + v * v); if (r < BANK_R) top = Math.max(top, -.02 + h * bankProfile(r)); }
  if (BMESH && top > -1e8) { const k = Math.round(x * 1000) * 1e5 + Math.round(z * 1000); let y = bCache.get(k);
    if (y === undefined) { bRay.set(bO.set(x, top + .3, z), bDown); bRay.far = .6; const h = bRay.intersectObject(BMESH, false)[0]; y = h ? h.point.y : -1e9; if (bCache.size > 20000) bCache.clear(); bCache.set(k, y); }
    return y; }
  return top;
}
// walk round: where light starts from her (her hand, the lessons' vantage points): the higher of the drawn ground and the formula H, so
// a hand never starts inside the light rule's own hill where the drawn ground lies a little lower (the ridge's crest)
export const lightGround = (x, z) => Math.max(ground(x, z), H(x, z));
export function ground(x, z) {
  const y0 = meshH(x, z), y = BANKS.length && Math.abs(x) < 9.5 && Math.abs(z) < 9.5 ? Math.max(y0, bankY(x, z)) : y0, dz = z - RZ; if (Math.abs(dz) > BR.len) return y;
  for (const bx of BRIDGES) if (Math.abs(x - bx) < BR.half + .02) return Math.max(y, deckY(dz));
  return y;
}
export const ORDER = ['home', 'square', 'school', 'ridge', 'vemork', 'mirror', 'cable'];
for (const k of ORDER) { const p = PLACES[k]; p.id = k; p.y = H(p.x, p.z); }
export const START = { x: PLACES.home.x - .25, z: PLACES.home.z - .4, heading: .7 };      // slice 7: by the door, Grandfather and his bench in clear view (was +.9, +1.3, facing the square)
export const BOUNDS = { x: [-170, 150], z: [-108, 134] };
// 0 in the town, 1 out in the valley: walking speeds up, the camera pulls back and Ingrid is drawn bigger (a travel view),
// so the far places stay under half a minute away. Near a far place it eases most of the way back.
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const openness = (x, z) => {
  let f = ease(Math.max(Math.abs(x) - 26, Math.abs(z) - 11, 0) / 22); if (!f) return 0;
  for (const k of ORDER) { const p = PLACES[k]; if (!p.far) continue; const d = Math.hypot(x - p.x, z - p.z); if (d < 24) f = Math.min(f, .3 + .7 * ease((d - 4) / 20)); }
  return f;
};

// ---- obstacles: boxes turned by ry, kept in a coarse grid ----
const CELL = 6, grid = new Map(), boxes = [];
const key = (cx, cz) => cx * 4096 + cz;
// tall: the box's height above its ground (round 5 slice 3: the light rule, src/open/light.js, lets light stop at walls and roofs);
// 0 = not a light blocker (the heliostats themselves)
function add(x, z, hw, hd, ry = 0, tall = 1.2, r = 0) {
  const y0 = H(x, z) - .05, b = { x, z, hw, hd, r, c: Math.cos(ry), s: Math.sin(ry), y0, y1: y0 + tall, tall }; boxes.push(b);
  const R = r || Math.hypot(hw, hd);
  for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) { const k = key(cx, cz); (grid.get(k) || grid.set(k, []).get(k)).push(b); }
  return b;
}
export function buildObstacles(W) {
  if (boxes.length) return boxes;
  for (const [x, z, w, h = 1, ry = 0, d = 1] of W.houseAt || []) add(x, z, w / 2, d / 2, ry, h + .5);   // the walls and about half the roof
  // the picture houses round the square: the box stands behind the picture, away from the square
  // walk round: each ring house's own width (the door rule) and depth; the front picture stands at the box's front face
  for (const h of W.ringHouses || []) add(h.x - Math.sin(h.ry) * h.d / 2, h.z - Math.cos(h.ry) * h.d / 2, h.w * .48 + .01, h.d / 2 + .01, h.ry, 1.2);
  // walk round: the river's ice between the bridges, and each bridge's two rails
  { const xs = [-175, ...BRIDGES.flatMap(b => [b - BR.half, b + BR.half]), 175];
    for (let i = 0; i < xs.length; i += 2) add((xs[i] + xs[i + 1]) / 2, RZ, (xs[i + 1] - xs[i]) / 2, RIVER.half, 0, 0);
    for (const b of BRIDGES) for (const sx of [-1, 1]) add(b + sx * (BR.half + .012), RZ, .012, BR.len - .05, 0, 0); }
  if (!W.ringHouses) for (const [x, z] of W.ringAt || []) { const ns = Math.abs(z) - 7.5 > Math.abs(x) - 9, ry = ns ? (z > 0 ? Math.PI : 0) : (x > 0 ? -Math.PI / 2 : Math.PI / 2); add(x - Math.sin(ry) * .47, z - Math.cos(ry) * .47, 1.05, .5, ry, 1.5); }
  for (const f of PLAN.fronts) { const ry = f.ry === 'east' ? Math.PI / 2 : -Math.PI / 2, d = u(f.depth || 11); add(u(f.x) - Math.sin(ry) * d / 2, u(f.z), u(f.w) / 2, d / 2, ry, 1.6); }
  add(u(PLAN.cafe.x), u(PLAN.cafe.z) - .55, u(PLAN.cafe.w) / 2, .55);
  add(u(C.x), u(C.z), u(C.w) / 2, u(C.d) / 2, 0, u(C.h) + .5);
  add(u(V.x), u(V.z), u(V.len) / 2, u(V.depth) / 2, 0, u(V.h));
  add(u(PLAN.church.x), u(PLAN.church.z), 1.6, 1.0, 0, 2);
  add(u(K.x), u(K.from), 1.1, .8, 0, 1.4);
  add(u(K.x), u(K.to) - .12, 1.25, .85, 0, 1);   // walk round: the top chalet on its crag as built in walkfix.js (the crag's outline where it leaves the snow, 25 m by 17 m; was the plinth's 16 m by 12.5 m)
  add(u(K.x), u(K.from) + .9 - .7, 1.2, .7, 0, 1.4);                                               // the valley station's picture front
  for (const x of M.x) add(u(x), u(M.z), .75, .3, 0, 0);
  setTerrain(W.terrain); W.obstacles = boxes;   // for the walk checks (qa/walk)
  add(u(PLAN.bench.x), u(PLAN.bench.z) - .02, .1, .03, 0, .05);   /* walk round: the 3D bench at true size, 2 m long */                                    // the bench on the square                                         // the three heliostats
  return boxes;
}
// walk round (Jonatan 2026-11-30: "ingrid walking through houses and trees"): everything the world drew that stands on the ground and is
// 0.6 m or taller blocks her: every tree (a circle round its trunk and lowest branches), lamp post, pole, prop and wall. Read from the
// scene itself (again once the late pictures and models are in), so nothing drawn is forgotten. Walk-on things (bridge decks, drifts, the
// plaza) and anything far bigger than a prop (it has its own box above) are left out. qa/walk/walkinto.mjs checks it from the scene.
const seen = new Set(); export let solidsVersion = 0;
export function addSolids(W) {
  let n = 0; const e = new Float32Array(16); W.scene.updateMatrixWorld(true);
  const skip = /smoke|glow|beam|halo|spot|sky|cloud|flake|river|road|plaza|lane|drift|bank|deck|glass|window|ice|foot/i;
  W.scene.traverse(o => {
    if (!(o.isMesh || o.isInstancedMesh) || o === W.terrain || o.isSprite || o.isPoints || o.isLine || o.userData?.dyn || seen.has(o)) return;
    for (let x = o; x; x = x.parent) if (!x.visible || x.userData?.pick || x.userData?.figure || x.userData?.walkOn) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.blending === 2 || (m.transparent && m.depthWrite === false) || m.colorWrite === false) return;
    if (skip.test((o.name || '') + ' ' + (o.parent?.name || ''))) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const gb = g.boundingBox; if (!gb || !isFinite(gb.min.x)) return;
    seen.add(o);
    const tree = !!g.attributes.tv || /tree|spruce|fir|pine/i.test((o.name || '') + ' ' + (o.parent?.name || ''));
    const cnt = o.isInstancedMesh ? o.count : 1, mw = o.matrixWorld.elements;
    const cx0 = (gb.min.x + gb.max.x) / 2, cy0 = (gb.min.y + gb.max.y) / 2, cz0 = (gb.min.z + gb.max.z) / 2, sx0 = gb.max.x - gb.min.x, sy0 = gb.max.y - gb.min.y, sz0 = gb.max.z - gb.min.z;
    for (let i = 0; i < cnt; i++) {
      const a = o.isInstancedMesh ? mul(mw, o.instanceMatrix.array, i * 16, e) : mw;
      const x = a[0] * cx0 + a[4] * cy0 + a[8] * cz0 + a[12], y = a[1] * cx0 + a[5] * cy0 + a[9] * cz0 + a[13], z = a[2] * cx0 + a[6] * cy0 + a[10] * cz0 + a[14];
      if (x < BOUNDS.x[0] - 2 || x > BOUNDS.x[1] + 2 || z < BOUNDS.z[0] - 2 || z > BOUNDS.z[1] + 2) continue;
      const lx = Math.hypot(a[0], a[1], a[2]), ly = Math.hypot(a[4], a[5], a[6]), lz = Math.hypot(a[8], a[9], a[10]); if (lx < 1e-6 || lz < 1e-6) continue;
      if (Math.abs(a[1] / lx) > .3 || Math.abs(a[9] / lz) > .3) continue;                  // tilted: a roof slope, a sign, not a wall
      const hx = sx0 * lx / 2, hz = sz0 * lz / 2, hy = sy0 * ly / 2, gy = meshH(x, z);
      if (y + hy - gy < .06 || y - hy - gy > .08) continue;                                   // under 0.6 m, or not standing on the ground
      if (Math.hypot(hx, hz) > 9 || Math.max(hx, hz) < .012) continue;                        // terrain-sized (it has its own box), or a wire
      if (tree) { const b = add(x, z, 0, 0, 0, 0, Math.max(.035, .3 * Math.min(hx, hz))); if (o.isInstancedMesh) { b.o = o; b.i = i; } n++; continue; }   // b.o/b.i: a tree the slow-computer thinning drops stops blocking
      if (Math.min(hx, hz) < .004) continue;                                                  // a card standing up (not a tree)
      add(x, z, hx, hz, Math.atan2(-a[2] / lx, a[0] / lx), 0); n++;
    }
  });
  if (n) solidsVersion++;
  return n;
}
function mul(a, b, k, out) {   // out = a * b[k..k+15] (column-major 4x4)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b[k + c * 4] + a[4 + r] * b[k + c * 4 + 1] + a[8 + r] * b[k + c * 4 + 2] + a[12 + r] * b[k + c * 4 + 3];
  return out;
}
// push a circle (x, z, rad) out of every box it touches. Returns the new point and the last wall normal it was pushed along (or null).
export const addBox = (...a) => add(...a);   // v3's town standing in this world (src/open/sqframe.js, ?sq=1): its houses, before the way-finding grid is made
export function collide(x, z, rad = .035, housesOnly = false) {   // walk round: her own radius at true scale (35 cm; was 1.1 m); housesOnly: the buildings alone (the lessons' "the beam hit a house")
  let nx = 0, nz = 0, hit = false;
  for (let pass = 0; pass < 2; pass++) {
    const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!list) break;
    for (const b of list) {
      const dx = x - b.x, dz = z - b.z;
      if (b.o && b.i >= b.o.count) continue;
      if (housesOnly && !(b.tall > .3)) continue;
      if (b.r) { const L = Math.hypot(dx, dz), pen = b.r + rad - L; if (pen <= 0) continue; const ux = L > 1e-6 ? dx / L : 1, uz = L > 1e-6 ? dz / L : 0; x += ux * pen; z += uz * pen; nx = ux; nz = uz; hit = true; continue; }
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;         // into the box's own axes
      const px = b.hw + rad - Math.abs(lx), pz = b.hd + rad - Math.abs(lz); if (px <= 0 || pz <= 0) continue;
      let ox = 0, oz = 0; if (px < pz) ox = Math.sign(lx || 1) * px; else oz = Math.sign(lz || 1) * pz;
      const wx = ox * b.c + oz * b.s, wz = -ox * b.s + oz * b.c; x += wx; z += wz;
      const L = Math.hypot(wx, wz) || 1; nx = wx / L; nz = wz / L; hit = true;
    }
  }
  return { x, z, n: hit ? [nx, nz] : null };
}
export const inside = (x, z) => !!collide(x, z, 0).n;
// round 6 B (design finding 44): is the straight line from a to b (the camera to a name tag) cut by a house? The same boxes as the
// walls, as high as they stand (walls and half the roof); a little margin at both ends, so a tag on a house's own front still shows
export function blocked(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < .5) return false;
  const seen = new Set(), n = Math.ceil(L / CELL) + 1;
  for (let i = 0; i <= n; i++) {
    const x = a.x + dx * i / n, z = a.z + dz * i / n;
    for (let cx = Math.floor(x / CELL) - 1; cx <= Math.floor(x / CELL) + 1; cx++) for (let cz = Math.floor(z / CELL) - 1; cz <= Math.floor(z / CELL) + 1; cz++) {
      const list = grid.get(key(cx, cz)); if (!list) continue;
      for (const bx of list) { if (seen.has(bx) || !(bx.tall > .3)) continue; seen.add(bx);
        // into the box's own axes, then the slab test on x, z and the height
        const ox = a.x - bx.x, oz = a.z - bx.z, lx = ox * bx.c - oz * bx.s, lz = ox * bx.s + oz * bx.c, ux = dx * bx.c - dz * bx.s, uz = dx * bx.s + dz * bx.c;
        let t0 = .04, t1 = .9; const slab = (p, u, lo, hi) => { if (Math.abs(u) < 1e-9) return p >= lo && p <= hi; let s0 = (lo - p) / u, s1 = (hi - p) / u; if (s0 > s1) [s0, s1] = [s1, s0]; t0 = Math.max(t0, s0); t1 = Math.min(t1, s1); return t0 <= t1; };
        if (slab(lx, ux, -bx.hw, bx.hw) && slab(lz, uz, -bx.hd, bx.hd) && slab(a.y, dy, bx.y0, bx.y1)) return true;
      }
    }
  }
  return false;
}
