// Round 6, round B (design findings 18 and 19): the town's small props get a real look. The world (src/world.js, round A's file) still
// builds its code props; this module hides them in the open valley and puts real ones in their place:
//  - the woodpile by the red house: the owner's GPT cut-out (R38_woodpile front / angle), turned to the camera, front or angled view
//  - the four kick-sleds round the square: the owner's sled cut-outs (R11, props2/sled-side, sled-angled), side or angled by the camera
//  - the split-rail fence at the south-west corner: the owner's picket-fence cut-out (R38_fence), repeated along the old line
//  - the three plank bridges over the Måna: shaped wood with a real photo texture (Poly Haven "Weathered Planks", CC0): a plank deck
//    with snow on it, bevelled beams, round rails and posts with snow caps (the GPT bridge pictures are 10 m footbridges; ours are 32 m)
//  - Ingrid's lit upper window (the candle window): the owner's lit-window cut-out (R40), frame, glazing bars, curtain, warm light
// To swap a picture: public/img/open/props3/ (manifest.json there says which GPT file each one came from).
import * as THREE from 'three';
import { PLAN, u } from '../plan.js';
import { ground, setBanks, BR, deckY, BRIDGES, RIVER } from './places.js';
import { H } from '../world.js';
import { contact } from './figure.js';
import { craft8 } from './props8.js';
import { mergeByLook } from './walkfix.js';   // round 8 C: the cable, the cabins' hangers, the mirrors' frames, the sign post, part 4's festival

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// [file, width, height, base x (0..1, where the thing stands)]
const P = { pileF: ['props3/woodpile-front', 768, 442, .504], pileA: ['props3/woodpile-angle', 768, 464, .5], sledS: ['props2/sled-side', 886, 498, .5], sledA: ['props2/sled-angled', 886, 663, .5],
  fence: ['props3/fence', 768, 392, .5], window: ['props3/window-lit', 318, 384, .5] };
const SLEDS = [[-6.9, -3.6, 1.2], [6.6, 2.9, -1.9], [-6.5, 4.2, 1.5], [4.9, -6.6, .3]];

export function makeProps(W) {
  const loader = new THREE.TextureLoader(), cache = {};
  const tex = k => { if (cache[k]) return cache[k]; const t = loader.load(asset(`img/open/${P[k][0]}.webp`)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (cache[k] = t); };
  // lit like the house fronts: a little of its own picture as emissive (glow), listed with the fronts so the world's light grades it too
  const front = (m, glow = .22) => { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = glow; m.userData.glow = glow; (W.frontMats ||= []).push(m); return m; };
  const mat = (k, o = {}) => front(new THREE.MeshStandardMaterial(Object.assign({ map: tex(k), alphaTest: .5, roughness: .9, side: THREE.DoubleSide, color: 0xc4c4c4 }, o)), .06);   // fresh wood is bright: kept out of the lamp's glare
  const out = { hidden: 0, pics: [] };
  const hide = o => { if (o && o.visible !== false) { o.visible = false; out.hidden++; } };
  const sq = W.sq;
  out.r8c = craft8(W);   // round 8 C (props8.js): crafted, textured parts in place of the world's bare code shapes

  // ---------------------------------------------------------------- hide the world's code props
  if (sq) {
    for (const c of sq.children) {
      const p = c.position;
      if (c.isGroup && SLEDS.some(([x, z]) => Math.abs(p.x - x) < .05 && Math.abs(p.z - z) < .05)) hide(c);                 // the kick-sleds
      else if (c.isMesh && c.geometry?.type === 'BoxGeometry' && p.z > 6.4 && p.z < 6.8 && p.x > -7.2 && p.x < -4.1) hide(c);  // fence posts and rails
      else if (c.isInstancedMesh && c.geometry?.type === 'CylinderGeometry' && c.count === 15) hide(c);                   // the log stack (instances carry the place)
      else if (c.isMesh && c.geometry?.type === 'BoxGeometry' && Math.abs(p.x + 6.15) < .05 && Math.abs(p.z + 6.55) < .05) hide(c); // its snow cap
    }
  }
  // the plough's snow piles: the one in front of the workshop door moves a little north (Ingrid stood in it at the door: design finding 5),
  // and every pile becomes ground she stands on (places.js ground)
  { const banks = sq?.children.find(c => c.isInstancedMesh && c.geometry?.type === 'SphereGeometry' && c.count === 14);
    if (banks) { const M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), list = [];
      for (let i = 0; i < banks.count; i++) { banks.getMatrixAt(i, M); M.decompose(p, q, sc);
        if (Math.abs(p.x - 7.6) < .05 && Math.abs(p.z + 5.8) < .05) { p.z = -6.45; sc.x = .85; M.compose(p, q, sc); banks.setMatrixAt(i, M); banks.instanceMatrix.needsUpdate = true; banks.computeBoundingSphere?.(); out.movedBank = true; }
        const turned = Math.abs(Math.sin(new THREE.Euler().setFromQuaternion(q).y)) > .5; list.push([p.x, p.z, turned ? sc.z : sc.x, sc.y, turned ? sc.x : sc.z]); }
      banks.updateMatrixWorld(true); setBanks(list, banks); out.banks = list.length; banks.userData.walkOn = true; } }   // walk round: ground she walks on, not a wall (places.js addSolids)
  const RZ = u(PLAN.river.z);
  for (const c of W.scene.children) if (c.isGroup && Math.abs(c.position.z - RZ) < .01 && [-52, 0, 52].some(x => Math.abs(c.position.x - x) < .01)) hide(c);   // the plank bridges

  // ---------------------------------------------------------------- pictures that turn to the camera (front / angled / side by the view)
  // o.face: the way the thing's front faces (radians, 0 = +z); views: { front, angle } or { side, angle }; the plane turns to the camera
  const turners = [];
  function turner({ x, z, y = null, face = 0, height, views, kind }) {
    const g = new THREE.Group(); g.position.set(x, y ?? ground(x, z), z); W.scene.add(g);
    const meshes = {}; for (const v in views) { const k = views[v], [, w, h, bx] = P[k], m = new THREE.Mesh(new THREE.PlaneGeometry(w / h, 1).translate((.5 - bx) * w / h, .5, 0), mat(k)); m.scale.setScalar(height); m.castShadow = true; m.receiveShadow = false; m.visible = false; g.add(m); meshes[v] = m; }
    const sh = contact(); g.add(sh); sh.position.y = Math.hypot(x, z) < 8.2 ? .03 : .008; sh.material.opacity = .5;
    const o = { g, meshes, face, kind, view: null, sh, height }; turners.push(o); out.pics.push(o); return o;
  }
  const R = new THREE.Vector3();
  W.tick.push(() => {
    const cp = W.camera.position; R.setFromMatrixColumn(W.camera.matrixWorld, 0);
    for (const o of turners) {
      if (!o.g.visible) continue; const p = o.g.position, dx = cp.x - p.x, dz = cp.z - p.z; if (dx * dx + dz * dz > 900) continue;
      const toCam = Math.atan2(dx, dz), rel = wrap(toCam - o.face), c = Math.cos(rel), fx = Math.sin(o.face), fz = Math.cos(o.face);
      let v, flip = 1;
      if (o.kind === 'pile') { v = Math.abs(rel) < .45 ? 'front' : 'angle'; flip = rel > 0 ? -1 : 1; }                         // the angled picture shows its left end: mirrored from the right
      else { v = Math.abs(c) < .5 ? 'side' : 'angle'; flip = R.x * fx + R.z * fz < 0 ? 1 : -1; }                             // the sled: tips to the screen's left as drawn
      if (v !== o.view) { for (const k in o.meshes) o.meshes[k].visible = k === v; o.view = v; }
      const m = o.meshes[v]; m.scale.set(o.height * flip, o.height, o.height); m.rotation.y = toCam - o.g.rotation.y;
      o.sh.rotation.y = toCam; const w = (P[o.kind === 'pile' ? (v === 'front' ? 'pileF' : 'pileA') : (v === 'side' ? 'sledS' : 'sledA')][1] / P[o.kind === 'pile' ? 'pileF' : 'sledS'][2]) * o.height;
      o.sh.scale.set(w * .95, 1, o.height * (o.kind === 'pile' ? .5 : .35));
    }
  });

  // the woodpile against the red house front (its front at z = -6.585), facing the square; about 4 m long, 1.9 m high under its snow
  turner({ x: -6.15, z: -6.48, face: 0, height: .2, views: { front: 'pileF', angle: 'pileA' }, kind: 'pile' });
  // the kick-sleds (about 2.4 m long here, a little big as the people are); their forward (the runner tips) = the old model's +z turned by ry
  for (const [x, z, ry] of SLEDS) turner({ x, z, face: ry, height: .13, views: { side: 'sledS', angle: 'sledA' }, kind: 'sled' });
  // one more for the reflector tag by Grandfather's bench (town.js hangs the tag on its handle)
  out.sledAt = (x, z, ry) => turner({ x, z, face: ry, height: .11, views: { side: 'sledS', angle: 'sledA' }, kind: 'sled' });

  // ---------------------------------------------------------------- the fence: the picket-fence picture repeated along the old line
  { const [, w, h] = P.fence, seg = .3, L = 2.6, n = Math.round(L / seg), t = tex('fence').clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true;
    const fh = seg * h / w, x0 = -6.85, x1 = x0 + n * seg, geo = new THREE.PlaneGeometry(1, 1, n * 2, 1).translate(.5, .5, 0), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = x0 + pos.getX(i) * (x1 - x0), z = 6.62 + Math.sin(i * .7) * .012; pos.setX(i, x); pos.setZ(i, z); pos.setY(i, ground(x, z) - .006 + pos.getY(i) * fh); }   // it follows the snow
    geo.computeVertexNormals(); const f = new THREE.Mesh(geo, front(new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .9, side: THREE.DoubleSide }))); f.castShadow = true; W.scene.add(f); out.fence = f; }

  // ---------------------------------------------------------------- the bridges: shaped wood with a photo texture, snow on top
  { const pl = loader.load(asset('img/open/props3/planks-weathered.webp')); pl.colorSpace = THREE.SRGBColorSpace; pl.wrapS = pl.wrapT = THREE.RepeatWrapping; pl.anisotropy = 4;
    const sn = loader.load(asset('img/look/snow-clean.webp')); sn.colorSpace = THREE.SRGBColorSpace; sn.wrapS = sn.wrapT = THREE.RepeatWrapping;
    const wood = (rx, ry, tint = 0xb9a690) => { const t = pl.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return front(new THREE.MeshStandardMaterial({ map: t, color: tint, roughness: .88 }), .3); };
    const snowM = front(new THREE.MeshStandardMaterial({ map: sn, color: 0xf2f6fb, roughness: .95 }), .35);
    // a box with bevelled long edges (an extruded rounded rectangle) along z
    const beam = (w, h, L, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
      const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 3 }); g.translate(0, 0, -L / 2); return g; };
    // a slightly crooked round pole (a log rail or a post): a cylinder bent and swollen a little along its length; every pole, cap and
    // drift below is covered with a photo (textured: map = the Poly Haven planks photo through wood(), or the snow photo in snowM)
    const pole = (r, L, seed) => { const g = new THREE.CylinderGeometry(r, r * 1.08, L, 9, 6), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / L, k = 1 + .08 * Math.sin(y * 9 + seed) + .05 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + seed); p.setX(i, p.getX(i) * k + Math.sin(y * 3.1 + seed) * r * .5); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals(); return g; };
    const capGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    // a snow bank at one end of a bridge: a ground-following sheet (bridge-local), raised into a ramp from the deck's end (dz 1.5) down
    // to the bank (dz 2.1), its outline ragged (two waves round the edge) and its edge fading out (vertex alpha) into the ground's snow;
    // the snow photo mapped in world space at the ground's own scale and brought to the ground's white
    const driftM = new THREE.MeshStandardMaterial({ map: sn, color: new THREE.Color().setRGB(1.4, 1.24, 1.06), roughness: 1, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    function drift(bx, s) {
      const NR = 14, NA = 40, pos = [], col = [], uvs = [], idx = [], zc = s * 1.78, rx = 1.02, rz = .6;
      for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
        const a = j / NA * Math.PI * 2, rr = i / NR, wob = 1 + .16 * Math.sin(a * 3 + bx * .3 + s) + .09 * Math.sin(a * 7 + 1.3 * s) + .05 * Math.sin(a * 13 + bx);
        const rw = rr * (1 + .1 * Math.sin(a * 5 + rr * 4 + bx));   // the rings wander too, so no edge runs straight
        const lx = Math.cos(a) * rx * rw * wob, lz = zc + Math.sin(a) * rz * rw * wob, wx = bx + lx, wz = RZ + lz, g = H(wx, wz);
        const dz = Math.abs(lz), ramp = .2 * Math.min(1, Math.max(0, (2.1 - dz) / .6)), fall = 1 - THREE.MathUtils.smoothstep(rr, .3, 1);
        const y = g + Math.max(0, ramp - g) * fall + .012 + .012 * Math.sin(wx * 23 + wz * 17) * fall;
        pos.push(lx, y, lz); uvs.push(wx * .21, wz * .21); const al = 1 - THREE.MathUtils.smoothstep(rr, .45, 1); col.push(.92, .95, 1, al);
      }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b2 = i * NA + (j + 1) % NA, c = a + NA, d = b2 + NA; idx.push(a, c, b2, b2, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, driftM); m.receiveShadow = true; m.renderOrder = 1; m.name = 'r6d-bridge-drift'; m.userData.noCast = true; return m;
    }
    // walk round (2026-11-30, picture 7: "the bridge is too big for Ingrid and floats with its legs off the banks"): a footbridge at true
    // scale from places.js BR: a plank deck 2.4 m wide and 50 m long from bank to bank, a little arched, its ends resting on the banks;
    // log rails 1.1 m high on posts every 2.5 m; under it two log trestles stand on the ice and two on the banks, each on its own ground
    const L = BR.len, HW = BR.half, rail = BR.rail, iceY = H(0, RZ + RIVER.half) + .012;
    const arch = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + deckY(p.getZ(i)) - deckY(L)); g.computeVertexNormals(); return g; };
    const ext = (w, h, len, r, steps) => { const sh = new THREE.Shape(), a = w / 2, c = h / 2; sh.moveTo(-a + r, -c); sh.lineTo(a - r, -c); sh.quadraticCurveTo(a, -c, a, -c + r); sh.lineTo(a, c - r); sh.quadraticCurveTo(a, c, a - r, c); sh.lineTo(-a + r, c); sh.quadraticCurveTo(-a, c, -a, c - r); sh.lineTo(-a, -c + r); sh.quadraticCurveTo(-a, -c, -a + r, -c);
      const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 2, steps }); g.translate(0, 0, -len / 2); return g; };
    for (const x of BRIDGES) {
      const b = new THREE.Group(); b.name = 'walk-bridge'; b.position.set(x, deckY(L), RZ); W.scene.add(b);   // y 0 = the deck's top at its ends
      const deck = new THREE.Mesh(arch(ext(HW * 2, .03, L * 2, .004, 40)), wood(1, 6, 0xd8c6ae)); deck.position.y = -.015; deck.name = 'walk-bridge-deck'; deck.userData.walkOn = true; b.add(deck);
      for (const sx of [-1, 1]) { const st = new THREE.Mesh(arch(ext(.03, .035, L * 2 - .04, .006, 40)), wood(.2, 6, 0x8f7c68)); st.position.set(sx * (HW - .03), -.045, 0); st.userData.walkOn = true; b.add(st); }   // two stringers under the deck
      const sg = arch(new THREE.PlaneGeometry(HW * 1.6, L * 2 - .1, 4, 50).rotateX(-Math.PI / 2)), sp = sg.attributes.position;
      for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) + .003 + .003 * (1 - (sp.getX(i) / (HW * .8)) ** 2));
      sg.computeVertexNormals(); const snow = new THREE.Mesh(sg, snowM); snow.userData.walkOn = true; b.add(snow);
      const yd = z => deckY(z) - deckY(L);   // the deck's top in the bridge's own frame
      for (const sx of [-1, 1]) {
        const xr = sx * (HW + .006);
        for (let z = -L + .05; z <= L - .04; z += .25) { const po = new THREE.Mesh(pole(.0055, rail + .01, z * 3 + sx), wood(.1, .3, 0xa08a74)); po.position.set(xr, yd(z) + rail / 2, z); b.add(po);
          const cap = new THREE.Mesh(capGeo, snowM); cap.scale.set(.008, .005, .008); cap.position.set(xr, yd(z) + rail + .006, z); b.add(cap); }
        // the rails follow the arch: short straight logs from post to post
        for (const [hy, rr, tint] of [[rail, .005, 0xa08a74], [rail * .5, .004, 0x9a846e]]) for (let z = -L + .05; z < L - .29; z += .25) {
          const z2 = z + .25, y1 = yd(z) + hy, y2 = yd(z2) + hy, len = Math.hypot(.25, y2 - y1), rl = new THREE.Mesh(pole(rr, len, z), wood(.1, 1, tint));
          rl.position.set(xr, (y1 + y2) / 2, (z + z2) / 2); rl.rotation.x = Math.PI / 2 - Math.atan2(y2 - y1, .25); b.add(rl); }
      }
      // the trestles: two log legs and a cross beam at each, standing on the ice (dz .8) and on the banks (dz 1.75), each leg down to its own ground
      for (const dz of [-1.75, -.8, .8, 1.75]) {
        const gy = (Math.abs(dz) < RIVER.half ? iceY : H(x, RZ + dz)) - deckY(L), top = yd(dz) - .06;
        for (const sx of [-1, 1]) { const len = top - gy + .02, lg = new THREE.Mesh(pole(.014, len, dz * 5 + sx), wood(.2, 1.4, 0x7d6a58)); lg.position.set(sx * (HW - .03), gy + len / 2 - .01, dz); b.add(lg); }
        const cb = new THREE.Mesh(ext(HW * 2 + .04, .03, .03, .006, 1), wood(.3, .2, 0x8a7562)); cb.rotation.y = Math.PI / 2; cb.position.set(0, top - .015, dz); cb.scale.set(1, 1, 1); b.add(cb);
      }
      mergeByLook(b, { skip: o => o.userData.walkOn, walkOn: true });   // walk round: the posts, rails and legs in a few meshes (was ~200 draw calls a bridge)
      b.traverse(o => { if (o.isMesh) { o.castShadow = !o.userData.noCast; o.receiveShadow = true; } });
    }
  }

  // ---------------------------------------------------------------- Ingrid's lit upper window: a real window picture on the candle window
  if (W.candleWin) {
    const w0 = W.candleWin, [, w, h] = P.window, ww = .3, m = new THREE.MeshBasicMaterial({ map: tex('window'), alphaTest: .4, color: new THREE.Color(1.12, 1.06, 1), toneMapped: true });
    w0.geometry = new THREE.PlaneGeometry(ww, ww * h / w); w0.material = m; w0.position.z += .004; out.window = w0;
    if (W.candleGlow) { W.candleGlow.scale.multiplyScalar(.55); if (W.candleGlow.material) W.candleGlow.material.opacity = Math.min(W.candleGlow.material.opacity ?? 1, .55); }
  }
  return out;
}
