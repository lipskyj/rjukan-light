// Round 8, builder C: no bare code shapes the child can see. The owner's rule: every object the player sees gets a real look (a cut-out
// with no background, a textured crafted shape, or a GLB). src/world.js still builds its code shapes (it is another builder's file); this
// module hides the ones a child sees at run time and puts crafted, textured ones in their place (round 6B's way). Measured first
// (qa/r8c/seen.mjs: each object drawn in flat magenta, depth-tested, its pixels counted per view), most visible first:
//  - the Krossobanen cable (466 x 188 px at the top station, across the whole screen on the ride): a black unlit bar → a laid steel
//    rope (six strands, wires, grease, sun glints), the same sag (world.cableCurve), the same thickness; saddle sheaves on the pylons
//  - the cabin's hanger, yoke and wheel trolley (both cabins: the game's and the look-only twin): bare steel cylinders, a torus and a box
//    → a bent painted hanger arm, a bolted roof yoke, a trolley of two side plates with two grooved sheaves on the rope
//  - the three heliostats' faces (550 px wide from the ledge; flat floating quads): an aluminium frame with depth round the glass and
//    the 4 x 3 panel mullions, so each reads as a framed mirror; the glass, its sky picture and its maths are untouched
//  - the reflective road sign's post (9 x 58 px near the lamp): a galvanised post
//  - part 4 of the linear game (festival corner and prism): the snowman (three white balls) → packed snow balls with the snow photo,
//    coal lumps, a ridged carrot, crooked twig arms; the flag pole → painted pole with a gilt ball; the stage lamp → scuffed black
//    metal with a ribbed lens; the white box the rainbow lands on → a wall of cut snow blocks
// Nothing here changes where light lands, a mirror's turn or position, a collision, a check or a text. Every new mesh carries
// userData.r8c and ignores raycasts (picking, the aim, the walk's ground stay on the old objects).
// Called once: open mode from props.js makeProps, the linear game at the start of each part (parts.js). Idempotent.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noRay = () => {};
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// per-pixel painter: f(u, v) → [r, g, b] (0..255)
const pixTex = (w, h, f) => canvasTex(w, h, (c) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = f(x / w, y / h, x, y), i = (y * w + x) * 4; d.data[i] = r; d.data[i + 1] = g; d.data[i + 2] = b; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); });
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

// ---------------------------------------------------------------- the textures (all drawn here: no file, no licence)
const T = {};
function textures() {
  if (T.rope) return T;
  // a laid steel rope: six strands wound round it (diagonal bands in u = along, v = around), fine wires inside each strand, dark grease
  // in the valleys between strands. Tiles 1 x 1: one strand pitch along, the whole way round.
  T.rope = pixTex(64, 64, (u, v) => {
    const s = ((u * 1 + v * 6) % 1 + 1) % 1, band = Math.pow(Math.sin(Math.PI * s), .7), wire = .5 + .5 * Math.sin((u * -3 + v * 42) * Math.PI * 2);
    const k = .22 + .62 * band * (.8 + .2 * wire); return [k * 205 + 10, k * 207 + 10, k * 210 + 12];
  });
  // painted steel (the hanger, the yoke, the trolley's plates, the pylon arms): dark graphite paint, worn lighter at random, rust in specks
  T.paint = pixTex(128, 128, (u, v, x, y) => {
    const n = vnoise(u * 9, v * 9) * .6 + vnoise(u * 31, v * 31) * .4, wear = n > .72 ? (n - .72) * 2.4 : 0, rust = hash(x, y) > .993 ? 1 : 0;
    const k = 84 + n * 22 + wear * 60; return rust ? [126, 78, 46] : [k, k + 4, k + 10];
  });
  // galvanised steel (the sheaves, the road sign's post, the tripod): pale spangle, darker grime low down
  T.galv = pixTex(128, 128, (u, v, x, y) => { const sp = vnoise(u * 14, v * 14), cell = vnoise(u * 40 + 3, v * 40) > .55 ? 8 : -6, k = 150 + sp * 50 + cell + (hash(x, y) - .5) * 10; return [k, k + 2, k + 6]; });
  // brushed aluminium (the mirrors' frames and mullions): long fine streaks along u
  T.alu = pixTex(256, 32, (u, v, x, y) => { const k = 168 + vnoise(u * 3, v * 60) * 40 + (hash(x * .02 | 0, y) - .5) * 26; return [k, k + 3, k + 9]; });
  // black stage-lamp metal: matt black, scuffs, and a band of cooling slots near the back
  T.black = pixTex(128, 128, (u, v, x, y) => { const sc = vnoise(u * 20, v * 3) > .78 ? 26 : 0, slot = v > .62 && v < .82 && (x % 16) < 5 ? -14 : 0, k = 30 + sc + slot + vnoise(u * 50, v * 50) * 8; return [k, k, k + 2]; });
  // a Fresnel lens: concentric ribs (white; the game sets the lens colour, the ribs show in it)
  T.lens = pixTex(128, 128, (u, v) => { const r = Math.hypot(u - .5, v - .5) * 2, rib = .5 + .5 * Math.cos(r * 9 * Math.PI * 2), k = r > 1 ? 120 : 150 + rib * 105 * (1 - r * .3); return [k, k, k]; });
  // carrot: orange with darker growth rings and a few root hairs
  T.carrot = pixTex(64, 64, (u, v, x, y) => { const ring = .5 + .5 * Math.sin(v * 70 + vnoise(u * 6, v * 6) * 4), k = .78 + .22 * ring - (hash(x, y) > .97 ? .3 : 0); return [232 * k, 112 * k, 30 * k]; });
  // coal: near-black with glints
  T.coal = pixTex(32, 32, (u, v, x, y) => { const k = 18 + vnoise(u * 8, v * 8) * 22 + (hash(x, y) > .9 ? 50 : 0); return [k, k, k + 3]; });
  // twig bark: brown, streaks along the twig
  T.bark = pixTex(32, 128, (u, v, x, y) => { const k = .55 + .45 * vnoise(u * 3, v * 40) - (hash(x, y) > .95 ? .25 : 0); return [92 * k, 66 * k, 46 * k]; });
  // white paint on wood (the flag pole): off-white, faint grain and a little grime low down (v = 0 at the bottom)
  T.pole = pixTex(32, 256, (u, v, x, y) => { const g = vnoise(u * 4, v * 90) * 14, dirt = Math.max(0, .2 - v) * 160, k = 236 - g - dirt; return [k, k - 2, k - 6]; });
  // gilt: the flag pole's ball
  T.gold = pixTex(32, 32, (u, v) => { const k = .75 + .25 * vnoise(u * 6, v * 6); return [222 * k, 176 * k, 70 * k]; });
  // snow photo (the ground's own picture), for the snowman and the snow wall
  const ld = new THREE.TextureLoader();
  T.snow = ld.load(asset('img/look/snow-clean.webp')); T.snow.colorSpace = THREE.SRGBColorSpace; T.snow.wrapS = T.snow.wrapT = THREE.RepeatWrapping;
  // snow blocks cut and stacked: the snow photo with block joints (shaded seams) and pale cut faces, drawn into a canvas once loaded
  T.blocks = canvasTex(512, 320, (c, w, h) => drawBlocks(c, w, h, null));
  ld.load(asset('img/look/snow-clean.webp'), t => { const c = T.blocks.image.getContext('2d'); drawBlocks(c, 512, 320, t.image); T.blocks.needsUpdate = true; });
  return T;
}
function drawBlocks(c, w, h, img) {
  if (img) { for (let y = 0; y < h; y += 256) for (let x = 0; x < w; x += 256) c.drawImage(img, x, y, 256, 256); } else { c.fillStyle = '#eef2f8'; c.fillRect(0, 0, w, h); }
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, 0, w, h);
  const rows = 4, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh; c.fillStyle = 'rgba(110,130,160,.45)'; c.fillRect(0, y - 2, w, 4); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(0, y + 2, w, 2);
    for (let x = (r % 2) * 64 - 64; x < w; x += 128) { const jx = x + (hash(r, x) - .5) * 18; c.fillStyle = 'rgba(110,130,160,.4)'; c.fillRect(jx - 2, y, 4, rh); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(jx + 2, y, 2, rh); }
  }
}
const std = (map, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ map, roughness: .6, metalness: 0 }, o));
const tag = (m, cast = true) => { m.userData.r8c = true; m.raycast = noRay; m.castShadow = cast; m.receiveShadow = true; return m; };

// a bevelled bar along z (an extruded rounded rectangle): w across, h high, L long
function bar(w, h, L, r = .004) {
  const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 2 }); g.translate(0, 0, -L / 2); return g;   // textured by the caller (T.paint / T.alu)
}
// a grooved rope sheave turning about x: radius r, width wd (a lathe profile: hub, web, rim with a V groove), galvanised map
function sheave(r, wd) {
  const h = wd / 2, P = [[r * .18, -h * .9], [r * .5, -h * .45], [r * .86, -h * .55], [r, -h], [r * .8, -h * .1], [r * .8, h * .1], [r, h], [r * .86, h * .55], [r * .5, h * .45], [r * .18, h * .9]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(P, 18); g.rotateZ(Math.PI / 2); return g;   // map: T.galv (see sheaveMat)
}

// merge a group's meshes by material into one mesh each (fewer draw calls: the cabins' 11 parts become 2, the saddles' 9 become 2)
function mergeGroup(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map();
  g.traverse(o => { if (!o.isMesh) return; let geo = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)); geo = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(geo); });
  for (const c of [...g.children]) g.remove(c);
  for (const [m, list] of by) g.add(tag(new THREE.Mesh(mergeGeometries(list), m), false));   // small parts: no shadow pass (draw calls)
  return g;
}

// ---------------------------------------------------------------- 1. the cable: a laid steel rope on the same curve
function cable(W) {
  const old = []; W.scene.traverse(o => { if (o.isMesh && o.geometry?.type === 'TubeGeometry' && o.material?.isMeshBasicMaterial && o.material.color.getHex() === 0x15181c) old.push(o); });
  if (!old.length || !W.cableCurve) return 0;
  const L = W.cableCurve.getLength(), r = old[0].geometry.parameters.radius || .03;
  const t = T.rope.clone(); t.repeat.set(L / (r * 7), 1); t.needsUpdate = true;   // one strand pitch = about 7 rope radii (a real lay length)
  const m = std(t, { color: 0x6c7077, metalness: .5, roughness: .5 });   // greased steel: dark, with glints where the sun catches the strands
  const rope = tag(new THREE.Mesh(new THREE.TubeGeometry(W.cableCurve, 240, r, 8), m)); rope.receiveShadow = false; rope.name = 'r8c-cable';   // map: T.rope (via m)
  for (const o of old) o.visible = false; W.scene.add(rope);
  // the pylons' cross arms (0.1 above the rope): painted steel, and a saddle on each: two hanger plates down from the arm and a grooved
  // sheave under the rope, so the rope rests on something
  const armM = std(T.paint, { metalness: .35, roughness: .55 }), shM = sheaveMat(), tan = W.cableCurve.getTangent(.5), ry = Math.atan2(tan.x, tan.z);
  const found = []; W.scene.traverse(o => { if (o.isMesh && !o.userData.r8c && o.geometry?.type === 'BoxGeometry' && Math.abs(o.geometry.parameters.width - .9) < 1e-3 && Math.abs(o.geometry.parameters.height - .06) < 1e-3) found.push(o); });
  const all = new THREE.Group(); all.name = 'r8c-saddles'; all.userData.r8c = true;
  for (const o of found) {
    o.material = armM; const sad = new THREE.Group(); sad.position.copy(o.position); sad.rotation.y = ry; all.add(sad);
    const s = tag(new THREE.Mesh(sheave(.045, .035), shM)); s.position.y = -.1 - r - .036; sad.add(s);   // its groove under the rope (the rope's centre is 0.1 below the arm)
    for (const x of [-.036, .036]) { const pl = tag(new THREE.Mesh(bar(.006, .2, .05), armM)); pl.position.set(x, -.03 - .1, 0); sad.add(pl); }   // map T.paint (armM)
  }
  if (found.length) W.scene.add(mergeGroup(all));
  return 1 + found.length;
}
let _shM = null; const sheaveMat = () => (_shM ||= std(T.galv, { color: 0xb8bec6, metalness: .7, roughness: .35 }));

// ---------------------------------------------------------------- 2. the cabin's hanger, yoke and trolley (the game's cabin and the twin)
function cabin(W, cab) {
  if (!cab || cab.userData.r8c) return 0; cab.userData.r8c = true;
  const kids = cab.children, hang = kids.find(o => o.geometry?.type === 'CylinderGeometry' && o.geometry.parameters.radiusTop === .025), yoke = kids.find(o => o.geometry?.type === 'TorusGeometry'),
    trolley = kids.find(o => o.isGroup && !o.userData.r8c), body = kids.find(o => o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width === .56);
  if (!hang || !trolley || !body) return 0;
  const roofY = body.position.y + body.geometry.parameters.height / 2, slope = trolley.rotation.x;
  for (const o of [hang, yoke, trolley]) if (o) o.visible = false;
  const paint = std(T.paint, { metalness: .4, roughness: .5 }), shM = sheaveMat(), g = new THREE.Group(); g.name = 'r8c-hanger'; g.userData.r8c = true;
  // the roof yoke: a bolted bar along the cabin's roof with two short straps down to its ends
  const yb = tag(new THREE.Mesh(bar(.05, .025, .62), paint)); yb.position.y = roofY + .016; g.add(yb);
  for (const z of [-.29, .29]) { const st = tag(new THREE.Mesh(bar(.045, .06, .02), paint)); st.position.set(0, roofY - .012, z); g.add(st); }
  // the hanger arm: a bent steel arm from the yoke up and round the rope to the trolley's pin (it clears the rope at one side)
  const top = -.045, pts = [[0, roofY + .02], [0, roofY + .02 + (top - roofY) * .3], [.055, roofY + (top - roofY) * .55], [.06, top - .045], [.03, top - .012], [0, top]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const arm = tag(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .014, 8), paint)); g.add(arm);   // map: T.paint
  const pin = tag(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .09, 12).rotateZ(Math.PI / 2), shM)); pin.position.y = top; g.add(pin);   // map: T.galv (sheaveMat)
  // the trolley, tilted with the rope: two side plates (a long six-sided plate) and two grooved sheaves riding on the rope
  const tr = new THREE.Group(); tr.rotation.x = slope; g.add(tr);
  // the plates stay below the sheaves' tops (the wheels show above them), with two round lightening holes
  const pl = new THREE.Shape(); pl.moveTo(-.23, .045); pl.lineTo(-.19, .085); pl.lineTo(.19, .085); pl.lineTo(.23, .045); pl.lineTo(.07, -.05); pl.lineTo(-.07, -.05); pl.lineTo(-.23, .045);
  for (const hx of [-.06, .06]) { const hp = new THREE.Path(); hp.absarc(hx, .03, .018, 0, Math.PI * 2, true); pl.holes.push(hp); }
  const plG = new THREE.ExtrudeGeometry(pl, { depth: .008, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 1 }); plG.rotateY(Math.PI / 2);   // map: T.paint
  for (const x of [-.032, .024]) { const p = tag(new THREE.Mesh(plG, paint)); p.position.x = x; tr.add(p); }
  for (const z of [-.16, .16]) { const s = tag(new THREE.Mesh(sheave(.05, .04), shM)); s.position.set(0, .072, z); tr.add(s);
    const ax = tag(new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .08, 8).rotateZ(Math.PI / 2), shM)); ax.position.set(0, .072, z); tr.add(ax); }   // axle, map T.galv
  cab.add(mergeGroup(g)); return 1;
}

// ---------------------------------------------------------------- 3. the heliostats: a framed mirror (aluminium frame with depth, mullions)
function mirrors(W) {
  let n = 0; const alu = std(T.alu, { color: 0xd6dbe2, metalness: .75, roughness: .32 });
  // one geometry per mirror: the frame (outer 1.34, inner 1.235: it laps the glass's edge) and the 4 x 3 panel mullions
  const fr = new THREE.Shape(); fr.moveTo(-.67, -.67); fr.lineTo(.67, -.67); fr.lineTo(.67, .67); fr.lineTo(-.67, .67); fr.lineTo(-.67, -.67);
  const hole = new THREE.Path(); hole.moveTo(-.6175, -.6175); hole.lineTo(-.6175, .6175); hole.lineTo(.6175, .6175); hole.lineTo(.6175, -.6175); hole.lineTo(-.6175, -.6175); fr.holes.push(hole);
  const frame = new THREE.ExtrudeGeometry(fr, { depth: .045, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 1, curveSegments: 1 }); frame.translate(0, 0, -.036);   // map: T.alu
  const parts = [frame.toNonIndexed()];
  for (const x of [-.31, 0, .31]) parts.push(new THREE.BoxGeometry(.014, 1.235, .01).translate(x, 0, .006).toNonIndexed());   // mullions, map: T.alu
  for (const y of [-.2067, .2067]) parts.push(new THREE.BoxGeometry(1.235, .014, .01).translate(0, y, .006).toNonIndexed());
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(k)) p.deleteAttribute(k);
  const geo = mergeGeometries(parts);
  for (const M of W.mirrors || []) { if (!M.glass || M.glass.userData.r8c) continue; M.glass.userData.r8c = true;
    const f = tag(new THREE.Mesh(geo, alu), false); f.name = 'r8c-mirror-frame'; M.glass.add(f); n++; }   // a 5 cm rim, no shadow pass of its own
  return n;
}

// ---------------------------------------------------------------- 4. the road sign's post (the reflective sign by the lamp)
function signPost(W) {
  const sp = W.sign?.children?.find(o => o.geometry?.type === 'CylinderGeometry'); if (!sp || sp.userData.r8c) return 0;
  sp.userData.r8c = true; const t = T.galv.clone(); t.repeat.set(1, 3); t.needsUpdate = true; sp.material = std(t, { color: 0xc9ced4, metalness: .6, roughness: .45 }); return 1;
}

// ---------------------------------------------------------------- 5. part 4's festival corner and the prism's snow wall (linear game)
function lumpy(r, sd) {   // a packed snow ball: a sphere with soft lumps, a little flat where it sits; the snow photo on it (map: T.snow)
  const g = new THREE.SphereGeometry(r, 40, 26), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + .045 * Math.sin(v.x * 7 + sd) * Math.sin(v.y * 6 - sd) + .03 * Math.sin(v.z * 11 + v.x * 5 + sd * 2) + .015 * Math.sin(v.y * 23 + v.z * 17);
    let y = v.y * k * r; if (y < -r * .78) y = -r * .78 + (y + r * .78) * .25; p.setXYZ(i, v.x * k * r, y, v.z * k * r); }
  g.computeVertexNormals(); return g;
}
function twig(len, sx, sd) {   // a crooked twig along +x (mirrored by sx), bark map
  const pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(new THREE.Vector3(sx * t * len, Math.sin(t * 3 + sd) * .012 + t * t * .03, Math.cos(t * 4 + sd) * .01)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .0055, 5);   // map: T.bark
}
function festival(W) {
  const sm = W.snowman; let n = 0;
  if (sm && !sm.userData.r8c) { sm.userData.r8c = true;
    for (const o of sm.children) o.visible = false;
    const snowT = T.snow.clone(); snowT.repeat.set(1.5, 1.5); snowT.needsUpdate = true;
    const snowM = std(snowT, { color: 0xf4f7fc, roughness: .95, bumpMap: snowT, bumpScale: 1.5 });
    [[.2, .2], [.14, .5], [.1, .72]].forEach(([r, y], i) => { const b = tag(new THREE.Mesh(lumpy(r * 1.02, i * 2.1 + 1), snowM)); b.position.y = y; b.rotation.y = i * 1.7; sm.add(b); });
    const coalM = std(T.coal, { roughness: .55, flatShading: true }), carrotM = std(T.carrot, { roughness: .7 }), barkM = std(T.bark, { roughness: .95 });
    for (const [x, y, z, s] of [[-.035, .75, .09, 1], [.035, .75, .09, 1], [0, .55, .138, 1.2], [0, .48, .142, 1.2], [0, .41, .135, 1.2]]) {
      const c = tag(new THREE.Mesh(new THREE.DodecahedronGeometry(.013 * s, 0), coalM)); c.position.set(x, y, z); c.rotation.set(rnd() * 3, rnd() * 3, 0); c.scale.set(1, .85 + rnd() * .3, .7); sm.add(c); }   // coal lumps, map: T.coal (coalM)
    const cg = new THREE.ConeGeometry(.017, .1, 9, 4).rotateX(Math.PI / 2), cp = cg.attributes.position;   // the carrot, ridged and a little bent (map: T.carrot)
    for (let i = 0; i < cp.count; i++) { const z = cp.getZ(i), a = Math.atan2(cp.getY(i), cp.getX(i)), k = 1 + .08 * Math.sin(z * 120) + .05 * Math.sin(a * 3); cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) * k - (z + .05) * (z + .05) * 1.2, z); }
    cg.computeVertexNormals(); const nose = tag(new THREE.Mesh(cg, carrotM)); nose.position.set(0, .72, .14); sm.add(nose);
    for (const sx of [-1, 1]) { const a = tag(new THREE.Mesh(twig(.32, sx, sx + 2), barkM)); a.position.set(sx * .11, .55, 0); a.rotation.z = sx * .45; sm.add(a);
      const f = tag(new THREE.Mesh(twig(.09, sx, sx * 3), barkM)); f.position.set(sx * .3, .64, 0); f.rotation.z = sx * 1.1; sm.add(f); }
    n++;
  }
  const fest = W.fest;
  if (fest && !fest.userData.r8c) { fest.userData.r8c = true;
    // the flag pole: painted wood with a gilt ball on top
    const pole = fest.children.find(o => o.geometry?.type === 'CylinderGeometry' && Math.abs(o.geometry.parameters.height - 1.15) < .01);
    if (pole) { pole.visible = false; const t = T.pole.clone(); t.needsUpdate = true;
      const np = tag(new THREE.Mesh(new THREE.CylinderGeometry(.016, .024, 1.18, 14), std(t, { roughness: .5 }))); np.position.set(pole.position.x, .59, pole.position.z); fest.add(np);   // map T.pole
      const ball = tag(new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 12), std(T.gold, { metalness: .85, roughness: .3 }))); ball.position.set(pole.position.x, 1.2, pole.position.z); fest.add(ball); n++; }   // map T.gold
    // the stage lamp: every black part gets scuffed black metal; the lens Fresnel ribs
    W.stageLamp?.traverse(o => { if (o.isMesh && o !== W.stageLens && o !== W.stageBeam && o.material && !o.material.map && o.material.isMeshStandardMaterial) { o.material.map = T.black; o.material.color.set(0xffffff); o.material.needsUpdate = true; } });
    if (W.stageLens) { W.stageLens.material.map = T.lens; W.stageLens.material.needsUpdate = true; n++; }
  }
  // the prism's snow wall (where its rainbow lands): a wall of cut snow blocks, its face flat where the colours fall, lumps behind and a
  // soft rounded top. Same mesh, same size and place (part 4 sets them), so the rainbow lies on it as before.
  const bk = W.bank;
  if (bk && !bk.userData.r8c && bk.geometry?.type === 'BoxGeometry') { bk.userData.r8c = true;
    const { width: w, height: h, depth: d } = bk.geometry.parameters, g = new THREE.BoxGeometry(w, h, d, 24, 16, 2), p = g.attributes.position;   // map: T.blocks (below)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), top = y > h / 2 - 1e-4, back = z < -d / 2 + 1e-4, edge = Math.abs(x) > w / 2 - 1e-4;
      const lump = .05 * Math.sin(x * 3.1) * Math.sin(y * 2.3) + .03 * Math.sin(x * 7.7 + y * 5.3);
      if (top) p.setY(i, y + .08 * Math.sin(x * 1.7 + .5) + .04 * Math.sin(x * 5.3) - (z > 0 ? .0 : .05));
      if (back) p.setZ(i, z - .06 - lump);
      if (edge) p.setX(i, x + Math.sign(x) * (.04 * Math.sin(y * 3.7) - .05 * Math.max(0, y / h)));
    }
    g.computeVertexNormals(); const t = T.blocks.clone(); t.repeat.set(w / 1.6, h / 1.0); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace;
    bk.geometry = g; bk.material = std(t, { color: 0xf6f8fc, roughness: .95 }); n++;
  }
  return n;
}

// ---------------------------------------------------------------- 6. the moon (linear part 1's evening, the open day's dusk): a plain
// cream disc → a full moon with its grey seas and a soft darker limb (drawn here; the disc, its place and its glow are the world's)
function moon(W) {
  const md = W.moonDisc; if (!md || md.userData.r8c || !md.material) return 0; md.userData.r8c = true;
  const seas = [[.38, .36, .16], [.55, .3, .12], [.62, .5, .14], [.44, .58, .1], [.3, .55, .08], [.68, .66, .07], [.5, .74, .06]];
  const t = pixTex(128, 128, (u, v) => { const x = u - .5, y = v - .5, r = Math.hypot(x, y) * 2; if (r > 1) return [235, 232, 220];
    let k = 1 - .2 * Math.pow(r, 3) - .08 * vnoise(u * 24, v * 24); for (const [sx, sy, sr] of seas) { const d = Math.hypot(u - sx, v - sy) / sr; if (d < 1) k -= .22 * (1 - d * d) * (.7 + .3 * vnoise(u * 13, v * 13)); }
    return [245 * k, 242 * k, 230 * k]; });
  // drawn after its own additive glow (which washed it to pure white) and outside the tone curve, so the seas show
  md.material.map = t; md.material.color.setScalar(1.12); md.material.transparent = true; md.material.toneMapped = false; md.renderOrder = 5; md.material.needsUpdate = true; return 1;
}

// ---------------------------------------------------------------- once per world
export function craft8(W) {
  if (!W || W.r8cDone) return W?.r8cDone; if (import.meta.env?.VITE_R8C_OFF) return (W.r8cDone = { off: true });   // build switch for the frame-rate A/B
  textures();
  const out = { cable: cable(W), cabins: cabin(W, W.cabin) + cabin(W, W.r7bTwin), mirrors: mirrors(W), sign: signPost(W), festival: festival(W), moon: moon(W) };
  W.r8cDone = out; return out;
}
