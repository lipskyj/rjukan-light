// v3's own town square, standing in this world (only with ?v3=1&sq=1, inside v3's page; rjukan-v3-3d docs/square-world-build_2026-12-10.md, round 3).
// Jonatan after playable 2: the hand-over is "a visible cut, like two games". The cause: v3's square is a photo-like scan of a town (a red
// house, a blue row, a street between them), and this world had an open snow field on the very same spot. So the same scan (the World Labs
// Atlas splat v3's picture was baked from, v3 public/atlas/square.spz) stands here, in the same frame v3 uses (src/atlas.js: FRAME, lift,
// 1 unit = 10 m, plaza centre on the origin). Both views now show the same houses on both sides of the hand-over, and from the valley she
// sees the town she left. This world's own picture houses on that spot are hidden; she cannot walk through the scan's houses (blocked()).
import * as THREE from 'three';
import { initSplats, splatScene, loadSplat, splatTick, splatQuality } from './splat.js';
import { SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from '@sparkjsdev/spark';
import { H } from '../world.js';
import { LIFE as LD } from '../life/lifedata.js';

const UNIT = 10;
// the playground's frame, as in v3 src/atlas.js
const FRAME = { q: [0.03900683812040898, 0, 0.0011796947618776773, 0.999238247316483], t: [0.005418001308335442, -3.0464562534776243, 19.1706058540425], s: 0.8795342330630929 };
export const TOWN = { R: 5, lift: .06, tint: [.8, .85, .95] };   // R: the scan's crop radius in units (50 m); tint: v3's shade colour (atlas.js SHADE)

// The scan from above, in metres (x east, z south): what to cut away. Where its houses stand (she walks round them) is in sqframe.js.
const CUT = [[21.6, 34.6, -45, 11], [31.6, 34.6, 11, 55]];
// The house at the street's far end: from the square it closes the street (v3's picture shows it), from anywhere else it is loose streaks.
// So it stands while she is in the street's first metres, and thins out to nothing as she walks on east (far(k), k from her place).
const FAR = [34.6, 62, -45, 55];
const HOLE = [-.3, .2, 2.4];
export function buildTown(W, { url, tint = TOWN.tint, keep = [] } = {}) {
  const spark = initSplats(W.renderer, { onResize: () => W.resize() });
  splatScene(W.scene);
  const h = loadSplat(url, { lod: true });
  const root = h.root; root.position.set(0, H(0, 0) + TOWN.lift / UNIT, 0); root.scale.setScalar(1 / UNIT);
  h.inner.quaternion.fromArray(FRAME.q); h.inner.position.fromArray(FRAME.t); h.inner.scale.setScalar(FRAME.s);
  W.scene.add(root); h.recolor(new THREE.Color(...tint)); h.W = W;
  // Round 4 (one place from both sides): this world's flat snow lay a little over the scan's own ground in the plaza's south half, so the
  // valley's view showed bare blue snow where the square's picture has its trodden snow and tracks. The world's ground is not drawn
  // under the plaza (HOLE: x, z, radius in units); a plain snow floor lies 40 cm lower, for the scan's thin spots.
  { const tm = W.terrain?.material; if (tm && !Array.isArray(tm)) { const old = tm.onBeforeCompile, key = tm.customProgramCacheKey;
      tm.onBeforeCompile = function (s, r) { old?.call(this, s, r); s.vertexShader = 'varying vec2 vTownXZ;\n' + s.vertexShader.replace('void main() {', 'void main() {\n  vTownXZ = (modelMatrix * vec4(position, 1.)).xz;');
        s.fragmentShader = 'varying vec2 vTownXZ;\n' + s.fragmentShader.replace('void main() {', `void main() {\n  if (length(vTownXZ - vec2(${HOLE[0].toFixed(3)}, ${HOLE[1].toFixed(3)})) < ${HOLE[2].toFixed(3)}) discard;`); };
      tm.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|townHole'; }; tm.needsUpdate = true;
      const fl = new THREE.Mesh(new THREE.CircleGeometry((HOLE[2] + .25) * UNIT, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc9d6ee })); fl.position.set(HOLE[0] * UNIT, -.4 - TOWN.lift, HOLE[1] * UNIT); root.add(fl); } }
  W.tick.push(dt => splatTick(dt));
  // the scan's loose ends east of its houses (streaks and half-made trees beyond the last walls: measured from above, qa-fixes/sw/town/
  // grid-e-m.jpg in rjukan-v3-3d) are cut away, so the street runs out into this world's own snow
  { const edit = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: .03, sdfSmooth: 0 });
    for (const [x0, x1, z0, z1] of CUT) { const b = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 0, color: new THREE.Color(1, 1, 1) }); b.position.set((x0 + x1) / 20, 0, (z0 + z1) / 20); b.scale.set((x1 - x0) / 20, 6, (z1 - z0) / 20); edit.add(b); }
    W.scene.add(edit); h.edit = edit;
    const fe = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: .03, sdfSmooth: 0 }), fb = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 1, color: new THREE.Color(1, 1, 1) });
    fb.position.set((FAR[0] + FAR[1]) / 20, 0, (FAR[2] + FAR[3]) / 20); fb.scale.set((FAR[1] - FAR[0]) / 20, 6, (FAR[3] - FAR[2]) / 20); fe.add(fb); W.scene.add(fe);
    let kNow = 1; h.far = (k, dt = .016) => { kNow += (k - kNow) * Math.min(1, dt * 5); if (Math.abs(fb.opacity - kNow) > .004) fb.opacity = kNow; return kNow; };
    // round 11 (the seam at the street mouth): the street's own scan, thinned to nothing while the camera is outside the town and near the street's east end (sqframe.js decides k from the camera's place; life.json sq.mouth)
    { const M = LD.sq.mouth, me = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: .03, sdfSmooth: 0 }), mb = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 1, color: new THREE.Color(1, 1, 1) }); const [x0, x1, z0, z1] = M.box;
      mb.position.set((x0 + x1) / 20, 0, (z0 + z1) / 20); mb.scale.set((x1 - x0) / 20, 6, (z1 - z0) / 20); me.add(mb); W.scene.add(me); let mNow = 1; h.mouth = k => { if (Math.abs(mb.opacity - k) > .004) mb.opacity = mNow = k; return mNow; }; } }
  // This world's own plaza stood on the same spot (its disc and paths, lamps, benches, trees, the place sign): out of sight while they
  // are inside the scan's radius. By layer, not by .visible, so their owners' own show and hide go on untouched; her own figure (keep)
  // stays, and so do the footprints she makes from now on (the trails laid before she came are taken off the town once). Things that move (people) come back the moment they are outside.
  const keepSet = new Set(keep), kept = o => { for (let q = o; q; q = q.parent) if (keepSet.has(q) || q === root || q.userData.splat || q.userData.sqShell) return true; return false; };
  const p = new THREE.Vector3(), sph = new THREE.Sphere(), m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), RH = TOWN.R + .15; let list = [], tV = 9, tL = 9; h.veiled = 0;
  const collect = () => { list = []; W.scene.traverse(o => { if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints) || kept(o)) return;
    if (o.isInstancedMesh) { if (o.userData.townDone) return; o.userData.townDone = true; let n = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); p.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); if (Math.hypot(p.x, p.z) < RH) { o.setMatrixAt(i, zero); n++; } } if (n) o.instanceMatrix.needsUpdate = true; return; }
    if (o.geometry) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * Math.max(o.matrixWorld.elements[0], 1e-3) > 10) return; } list.push(o); }); };
  const veil = () => { let n = 0; for (const o of list) { let x, z, y; if (o.geometry?.boundingSphere) { sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (sph.radius > 10 && !/first-tracks/.test(o.name)) continue; ({ x, y, z } = sph.center); } else { const e = o.matrixWorld.elements; x = e[12]; y = e[13]; z = e[14]; }
    const inR = (Math.hypot(x, z) < RH && y < 4) || /first-tracks/.test(o.name); if (inR) n++; if (inR !== (o.layers.mask === 0x80000000)) o.layers.set(inR ? 31 : 0); } h.veiled = n; };
  W.tick.push(dt => { if (h.state === 'fail' || h.state === 'loading') return; tL += dt; tV += dt; if (tL > 4) { tL = 0; collect(); } if (tV > .2) { tV = 0; veil(); } });
  // a picture from any point (the build's own eyes: tools and probes), drawn straight to the canvas; the scan sorts itself for a new
  // point of view over a few frames, so it is drawn a few times first
  const cam = new THREE.PerspectiveCamera(50, 1, .02, 4000), nap = ms => new Promise(r => setTimeout(r, ms));
  // round 5: near / far (units) let a far, narrow camera see one row of house fronts alone (the capture of the fronts, qa-fixes/sw/front-capture.mjs
  // in rjukan-v3-3d); bare: the scan alone, no fog and no world (the walls made from the pictures are hidden too)
  h.shot = async ({ pos, look, fov = 50, up = [0, 1, 0], q = .8, near = .02, far = 4000, bare = false }) => {
    const c = W.renderer.domElement; cam.aspect = c.width / c.height; cam.fov = fov; cam.near = near; cam.far = far; cam.up.set(...up); cam.position.set(...pos); cam.lookAt(...look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    h.shell?.at(bare ? 0 : pos[0], bare ? 0 : pos[2], 0, true);   // the town's outer walls (sqshell.js) as they would be for this camera
    W.scene.updateMatrixWorld(true); collect(); veil();
    const hid = []; if (bare) { for (const o of W.scene.children) if (o !== root && o !== spark && !o.isLight && !(o instanceof SplatEdit) && o.visible && !o.userData.splat) { o.visible = false; hid.push(o); } }
    const fog = W.scene.fog, bg = W.scene.background; if (bare) { W.scene.fog = null; W.scene.background = new THREE.Color(0xff00ff); }
    try { for (let i = 0; i < 6; i++) { W.renderer.setRenderTarget(null); W.renderer.render(W.scene, cam); await nap(120); }
      W.renderer.setRenderTarget(null); W.renderer.render(W.scene, cam); return c.toDataURL('image/jpeg', q); }
    finally { for (const o of hid) o.visible = true; if (bare) { W.scene.fog = fog; W.scene.background = bg; } cam.near = .02; cam.far = 4000; }
  };
  h.quality = splatQuality; h.spark = spark;
  return h;
}
