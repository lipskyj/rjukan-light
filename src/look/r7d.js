// Round 5, slice 7 (2026-11-24): look only, for the unfinished things the fresh-eyes review named (docs/learning-audit-round2,
// item 10). Called at the end of r7c.js applyLook3(). Nothing here changes a height, the cable, the sun's path, a mirror's position,
// pivot or turn, or any light check; the walk-collision boxes stay as they are.
// VITE_R7D_OFF=1,2,3 (build time) switches pieces off for the paired A/B and fps runs: 1 top cable station, 2 heliostats, 3 square benches.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { H } from '../world.js';
import { stoneTex, roofTex } from '../tex3d.js';
import { applyLook5 } from './r8.js'; // round 6A: the light and the world

const OFF = new Set(String(import.meta.env?.VITE_R7D_OFF || '').split(',').filter(Boolean));
const TL = new THREE.TextureLoader();
const tex = (url, rep = false, aniso = 4) => { const t = TL.load(url); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
const canvasT = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const loader = () => { const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder); return gl; };

export function applyLook4(world) {
  if (!OFF.has('1')) topStation(world);
  if (!OFF.has('2')) heliostats(world);
  if (!OFF.has('3')) benches(world);
  applyLook5(world);
}

// ---- 1. the top station of Krossobanen: a 1928 station house, upright and footed on the rock, the cable ending in its roofed opening.
// Built the way the valley station and the town's houses are: the owner's station picture as the front (it faces the valley, where the
// cable comes from), the R15 station walls on the sides and back, a snowy gable roof, and a stone plinth cut into the 45° slope. The
// picture's trolley (where its cabin hangs) sits exactly on the cable's last point, a little behind the picture: the cable ends inside.
function topStation(world) {
  const b = world.gB; if (!b) return;
  const at = (o, p, dy) => Math.abs(o.position.x - p.x) < .01 && Math.abs(o.position.z - p.z) < .01 && Math.abs(o.position.y - (p.y + dy)) < .01;
  for (const o of world.scene.children) if (o.isMesh && (at(o, b, -.4) || at(o, b, .4))) o.visible = false;   // the old box and its roof
  TL.load('img/look/props/station-top.webp', t => {   // the valley station's picture, its edges cleaned (no white rim)
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const W = 3.0, Hh = W * t.image.height / t.image.width, TROLLEY = .655, EAVE = .56, D = 1.5;   // the trolley: 65.5 % up the picture
    const g = new THREE.Group(), base = b.y - TROLLEY * Hh, zf = b.z + .3;
    g.position.set(b.x, base, zf); g.name = 'r7d-top-station';
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .16, alphaTest: .5, roughness: .85, side: THREE.DoubleSide }));
    face.position.y = Hh / 2; face.castShadow = face.receiveShadow = true;
    const side = new THREE.MeshStandardMaterial({ map: tex('img/look/walls/gondola_side.webp', false, 4), roughness: .9 }), back = new THREE.MeshStandardMaterial({ map: tex('img/look/walls/gondola_back.webp', false, 4), roughness: .9 });
    const hidden = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: .95 });
    const wallH = Hh * EAVE, body = new THREE.Mesh(new THREE.BoxGeometry(W * .94, wallH, D), [side, side, hidden, hidden, hidden, back]);
    body.position.set(0, wallH / 2, -D / 2 - .02); body.castShadow = body.receiveShadow = true;
    // the gable roof: ridge from front to back, snow on its slopes (the picture's roof is snowy), timber on the gable end at the back
    const rw = W * .99, rh = Hh * .3, sh = new THREE.Shape([new THREE.Vector2(-rw / 2, 0), new THREE.Vector2(rw / 2, 0), new THREE.Vector2(0, rh)]);
    const rg = new THREE.ExtrudeGeometry(sh, { depth: D + .14, bevelEnabled: false }); rg.translate(0, 0, -D - .1);
    const snow = canvasT(256, 256, (c, w, h) => { c.fillStyle = '#e9eef5'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${150 + Math.random() * 60},${165 + Math.random() * 55},${190 + Math.random() * 45},${.05 + Math.random() * .1})`; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 1 + Math.random() * 3); } });
    const roofM = new THREE.MeshStandardMaterial({ map: snow, roughness: .8 }), endM = new THREE.MeshStandardMaterial({ map: tex('img/look/walls/gondola_back.webp', false, 4), color: 0x8a8a8a, roughness: .9 });
    const roof = new THREE.Mesh(rg, [endM, roofM]); roof.position.y = wallH - .02; roof.castShadow = true;
    const eaves = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, .05, D + .2), new THREE.MeshStandardMaterial({ map: roofTex(), color: 0x6b5a4a, roughness: .9 })); eaves.position.set(0, wallH - .03, -D / 2 - .02);
    // the stone plinth: from the floor down into the slope (deepest at the downhill front)
    let low = Infinity; for (const [dx, dz] of [[-W / 2, .1], [W / 2, .1], [0, .1], [-W / 2, -D], [W / 2, -D]]) low = Math.min(low, H(b.x + dx, zf + dz));
    const ph = Math.max(.3, base - low + .35), st = stoneTex();
    const pg = new THREE.BoxGeometry(W * .98, ph, D + .22), uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * Math.max(1, ph * 1.2));   // the stone courses at their size (the shared texture repeats)
    const plinth = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: st, color: 0x8f8a84, roughness: .95 }));
    plinth.position.set(0, -ph / 2 + .01, -D / 2 + .06); plinth.castShadow = plinth.receiveShadow = true;
    // a step of snow along the plinth's top edge in front (no hard line where the picture meets the stone)
    const lip = new THREE.Mesh(new THREE.BoxGeometry(W * 1.0, .04, .24), roofM); lip.position.set(0, .0, .1);
    g.add(plinth, body, roof, eaves, lip, face); world.scene.add(g); world.r7dStation = g;
  });
}

// ---- 2. the three heliostats read as mirrors: the owner's R03 heliostat model (mast, slew ring, yoke, elevation frame with ribs and
// rails; plain metal, no textures) in place of the code post and frame bars, on the rock outcrops of r7b. The tall concrete pad with its
// dark retaining wall and its rail hid the post and most of the face from the ledge below: hidden. The game's own glass stays (its sky
// face, its glint, its maths); the middle mirror shows plain frost-grey while it is frosted (the open day's state, as r7c reads it).
function heliostats(world) {
  const Ms = world.mirrors || []; if (!Ms.length) return;
  const S = 1.24 / 3.91;                                         // the model's 3.91 m reflecting surface → the game's 1.24-unit glass
  for (const M of Ms) {
    M.g.traverse(o => {
      if (!o.isMesh) return; const gp = o.geometry.parameters || {}, t = o.geometry.type;
      if (o.parent === M.pivot) { if (o !== M.glass && !o.isSprite) o.visible = false; return; }     // the code frame bars, the hub, the grey back
      if (o.parent !== M.g && o.parent?.parent !== M.g) return;                                        // the rock outcrops (r7b) stay
      if (t === 'BoxGeometry' && Math.abs((gp.width || 0) - 2.2) < .01 && Math.abs((gp.height || 0) - 1) < .01) o.visible = false;    // the pad
      else if (t === 'BoxGeometry' && Math.abs((gp.width || 0) - 2.24) < .01) o.visible = false;      // its cap
      else if (o.parent !== M.g && t === 'BoxGeometry') o.visible = false;                            // the rail
      else if (t === 'CylinderGeometry' || (t === 'BoxGeometry' && o.parent === M.g && (gp.width || 1) < .4)) o.visible = false;   // foot, flange, post, gearbox, motor, arm, panel
    });
  }
  loader().load('models/look/heliostat-r03.glb', ({ scene }) => {
    // 29 parts per heliostat would cost about 90 draw calls for the three: the parts are merged per material into three moving pieces
    // (the base, the slew ring and yoke that turn left-right, the frame that tilts) = about 6 draw calls per heliostat
    const mats = {}; scene.updateMatrixWorld(true);
    const merge = (node, skip) => { const by = {}, inv = node.matrixWorld.clone().invert(); node.traverse(o => { if (!o.isMesh || skip(o)) return;
        const n = o.material.name; mats[n] ||= (() => { const m = o.material.clone(); m.side = THREE.FrontSide; if (m.metalness > .7) { m.metalness = .55; m.roughness = Math.max(m.roughness, .45); } return m; })();
        const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); (by[n] ||= []).push(g.index ? g.toNonIndexed() : g); });
      const grp = new THREE.Group(); for (const n in by) { const m = new THREE.Mesh(mergeGeometries(by[n]), mats[n]); m.castShadow = m.receiveShadow = true; grp.add(m); } return grp; };
    const AZ = scene.getObjectByName('Azimuth'), EL = scene.getObjectByName('Elevation'), under = (o, n) => { for (let x = o; x; x = x.parent) if (x === n) return true; return false; };
    const base = merge(scene, o => under(o, AZ)), azim = merge(AZ, o => under(o, EL)), elev = merge(EL, o => o.name === 'Reflecting_surface');
    Ms.forEach(M => {
      const root = new THREE.Group(), az = new THREE.Group(); root.add(base.clone()); az.position.copy(AZ.position); az.add(azim.clone()); root.add(az);
      const el = elev.clone(); el.scale.setScalar(S); M.pivot.add(el); M.glass.position.z = .321 * S + .004; /* the face sits on its frame, in front of the yoke (look only: the beam starts at M.pos) */
      root.scale.setScalar(S); root.position.y = M.pivot.position.y - 3.74 * S; M.g.add(root);
      M.r7dAz = az;
    });
    world.tick.push(() => { for (const M of Ms) if (M.r7dAz && M.g.visible) M.r7dAz.rotation.y = M.turn * Math.PI / 180; });   // the slew ring turns with the mirror
  }, undefined, e => console.warn('look r7d: heliostat model', e));
  // r7b's rock outcrop under each mirror was a 29 m boulder in front of it: from the ledge below it hid the post and the face.
  // A smaller rock, set under the foot (not in front of it), still carries the mast.
  let rt = 0; const rocks = () => { let n = 0; for (const M of Ms) for (const r of M.g.children) if (r.name === 'r7b-ledge-rock') { n++; if (!r.userData.r7d) { r.userData.r7d = true; r.scale.multiplyScalar(.55); r.position.multiplyScalar(.55); r.position.y -= .06; r.position.z -= .25; } }
    if (n < Ms.length && ++rt < 80) setTimeout(rocks, 500); };
  rocks();
  // the R03 face picture shows sky above and the post and dark ground below: the glass keeps only its sky half
  for (const M of Ms) { const uv = M.glass.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, .5 + uv.getY(i) * .45); uv.needsUpdate = true; }
  // frost on the middle mirror: plain frost-grey, no sky in it
  const frostT = canvasT(256, 256, (c, w, h) => { c.fillStyle = '#8a97a6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const a = Math.random() * .16; c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = .6 + Math.random(); c.beginPath(); const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 9, q = Math.random() * 6.3; c.moveTo(x, y); c.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); c.stroke(); }
    c.fillStyle = '#1d2228'; for (let i = 0; i <= 4; i++) c.fillRect(i * w / 4 - 2, 0, 4, h); for (let j = 0; j <= 3; j++) c.fillRect(0, j * h / 3 - 2, w, 4); });
  const M2 = Ms[1], gm = M2?.glass.material; if (!gm) return;
  let was = null, sky = null;
  world.tick.push(() => {
    const D = window.RJ?.open?.day, m = D?.S?.m, frost = !!m && !m.clean && !D.S.won && !m.motor;
    if (frost === was) return; was = frost; if (!sky) sky = { map: gm.map, em: gm.emissiveMap, mt: gm.metalness, ro: gm.roughness, ei: gm.emissiveIntensity, ev: gm.envMapIntensity };
    if (frost) Object.assign(gm, { map: frostT, emissiveMap: frostT, metalness: .1, roughness: .85, emissiveIntensity: .06, envMapIntensity: .3 });
    else Object.assign(gm, { map: sky.map, emissiveMap: sky.em, metalness: sky.mt, roughness: sky.ro, emissiveIntensity: sky.ei, envMapIntensity: sky.ev });
    gm.needsUpdate = true;
  });
}

// ---- 3. the square's benches: the owner's R36 park bench (weathered slats on black cast-iron legs, snow on it) in place of the
// library's painted pew, which read as an indoor hall bench. Pictures the way the props are done: front, back and three-quarter
// (mirrored for the other side), the one that fits where the camera stands, turned to the camera about the upright. Same place and
// size as the bench it replaces (measured from it); the collision boxes and the bench groups stay.
function benches(world) {
  const V = { front: ['img/look/props/bench-front.webp', 768 / 361], back: ['img/look/props/bench-back.webp', 768 / 354], angle: ['img/look/props/bench-angle.webp', 768 / 448] };
  const mats = Object.fromEntries(Object.entries(V).map(([k, [u, a]]) => { const t = tex(u, false, 8); const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .4, roughness: .9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .03 }); m.userData.asp = a; return [k, m]; }));
  const geo = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), list = [], q = new THREE.Quaternion(), f = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Vector3();
  let tries = 0;
  const find = () => {
    world.scene.traverse(o => { if (o.name !== 'r7c-bench' || o.userData.r7d) return; o.userData.r7d = true;
      const box = new THREE.Box3().setFromObject(o), sz = box.getSize(new THREE.Vector3()), h = sz.y * 1.02;
      o.visible = false; const m = new THREE.Mesh(geo, mats.front); m.castShadow = true; m.name = 'r7d-bench';
      box.getCenter(p); m.position.set(p.x, box.min.y, p.z); world.scene.add(m); o.parent.getWorldQuaternion(q); list.push({ m, h, fwd: new THREE.Vector3(0, 0, 1).applyQuaternion(q).setY(0).normalize() }); });
    if (!list.length && ++tries < 60) setTimeout(find, 600);
  };
  find();
  world.tick.push(() => { const cp = world.camera.position; for (const b of list) { c.set(cp.x - b.m.position.x, 0, cp.z - b.m.position.z); const L = c.length() || 1; c.divideScalar(L);
    const cos = c.dot(b.fwd), side = b.fwd.x * c.z - b.fwd.z * c.x, v = cos > .78 ? 'front' : cos < -.78 ? 'back' : 'angle', mt = mats[v]; if (b.m.material !== mt) b.m.material = mt;
    const flip = v === 'angle' && side < 0 ? -1 : 1; b.m.scale.set(b.h * mt.userData.asp * flip, b.h, 1); b.m.rotation.y = Math.atan2(c.x, c.z); } });
  void f;
}
