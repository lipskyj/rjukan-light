// Round 6A (2026-11-29): the light and the world, look only (docs/design-audit_2026-11-29.md findings 1, 36, 17, 2, 3, 20, 6, 13, 14).
// Called at the end of r7d.js applyLook4(). Nothing here changes where light lands, a spot's size in the light rule, a height, the sun's
// path, a mirror's position or turn, a collision box or any check: it changes how the light and the world are DRAWN.
// VITE_R8_OFF=1,2,...,9 (build time) switches items off by the round's item number, for the paired A/B and fps runs:
// 1 the big mirrors' pool and beams, 2 torch and hand-mirror light, 3 daylight in the shade, 4 the north wall, 5 the snow noise,
// 6 house sides and feet, 7 the top station's base and look-out, 8 the mirror ledge, 9 the aiming view and the town in it (fix round X).
import * as THREE from 'three';
import { H, normalAt } from '../world.js';
import { sidingWithWindow } from '../tex3d.js';
import { Cam } from '../cam.js';   // fix round X: the aiming view's framing (patched at run time in aimView(), never at load: cam.js imports world.js)
import * as R8B from './r8b.js';   // R8b: round 8 builder B (the valley from a child's views)
import * as R8A from './r8a.js';
import { applyLook6 } from './r9.js';   // new round, step 2: the beam and the pool from far (look only)   // R8a: round 8 builder A (the mirrors' light arriving in the square)

export const R8OFF = new Set(String(import.meta.env?.VITE_R8_OFF || '').split(',').filter(Boolean));
// VITE_R8_ON: items that are off by default can be turned on here (none now; item 6 won its blind pair on 2026-11-29)
const R8ON = new Set(String(import.meta.env?.VITE_R8_ON || '').split(',').filter(Boolean)), DEFAULT_OFF = new Set([]);
export const r8on = k => !R8OFF.has(String(k)) && (!DEFAULT_OFF.has(String(k)) || R8ON.has(String(k)));
const RMQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function applyLook5(world) {
  world.r8 = {};
  if (r8on(1)) pool(world);
  if (r8on(2)) world.r8.tools = parts => toolsLook(world, parts);
  if (r8on(3)) daylight(world);
  if (r8on(4)) wallSun(world);
  if (r8on(5)) snowNoise(world);
  if (r8on(6)) houseSides(world);
  if (r8on(7)) { topStation(world); slopeSeams(world); }
  // (9, the aiming view: round 6A's narrower camera pushed the mirror under the dock and was dropped. Fix round X: the camera moves
  // close behind the mirror instead, see aimView(); the town seen from above in townFromAbove().)
  if (r8on(9)) { aimView(world); townFromAbove(world); }
  applyLook6(world);
}

// ---- 9. fix round X (2026-11-29), finding 14: the aiming view. The view stood 42 units above the ledge with a 52-degree lens: the square
// (14 units across) was about 95 px wide at 1366 and the town hundreds of specks. Geometry decides it: with the mirror at the bottom of
// the screen and the square at the top, the square is largest when the camera stands close behind the mirror, on the line from the
// square through the mirror, with a long lens (qa/r6x/aimfit.mjs searched the orbit cameras that keep the mirror above the dock, between
// the card and the round map, all three mirrors clear of the card and the dock: tools/screen-check.mjs, and the square below the title). Now:
// 29 units behind and 24 above the mirror, a 30-degree lens: the
// square about 175 px wide (was 95), the mirrors twice their old size. The aiming card's own code (day.js takeAim) is not changed: its call
// (target 0,-5,-34, r 104, pitch 1.065) is recognised here and given this framing; world.r8.aimView holds it for the tools.
function aimView(world) {
  world.r8.aimView = { t: [0, 10, -36], r: 82, yaw: Math.PI, pitch: .775, fov: 30 };
  if (Cam.prototype.r8aim) return; Cam.prototype.r8aim = true;
  const orbit = Cam.prototype.orbit;
  Cam.prototype.orbit = function (target, r, yaw, pitch, opts = {}) {
    const A = this.w?.r8?.aimView;
    if (A && r === 104 && Math.abs(pitch - 1.065) < 1e-6 && target && Math.abs(target.z + 34) < 1e-6 && Math.abs(target.y + 5) < 1e-6) {
      target = new THREE.Vector3(...A.t); r = A.r; yaw = A.yaw; pitch = A.pitch; opts = { ...opts, fov: A.fov };
    }
    return orbit.call(this, target, r, yaw, pitch, opts);
  };
  // the aiming card's rods (the sun's ray in, the ray out, the normal: 0.12 to 0.2 wide, from the mirror) were sized for a camera 42
  // units away: from 14 units they were bars across the town. Their width now follows the camera's distance to the mirror end, so they
  // keep the width they had on the screen. Only rods that start or end at a big mirror and are that wide; nothing else changes.
  const sb = world.setBeam.bind(world), thin = new Map(), cp = world.camera.position;
  world.setBeam = (b, a, c, op = .35, w = 1) => { const out = sb(b, a, c, op, w);
    const M = w >= .1 && w <= .25 && world.mirrors?.find(M => M.pos.distanceToSquared(a) < .25 || M.pos.distanceToSquared(c) < .25);
    if (M) { thin.set(b, [M.pos, w]); fit(b); } else thin.delete(b); return out; };
  const fit = b => { const [p, w] = thin.get(b), k = Math.min(1, Math.max(.25, cp.distanceTo(p) / 42)); b.scale.x = b.scale.z = w * k; };
  world.tick.push(() => { for (const b of thin.keys()) if (b.visible) fit(b); });
}
// ---- 9b. the square as a place, seen from the ridge (finding 14). From above the square was an empty pale field among the specks:
// nothing said "this is where people are". Four street lamps now stand at its corners, between the square and
// the streets (the Poly Haven CC0 lamp the world already loads, instanced: two draw calls), each with a warm glow at its head (one
// draw call of points, sized in metres near and kept at least a few pixels far, so the ring of lamps reads from the ridge) and a warm
// pool of lamp light on the snow at its foot (one instanced draw). By day the lamps are dimmer, like the windows. The streets got
// wheel ruts and soft edges in world.js. Nothing here is in the light rule; the lamps have no collision (thin posts at the edges).
function townFromAbove(world) {
  const P = [[-7.8, -8.25], [7.8, -8.25], [-7.8, 8.25], [7.8, 8.25]], n = P.length;   // the four corners (eight cost 88k triangles: the lamp model is detailed)
  const g = new THREE.Group(); g.name = 'r8-square-lamps'; world.scene.add(g); world.r8.lamps = P;
  const HEAD = .565, pos = new Float32Array(n * 3); P.forEach(([x, z], i) => pos.set([x, H(x, z) + HEAD, z], i * 3));
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const U = { uCol: { value: new THREE.Color(0xffc477) }, uOp: { value: 1 }, uH: { value: 768 } };
  const pm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uH; varying float vK; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float px = .5 * uH / -mv.z; gl_PointSize = clamp(px, 16., 64.); vK = clamp(px / 16., .7, 1.); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uOp; varying float vK; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.2) + .6 * pow(max(0., 1. - r * 2.2), 2.); gl_FragColor = vec4(uCol * a * uOp * vK, 1.); }' });
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 5; g.add(pts);
  const poolM = new THREE.MeshBasicMaterial({ map: softTex([[0, .85], [.35, .5], [.7, .15], [1, 0]], 64), color: 0xffa95a, transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolM, n), M = new THREE.Matrix4();
  P.forEach(([x, z], i) => { pools.setMatrixAt(i, M.compose(new THREE.Vector3(x, H(x, z) + .035, z), new THREE.Quaternion(), new THREE.Vector3(2.1, 1, 2.1))); });
  pools.renderOrder = 4; g.add(pools);
  // the posts: instanced from the world's lamp model once it has loaded
  let tries = 0; world.tick.push(() => {
    if (tries > 900 || tries < 0) return; tries++;
    const L = world.lamp; let model = null; L?.traverse(o => { if (!model && /street_lamp/i.test(o.name) && o.isGroup !== false && o.children?.length) model = o; });
    if (!model) return; tries = -1; L.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(L.matrixWorld).invert(), rel = new THREE.Matrix4();
    model.traverse(o => { if (!o.isMesh) return; rel.multiplyMatrices(inv, o.matrixWorld);
      let mt = o.material; if (mt.transparent || /glass/i.test(mt.name)) { mt = mt.clone(); mt.emissive = new THREE.Color(0xffd79a); mt.emissiveIntensity = 1.2; }
      const im = new THREE.InstancedMesh(o.geometry, mt, n); P.forEach(([x, z], i) => im.setMatrixAt(i, M.makeTranslation(x, H(x, z) - .01, z).multiply(rel)));
      im.castShadow = false; im.receiveShadow = true; im.name = 'r8-square-lamp-posts'; g.add(im); });
  });
  // dimmer by day (as the windows), full at blue hour; the glow's size needs the drawing height
  const set = world.setSun.bind(world);
  world.setSun = (...a) => { const out = set(...a), k = sstep(.3, .85, world.day01 ?? 1); U.uOp.value = 1.25 - .35 * k; poolM.opacity = .6 * (1 - .3 * k); return out; };
  world.tick.push(() => { U.uH.value = world.renderer.domElement.height; });
  world.setSun(world.day ?? 335, world.hour ?? 14.5);
  R8B.townLook(world);   // R8b
}

// ---- 7. the top station of Krossobanen (finding 6): the owner's R41 pictures (front, side, back: a timber and stone station standing on
// a levelled stone platform cut into the rock) on four upright faces, the cable's last point inside the front's wheel opening, the
// platform's rock foot below the slope line. It replaces the round-5 picture on the brick plinth that hung off the slope. The cable,
// its end point and the collision stay. The look-out "look at the valley from above" moves from inside the station to beside it
// (world.r8.lookView, read by day.js's VIEWS through its R8 line), the town in front, the station at the edge of the view.
function topStation(world) {
  const b = world.gB; if (!b) return;
  const TL = new THREE.TextureLoader(), W = 3.6, TROLLEY = .56, D = 3.6, g = new THREE.Group(); g.name = 'r8-top-station';
  const face = (url, w, asp, pos, ry) => TL.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const h = w * t.image.height / t.image.width, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .14, alphaTest: .5, roughness: .9 }));
    m.position.copy(pos); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); });
  const Hf = W * 694 / 1024, base = b.y - TROLLEY * Hf, zf = b.z + .3;
  g.position.set(b.x, base, zf - D / 2);
  face('img/look/r8/topstation-front.webp', W, 0, new THREE.Vector3(0, 0, D / 2), 0);
  face('img/look/r8/topstation-back.webp', W, 0, new THREE.Vector3(0, 0, -D / 2), Math.PI);
  // (the side picture on the two side faces stood off the house as a dark card: dropped; the back face is seen from the slope above)
  world.scene.add(g);
  // Follow-up (2026-11-29): the platform's foot. The ground under the hut is already at the platform (its back is cut into the slope),
  // but the slope falls about 1.2 units per unit toward the valley, so under the front edge the picture's rock base ended 1.45 units
  // above the snow: from the ride and the arrival the station stood on the skyline, floating. Now a rock skirt runs from just behind
  // the picture's bottom edge (so the picture's own rocks overlap it) down the slope into the snow: its top edge follows the platform
  // exactly, its bottom is fitted to the ground H() 0.3 below the surface, its ends wrap back into the slope (no flat panel edge), and
  // its surface is broken by two scales of noise into ledges, laid with the slope's own sunlit rock photo (slope-sunlit.webp, as the wall round it) and snow on every
  // ledge facing up. Look only: the cable, its end point and the collision stay.
  const zF = zf - .03, gy = Math.min(H(b.x, zF), H(b.x - 1.6, zF), H(b.x + 1.6, zF));
  world.r8.footGap = +(base - gy).toFixed(2);
  {
    const NU = 36, NV = 14, half = W * .66, pos = [], uv = [], fv = [], idx = [], n2 = (x, y) => Math.sin(x * 1.7 + Math.sin(y * 1.3)) * Math.cos(y * 1.9 - x * .6);
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = i / NU * 2 - 1, v = j / NV, end = Math.pow(Math.abs(u), 6);
      const x = b.x + u * half * (1 - .12 * v);
      let z = zF - end * 1.1 + v * (1.6 - end * 1.1);                          // down the slope, the ends wrapped back into it
      const yTop = base + .22 - end * .35, yBot = H(x, z) - .3;
      let y = yTop + (yBot - yTop) * Math.pow(v, .85 * (1 - .65 * Math.pow(Math.abs(u), 3)));
      const k = Math.sin(Math.PI * Math.min(1, v * 1.25)) * (1 - end * .7);   // no bump at the top edge or the buried foot
      z += k * (.16 * n2(x * 2.1, y * 2.4) + .07 * n2(x * 5.3 + 3, y * 6.1));  // ledges and cracks
      y += k * .05 * n2(x * 3.7 + 1, z * 3.3);
      pos.push(x - b.x, y - base, z - zF); uv.push(x * .16, (y + z * .5) * .16); fv.push(v);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, c = a + NU + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('fv', new THREE.Float32BufferAttribute(fv, 1)); geo.setIndex(idx); geo.computeVertexNormals();
    // fix round X (finding 6, "the rock glows orange against the slope, reads pasted"): the skirt had its own material (the sunlit
    // photo, its own glow, its own light), so it never matched the slope it stands on. Now it IS the slope: it is drawn with the
    // terrain's own material (the same photos laid by world position, the same rock on steep faces, snow on ledges, the same light and
    // the north wall's grade), and carries the terrain's own vertex colours (sampled from the terrain grid under each point), so where
    // it meets the ground the two surfaces are the same picture and the join disappears.
    const T = world.terrain, tp = T?.geometry?.parameters, tc = T?.geometry?.attributes?.color;
    if (T && tp && tc) {
      const nx = tp.widthSegments, nz = tp.heightSegments, dx = tp.width / nx, dz = tp.height / nz, col = new Float32Array(pos.length), c4 = [0, 0, 0];
      const at = (i, j, k) => tc.getComponent(Math.min(nz, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i)), k);
      for (let v = 0; v < pos.length / 3; v++) {
        const x = pos[v * 3] + b.x, z = pos[v * 3 + 2] + zF, fx = (x + tp.width / 2) / dx, fz = (z - 10 + tp.height / 2) / dz, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j;
        for (let k = 0; k < 3; k++) col[v * 3 + k] = (at(i, j, k) * (1 - u) + at(i + 1, j, k) * u) * (1 - w) + (at(i, j + 1, k) * (1 - u) + at(i + 1, j + 1, k) * u) * w;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      // the terrain material draws front faces: the skirt's faces must look out of the slope (toward the valley, +z, and up)
      const nrm = geo.attributes.normal; let sz = 0; for (let v = 0; v < nrm.count; v++) sz += nrm.getZ(v) + .3 * nrm.getY(v);
      if (sz < 0) { const ix = geo.index.array; for (let t = 0; t < ix.length; t += 3) { const q = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = q; } geo.computeVertexNormals(); }
    }
    const m = T?.material || new THREE.MeshStandardMaterial({ color: 0xdfe3ea, roughness: .95 });
    const foot = world.r8.foot = new THREE.Mesh(geo, m); foot.position.set(b.x, base, zF); foot.receiveShadow = true; foot.name = 'r8-station-foot'; world.scene.add(foot);
  }  // the round-5 station (and its plinth) gives way; the open valley's camera code keeps reading world.r7dStation
  let n = 0; world.tick.push(() => { if (n > 600) return; n++; const o = world.r7dStation; if (o && o !== g) { o.visible = false; o.parent?.remove(o); world.r7dStation = g; n = 1e9; } });
  // the look-out: beside the station, a little downhill and east, looking at the town
  const P = new THREE.Vector3(b.x + 6.5, b.y + 3.2, b.z + 7), r = P.length();
  world.r8.lookView = [[0, 0, 0], r, Math.atan2(P.x, P.z), Math.asin(P.y / r)];
}

// ---- 7b. the seams on the slopes round the top station (follow-up, 2026-11-29). Found with the shader's own masks drawn as colours:
// the upper wall's rock layer (r7b) is weighted by a jitter fract(noise * 5.3), and fract() JUMPS from 1 back to 0 along the noise's
// contour lines, so the rock picture switched off along hard lines (on the slope under the station they ran nearly straight: the
// "rectangular seams"), the paler snow and rock under it showing on one side. The jitter is now a smooth wave of the same noise
// (same range, no jumps). The rock's thin patches (its weight down to 0.45, large pale "veils" on the wall) are less deep (0.68).
// Only how the masks blend changes: not the pictures, the heights, the forest line or the light.
function slopeSeams(world) {
  const m = world.terrain?.material; if (!m) return;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  const P = [
    // the root of the straight seams: the value noise's corner hash fract(sin(dot(p, k)) * 43758.5) amplifies the last bits of sin()
    // 43758 times, and the GPU compiler evaluates the same lattice corner a little differently from the two cells that share it
    // (dot(i + (1, 0), k) folded to dot(i, k) + 127.1): the noise jumped at every cell edge, i.e. along straight lines on the wall, the
    // ledge and the floor. An exact integer hash gives every corner one value (the noise keeps its scale and softness; its random
    // pattern is a new draw).
    ['float r7h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
     'float r7h(vec2 p){ uvec2 q = uvec2(ivec2(floor(p + .5)) + 65536); uint h = q.x * 0x27d4eb2du ^ (q.y + 0x9e3779b9u) * 0x165667b1u; h ^= h >> 15; h *= 0x2c1b3c6du; h ^= h >> 12; h *= 0x297a2d39u; h ^= h >> 15; return float(h >> 8) * (1. / 16777216.); }'],
    ['.25 * (fract(nA * 5.3) - .5)) * mix(.45, 1., smoothstep(.3, .7, nA))', '.125 * sin(nA * 33.3)) * mix(.68, 1., smoothstep(.3, .7, nA))'],
    ['3. * (fract(nA * 9.7) - .5)', '1.5 * sin(nA * 60.9)'],
  ];
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); const miss = [];
    for (const [a, b] of P) { if (sh.fragmentShader.includes(a)) sh.fragmentShader = sh.fragmentShader.replace(a, b); else miss.push(a.slice(0, 40)); }
    if (miss.length) console.warn('look r8: slope seam patch skipped', miss); };
  m.customProgramCacheKey = () => (key ? key() : '') + '-r8g'; m.needsUpdate = true;
}

// ---- 6. house sides and feet (finding 20). The square's houses are a painted front (lifted by a soft glow of its own picture, so it
// reads in the shade) on a box whose sides and back had no such lift: in the shade they went near black beside the front. They now get
// the same lift from their own planks picture, and follow the fronts through the day and the stage scene. Every square house also
// gets a snow skirt at its foot: a low drift a little wider than the house, from below the ground to just above it, so no corner shows
// a gap where the ground falls away (the ochre house by the cart floated). The houses, their boxes and their collision stay as they are.
function houseSides(world) {
  R8B.firstView(world);   // R8b
  const siding = sidingWithWindow(), done = new Set(), TL = new THREE.TextureLoader(); let t = 0, tries = 0;
  const skirtM = new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 1 });
  const skirtGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, -.5);
  // round the drift's top edge a little: the top face's outer vertices pulled in and down
  world.tick.push(dt => {
    if (tries > 30) return; t += dt; if (t < 1) return; t = 0; tries++;
    world.scene.traverse(o => {
      // follow-up (2026-11-29): the single picture houses (Ingrid's red house, the four FRONTS round the square, the café, the valley
      // station) are plain meshes, not instanced, so round A missed them: their plank sides stayed near black in the shade. They get the
      // same lift, in their own wall colour (the glow of a red wall is red), following the fronts through the day.
      if (o.isMesh && !o.isInstancedMesh && !done.has(o) && o.material?.map === siding && o.material.color) { done.add(o);
        const m = o.material; if (m.userData.r8side) return; m.userData.r8side = true;
        // Ingrid's own house (the red cottage picture on the square's box, which round 7's walls pass did not reach): its sides and
        // back get the owner's red-cottage side and back pictures (R15), as the other red cottages have, lit like its front
        const p = o.geometry.parameters; if (o.geometry.type === 'BoxGeometry' && p && Math.abs(p.width - 2.2) < .01 && Math.abs(p.height - 1.3) < .01 && Math.abs(p.depth - 1.2) < .01) {
          const wm = part => { const t = TL.load(`img/look/walls/redcottage_${part}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
            const q = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .3, roughness: .9 }); q.userData.glow = .3; world.frontMats.push(q); return q; };
          (world.frontMats ||= []); const sd = wm('side'); o.material = [sd, sd, m, m, m, wm('back')]; world.r8.homeSides = true; return; }
        m.emissive = new THREE.Color().copy(m.color).lerp(new THREE.Color(0xffffff), .25); m.emissiveMap = siding; m.emissiveIntensity = .34; m.userData.glow = .34; m.needsUpdate = true;
        (world.frontMats ||= []).includes(m) || world.frontMats.push(m); return; }
      if (!o.isInstancedMesh || done.has(o) || o.material?.map !== siding) return; done.add(o);
      const m = o.material; m.emissive = new THREE.Color(0xffffff); m.emissiveMap = siding; m.emissiveIntensity = .2; m.needsUpdate = true; m.userData.glow = .2;
      (world.frontMats ||= []).includes(m) || world.frontMats.push(m);
      if (o.geometry.type !== 'BoxGeometry') return;   // the gable ends share the material; the skirt goes with the boxes only
      const sk = new THREE.InstancedMesh(skirtGeo, skirtM, o.count), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.decompose(p, q, sc);
        let low = p.y; for (const [a, b] of [[-.55, .05], [.55, .05], [-.55, -1.05], [.55, -1.05]]) { const v = new THREE.Vector3(a * sc.x, 0, b * sc.z).applyQuaternion(q); low = Math.min(low, H(p.x + v.x, p.z + v.z)); }
        const off = new THREE.Vector3(0, 0, .04 * sc.z).applyQuaternion(q);
        M.compose(new THREE.Vector3(p.x + off.x, low - .08, p.z + off.z), q, new THREE.Vector3(sc.x * 1.06, p.y - low + .13, sc.z * 1.1)); sk.setMatrixAt(i, M); }
      sk.receiveShadow = true; sk.name = 'r8-skirts'; world.scene.add(sk);
    });
    if (world.setSun && world.day != null) world.setSun(world.day, world.hour);
  });
}

// ---- 3. noon in the shade is a bright cold winter day, not night (finding 17). The town lies in the ridge's shadow all winter, so
// most of what it shows is sky light: lift it by day (more and paler: a blue-grey, not navy), so house colours and snow relief read,
// and keep the windows lit but no longer the main light by day. Blue hour and the evening keep their own darker light, so the day's
// clock still shows in the picture (the lift follows the sun's height: about 1.6x at noon, almost nothing at dusk).
function daylight(world) {
  const set = world.setSun.bind(world), hc = new THREE.Color();
  world.setSun = (...a) => {
    // fix round X (finding 17, 9:00 and 14:50 still read as night): the lift starts with the sun at the horizon, not at a third of
    // the day (k was smoothstep(.3, .85) of the day: 0 at 9:00, 0.03 at 14:50). Now k is about .35 at 9:00, .5 at 14:50, 1 at noon,
    // .1 at 15:20 and 0 from 15:45 (blue hour and night unchanged). And the sky light itself (hemisphere and sky colours) follows a
    // twilight-weighted day e (0.4 at 9:00, 0.55 at 14:50): December in Rjukan is a dim day under a bright sky, not a night.
    const out = set(...a), d = world.day01 ?? 1, k = sstep(.05, .7, d), e = sstep(0, .7, d);
    world.hemi.intensity *= (.25 + .62 * e) / (.25 + .62 * d) * (1 + .62 * k);
    if (world.skyU && e > d) { world.skyU.top.value.offsetHSL(0, -.06 * (e - d), .22 * (e - d)); world.skyU.hor.value.offsetHSL(0, 0, .3 * (e - d)); world.scene.fog.color.copy(world.skyU.hor.value); }
    hc.setHSL(.6, .32, .7 + .08 * k); world.hemi.color.lerp(hc, .75 * k);
    world.hemi.groundColor.setHSL(.6, .18, .52 + .1 * k);
    for (const m of world.frontMats || []) { m.userData.glow ??= m.emissiveIntensity; if (m.emissiveIntensity > 0) m.emissiveIntensity = m.userData.glow * (1 - .45 * k); }
    if (world.townWindows?.material) { const wm = world.townWindows.material; wm.userData.r8op ??= wm.opacity; wm.opacity = wm.userData.r8op * (1 - .5 * k); }
    world.renderer.toneMappingExposure *= 1 + .06 * k;
    return out;
  };
  world.setSun(world.day ?? 335, world.hour ?? 14.5);
}

// ---- 4. the north wall and "the peaks are gold" (finding 2). The forest surface on the wall is so dark that the real sun on it hardly
// showed: the line between sun and shade on the wall read only where the texture changed from forest to rock (blob shapes, 'jigsaw').
// Now the direct sun on the forest and the rock of the north wall is lifted (it is the real shadow map's light, so the terminator
// follows the south ridge's own silhouette), warm, so the sunlit band reads as one crisp band over forest and rock alike.
function wallSun(world) {
  const m = world.terrain?.material; if (!m) return;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); const a = 'reflectedLight.directDiffuse = mix(dd, L * uGlowC, gk); }';
    if (sh.fragmentShader.includes(a)) sh.fragmentShader = sh.fragmentShader.replace(a, a + `
          { float nw = smoothstep(-22., -40., vWP.z) * smoothstep(6., 20., vWP.y); reflectedLight.directDiffuse *= 1. + nw * 1.8 * fw * (1. - rockW); }`);
    else console.warn('look r8: wall sun patch skipped');
    // fix round X (finding 2, "a black mass with a flat pink blotchy cap"): the sunlit band was the owner's alpenglow picture (pink)
    // under an orange glow, so it came out pink-beige and near white, and far away its picture was blurred 4x into smears. Now, on the
    // north wall only and on the direct sun only: (a) the light is gold (its brightness kept, its colour gold, 80%), a little lower so
    // the snow does not clip; (b) relief: gullies and ribs running down the face (two stretched noises), so the band has structure
    // where the picture is too far to show any; (c) the far blur is 2.2x, not 4x. The shaded part below gets a little more sky light,
    // blue-grey rather than navy, so the forest's texture reads. The terminator stays the real shadow map's.
    const b = "/* part of the wall's own relief stays under the picture; warmer, toward gold */ } }";
    if (R8B.onB(1) && R8B.onB(2)) { /* R8b: the sunlit wall is drawn by r8b.js sunSnow (this block would only be overwritten) */ }
    else if (sh.fragmentShader.includes(b)) sh.fragmentShader = sh.fragmentShader.replace(b, b + `
          { float nw = smoothstep(-22., -40., vWP.z) * smoothstep(7., 22., vWP.y), dg = smoothstep(16., 50., length(vViewPosition));
            /* near (the cable top, the ledge, the ride's end) the snow keeps its own photo look, only less pink; the gold band is the far view */
            if (nw > .001) { reflectedLight.directDiffuse *= mix(vec3(1.), vec3(1.04, 1., .88), nw * (1. - dg)); nw *= dg; }
            if (nw > .001) { vec3 dd = reflectedLight.directDiffuse; float L = dot(dd, vec3(.2126, .7152, .0722));
              vec2 gq = vec2(vWP.x * .13 + 2.2 * r7f(vWP.xy * .02 + 1.7), vWP.y * .05 + vWP.z * .02); float g1 = r7f(gq + 3.1), g2 = r7f(vec2(vWP.x * .5, vWP.y * .2) + 8.7);
              float rel = .74 + .4 * smoothstep(.3, .72, g1) + .24 * (g2 - .5);
              float ndl = clamp(dot(normal, directionalLights[0].direction), 0., 1.);   /* the slope's own relief to the sun */
              float sk = smoothstep(0., .04, L);   /* in the sun */
              /* the sun's own strength on this wall is small next to the (lifted) sky light: the band is drawn at a set gold brightness,
                 shaded by the relief and, softly, by what lies there (snow brighter than rock and forest) */
              /* the texture is the owner's sunlit slope photo, its light and shade only (two scales, as r7c lays it), not its pink */
              vec3 p1 = texture2D(sunMap, uw * .047 + .43).rgb, p2 = texture2D(sunMap, uw * .12).rgb;
              float T = dot(mix(p1, p2, .4 * (1. - smoothstep(30., 80., length(vViewPosition)))), vec3(.2126, .7152, .0722));
              float tex = smoothstep(.25, .85, T);
              reflectedLight.directDiffuse = mix(dd, vec3(1.36, .9, .42) * .52 * (.3 + 1.1 * tex) * rel * (.35 + 1. * ndl), nw * .92 * sk);
              vec3 id = reflectedLight.indirectDiffuse; float iL = dot(id, vec3(.2126, .7152, .0722));
              /* in the sun the sky light no longer shows the snow/forest/rock masks' blob outlines (their albedo): a mean albedo */
              vec3 idSun = id / max(material.diffuseColor, vec3(.03)) * vec3(.13, .15, .21);
              reflectedLight.indirectDiffuse = mix(id, mix(iL * vec3(.86, .93, 1.08) * 1.3, idSun, sk), nw * mix(.75, .9, sk)); } }`);
    else console.warn('look r8: wall gold patch skipped');
    const c = 'float sBl = 1. + 3. * smoothstep(35., 110., length(vViewPosition));';
    if (sh.fragmentShader.includes(c)) sh.fragmentShader = sh.fragmentShader.replace(c, 'float sBl = 1. + 1.2 * smoothstep(35., 110., length(vViewPosition));');
  };
  m.customProgramCacheKey = () => (key ? key() : '') + '-r8w2'; m.needsUpdate = true;
}

// ---- 5. the blue pixel noise on the snow (finding 3). Cause: the terrain's bump takes the screen-space slope (dFdx/dFdy) of the snow
// picture's brightness, so each 2x2 pixel block gets its own tilted normal; tilted toward the sky they turn blue, toward the sun white,
// and they crawl as the camera moves. The snow keeps its picture (the grain, the tracks) and its geometry (the drifts); only that
// per-pixel bump of the snow goes (rock keeps a gentle one). The near plaza grain (r7c) is colour only and stays.
function snowNoise(world) {
  const m = world.terrain?.material; if (!m) return;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); const a = 'float tH = mix(sH * .35 + crown * fw * .5,';
    if (sh.fragmentShader.includes(a)) sh.fragmentShader = sh.fragmentShader.replace(a, 'float tH = mix(crown * fw * .5,'); else console.warn('look r8: snow bump patch skipped'); };
  m.customProgramCacheKey = () => (key ? key() : '') + '-r8s'; m.needsUpdate = true;
  R8B.sunSnow(world);   // R8b
}

// ---- 2. the torch and the hand mirror (finding 36). The rule's spots (where, how big) are tools.js's; only the drawing changes:
// the torch is a soft warm cone of haze from her hand that widens to the spot, and the spot is real light (the rig's spot light, with
// its shadow) plus a faint warm glow; the hand mirror's two rays are a faint cool shimmer (they stay as a quiet guide while aiming) and
// its spot is real cool white light, smaller. With the big mirrors' pools on, they keep the rig; the tools then show their glow only.
function toolsLook(world, { rIn, rOut, spot, glow, patch }) {
  const R = rig(world);
  const cone = world.beam(0xffc27a); cone.geometry = new THREE.CylinderGeometry(1, .035, 1, 20, 1, true).translate(0, .5, 0);
  hazeBeam(cone, null, 'torch', 1, 0xffc98a, 1.3); cone.visible = false; cone.renderOrder = 6;
  // fix round X (finding 36, "the hand-mirror ray is a white streak"): the ray out of the hand mirror is now a soft warm beam like the
  // torch's: a cone from the glass (narrow) to the spot (its radius), sunlight-gold, brightest at the glass, fading along its length,
  // with a soft rise where it lands; its edges soft (the haze shader). The ray in (from the sun) stays a faint shimmer.
  hazeBeam(rIn, null, 'rin', .03, 0xffe6c2, .2); rIn.material.depthTest = true;   // the sunlight coming in: a faint warm shaft that fades away from the glass
  hazeBeam(rOut, new THREE.CylinderGeometry(1, .02, 1, 18, 1, true).translate(0, .5, 0), 'mray', 1, 0xffd49a, .85); rOut.material.depthTest = true; rOut.renderOrder = 6;
  spot.material.color.set(0xfff6ea); spot.material.opacity = .75; glow.material.color.set(0xffe9c4); glow.material.opacity = .3;
  patch.material.map = softTex([[0, 1], [.35, .75], [.7, .25], [1, 0]], 64); patch.material.color.set(0xffc684); patch.material.needsUpdate = true;
  return {
    patchK: .75,
    off() { R.tool = null; cone.visible = false; },
    ray(r) { if (r === rOut) { r.scale.x = r.scale.z = .05; return; } r.scale.x *= 3; r.scale.z *= 3; },
    torch(o, p, n, r, weak) { world.setBeam(cone, o, p, weak ? .35 : .55, r); if (n) R.tool = { kind: 'torch', o: o.clone(), p: p.clone(), n: n.clone(), r, weak: !!weak }; },
    mirror(o, p, n, r) { rOut.scale.x = rOut.scale.z = r * .85; R.tool = { kind: 'mirror', o: o.clone(), p: p.clone(), n: n.clone(), r: r * 1.3, weak: false }; },
  };
}

// ---- 1. the big mirrors' light on the snow. The rule (light.js) says a point is in a mirror's light within 1.5 units (15 m) of its hit,
// in plan. It was drawn by three spot lights at 5x the sun's strength plus a flat additive disc: a white hole with a hard edge, wider
// than the rule. Now ONE spot light from the lit mirrors carries a cookie (light.map) drawn from the rule's circles: each pool is the
// rule's circle in plan (its soft edge, about 3 m, straddles the rule's 1.5 line), pools that overlap add up gently (screen), and the
// strength is set so the lit snow stays below white (its grain, tracks and prints show). The spot casts a shadow map, so the people,
// benches, the tree and the cart throw long shadows inside the pool, away from the mirrors; there the blue sky light is all that is left.
// A pool that newly arrives blooms in over 1.2 s, rose to gold (instant with reduced motion). From far away (the ridge, the aiming view)
// a soft gold glow on the rule's circle keeps "lit here / not lit there" readable. The beams become soft cones of haze.
function pool(world) {
  const sc = world.scene;
  R8A.figShadows(world);   // R8a: cut-outs cast their whole outline toward the light in every shadow pass
  // the three old spot lights leave the scene (fewer lights for every material); the day code still sets .intensity on what stays
  for (const M of world.mirrors) { sc.remove(M.spot); sc.remove(M.spot.target); M.spot = { intensity: 0, angle: .03, position: M.spot.position, target: { position: new THREE.Vector3() } }; }
  const R = rig(world);
  // the far glow: the rule's circle, soft, gold; only from far (it fades out near, where the lit snow itself shows)
  const gt = softTex([[0, 1], [.72, .9], [.86, .4], [1, 0]]);
  for (const M of world.mirrors) { M.decal.material.map = gt; M.decal.material.color.set(0xffc277); M.decal.material.needsUpdate = true; M.decal.renderOrder = 3; }
  // the beams: soft cones of haze, strongest near the mirror and near the ground (out), only near the mirror (in)
  const coneGeo = new THREE.CylinderGeometry(1.4, .46, 1, 20, 1, true).translate(0, .5, 0), inGeo = new THREE.CylinderGeometry(.42, .42, 1, 16, 1, true).translate(0, .5, 0);
  for (const M of world.mirrors) { hazeBeam(M.beamOut, coneGeo, 'out', 1.4, 0xffd59a, 1.5); hazeBeam(M.beamIn, inGeo, 'in', .42); }
  const wb = world.beam.bind(world); world.beam = c => { const b = wb(c); hazeBeam(b, coneGeo, 'out', 1.4); return b; };   // the frost's spreading rays too
  // the bloom per mirror: 0 -> 1 over 1.2 s when its pool arrives
  const K = world.mirrors.map(() => ({ k: 0, on: false })); let pt = 0;
  // the light in the air over a pool: a low warm glow standing on it (sunlight scattered off the lit snow and the frost in the air),
  // faint near, clearer from far, so from across the square (40 to 80 m, where the pool itself is a thin line) it still reads as light
  const domeT = softTex([[0, .9], [.35, .55], [.7, .15], [1, 0]]);
  const domes = world.mirrors.map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: domeT, color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sp.center.set(.5, .22); sp.visible = false; sp.renderOrder = 4; world.scene.add(sp); return sp; });
  const R_OUT = 1.68;            // the rule's edge (1.5) halfway through the soft edge
  const um = world.updateMirror.bind(world);   // the world re-aims the disc on every update: keep it round, at its own strength
  world.updateMirror = M => { const r = um(M); M.decal.scale.set(R_OUT, R_OUT, 1); M.decal.material.opacity = M.r8op || 0; return r; };
  R.pools = (dt) => {
    const pools = [];
    world.mirrors.forEach((M, i) => {
      const live = !!(M.on && M.hit && M.spot.intensity > 0 && shown(M.g)), q = K[i];
      if (live && !q.on) { q.on = true; q.k = RMQ.matches ? 1 : 0; }
      if (!live) { q.on = false; q.k = 0; M.r8op = 0; M.decal.material.opacity = 0; domes[i].visible = false; return; }
      if (q.k < 1) q.k = Math.min(1, q.k + dt / 1.2);
      pools.push({ o: M.pos, p: M.hit, r: R_OUT, k: q.k, id: i });
      // the far glow over the rule's circle: a round disc in plan, faint near, clear from far
      const n = normalAt(M.hit.x, M.hit.z), d = world.camera.position.distanceTo(M.hit), f = sstep(25, 90, d);
      M.decal.position.copy(M.hit).addScaledVector(n, .06); M.decal.quaternion.setFromUnitVectors(Z, n); M.decal.scale.set(R_OUT, R_OUT, 1);
      M.decal.material.opacity = M.r8op = (.07 + .42 * f) * ease(q.k);
      // follow-up: the standing glow only where the eye looks down on the pool (the ridge, the aiming view); from the square (a low,
      // grazing look) it stood against the forest behind as a column of light, so there it goes and the lit snow speaks for itself
      const el = (world.camera.position.y - M.hit.y) / Math.max(d, .01), fe = sstep(.2, .45, el);
      const dm = domes[i], fd = sstep(6, 45, d); dm.visible = fe > .01; dm.position.copy(M.hit); dm.scale.set(R_OUT * 2.3, R_OUT * (.25 + .35 * fd), 1); dm.material.opacity = (.04 + .26 * fd) * fe * ease(q.k) * (1 - .75 * (world.r9?.farK?.[i] || 0));   // step 2: the far pool (r9) takes over from far
    });
    // the people and the cart standing in a pool catch it: their pictures' own glow turns warm and brighter (their fronts lit)
    // R8a: every cut-out (Ingrid too, and the cart), every frame, eased in and out (round 8 A, src/look/r8a.js warm)
    R8A.warm(world, pools, dt); void pt;
    return pools;
  };
  world.r8.pool = R.S; world.r8.domes = domes;   // round 9 slice 2: sqbig.js (SQ only) sets the standing glows' strength for the road's low look
}

// The one extra light of this round: a spot light with a cookie (light.map) and a shadow map. It draws the big mirrors' pools when there
// are any (item 1), else the torch's or the hand mirror's spot (item 2), else it sleeps (no light, no shadow pass).
function rig(world) {
  if (world.r8.rig) return world.r8.rig;
  const sc = world.scene, low = world.low;
  const C = 256, cv = document.createElement('canvas'); cv.width = cv.height = C; const g2 = cv.getContext('2d');
  const cookie = new THREE.CanvasTexture(cv); cookie.colorSpace = THREE.NoColorSpace; cookie.generateMipmaps = false; cookie.minFilter = cookie.magFilter = THREE.LinearFilter;
  const S = new THREE.SpotLight(0xffd49a, 0, 0, .05, .1, 0); S.name = 'r8-light'; S.map = cookie; S.castShadow = true;
  S.shadow.mapSize.set(low ? 512 : 1024, low ? 512 : 1024); S.shadow.bias = -.0002; S.shadow.normalBias = .02;   /* R8a: was -.0006 (about 1 unit at the pool): the shadows began a step off the feet; the ground no longer casts here */
  S.shadow.radius = 1; /* R8a: was 3: the filter's 5 samples spread 3 texels dithered a thin figure's shadow to a faint dotted haze */ S.shadow.autoUpdate = false; S.shadow.needsUpdate = true;   // drawn once, so the map exists while it sleeps
  S.position.set(0, 200, 1); S.target.position.set(0, 0, 0); sc.add(S, S.target);
  R8A.noGroundCast(world, S);   // R8a: the terrain casts no shadow into this light (no acne: a small bias, shadows at the feet)
  const R = world.r8.rig = { S, pools: null, tool: null };
  const rose = new THREE.Color(0xff9058), gold = new THREE.Color(0xffb34a), tmp = new THREE.Color();
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3();
  const proj = v => { const u = v.clone().applyMatrix4(S.shadow.matrix); return [u.x * C, (1 - u.y) * C]; };
  let sig = '', st = 0;
  // the shadow map is drawn again only a few times a second (people walk slowly), every 0.3 s on the low tier: a full pass every frame
  // cost the low tier about a fifth of its frame rate on the lit square
  const every = low ? .3 : .1;
  world.tick.push((dt) => {
    const pools = R.pools ? R.pools(dt) : [], T = pools.length ? null : R.tool;
    if (S.intensity > 0 && (st += dt) >= every) { st = 0; S.shadow.needsUpdate = true; }
    const s = pools.length ? pools.map(p => `${p.id}:${p.p.x.toFixed(3)},${p.p.z.toFixed(3)},${p.k.toFixed(2)}`).join('|') : T ? `t${T.kind}${T.o.x.toFixed(3)},${T.o.y.toFixed(3)},${T.o.z.toFixed(3)},${T.p.x.toFixed(3)},${T.p.y.toFixed(3)},${T.p.z.toFixed(3)},${T.r.toFixed(3)},${T.weak}` : '';
    R8A.adapt(world, S, pools, dt);   // R8a: near a lit pool the eye adapts (exposure down, the pool's light up: real contrast)
    if (s === sig) return; sig = s;
    if (!pools.length && !T) { S.intensity = 0; S.userData.r8aI = 0; return; }
    S.shadow.needsUpdate = true;
    const list = pools.length ? pools : [{ o: T.o, p: T.p, r: T.r, k: 1 }];
    // the light sits at the sources' middle and looks at the spots' middle; its cone just holds every spot
    S.position.set(0, 0, 0); S.target.position.set(0, 0, 0);
    for (const p of list) { S.position.add(p.o); S.target.position.add(p.p); }
    S.position.divideScalar(list.length); S.target.position.divideScalar(list.length);
    const axis = Q.copy(S.target.position).sub(S.position), dist = axis.length(); axis.divideScalar(dist);
    let ang = 0;
    if (T) ang = Math.atan2(T.r, dist);
    else for (const p of list) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { P.set(p.p.x + a * p.r * HALO, p.p.y, p.p.z + b * p.r * HALO).sub(S.position).normalize(); ang = Math.max(ang, Math.acos(Math.min(1, P.dot(axis)))); }
    // a cut-off past the spot (decay stays 0: no falloff within it): nothing beyond the spot (a far slope past a ridge crest) catches it
    S.angle = Math.min(.9, ang * 1.25 + .002); S.distance = dist * 1.6; S.decay = 0; S.penumbra = .1; const cut = 1 / .72;
    S.shadow.camera.near = Math.max(.01, dist * .4, dist - 22);   /* R8a: was dist * .4 (the pools: 35 units for 89); a tighter range keeps the depth fine at the pool */
    S.shadow.camera.far = dist * 2.5;
    S.updateMatrixWorld(); S.target.updateMatrixWorld(); S.shadow.updateMatrices(S); S.shadow.camera.updateProjectionMatrix(); S.shadow.updateMatrices(S);
    // the cookie: each spot's circle on the ground, projected into the light's view (an ellipse), soft edged, screen-added
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'source-over'; g2.fillStyle = '#000'; g2.fillRect(0, 0, C, C); g2.globalCompositeOperation = 'screen';
    let kk = 0, sinE = 0;
    for (const p of list) {
      const h = p.p, c = proj(h); dir.copy(h).sub(p.o); sinE += Math.max(.15, -dir.normalize().y);
      if (T) { // a hand tool: a round soft spot across the light's own view (its true shape on the wall comes from the light itself)
        const rr = Math.tan(Math.atan2(T.r, dist)) / Math.tan(S.angle) * C / 2; g2.setTransform(rr, 0, 0, rr, c[0], c[1]);
      } else { dir.y = 0; dir.normalize(); side.crossVectors(UP, dir);
        const a = proj(P.copy(h).addScaledVector(dir, p.r)), b = proj(P.copy(h).addScaledVector(side, p.r)); g2.setTransform(a[0] - c[0], a[1] - c[1], b[0] - c[0], b[1] - c[1], c[0], c[1]); }
      if (!T) { // a faint warm glow on the snow just outside the pool (light scattered off the lit snow and the air): to 1.45x, low
        const hv = Math.round(255 * .16 * ease(p.k)), hg = g2.createRadialGradient(0, 0, 0, 0, 0, HALO), hc = x => `rgb(${Math.round(hv * x)},${Math.round(hv * x)},${Math.round(hv * x)})`;
        hg.addColorStop(0, hc(1)); hg.addColorStop(.6, hc(.9)); hg.addColorStop(.8, hc(.4)); hg.addColorStop(1, hc(0)); g2.fillStyle = hg; g2.beginPath(); g2.arc(0, 0, HALO, 0, Math.PI * 2); g2.fill(); }
      const e = ease(p.k), v = Math.round(255 * (T ? 1 : .7) * e), gr = g2.createRadialGradient(0, 0, 0, 0, 0, 1), col = x => `rgb(${Math.round(v * x)},${Math.round(v * x)},${Math.round(v * x)})`;
      if (T) { gr.addColorStop(0, col(1)); gr.addColorStop(.45, col(.85)); gr.addColorStop(.75, col(.4)); gr.addColorStop(1, col(0)); }
      else { gr.addColorStop(0, col(1)); gr.addColorStop(.786, col(.97)); gr.addColorStop(.88, col(.6)); gr.addColorStop(.95, col(.22)); gr.addColorStop(1, col(0)); }
      g2.fillStyle = gr; g2.beginPath(); g2.arc(0, 0, 1, 0, Math.PI * 2); g2.fill(); kk = Math.max(kk, e);
    }
    cookie.needsUpdate = true;
    sinE /= list.length;
    if (T) { // the torch: warm, about the pool's strength on the surface it faces; the hand mirror: cooler, white sunlight; washed out in the sun
      const nd = Math.max(.25, -dir.copy(T.p).sub(T.o).normalize().dot(T.n || UP));
      S.intensity = cut * (T.kind === 'torch' ? 4 : 2.2) / nd * (T.weak ? .12 : 1); S.userData.r8aI = 0; S.color.set(T.kind === 'torch' ? 0xffc27a : 0xfff2dc); return; }
    // strength: the lit snow about as bright as sunlit snow, never clipped; the colour blooms from rose to gold
    S.intensity = S.userData.r8aI = cut * 2.5 / sinE * (world.ad?.sun ?? 1); R8A.adapt(world, S, pools, 0);   // R8a: the adapted strength at once
    S.color.copy(tmp.copy(rose).lerp(gold, Math.min(1, kk * 1.4)));
  });
  return R;
}

// a beam of light in the air: a soft cone of haze, faint at its silhouette, fading by an along-the-beam profile; it fades out as the
// camera comes within a few units of it (a camera standing in a beam sees no wall of haze around itself)
const A0 = new THREE.Vector3(), A1 = new THREE.Vector3(), CP = new THREE.Vector3(), AX = new THREE.Vector3(), SEG = new THREE.Line3();
function hazeBeam(b, geo, kind, rad, col = 0xffdcaa, gain = .55) {
  if (geo) b.geometry = geo;
  const prof = kind === 'in' ? 'smoothstep(.75, 1., vY) * .7'
    : kind === 'ray' ? '(.4 + .6 * smoothstep(0., .3, vY)) * (1. - .55 * smoothstep(.55, 1., vY))'
    : kind === 'torch' ? '(.75 * exp(-vY * 2.) + .38 + .3 * smoothstep(.8, 1., vY))'
    : kind === 'rin' ? 'pow(vY, 2.2) * .9'
    : kind === 'mray' ? '(.7 * exp(-vY * 2.6) + .2 + .22 * smoothstep(.82, 1., vY)) * smoothstep(0., .04, vY)'
    : '(.85 * exp(-vY * 6.) + .55 * smoothstep(.72, 1., vY) + .3)';
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { op: { value: 0 }, col: { value: new THREE.Color(col) } },
    vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float op; uniform vec3 col; varying float vY; varying vec3 vN, vV;
      void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
        gl_FragColor = vec4(col * op * e * ${prof}, 1.); }` });
  m.opacity = b.material.opacity; b.material = m;
  const near = kind !== 'ray' && kind !== 'torch' && kind !== 'mray' && kind !== 'rin';
  b.onBeforeRender = (r, s2, cam) => { let k = 1;
    if (near) { A0.set(0, 0, 0).applyMatrix4(b.matrixWorld); A1.set(0, 1, 0).applyMatrix4(b.matrixWorld); SEG.set(A0, A1); SEG.closestPointToPoint(cam.position, true, CP); const rr = rad * b.scale.x; k = sstep(rr + .5, rr + 4, CP.distanceTo(cam.position));
      // follow-up: seen along its length (from the square, below the mirrors) a beam's layers of haze, three beams deep, stacked into a
      // white flare at the pool's far edge and a column of glow up the forest. It fades as the eye, beyond the pool, lines up with it
      // looking back toward the mirror (from the side, the ridge and the aiming view behind the mirrors it stays).
      AX.copy(A1).sub(A0).normalize(); CP.copy(A0).add(A1).multiplyScalar(.5).sub(cam.position).normalize();
      // step 2 (2026-11-30): only for a low eye (the square, the streets); from above (the hit view, the ridge) the beam stays
      const elv = (cam.position.y - A1.y) / Math.max(.01, cam.position.distanceTo(A1)); k *= 1 - .92 * sstep(.8, .95, -AX.dot(CP)) * (1 - sstep(.12, .3, elv)); }
    m.uniforms.op.value = m.opacity * gain * k; };
  return m;
}
function softTex(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), h = size / 2, r = g.createRadialGradient(h, h, 0, h, h, h);
  for (const [t, a] of stops) r.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = r; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const HALO = 1.45, Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const ease = k => k * k * (3 - 2 * k);
function shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
