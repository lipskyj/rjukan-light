// Gaussian splats for the whole game (Atlas worlds): Spark 2.4.0 (@sparkjsdev/spark) on three 0.186.1. ALL Spark code lives here.
//
// Contract (2026-11-18; only the Atlas town square uses it: the cellar is a plain three.js relief, src/relief.js):
//   main3d.js imports this module (and atlas.js) as their own chunk at boot, beside the game's own loading, together with the Atlas file's bytes.
//   initSplats(renderer, { onResize }) -> SparkRenderer | null
//       Once (main3d.js does it with the world's renderer). ONE SparkRenderer for every splat.
//       Returns null when splats cannot run here (no WebGL2): then every loadSplat() handle ends in state 'fail' and the caller keeps its own look.
//   splatScene(scene)
//       A SparkRenderer draws only the splats of the scene it sits in. main3d.js puts it in the valley scene. A room that ever gets a splat
//       would call splatScene(room.scene) on entering and splatScene(valley) on leaving: one renderer, moved, never a second one.
//   loadSplat(url, { lod = true, raise = 0, bytes }) -> handle   (bytes: optional preloaded file or a promise of it; then url is not fetched)
//       handle.root   a THREE.Group: add it to your scene now (empty until loaded), place / rotate / scale it like any object.
//                     Room scenes are in metres, the valley in world units (1 = 10 m): scale the root to suit.
//       handle.ready  Promise: the plain splat is in root and drawn (resolves false on failure, never rejects).
//       handle.state  'loading' | 'plain' | 'lod' | 'fail'   ('lod' = the level-of-detail copy, built in the background ~10 s, has replaced the plain one)
//       handle.inner  a Group inside root, for the file's own frame (e.g. the Atlas frame from the playground's world.json)
//       handle.recolor(color)   multiplies the splat colours (tint / brightness), kept across the LoD swap
//       handle.dispose()        frees the GPU copy; remove root from the scene yourself
//   Fallback: a 404, a parse error or no WebGL2 -> state 'fail', root stays empty, nothing throws. Show your code-built look until state is 'plain'.
//   Speed: LoD splat budget 600k, maxStdDev 2.4, maxPixelRadius 200 (the playground's v02 settings) and an auto step-down while a splat is drawn:
//   fps < 38 -> the budget down to 300k first, then (only under 30 fps) the pixel ratio down to 0.8; fps > 56 -> pixel ratio back first, then the budget.
//   splatTick(dt) runs it (main3d.js world.tick).
import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';

const BUDGET = 600000, MIN_BUDGET = 300000, MIN_PX = .8;
let spark = null, rend = null, resizeCb = null;
const handles = new Set();

export function initSplats(renderer, { onResize } = {}) {
  if (spark) return spark;
  rend = renderer; resizeCb = onResize;
  if (!renderer.capabilities?.isWebGL2) return null;
  try {
    spark = new SparkRenderer({ renderer, maxStdDev: 2.4, maxPixelRadius: 200, lodSplatCount: BUDGET });
    // the splats are see-through: draw them before the game's own glows and light beams (they stay on top), after every solid object
    spark.renderOrder = -1; spark.userData.noPick = spark.userData.splat = true; spark.raycast = () => {};
  } catch (e) { console.warn('splats off', e); spark = null; }
  return spark;
}

export function splatScene(scene) { if (spark && scene && spark.parent !== scene) scene.add(spark); }

// bytes: the file already fetched (a Uint8Array or ArrayBuffer, or a promise of one: main3d.js starts the Atlas download at boot).
// Without it the url is fetched here as before; with it the url only names the file for Spark.
export function loadSplat(url, { lod = true, raise = 0, bytes: src = null } = {}) {
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner); root.userData.noPick = true; inner.position.y = raise;
  const h = { root, inner, state: 'loading', mesh: null, tint: new THREE.Color(1, 1, 1) };
  h.recolor = c => { h.tint.copy(c); if (h.mesh) h.mesh.recolor.copy(c); };
  h.dispose = () => { h.mesh?.dispose?.(); h.mesh = null; handles.delete(h); };
  const mk = (bytes, withLod) => { const m = new SplatMesh({ fileBytes: bytes, fileName: url.split('/').pop(), lod: withLod, raycastable: false }); m.userData.noPick = true; m.raycast = () => {}; return m; };
  h.ready = (async () => {
    if (!spark) throw new Error('no WebGL2');
    let bytes;
    // preloaded bytes: take them and drop the promise, so no second reference keeps the file in memory
    if (src) { bytes = await src; src = null; }
    else { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); bytes = await r.arrayBuffer(); }
    if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
    const plain = mk(lod ? bytes.slice() : bytes, false); await plain.initialized;
    plain.recolor.copy(h.tint); inner.add(plain); h.mesh = plain; h.state = 'plain'; handles.add(h);
    if (lod) (async () => {
      const L = mk(bytes, true); bytes = null; await L.initialized;
      if (h.state === 'fail' || !h.mesh) { L.dispose?.(); return; }
      L.recolor.copy(h.tint); inner.add(L); inner.remove(plain); plain.dispose?.(); h.mesh = L; h.state = 'lod';
    })().catch(e => console.warn('splat lod', url, e));
    return true;
  })().catch(e => { console.warn('splat failed, keeping the code-built look:', url, e?.message || e); h.state = 'fail'; inner.clear(); return false; });
  return h;
}

// keep it smooth: while a splat is drawn, lower the resolution a little, then the splat budget, when the computer struggles
const aq = { t: 0, n: 0, sum: 0, budget: BUDGET, cap: 0 };
// shown: false while another scene (a room) is on screen; then it neither measures nor changes anything
export function splatTick(dt, shown = true) {
  if (!spark || !rend) return;
  let on = false; if (shown) for (const h of handles) { if (h.mesh && h.root.visible && spark.parent && isIn(h.root, spark.parent)) { on = true; break; } }
  if (!on) { aq.n = aq.sum = 0; return; }
  aq.n++; aq.sum += dt; if (aq.sum < 1.5) return;
  const fps = aq.n / aq.sum; aq.n = aq.sum = 0; const px = rend.getPixelRatio(); aq.cap ||= px;
  // sharpness first (2026-11-19): a lower pixel ratio blurs the whole picture, fewer splats only thin the far detail.
  // So below 38 fps the splat budget goes down first (600k -> 300k), and the pixel ratio drops under 1 only when even 300k stays under 30 fps.
  // Going back up the pixel ratio comes back first, then the budget.
  if (fps < 38) {
    if (aq.budget > MIN_BUDGET) { aq.budget -= 100000; spark.lodSplatCount = aq.budget; }
    else if (fps < 30 && px > MIN_PX + .01) { rend.setPixelRatio(Math.max(MIN_PX, px - .1)); resizeCb?.(); }
  }
  else if (fps > 56) {
    if (px < aq.cap - .01) { rend.setPixelRatio(Math.min(aq.cap, px + .1)); resizeCb?.(); }
    else if (aq.budget < BUDGET) { aq.budget += 100000; spark.lodSplatCount = aq.budget; }
  }
}
export const splatQuality = () => ({ px: rend?.getPixelRatio(), budget: aq.budget });
function isIn(o, scene) { while (o) { if (o === scene) return true; o = o.parent; } return false; }
