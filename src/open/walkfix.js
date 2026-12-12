// Walk round (2026-11-30). Jonatan: "ingrid walking through houses and trees - or size of character and images - tree is 2d also other
// characters or objects", and with the bridge picture: "we might make a smaller village, but more accurate". Every object kept is at true
// scale, sits on the ground, blocks walking (places.js addSolids) and has volume. What could not be made so is cut, and logged here:
//  CUT 1  the seven flat birch cards by the square's houses (look/r7.js birches): one flat picture each, no volume from the side (picture 6)
//  CUT 2  the round-8 top station's two loose photo faces and its rock skirt (the flat triangle of picture 11): the same chalet pictures now
//         stand on a solid box with a real roof (topStation below)
// VOLUME  the trees near her or the camera turn to face the camera (nearTrees below), so a spruce never shows its crossed cards
//         edge-on. Tried first and dropped: a 3D spruce from the image-to-3d skill (InstantMesh draft: a grey melted blob in the merged
//         blind A/B) and the library's Poly Haven firs (their packing left the twigs as slivers: qa/walk/fir-compare.png)
import * as THREE from 'three';
import { meshH } from './places.js';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// fewer draw calls (the frame-rate check: the bridges' posts and rails were 600 calls): a group's meshes merged into one mesh per look
// (the same colour and picture or plain colour); skip(o) keeps a mesh apart (a deck she walks on). The merged parts keep the group's
// shadows; walkOn marks them as already handled by the walker's own boxes (places.js), so addSolids does not read a whole railing as a wall
export function mergeByLook(g, { skip = () => false, walkOn = false } = {}) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map();
  g.traverse(o => { if (!o.isMesh || skip(o)) return; const m = o.material, k = m.color.getHexString() + (m.map ? 'm' + (m.map.source?.uuid || m.map.uuid) : '') + (m.side || 0);
    let geo = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)); geo = geo.index ? geo.toNonIndexed() : geo;
    for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!by.has(k)) by.set(k, { m, list: [], olds: [] }); by.get(k).list.push(geo); by.get(k).olds.push(o); });
  for (const { m, list, olds } of by.values()) { if (olds.length < 2) continue; for (const o of olds) o.parent.remove(o);
    const mm = new THREE.Mesh(mergeGeometries(list), m); mm.castShadow = mm.receiveShadow = true; if (walkOn) mm.userData.walkOn = true; mm.name = g.name + '-merged'; g.add(mm); }
  return g;
}

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
export function walkFix(W) {
  const out = W.walkFix = { cut: [], near: 0 };
  if (W.r7Birches) { W.r7Birches.visible = false; out.cut.push('birch cards'); }
  nearTrees(W, out);
  peopleProps(W, out);
  topStation(W, out);
  noSpikes(W, out);
  // the cable 6 cm thick (was 30 cm: from the station's front it stood up as a black pillar) and both cabins at true size (2.9 m tall,
  // 4 m long; they were twice that). The cabins hang from their trolley on the cable, so the hanger stays on the rope
  W.scene.traverse(o => { if (o.name === 'r8c-cable' && W.cableCurve) { o.geometry.dispose(); o.geometry = new THREE.TubeGeometry(W.cableCurve, 240, .006, 8); out.cable = .006; } });
  for (const c of [W.cabin, W.r7bTwin]) if (c) c.scale.setScalar(.5);
  return out;
}

// ---- the valley floor's trees never use the sparse spruce picture (atlas cell 2): its bare lower trunk read as a spike in the merged
// blind A/B try 3 (the valley view, 200 m off). The far forest on the walls keeps it. The yard trees come late, so it runs again.
function noSpikes(W, out) {
  const M = new THREE.Matrix4(), v = new THREE.Vector3(); out.spikes = 0;
  const pass = () => { W.scene.updateMatrixWorld(true); W.scene.traverse(o => { const tv = o.geometry?.attributes?.tv; if (!tv || !o.isInstancedMesh || o.name === 'walk-near-tree') return;
    let k = 0; for (let i = 0; i < o.count && i < tv.count; i++) { if (tv.getX(i) !== 2) continue; o.getMatrixAt(i, M); v.setFromMatrixPosition(M.premultiply(o.matrixWorld));
      if (Math.abs(v.z) < 45 && v.y < 3) { tv.setX(i, 1); k++; } }
    if (k) { tv.needsUpdate = true; out.spikes += k; } }); };
  let n = 0; W.tick.push(() => { n++; if (n === 2 || n === 240 || n === 900 || n === 1500) pass(); });
}

// ---- the top station of Krossobanen (Jonatan, pictures 9-11: "look at this funicular station 2d"). Merged gate try 1 (2026-11-30): the
// stone and timber boxes lost the blind A/B to the old chalet picture, so the chalet came back the 1881 way. Try 2: the whole pictures
// (with their rock) stood as cards, and the roof slabs and the inside box showed black through the pictures' clear margins ("a cardboard
// cut-out leaning with the slope"). Now: each picture is cropped to the building above its platform and put on the face of a closed box
// (walls 11.2 m x 10.6 m, 3.3 m to the eaves, the front gable 7.7 m to the ridge; the side and back pictures scaled to the front's walls),
// a closed snowy gable roof inside the front's own roof outline, and a level stone plinth under all of it (the stone cut from the front
// picture's own platform wall, a snowy top) that goes down into the slope, so nothing dark and nothing loose shows from any side. The
// cable's end is in the wheel (36 % down the front picture; world.js gB, 13 m above the snow since try 3). The uphill end is cut into the slope.
// Try 3 (2026-12-01): the plinth station read "half buried in a bare slope"; version 8's big rock read as a real crag in all three
// station views. Now the chalet and its plinth stand on a rocky crag (cragUnder): the cable's end is 13 m above the snow (world.js gB),
// the plinth shows 1.2 m of its stone wall, and below it a rock mass of ledges steps down and out into the snow on the downhill sides,
// drawn with the real rock photo (slope-rock.webp) laid three ways by world position (no smeared stripes), snow on every ledge that
// faces up and at its foot. It blocks her walking with one box in places.js (the crag's outline where it leaves the snow).
export const STATION = { h: 1.1, d: 1.18 };
// the crag under the station: rings from the plinth's face (local y -0.12) out and down to 0.25 below the drawn ground; each ring a
// rounded rectangle, pushed out in steps (ledges) and broken by two scales of noise. Group-local coordinates (origin x0, P, z0).
function cragUnder(x0, z0, P, Wp, Dp, TL) {
  const NU = 72, NV = 16, A = Wp / 2, B = Dp / 2, pos = [], fvA = [], idx = [], K = 3;
  const n2 = (x, y) => Math.sin(x * 1.7 + Math.sin(y * 1.3)) * Math.cos(y * 1.9 - x * .6);
  const ring = (th, d) => { const c = Math.cos(th), s = Math.sin(th), e = 2 / 6; return [Math.sign(c) * Math.abs(c) ** e * (A + d), Math.sign(s) * Math.abs(s) ** e * (B + d)]; };
  let ex0 = 1e9, ex1 = -1e9, ez0 = 1e9, ez1 = -1e9;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const th = i / NU * Math.PI * 2;
    let d, y, fv;
    if (j === 0) { d = .004; y = -.12; fv = 0; }
    else if (j === 1) { d = .07; y = -.15; fv = .05; }
    else {
      const t = (j - 1) / (NV - 1);
      const [px, pz] = ring(th, .07), top = -.15, gyT = meshH(x0 + px, z0 + pz) - .25 - P;
      const drop = Math.max(0, top - gyT), spread = .3 + .3 * drop + .06 * n2(th * 3, 1.7);
      const ph = .07 * n2(th * 2.3, 4.1) + .04 * n2(th * 6.1, 2.2), L = (.55 + .3 * (.5 + .5 * n2(th * 3.7, .8))) / (2 * Math.PI * K), f = t + L * Math.sin(2 * Math.PI * K * (t + ph)), gt = t - L * Math.sin(2 * Math.PI * K * (t + ph));   // ledges that wander round the rock (their height and depth change with the angle)   // ledges: out where the face is flat, down where it is steep
      const k = Math.min(1, t * 4);
      d = .07 + spread * f + k * (.1 * n2(th * 5, t * 4) + .05 * n2(th * 13 + 2, t * 9) + .025 * n2(th * 29 + 5, t * 17));
      const [qx, qz] = ring(th, d), gy = meshH(x0 + qx, z0 + qz) - .25 - P;
      y = Math.min(top - .01 * t, top + (gy - top) * gt) + k * (.05 * n2(th * 7 + 1, t * 6) + .025 * n2(th * 19 + 3, t * 11)); fv = t;
      if (t > .55 && y < meshH(x0 + qx, z0 + qz) - P + .02 && y > meshH(x0 + qx, z0 + qz) - P - .12) { ex0 = Math.min(ex0, qx); ex1 = Math.max(ex1, qx); ez0 = Math.min(ez0, qz); ez1 = Math.max(ez1, qz); }
    }
    const [x, z] = ring(th, d); pos.push(x, y, z); fvA.push(fv);
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, c = a + NU + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('fv', new THREE.Float32BufferAttribute(fvA, 1)); geo.setIndex(idx); geo.computeVertexNormals();
  { const nr = geo.attributes.normal, p = geo.attributes.position; let s = 0; for (let v = 0; v < nr.count; v++) s += nr.getX(v) * p.getX(v) + nr.getZ(v) * p.getZ(v);   // faces look out of the rock
    if (s < 0) { const ix = geo.index.array; for (let t = 0; t < ix.length; t += 3) { const q = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = q; } geo.computeVertexNormals(); } }
  const rock = TL.load(asset('img/look/slope-rock.webp')), snow = TL.load(asset('img/look/snow-clean.webp'));
  for (const t of [rock, snow]) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .96, flatShading: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.rockMap = { value: rock }; sh.uniforms.snowMap2 = { value: snow };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fv; varying float vFv; varying vec3 vWP2; varying vec3 vWN2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz; vWN2 = normalize(mat3(modelMatrix) * objectNormal); vFv = fv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap, snowMap2; varying float vFv; varying vec3 vWP2; varying vec3 vWN2;')
      .replace('#include <map_fragment>', `{
        vec3 n = normalize(vWN2), bw = pow(abs(n), vec3(4.)); bw /= bw.x + bw.y + bw.z;
        vec3 rk = texture2D(rockMap, vWP2.zy * .6).rgb * bw.x + texture2D(rockMap, vWP2.xz * .6 + .4).rgb * bw.y + texture2D(rockMap, vWP2.xy * .6 + .7).rgb * bw.z;
        rk = mix(vec3(dot(rk, vec3(.333))), rk, .1) * vec3(.5, .57, .72);   /* grey Telemark rock: the gold morning sun made the photo glow orange */
        vec3 sn = texture2D(snowMap2, vWP2.xz * 1.6).rgb * vec3(.97, .98, 1.);
        float wob = sin(vWP2.x * 23. + sin(vWP2.z * 17.)) * cos(vWP2.z * 19. - vWP2.x * 7.);
        float s = smoothstep(.2, .45, n.y + .15 * wob) + smoothstep(.72, .95, vFv + .05 * wob);   /* snow on every ledge that faces up, and round its foot */
        diffuseColor.rgb *= mix(rk, sn, clamp(s, 0., 1.));
      }`).replace('#include <opaque_fragment>', `outgoingLight = mix(vec3(dot(outgoingLight, vec3(.3, .59, .11))), outgoingLight, .3) * vec3(.9, .93, 1.);   /* the gold morning sun on the crag: as grey as the snow slope round it (the slope's own shader tones it down) */
      #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'walk-top-station-crag-foot';   // 'foot': addSolids leaves it to its own box in places.js (its bounding box is its buried foot)
  return { mesh, info: { out: [+ex0.toFixed(2), +ex1.toFixed(2), +ez0.toFixed(2), +ez1.toFixed(2)] } };
}
function topStation(W, out) {
  const b = W.gB; if (!b) return;
  const TL = new THREE.TextureLoader(), h = STATION.h, wf = h * 443 / 300;               // the front picture's full width at 11 m tall
  const Wb = .689 * wf, hw = .30 * h, hs = hw / .38, Db = .736 * 1.652 * hs;            // walls: the front's wall width, its wall height; the side matched to it
  const Wp = .84 * wf, Dp = Db + .12, zF = b.z + .02, zc = zF - Dp / 2;                 // the plinth: the front's snow ledge wide, a terrace before the walls
  const P = b.y - (.70 - .36) * h;                                                       // the platform: the wheel (36 % down the front) on the cable's end
  const g = new THREE.Group(); g.name = 'walk-top-station'; g.position.set(b.x, P, zc);
  const pic = (name, [c0, c1, r0, r1], flip) => { const t = TL.load(asset(`img/look/r8/topstation-${name}.webp`)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.repeat.set((c1 - c0) * (flip ? -1 : 1), r1 - r0); t.offset.set(flip ? c1 : c0, 1 - r1); return t; };
  const face = (name, t, w, hh, pos, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh).translate(0, hh / 2, 0), new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .9, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 }));
    m.position.copy(pos); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; m.name = 'walk-top-station-' + name; g.add(m); return m; };
  face('front', pic('front', [.08, .92, 0, .70]), .84 * wf, .70 * h, new THREE.Vector3(0, 0, Db / 2 + .003), 0);
  const bw = Wb / .776, bh = bw / (419 / 300);                                           // the back picture scaled to the same wall width
  face('back', pic('back', [.09, .91, 0, .68]), .82 * bw, .68 * bh, new THREE.Vector3(0, 0, -Db / 2 - .003), Math.PI);
  for (const s of [-1, 1]) face('side', pic('side', [.126, .862, .28, .66], s > 0), Db, hw, new THREE.Vector3(s * (Wb / 2 + .003), 0, 0), s * Math.PI / 2);   // the wheel end to the front on both sides
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a211b, roughness: 1 });
  const inner = new THREE.Mesh(new THREE.BoxGeometry(Wb - .01, hw, Db - .01), dark); inner.position.y = hw / 2; g.add(inner);
  // the roof: the front's own outline (ridge 7.7 m over the platform, the eave tips 4.1 m at 6.7 m out), a closed gable body under two snowy slabs
  const ridge = .70 * h, eaveY = .38 * h, eaveX = .41 * wf, ang = Math.atan2(ridge - eaveY, eaveX), L = Math.hypot(eaveX, ridge - eaveY), zr0 = -Db / 2 - .04, zr1 = Db / 2 - .002;
  const sh = new THREE.Shape([new THREE.Vector2(-Wb / 2, hw - .01), new THREE.Vector2(Wb / 2, hw - .01), new THREE.Vector2(Wb / 2, ridge - (ridge - eaveY) * (Wb / 2) / eaveX - .03),
    new THREE.Vector2(0, ridge - .03), new THREE.Vector2(-Wb / 2, ridge - (ridge - eaveY) * (Wb / 2) / eaveX - .03)]);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: zr1 - zr0 - .01, bevelEnabled: false }), dark); body.position.z = zr0; g.add(body);
  const snowT = TL.load(asset('img/look/snow-clean.webp')); snowT.colorSpace = THREE.SRGBColorSpace; snowT.wrapS = snowT.wrapT = THREE.RepeatWrapping; snowT.repeat.set(2, 2);
  const snowM = new THREE.MeshStandardMaterial({ map: snowT, color: 0xf3f6fb, roughness: .95 }), woodM = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: .9 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(L, .03, zr1 - zr0), [woodM, woodM, snowM, woodM, woodM, woodM]);
    r.position.set(s * eaveX / 2, (ridge + eaveY) / 2 - .015, (zr0 + zr1) / 2); r.rotation.z = -s * ang; r.castShadow = r.receiveShadow = true; g.add(r); }
  // the plinth: level, the stone of the front picture's own platform wall, a snowy top, down into the slope on every side
  const gmin = Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1]].map(([a, c]) => meshH(b.x + a * Wp / 2, zc + c * Dp / 2)));
  const ph = P - gmin + .12, cv = document.createElement('canvas'); cv.width = 512; cv.height = 64;
  const stoneT = new THREE.CanvasTexture(cv); stoneT.colorSpace = THREE.SRGBColorSpace; stoneT.wrapS = stoneT.wrapT = THREE.RepeatWrapping; stoneT.repeat.set(Wp / (.6 * wf), ph / (.1 * h));
  const im = new Image(); im.onload = () => { cv.getContext('2d').drawImage(im, .2 * im.width, .72 * im.height, .6 * im.width, .1 * im.height, 0, 0, 512, 64); stoneT.needsUpdate = true; };
  im.src = asset('img/look/r8/topstation-front.webp');
  const stoneM = new THREE.MeshStandardMaterial({ map: stoneT, roughness: .95, color: 0xe6e0da });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(Wp, ph, Dp), stoneM); plinth.position.set(0, -ph / 2, 0); plinth.castShadow = plinth.receiveShadow = true; plinth.name = 'walk-top-station-plinth'; g.add(plinth);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(Wp + .03, .025, Dp + .03), [snowM, snowM, snowM, snowM, snowM, snowM]); cap.position.y = -.008; cap.receiveShadow = true; g.add(cap);
  const crag = cragUnder(b.x, zc, P, Wp, Dp, TL); g.add(crag.mesh);
  W.scene.add(g);
  out.station = { x: b.x, z: +zc.toFixed(2), walls: [+Wb.toFixed(3), +Db.toFixed(3)], plinth: [+Wp.toFixed(3), +Dp.toFixed(3), +ph.toFixed(3)], platform: +P.toFixed(2), cableY: +b.y.toFixed(2),
    groundFront: +meshH(b.x, zF).toFixed(2), groundBack: +meshH(b.x, zF - Dp).toFixed(2), crag: crag.info };
  // the round-8 station and its rock skirt give way. look/r8.js's own tick swaps world.r7dStation for its station once (removing
  // whatever stood there): this station is put back each frame for the first 15 s, and the camera code reads it after that
  let n = 0; W.tick.push(() => { if (n++ > 900) return; for (const o of W.scene.children) if (/^(r8-top-station|r8-station-foot|r7d-top-station)$/.test(o.name) && o.visible) { o.visible = false; out.cut.includes('round-8 station') || out.cut.push('round-8 station', 'station rock skirt'); }
    if (!g.parent) W.scene.add(g); g.visible = true; W.r7dStation = g; });
}

// ---- the square's own villagers and props (world.js folk and Grandfather, look/r7c and r7d benches, props.js sleds) ----
//  - the folk were all drawn 2 m tall, the girl and the two children with their sled too: true heights by picture
//  - CUT 3 the flat bench pictures (look/r7d.js put them over the 3D benches): the 3D benches come back, at their true size (2.0 m long,
//    0.9 m to the backrest top; they were 2.4 times that)
//  - CUT 4 the four kick-sled cut-outs round the square (props.js): flat pictures 1.1-2.1 m tall that she walked round as cards
const TRUE_H = { mother: .17, worker: .175, girl: .135, sled: .14, grandpa: .175 };
function peopleProps(W, out) {
  let t = 0; const done = new WeakSet();
  const src = m => (m?.map?.image?.src || m?.map?.source?.data?.src || '');
  W.tick.push(dt => {
    if ((t += dt || .016) > 45) return;
    W.scene.traverse(o => {
      if (!o.isMesh || done.has(o)) return; const s = src(o.material);
      if (o.name === 'r7d-bench') { o.visible = false; out.cut.includes('bench pictures') || out.cut.push('bench pictures'); return; }
      if (o.name === 'r7c-bench' && o.parent) { o.visible = true; const ws = new THREE.Vector3(); o.parent.getWorldScale(ws); o.scale.setScalar(.1 / ws.x); done.add(o); return; }   // the model's own metres
      if (/props2\/sled-(side|angled)/.test(s)) { o.visible = false; out.cut.includes('sled cut-outs') || out.cut.push('sled cut-outs'); return; }
      const k = /img\/v02\/(mother|worker|girl|sled|grandpa)\.webp/.exec(s);
      if (k && o.geometry?.type === 'PlaneGeometry' && o.name !== 'r8c-crowd' && (W.folk?.includes(o) || o === W.grandpa)) {
        o.geometry.computeBoundingBox(); const h = o.geometry.boundingBox.max.y - o.geometry.boundingBox.min.y;
        o.scale.setScalar(TRUE_H[k[1]] / h); o.position.y = meshH(o.position.x, o.position.z) + (Math.hypot(o.position.x, o.position.z) < 8 ? .02 : 0); done.add(o);
        (out.folk ||= []).push([k[1], +(TRUE_H[k[1]] * 10).toFixed(2)]);
      }
    });
  });
}

// ---- the trees near her. Merged gate (2026-11-30, blind A/B lost on the 3D spruce: "a grey melted blob, far too big"): the forest's
// own spruce pictures stay, every trunk stands on the drawn ground (they stood on the formula H: on the slopes some hung in the air),
// and the trees near her or the camera turn to face the camera (one picture, as the people do), so walking round one never shows the
// two crossed cards edge-on (Jonatan, "tree is 2d"). The decorated square tree stays as it was (it won the A/B clearly). A tree between
// the camera and her is not drawn; every tree still blocks her walking (places.js addSolids).
function nearTrees(W, out) {
  const NMAX = 24, R = 7, list = [], M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const byMat = new Map(), sink = .06, ZERO0 = new THREE.Matrix4().makeScale(0, 0, 0);
  const inHouse = (x, z) => (W.ringHouses || []).some(h => { const dx = x - (h.x - Math.sin(h.ry) * h.d / 2), dz = z - (h.z - Math.cos(h.ry) * h.d / 2), c = Math.cos(h.ry), s = Math.sin(h.ry); return Math.abs(dx * c - dz * s) < h.w / 2 + .05 && Math.abs(dx * s + dz * c) < h.d / 2 + .05; });
  W.scene.traverse(o => { if (!o.isInstancedMesh || !o.geometry.attributes.tv || o === W.r7Birches) return;
    const keep = o.name === 'r7c-square-tree', tv = o.geometry.attributes.tv, tf = o.geometry.attributes.tf;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.decompose(P, Q, S); if (S.y < 1e-4) continue;
      const wp = P.clone().applyMatrix4(o.matrixWorld), gy = meshH(wp.x, wp.z) - sink;                       // the trunk on the drawn ground
      if (inHouse(wp.x, wp.z)) { o.setMatrixAt(i, ZERO0); continue; }                                     // a yard tree inside a house that fills a gap: gone
      P.y += gy - wp.y; M.compose(P, Q, S); o.setMatrixAt(i, M);
      if (keep) continue;
      list.push({ o, i, x: wp.x, z: wp.z, y: gy, h: 2.1 * S.y, w: 1.575 * S.x, sx: S.x, sy: S.y, tv: tv.getX(i), tf: tf ? tf.getX(i) : 1, m0: M.clone(), on: false }); }
    o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.();
    if (!keep && !byMat.has(o.material)) byMat.set(o.material, null); });
  out.trees = list.length; if (!list.length) return;
  const grid = new Map(), C = 8, key = (a, b) => a * 8192 + b;
  for (const t of list) { const k = key(Math.floor(t.x / C), Math.floor(t.z / C)); (grid.get(k) || grid.set(k, []).get(k)).push(t); }
  // one camera-facing picture per material: the card's own width and height, its normal leaning up as the cards' do (lit like them)
  for (const mat of byMat.keys()) {
    const g = new THREE.PlaneGeometry(1.575, 2.1).translate(0, 1.0, 0), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, .87, .5);
    g.setAttribute('tv', new THREE.InstancedBufferAttribute(new Float32Array(NMAX), 1)); g.setAttribute('tf', new THREE.InstancedBufferAttribute(new Float32Array(NMAX), 1));
    const im = new THREE.InstancedMesh(g, mat, NMAX); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.name = 'walk-near-tree'; im.userData.dyn = true;
    W.scene.add(im); byMat.set(mat, { im, n: 0 });
  }
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0); let cur = [], t0 = 1;
  const pick = () => {
    const c = W.camera.position, her = W.walkerP || c, best = [];
    for (const p of [c, her]) { const cx = Math.floor(p.x / C), cz = Math.floor(p.z / C);
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (const t of grid.get(key(a, b)) || []) { if (t.i >= t.o.count) continue;   // thinned on a slow computer
        const d = Math.min(Math.hypot(t.x - c.x, t.z - c.z), Math.hypot(t.x - her.x, t.z - her.z)); if (d < R && !best.includes(t)) { t.d = d; best.push(t); } } }
    best.sort((a, b) => a.d - b.d); return best.slice(0, NMAX);
  };
  W.tick.push(dt => {
    if ((t0 += dt || .016) > .25) { t0 = 0;                                                       // which trees are near: four times a second
      const want = pick(), dirty = new Set();
      for (const t of cur) if (!want.includes(t)) { t.o.setMatrixAt(t.i, t.m0); dirty.add(t.o); t.on = false; }
      for (const t of want) if (!t.on) { t.o.setMatrixAt(t.i, ZERO); dirty.add(t.o); t.on = true; }
      for (const o of dirty) o.instanceMatrix.needsUpdate = true; cur = want; out.near = want.length; }
    // every frame: each near tree turned to the camera, or left out when it stands between the camera and her
    const c = W.camera.position, her = W.walkerP || c, sx = her.x - c.x, sz = her.z - c.z, sl = sx * sx + sz * sz || 1;
    for (const v of byMat.values()) v.n = 0;
    for (const t of cur) {
      const u = Math.max(0, Math.min(1, ((t.x - c.x) * sx + (t.z - c.z) * sz) / sl)), ex = c.x + sx * u - t.x, ez = c.z + sz * u - t.z;
      if (Math.hypot(t.x - c.x, t.z - c.z) < t.w * .5 + .2 || (u < .92 && Math.hypot(ex, ez) < t.w * .4 + .06 && Math.hypot(t.x - her.x, t.z - her.z) > .3)) continue;
      const v = byMat.get(t.o.material); if (!v) continue; const k = v.n++;
      M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(Y, Math.atan2(c.x - t.x, c.z - t.z)), S.set(t.sx, t.sy, t.sx)); v.im.setMatrixAt(k, M);
      v.im.geometry.attributes.tv.setX(k, t.tv === 2 ? 1 : t.tv);   /* never the sparse spruce near her: up close its bare trunk read as a spike (merged gate try 2) */ v.im.geometry.attributes.tf.setX(k, t.tf);
    }
    for (const v of byMat.values()) { v.im.count = v.n; v.im.instanceMatrix.needsUpdate = true; v.im.geometry.attributes.tv.needsUpdate = v.im.geometry.attributes.tf.needsUpdate = true; }
  });
}
