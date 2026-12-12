// Round 5, slice 3: ONE light rule for the open valley (docs/ideas-evaluation_2026-11-24.md, section 3). Every interaction reads it;
// none keeps its own light maths. A ray leaves a source (the sun's direction from the world's clock, a big or a hand mirror, the
// torch), stops at the first thing it meets (the terrain through the world's own ray cast, the house boxes with their heights, the
// villagers' cut-outs as upright cylinders, a short list of extra blockers), bounces once off a mirror by r = d - 2(d.n)n, and
// leaves a spot where it lands. reading(p) says what light arrives at a point: 'sun', 'mirror', 'torch' or 'shade'.
// It runs on events only (the pointer moved while aiming, the clock changed, she moved), never per frame for everything.
// 1 unit = 10 m. The big mirrors' long throw stops at the terrain only: a box in that beam (tens of metres wide) would be false physics.
// Step 1 (new round, 2026-11-30): the physics (the sun, the line to the sun, the bounce, the long throw) moved to light-core.js and
// its numbers to src/data/light.json; what stops a ray is decided by TAGS (src/data/objects.json + tags.json: a thing blocks when one
// of its tags blocks), never by its name. New for listeners (villagers, the cat, the event watcher): at(p) says what light arrives AND
// who made it; patches() lists every lit patch now with its source. Results are the same as before step 1.
import * as THREE from 'three';
import { rayTerrain, normalAt } from '../world.js';
import { buildObstacles, meshH } from './places.js';
// walk round (2026-11-30): her tools' short rays and the mouse's aim meet the ground that is DRAWN (the terrain mesh, places.js meshH),
// as her feet and the ring on the snow do; the sun and the big mirrors' long throws keep the formula H (the lesson's numbers)
function rayDrawn(o, d, max, step) {
  let prev = 0; for (let s = step; s < max + step; s += step) { const t = Math.min(s, max), x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y < meshH(x, z)) { let a = prev, b = t; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (o.y + d.y * m < meshH(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b); }
    prev = t; if (t >= max) break; }
  return null;
}
import { sunlit, bounce, longThrow, NUM } from './light-core.js';
import { blocksLight, objOf } from './lightdata.js';
export { bounce };

const UP = new THREE.Vector3(0, 1, 0), DEG = 180 / Math.PI;
const SR = NUM.shortRay, SO = NUM.sunOnReach, MP = NUM.mirrorPatch;
const MIRROR_OBJ = i => objOf('mirror:' + i)?.id || null;

// ray (o, d unit) against one turned box: the slab test in the box's own axes (as places.js collide turns them)
function hitBox(o, d, b, max) {
  const dx = o.x - b.x, dz = o.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ux = d.x * b.c - d.z * b.s, uz = d.x * b.s + d.z * b.c;
  let t0 = 0, t1 = max, ax = -1, su = 0;
  const slab = (p, u, lo, hi, k) => { if (Math.abs(u) < 1e-9) return p >= lo && p <= hi; let a = (lo - p) / u, c = (hi - p) / u; if (a > c) [a, c] = [c, a]; if (a > t0) { t0 = a; ax = k; su = -Math.sign(u); } t1 = Math.min(t1, c); return t0 <= t1; };
  if (!slab(lx, ux, -b.hw, b.hw, 0) || !slab(o.y, d.y, b.y0, b.y1, 1) || !slab(lz, uz, -b.hd, b.hd, 2)) return null;
  if (ax < 0 || t0 <= 1e-4) return null;  // starting inside a box: let the ray out (her hand at a wall)
  // the face it entered: its normal faces the ray (the local axis turned back to the world, the inverse of collide's turn)
  const n = ax === 1 ? new THREE.Vector3(0, su, 0) : ax === 0 ? new THREE.Vector3(su * b.c, 0, -su * b.s) : new THREE.Vector3(su * b.s, 0, su * b.c);
  return { t: t0, n };
}
function hitCyl(o, d, c, max) {
  const ox = o.x - c.x, oz = o.z - c.z, A = d.x * d.x + d.z * d.z; if (A < 1e-9) return null;
  const B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - c.r * c.r, D = B * B - 4 * A * C; if (D < 0) return null;
  const t = (-B - Math.sqrt(D)) / (2 * A); if (t <= 1e-4 || t > max) return null;
  const y = o.y + d.y * t; if (y < c.y0 || y > c.y1) return null;
  return { t, n: new THREE.Vector3(ox + d.x * t, 0, oz + d.z * t).normalize() };
}

export function makeLight(W, { people } = {}) {
  const boxes = buildObstacles(W).filter(b => b.tall > 0);
  boxes.forEach(b => { b.oid ??= 'buildings'; });   // step 1: the houses are one object row (OBJ_BUILDINGS); a box a slice adds names its own (town.js: 'bench')
  const extra = [];                        // { x, z, r, y0, y1, id } upright cylinders a slice adds (crates, props)
  const spots = {};                        // the spots her tools make now: { hand: { p, r }, torch: { p, r } }
  // step 1: the game ids that exist, for the start check against src/data/objects.json (systems add theirs: the cart, the cat, the bench...)
  const ids = new Set(['sun', 'terrain', 'buildings']); (W.mirrors || []).forEach((M, i) => ids.add('mirror:' + i)); if (people) for (const id in people.all) ids.add('person:' + id);
  // step 1: does this thing stop a ray? its tags decide (src/data). A thing with no row keeps blocking as before and is named once.
  const warned = new Set();
  const blocks = gid => { if (objOf(gid)) return blocksLight(gid); if (!warned.has(gid)) { warned.add(gid); console.warn(`[light] '${gid}' has no row in src/data/objects.json: treated as a blocker`); } return true; };

  // the people's cut-outs as cylinders (Ingrid herself is not in the list: her own tools start at her hand)
  function cylinders() {
    const out = extra.filter(c => blocks(c.id)); if (!people) return out;
    for (const id in people.all) { const o = people.all[id], m = o.mesh; if (!m.visible || !o.k || !blocks('person:' + id)) continue; const w = o.k * (m.material.userData.asp || .4); out.push({ x: m.position.x, z: m.position.z, r: Math.max(.03, w * .32), y0: m.position.y, y1: m.position.y + o.k, id }); }
    return out;
  }
  // the first thing a ray meets: { p, n, what: 'terrain' | 'house' | 'person', id, t } or null. far rays (the big mirror) use
  // the world's 5 m steps on the terrain only; short ones (her tools, up to 60 m) step 10 cm and see houses and people
  function cast(o, d, max = 6, { terrainOnly = false, noTerrain = false, onlyCyl = false, step: st, drawn = false } = {}) {
    const step = st || (max > SR.far && !drawn ? SR.farStep : SR.step);
    const tp = noTerrain ? null : (drawn || max <= SR.far) ? rayDrawn(o, d, max, step) : rayTerrain(o, d, max, step); let best = tp ? { t: tp.distanceTo(o), p: tp, n: normalAt(tp.x, tp.z), what: 'terrain' } : null;
    if (!terrainOnly) {
      const lim = best ? best.t : max;
      if (!onlyCyl) for (const b of boxes) { if (!blocks(b.oid || 'buildings')) continue; const R = Math.hypot(b.hw, b.hd) + lim; if (Math.abs(b.x - o.x) > R || Math.abs(b.z - o.z) > R) continue; const r = hitBox(o, d, b, best ? best.t : max); if (r && (!best || r.t < best.t)) best = { t: r.t, n: r.n, what: 'house', id: b }; }
      for (const c of cylinders()) { const r = hitCyl(o, d, c, best ? best.t : max); if (r && (!best || r.t < best.t)) best = { t: r.t, n: r.n, what: 'person', id: c.id }; }
      if (best && !best.p) best.p = o.clone().addScaledVector(d, best.t);
    }
    return best;
  }
  const sun = () => W.sunV;
  // direct sun at p: the line to the sun clears the terrain, and no wall or person stands in it within 60 m
  function sunOn(p) { const s = sun(); if (s.y <= 0 || !sunlit(p, s, 1)) return false; return !cast(p.clone().addScaledVector(s, SO.start), s, SO.max, { noTerrain: true }); }
  // a mirror at o with normal n in the sun: the reflected ray and where it lands (null spot in the shade or with the sun behind it)
  function reflectSun(o, n, max = 6, opt) {
    const s = sun(), th = Math.acos(THREE.MathUtils.clamp(s.dot(n), -1, 1)) * DEG;
    const lit = max > SR.far ? sunlit(o, s, NUM.longThrow.litStep) : sunOn(o);
    if (!lit) return { lit: false, n, th, r: null, hit: null };
    if (s.dot(n) <= 0) return { lit: true, n, th, r: null, hit: null };       // the sun on the mirror's back
    const r = bounce(s.clone().negate(), n);
    return { lit: true, n, th, r, hit: cast(o.clone().addScaledVector(r, opt?.start ?? (max > SR.far ? NUM.longThrow.start : SR.start)), r, max, opt) };
  }
  // the big mirror on the ledge: its own normal (tilt and turn), the long throw, terrain only (light-core longThrow: the same answer
  // world.js draws, from the same function)
  function mirrorRay(M) {
    const n = W.mirrorNormal(M), s = sun(), th = Math.acos(THREE.MathUtils.clamp(s.dot(n), -1, 1)) * DEG, T = longThrow(M.pos, n, s);
    if (!T.lit) return { lit: false, n, th, r: null, hit: null };
    if (!T.facing) return { lit: true, n, th, r: null, hit: null };
    const tp = T.hit;
    return { lit: true, n, th, r: T.r, hit: tp ? { t: tp.distanceTo(T.o), p: tp, n: normalAt(tp.x, tp.z), what: 'terrain' } : null };
  }
  // a hand mirror at o turned so its light goes toward the point aimed at (the mirror's normal halfway between the sun and the aim)
  function aimHand(o, aim, max = 6) { const toA = aim.clone().sub(o).normalize(), n = sun().clone().add(toA); if (n.lengthSq() < 1e-6) n.copy(UP); return reflectSun(o, n.normalize(), max); }
  // the torch at o pointed at aim: the first thing in the way
  function torch(o, aim, max = NUM.torch.reach) { const d = aim.clone().sub(o).normalize(); const hit = cast(o.clone().addScaledVector(d, SR.start), d, max); return { d, hit }; }
  // step 1: who made the light, and why it changed last (the event watcher keeps it: player, shown, clock, world)
  const causeOf = { OBJ_SUN: 'clock' };
  const SRC = { hand: 'OBJ_HAND_MIRROR', torch: 'OBJ_TORCH' };
  // the light meter: what arrives at p, and from whom. The big mirrors' spots, her tools' spots, the sun (the order is the rule's).
  function who(p) {
    if (sunOn(p)) return { kind: 'sun', source: 'OBJ_SUN' };
    // slice 6: inside the big mirror's patch AND no small thing near standing in the beam's way (the cart, a person; walls stay out, as for the long throw)
    for (const [i, M] of (W.mirrors || []).entries()) if (M.on && M.hit && Math.hypot(p.x - M.hit.x, p.z - M.hit.z) < MP.r && Math.abs(p.y - M.hit.y) < MP.dy) { const d = M.pos.clone().sub(p).normalize(); if (!cast(p.clone().addScaledVector(d, SR.start), d, MP.blockReach, { noTerrain: true, onlyCyl: true })) return { kind: 'mirror', source: MIRROR_OBJ(i) }; }
    if (spots.hand && spots.hand.p.distanceTo(p) < spots.hand.r) return { kind: 'mirror', source: SRC.hand };
    if (spots.torch && spots.torch.p.distanceTo(p) < spots.torch.r) return { kind: 'torch', source: SRC.torch };
    return { kind: 'shade', source: null };
  }
  const reading = p => who(p).kind;
  // for listeners: { kind: 'sun' | 'mirror' | 'torch' | 'shade', source: OBJ id or null, cause }
  function at(p) { const w = who(p); w.cause = w.source ? causeOf[w.source] || 'world' : null; return w; }
  // every lit patch now (the big mirrors' landings, her tools' spots), with its source and cause: what the cat chases, where people gather
  function patches() {
    const out = [];
    (W.mirrors || []).forEach((M, i) => { if (M.on && M.hit) { const source = MIRROR_OBJ(i); out.push({ source, p: M.hit, r: MP.r, cause: causeOf[source] || 'world' }); } });
    for (const k in SRC) { const s = spots[k]; if (s) out.push({ source: SRC[k], p: s.p, r: s.r, cause: causeOf[SRC[k]] || 'world' }); }
    return out;
  }
  // a receiver (a ring on the snow, a person, a marker): is any spot of hers inside it now?
  function lit(target) { for (const k in spots) { const s = spots[k]; if (s && s.p.distanceTo(target.p) < target.r + s.r * .5) return k; } return null; }
  // slice 4: nothing stands between a and b (the terrain, houses, people, extra blockers): light from a reaches b
  function clear(a, b) { const d = b.clone().sub(a), L = d.length(); if (L < 1e-4) return true; d.divideScalar(L); const hit = cast(a.clone().addScaledVector(d, SR.start), d, L - SR.start); return !hit || hit.t >= L - .06; }
  // slice 4: a small thing (p, radius r) inside the torch's cone from o along d, no farther than the first thing the beam meets (maxT),
  // and in clear view of the torch. The cone is the torch's own: a patch of .02 + 0.12 per unit of distance (as tools.js draws it)
  const CONE = NUM.torch.cone;
  function inTorch(o, d, maxT, p, r = 0) { const v = p.clone().sub(o), t = v.dot(d); if (t <= 0 || t > maxT + r + .03) return false; const off = v.addScaledVector(d, -t).length(); return off < .02 + t * CONE + r && clear(o, p); }
  return { cast, sunOn, reflectSun, mirrorRay, aimHand, torch, reading, at, patches, causeOf, ids, lit, clear, inTorch, CONE, spots, extra, bounce, boxes };
}

// Round 5, slice 5: the same rule indoors (src/open/rooms.js, the workshop and the café). A small set in metres: turned boxes (the bench or
// counter top, the wall, the blockers, the thing to light: the same slab test as the houses), one lamp (a spot source: a point, an axis
// and a cone; it lights only what is inside the cone, in clear view and switched on) and one mirror (a point and a normal). One ray from
// the lamp to the mirror, one bounce by the same formula, the first thing the reflected ray meets, a finite patch there. Nothing else.
// Round 5, slice 6: the same rule for the valley model on the workshop bench (src/open/model.js). Two additions, both optional:
// set.lamp.dir = a directional lamp (the model's sun: parallel light from that direction, no point, no cone), and set.field = a height
// field ({ h(x, z), n(x, z), x0, x1, z0, z1, top, step }) that a ray marches over and stops at, as the valley's own rayTerrain does.
// Everything else (one bounce by the same formula, the first thing hit, the finite patch) is the room rule unchanged.
export function makeRoomLight(set) {
  const V3 = (a) => a.isVector3 ? a : new THREE.Vector3(...a);
  function hitField(o, d, max) {
    const F = set.field; if (!F) return null; const st = F.step || .002; let prev = 0;
    for (let t = st; t <= max; t += st) {
      const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t;
      if (x < F.x0 || x > F.x1 || z < F.z0 || z > F.z1) return null;           // the ray left the model
      if (d.y > 0 && y > F.top) return null;                                   // above the highest ground and still climbing
      if (y <= F.h(x, z)) { let a = prev, b = t; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (o.y + d.y * m <= F.h(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } const p = o.clone().addScaledVector(d, b); return { t: b, p, n: F.n(p.x, p.z), what: 'ground', id: 'ground' }; }
      prev = t;
    }
    return null;
  }
  function cast(o, d, max = 8, skip) {
    let best = null;
    for (const b of set.boxes) { if (b.off || b.id === skip) continue; const r = hitBox(o, d, b, best ? best.t : max); if (r && (!best || r.t < best.t)) best = { t: r.t, n: r.n, what: b.what || 'thing', id: b.id }; }
    if (best) best.p = o.clone().addScaledVector(d, best.t);
    const f = hitField(o, d, best ? best.t : max); if (f && (!best || f.t < best.t)) best = f;
    return best;
  }
  function clear(a, b, skip) { const d = b.clone().sub(a), L = d.length(); if (L < 1e-4) return true; d.divideScalar(L); const hit = cast(a.clone().addScaledVector(d, .002), d, L - .002, skip); return !hit || hit.t >= L - .004; }
  // the lamp's light at p: on, inside its cone, nothing in between (a directional lamp: nothing between p and the set's edge toward it)
  function lampAt(p, skip) {
    const L = set.lamp; if (!L.on) return false;
    if (L.dir) return L.dir.y > 0 && !cast(p.clone().addScaledVector(L.dir, .0015), L.dir, set.reach || 3, skip);
    const v = p.clone().sub(V3(L.p)), d = v.length(); if (v.dot(V3(L.d)) / d < Math.cos(L.cone)) return false; return clear(V3(L.p), p, skip);
  }
  // the whole answer: does light reach the mirror's face, where does the reflected ray land, how big is the patch there
  function solve() {
    const L = set.lamp, M = set.mirror, mp = V3(M.p), out = { on: L.on, toMirror: false, why: '', r: null, hit: null, patch: null };
    if (!L.on) { out.why = 'off'; return out; }
    const din = L.dir ? L.dir.clone().negate() : mp.clone().sub(V3(L.p)).normalize();
    if (!L.dir && din.dot(V3(L.d)) < Math.cos(L.cone)) { out.why = 'cone'; return out; }
    if (L.dir ? !lampAt(mp, 'mirror') : !clear(V3(L.p), mp, 'mirror')) { out.why = 'blocked'; return out; }
    if (din.dot(M.n) >= 0) { out.why = 'back'; return out; }            // the light arrives on the mirror's back
    out.toMirror = true; out.r = bounce(din, M.n);
    out.hit = cast(mp.clone().addScaledVector(out.r, .004), out.r, set.reach || 8, 'mirror');
    if (out.hit) out.patch = { p: out.hit.p, n: out.hit.n, r: M.size + out.hit.t * (set.spread ?? .045), id: out.hit.id };   // finite: the mirror's size, widening a little with distance
    return out;
  }
  return { cast, clear, lampAt, solve, bounce };
}
