// Round 8, builder A (2026-11-30): the big mirrors' light arriving in the square must feel like sunlight (docs/r8/a.md).
// Called from r8.js pool() (marked R8a). Look only: where light lands, the rule's circle, the sun and every check are unchanged.
import * as THREE from 'three';
import { H } from '../world.js';
// VITE_R8A_OFF=1 (build time): all of this round's A items off, for the paired frame-rate runs
const OFF = !!import.meta.env?.VITE_R8A_OFF;

// ---- 1. figures cast their shadow. Every cut-out (Ingrid, the villagers, the cart, the cat, the place posts) is a flat picture turned
// to the camera. A light from the side saw it edge on, so it threw a thin line or nothing: in the mirrors' pool (light from the north
// ledge) nobody had a shadow unless the camera looked straight at the mirrors. Now, for each shadow pass only, a picture that faces the
// camera is turned to face the light (about a vertical line through its feet): its whole outline falls on the snow, long and away from
// the light, for the mirrors' spot light and the sun alike. The picture on the screen does not move.
const M0 = new THREE.Matrix4(), MR = new THREE.Matrix4(), MT = new THREE.Matrix4(), P = new THREE.Vector3();
function faceLight(o, cam, sc) {
  const e = o.matrixWorld.elements, px = e[12], pz = e[14];
  // only a picture that faces the camera now (its normal within ~10 degrees of the way to the camera, in plan: Ingrid's picture stands a
  // little off her pivot and the camera is close) is a billboard
  const nx = e[8], nz = e[10], nl = Math.hypot(nx, nz); if (nl < 1e-6) return false;
  const cx = cam.matrixWorld.elements[12] - px, cz = cam.matrixWorld.elements[14] - pz, cl = Math.hypot(cx, cz); if (cl < 1e-6) return false;
  if (Math.abs(nx * cx + nz * cz) / (nl * cl) < .985) return false;
  // the way to the light in plan: a spot light's position, or (sun) the shadow camera's own back axis
  const s = sc.matrixWorld.elements; let lx, lz;
  if (sc.isOrthographicCamera) { lx = s[8]; lz = s[10]; } else { lx = s[12] - px; lz = s[14] - pz; }
  if (Math.hypot(lx, lz) < 1e-6) return false;
  const d = Math.atan2(lx, lz) - Math.atan2(nx, nz);
  M0.copy(o.matrixWorld); MR.makeRotationY(d);
  MT.makeTranslation(-px, -e[13], -pz); o.matrixWorld.premultiply(MT).premultiply(MR); MT.makeTranslation(px, e[13], pz); o.matrixWorld.premultiply(MT);
  return true;
}
const BB = [];   // the cut-outs found (for the warm light in a pool)
export function figShadows(world) {
  if (OFF) return;
  const seen = new WeakSet();
  const before = function (r, o, cam, sc) { if (faceLight(o, cam, sc)) { o.userData.r8aM = true; o.modelViewMatrix.multiplyMatrices(sc.matrixWorldInverse, o.matrixWorld); } };
  const after = function (r, o) { if (o.userData.r8aM) { o.userData.r8aM = false; o.matrixWorld.copy(M0); } };
  const scan = () => world.scene.traverse(o => {
    if (!o.isMesh || seen.has(o)) return; seen.add(o);
    const g = o.geometry, m = o.material;
    if (!o.castShadow || Array.isArray(m) || !g?.attributes?.position || g.attributes.position.count !== 4 || !(m.alphaTest > 0) || m.side !== THREE.DoubleSide) return;
    o.onBeforeShadow = before; o.onAfterShadow = after; BB.push(o);
  });
  scan(); let t = 0; world.tick.push(dt => { if ((t += dt) > 1) { t = 0; scan(); } });
  world.r8.hitFrame = hitFrame(world, H);   // item 2 (day.js hitView)
  world.r8.realShadow = realShadow;          // walk.js (R8a)
  // item 3: the ending hides every tag (learn.css hides the strip, the radar, the pins and the panels; the radar's place names stayed)
  if (typeof document !== 'undefined') { const st = document.createElement('style'); st.id = 'r8a-css'; st.textContent = 'body.d-ending .o-rlab{visibility:hidden!important}'; document.head.append(st); }
}

// ---- 2. the hit seen near. When the light lands in the square the camera comes down to the pool (day.js hitView, marked R8a). The
// framing is fitted on the spot: the rule's circle (1.5 units round the hit) is projected for a grid of cameras from the east, a little
// south (the light comes from the screen's right, the long shadows lie across the snow to the left: shadows that fall toward the eye
// shrink to slivers on a low camera), and the widest pool that sits between the top title and
// the card's top edge wins (the card is measured, so this holds at 1366x768 and 1920x1080 and for any card height).
export function hitFrame(world, Hf) {
  const C = new THREE.PerspectiveCamera(50, 1, .1, 3000), T = new THREE.Vector3(), V = new THREE.Vector3(), ring = [];
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; ring.push([Math.cos(a) * 1.5, Math.sin(a) * 1.5]); }
  return (hit, bub, { fov = 50, yaws = [1.25, 1.05, 1.45] } = {}) => {
    if (!hit) return null;
    const Wd = innerWidth, Hd = innerHeight, cb = bub?.getBoundingClientRect(), top0 = (document.querySelector('.o-top')?.getBoundingClientRect().bottom || 56) + 10;
    const bot = cb && cb.height ? cb.top - 30 : Hd - 30;   // the card may still be sliding up 16 px
    const ys = ring.map(([x, z]) => Hf(hit.x + x, hit.z + z) + .03);
    C.fov = fov; C.aspect = Wd / Hd; C.updateProjectionMatrix();
    let best = null;
    for (const yaw of yaws) for (let pitch = .18; pitch <= .5; pitch += .04) for (let r = 1; r <= 8; r += .25) for (let s = -1.5; s <= 2.5; s += .25) {
      T.set(hit.x + Math.sin(yaw) * s, Hf(hit.x, hit.z) + .1, hit.z + Math.cos(yaw) * s);
      C.position.set(T.x + Math.sin(yaw) * Math.cos(pitch) * r, T.y + Math.sin(pitch) * r, T.z + Math.cos(yaw) * Math.cos(pitch) * r); C.lookAt(T); C.updateMatrixWorld();
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = true;
      for (let i = 0; i < 24 && ok; i++) { V.set(hit.x + ring[i][0], ys[i], hit.z + ring[i][1]).project(C); if (V.z > 1) { ok = false; break; }
        const sx = (V.x + 1) / 2 * Wd, sy = (1 - V.y) / 2 * Hd; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      if (!ok || y0 < top0 || y1 > bot || x1 - x0 > 2.4 * Wd) continue;
      // the pool as wide as fits between the title and the card (the people in it are as large as the pool is wide; it may run past
      // the screen's sides, its near and far edges stay in view), the camera low: the people stand up, the far houses and the mirrors'
      // mountain show above. A steep look from above (fitting the whole pool) made the people specks on a white field.
      const sc = Math.min(x1 - x0, 2 * Wd) * (yaw === yaws[0] ? 1 : .93) * (1 - .8 * Math.max(0, pitch - .32));
      if (!best || sc > best.sc) best = { sc, t: T.clone(), r, yaw, pitch, fov, box: [x0, y0, x1, y1].map(Math.round) };
    }
    return best;
  };
}

// ---- 1. a cut-out standing in a pool catches the light: its picture's own glow turns warm and brighter (round 6A did this for the
// villagers only, every 0.25 s; Ingrid, who is nested in her walker, and the cart were left in the shade's colour). Every frame, eased
// over about half a second, back to its own colour outside. Ingrid's walk.js oval shadow steps aside where the real one is drawn.
const WARM = new THREE.Color(1.9, 1.5, .95), TMP = new THREE.Color();
let live = [];
export function warm(world, pools, dt) {
  live = pools;
  for (const o of BB) {
    const m = o.material; if (!m?.emissive || !o.parent) continue;
    const u = o.userData, e = o.matrixWorld.elements;
    const inP = o.visible && pools.some(p => p.k > .3 && Math.hypot(e[12] - p.p.x, e[14] - p.p.z) < 1.45);
    const k = u.r8aW = Math.min(1, Math.max(0, (u.r8aW || 0) + (inP ? dt : -dt) * 2.2));
    if (!k && !u.r8aT) continue;   // outside every pool nothing is touched
    const ms = u.r8aT ||= new Set(); ms.add(m); TMP.setRGB(1, 1, 1).lerp(WARM, k * k * (3 - 2 * k));
    for (const mm of ms) { if (!mm.userData.r8aE) mm.userData.r8aE = mm.emissive.clone(); mm.emissive.copy(mm.userData.r8aE).multiply(TMP); }   // every picture it wore in the pool
    if (!k) u.r8aT = null;
  }
}
// a point stands in a pool whose shadows the spot light draws (walk.js hides her soft oval there: the real outline is drawn)
export function realShadow(x, z) { return live.some(p => p.k > .5 && Math.hypot(x - p.p.x, z - p.p.z) < 1.4); }

// ---- 1. the eye adapts to the sunlit pool. The shade in the square is bright at noon (round 6A lifted the sky light there), so the
// pool added only about 35 grey levels to snow at 190 and a shadow in it hardly showed. Near a live pool (the camera within about
// 40-100 m of it, no room open) the exposure comes down a little and the pool's own light goes up, eased over about a second as an eye
// or a camera adapts: the shade around reads blue-grey, the pool warm gold with its grain, and the long shadows in it read blue.
// From far (the ridge, the aiming view, the ledge) nothing changes. The exposure set by the world (setSun) is the base, every frame.
let ad = 0, expSet = -1, expBase = 1;
const AD_EXP = .26, AD_POOL = .6;
export function adapt(world, S, pools, dt) {
  if (OFF) return;
  const r = world.renderer, c = world.camera.position, room = document.body.classList.contains('d-room-open');
  let want = 0;
  if (!room) for (const p of pools) { const d = Math.hypot(c.x - p.p.x, c.z - p.p.z, (c.y - p.p.y) * .7); want = Math.max(want, p.k * Math.min(1, Math.max(0, (10 - d) / 6))); }
  ad += (want - ad) * (dt ? 1 - Math.exp(-dt * 2.2) : 0); if (Math.abs(want - ad) < .002 || room) ad = want;   // a room opens at its own exposure at once
  if (Math.abs(r.toneMappingExposure - expSet) > 1e-6) expBase = r.toneMappingExposure;   // the world set a new one
  r.toneMappingExposure = expSet = expBase * (1 - AD_EXP * ad);
  if (S.userData.r8aI) S.intensity = S.userData.r8aI * (1 + AD_POOL * ad);
}

// the ground does not cast into the mirrors' spot light: the light rule already says where it lands (nothing on the way blocks it), and
// the ground shading itself at the light's low angle (shadow acne, softened by the filter into blotches) was what forced round 6A's
// large depth bias, which in turn lifted every person's shadow a step off their feet. Without it the bias can be small.
export function noGroundCast(world, S) {
  if (OFF) return;
  const t = world.terrain; if (!t || t.onBeforeShadow !== THREE.Object3D.prototype.onBeforeShadow) return;
  t.onBeforeShadow = (r, o, cam, sc) => { if (sc === S.shadow.camera) o.modelViewMatrix.makeScale(0, 0, 0); };
}
