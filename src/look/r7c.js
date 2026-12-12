// Round 7 look pass, slice 3 (2026-11-24): look only, towards the owner's photo targets. Called at the end of r7b.js applyLook2().
// Nothing here changes a height, the sun's path, a mirror's position or any light check (isLit is only READ, for the glint).
// VITE_R7C_OFF=1,2,...,9 (build time) switches the pieces off by the owner's item number, for the paired A/B and fps runs:
// 1 forest edge (no pale lumps), 2 mirror glints, 3 square (tree, bench, bare patches), 4 forest edge stand, 5 power station,
// 6 sunlit slope (R27), 7 cabin twin, 8 snow at walking height, 9 town rows.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { H, normalAt } from '../world.js';
import { sunlit, bounce } from '../open/light-core.js';   // step 1: the one light rule
import { spruceCardGeo, pickUVn, TRACK_PATHS } from './r7.js';
import { GLOW } from './r7b.js';
import { applyLook4 } from './r7d.js'; // round 5 slice 7: the screen-and-look pass

const OFF = new Set(String(import.meta.env?.VITE_R7C_OFF || '').split(',').filter(Boolean));
const TL = new THREE.TextureLoader();
const tex = (url, rep = true, aniso = 4) => { const t = TL.load(url); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
const canvasT = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function applyLook3(world) {
  if (!OFF.has('1') || !OFF.has('6')) terrain(world);
  if (!OFF.has('2')) glints(world);
  if (!OFF.has('3')) square(world);
  if (!OFF.has('4')) edgeStand(world);
  if (!OFF.has('5')) vemork(world);
  if (!OFF.has('7')) cabin(world);
  if (!OFF.has('8')) nearSnow(world);
  if (!OFF.has('9')) townRows(world);
  applyLook4(world);
}

// ---- 1 + 6. the terrain shader (chained after r7 and r7b) ----
// 1: the forest band reaches down the foot of the walls with a soft, noisy edge, and its clearings are filled: the pale snow lumps at the
//    foot and the snow blobs floating in the forest (vertex colours: a hard fbm threshold) read as pasted-on fog. The band's top and the
//    mirror ledge are the vertex band's own.
// 6: where the real sun reaches (the sun's direct light term, so in shadow nothing changes and the lit/shadow line is the shadow map's),
//    the upper wall's snow and rock take the owner's sunlit slope picture (R27) as their colour under that light.
function terrain(world) {
  const m = world.terrain?.material, U = world.terrainU; if (!m || !U) return;
  const P = [];
  if (!OFF.has('1')) P.push(['fw *= 1. - upW;', `{ float r7t = vWP.z < -30. ? 58. : 45., r7e = smoothstep(.997, .95, wn.y) * smoothstep(.8, 5.5, vWP.y + 4. * (nA - .5)) * (1. - smoothstep(r7t, r7t + 17., vWP.y)) * step(abs(vWP.x), 316.)
            * (1. - smoothstep(9.5, 7., abs(vWP.x)) * smoothstep(-88., -84., vWP.z) * smoothstep(-67., -71., vWP.z)); /* slopes only, not the floor, the mirror ledge or above the band */
            fw = max(fw, r7e * smoothstep(8., 26., length(vViewPosition)) * mix(.82, 1., nA)); }
          fw *= 1. - upW;`]);
  if (!OFF.has('6')) {
    U.sunMap = { value: tex('img/look/slope-sunlit.webp', true, 8) };
    P.push(['#include <common>', '#include <common>\nuniform sampler2D sunMap;'],
      ['reflectedLight.directDiffuse = mix(dd, L * uGlowC, gk); }', `reflectedLight.directDiffuse = mix(dd, L * uGlowC, gk); }
        { float sW = (1. - smoothstep(.15, .7, fw)) * smoothstep(10., 30., vWP.y + 9. * (nA - .5)) /* a ragged, soft lower edge (no waterline) */ * (1. - .75 * rockW * smoothstep(25., 70., length(vViewPosition))); /* far away the crags stay the wall's own rock (its structure reads from the town) */ vec2 sA = uw * .12, sB = uw * .047 + .43, sgA = dFdx(sA), sgB = dFdy(sA); float sBl = 1. + 3. * smoothstep(35., 110., length(vViewPosition)); sgA *= sBl; sgB *= sBl; /* far away: the picture's mean light and shade, not a ripple at grazing angles */
          if (sW > .002) { vec3 dd = reflectedLight.directDiffuse; float irr = dot(dd / max(material.diffuseColor, vec3(.03)), vec3(.2126, .7152, .0722));
            vec3 sT = mix(textureGrad(sunMap, sA, sgA, sgB).rgb, textureGrad(sunMap, sB, sgA * .392, sgB * .392).rgb, sw);
            reflectedLight.directDiffuse = mix(dd, irr * sT * vec3(1.16, 1.0, .86), sW * .72); /* part of the wall's own relief stays under the picture; warmer, toward gold */ } }`]);
  }
  const prev = m.onBeforeCompile, miss = [];
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, U);
    for (const [a, b] of P) { if (sh.fragmentShader.includes(a)) sh.fragmentShader = sh.fragmentShader.replace(a, b); else miss.push(a.slice(0, 50)); }
    if (miss.length) console.warn('look r7c: terrain patch skipped', miss);
  };
  m.customProgramCacheKey = () => 'terrain-r7c' + [...OFF].join(''); m.needsUpdate = true;
}

// ---- 2. the mirrors' glint: what a real mirror does in the sun. A small bright star with a soft glare on each mirror's face, about the
// same size on screen from anywhere (the mirrors keep their true size and place). It shows only when the ledge is in the sun (the world's
// own isLit, read every half second), the sun shines on the mirror's face, the viewer is in front of it, and the mirror is not frosted
// (the middle mirror's frost is the open day's state: not yet wiped clean). Brightest when the mirror sends the sun toward the viewer.
function glints(world) {
  const star = canvasT(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.08, 'rgba(255,250,235,.95)'); g.addColorStop(.2, 'rgba(255,236,200,.35)'); g.addColorStop(.5, 'rgba(255,220,170,.08)'); g.addColorStop(1, 'rgba(255,210,160,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    for (const [a, L, wd, al] of [[0, 62, 3, .9], [Math.PI / 2, 62, 3, .9], [Math.PI / 4, 34, 2, .45], [-Math.PI / 4, 34, 2, .45]]) { // four long rays, four short
      c.save(); c.translate(64, 64); c.rotate(a); const lg = c.createLinearGradient(-L, 0, L, 0); lg.addColorStop(0, 'rgba(255,240,210,0)'); lg.addColorStop(.5, `rgba(255,252,240,${al})`); lg.addColorStop(1, 'rgba(255,240,210,0)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(0, -wd, L, 0); c.quadraticCurveTo(0, wd, -L, 0); c.fill(); c.restore(); }
  });
  const P = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Vector3(), R = new THREE.Vector3(), S = new THREE.Vector3(), lit = [], seen = [];
  const G = (world.mirrors || []).map(M => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, color: 0xfff3dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.renderOrder = 6; s.visible = false; s.name = 'r7c-glint'; world.scene.add(s); return s; });
  world.r7cGlints = G; let tLit = -1;
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  world.tick.push((dt, t) => {
    const cam = world.camera, s = world.sunV; if (!s) return;
    const D = window.RJ?.open?.day, m = D?.S?.m, frost = !!m && !m.clean && !D.S.won && !m.motor;
    if (t - tLit > .5 || !S.equals(s)) { tLit = t; S.copy(s); world.mirrors.forEach((M, i) => { lit[i] = s.y > 0 && sunlit(M.pos, s, 2); }); }
    world.mirrors.forEach((M, i) => {
      const g = G[i]; if (!shown(M.g) || !lit[i] || (i === 1 && frost)) { g.visible = false; return; }
      M.glass.getWorldPosition(P); M.glass.getWorldDirection(N); C.copy(cam.position).sub(P); const dist = C.length(); C.divideScalar(dist);
      const sn = s.dot(N), cn = C.dot(N); if (sn <= .02 || cn <= .02) { g.visible = false; return; }
      R.copy(bounce(s.clone().negate(), N));                                  // the sun's reflected ray (step 1: the rule's one formula)
      const k = THREE.MathUtils.smoothstep(sn, .02, .12) * THREE.MathUtils.smoothstep(cn, .02, .12) * (.4 + .6 * THREE.MathUtils.smoothstep(R.dot(C), .82, .995));
      const px = THREE.MathUtils.lerp(40, 64, THREE.MathUtils.smoothstep(dist, 20, 80)) * (.75 + .25 * k);  // glare width in px at 768 px height: the core is about a fifth
      g.scale.setScalar(dist * 2 * Math.tan(cam.fov * Math.PI / 360) * px / 768);
      g.position.copy(P).addScaledVector(N, .04).addScaledVector(C, .5);
      g.material.opacity = k; g.visible = k > .01;
    });
  });
}

// ---- 3. the square: a real tree with small warm lights instead of the gold cone; the painted wooden bench (Poly Haven, CC0) instead of
// the two dark code benches; the bare cobble patches of the plaza picture (dark flat polygons at walking height) under trodden snow.
// Nothing the game reads moves: the bench's collision box, positions and the square's group stay.
function square(world) {
  const g = world.bench?.parent; if (!g) return;
  // the tree: one tall R01 spruce card (the slope forest's picture), where the cone stood
  for (const o of g.children) if (o.isMesh && !o.isInstancedMesh && o.geometry?.attributes?.color && Math.abs(o.position.x + 6.3) < .01 && Math.abs(o.position.z + 3.6) < .01) {
    o.visible = false;
    const t = spruceStand(world, [[o.position.x, o.position.z, .62, 0, 1]], true); if (!t) break; t.name = 'r7c-square-tree'; world.scene.add(t);
    // small warm lights on the tree (one draw call), on a cone inside the picture's silhouette, a few on its front
    const n = 46, pos = new Float32Array(n * 3), s = .62, r0 = new THREE.Vector3(o.position.x, H(o.position.x, o.position.z), o.position.z);
    for (let i = 0; i < n; i++) { const h = .1 + .8 * (i / n) ** .85, a = i * 2.4 + (i % 3) * .3, rr = (1 - h) * .36 * s * 1.575 * (.75 + .25 * Math.sin(i * 7.1)); pos.set([r0.x + Math.cos(a) * rr, r0.y + h * 2.05 * s, r0.z + Math.sin(a) * rr], i * 3); }
    const dot = canvasT(32, 32, (c) => { const rg = c.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, 'rgba(255,240,200,1)'); rg.addColorStop(.25, 'rgba(255,200,120,.8)'); rg.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = rg; c.fillRect(0, 0, 32, 32); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, size: .11, color: 0xffd896, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    pts.name = 'r7c-tree-lights'; world.scene.add(pts); world.r7cTree = t; break;
  }
  // the benches: the library bench at about 2.8 m long, snow on its seat, in place of each code bench (their boxes are hidden, not removed)
  const benches = [world.bench, ...g.children.filter(o => o !== world.bench && o.isGroup && o.children.length === world.bench.children.length && Math.abs(o.position.x + 3.3) < .01)];
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  gl.load('models/lib/painted_wooden_bench.glb', ({ scene }) => {
    scene.traverse(o => { if (o.isMesh) { const mm = o.material.clone(); mm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUpN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUpN = normalize(mat3(modelMatrix) * normal).y * step(.35, position.y); /* snow on the seat and arms, not on the low shelf */');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUpN;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, 1.), smoothstep(.7, .92, vUpN) * .6); diffuseColor.rgb *= 1.9;'); };
      mm.customProgramCacheKey = () => 'r7c-bench'; o.material = mm; o.castShadow = o.receiveShadow = true; } });
    for (const b of benches) { for (const c of b.children) c.visible = false; const k = scene.clone(); k.scale.setScalar(.24 / b.scale.x); k.name = 'r7c-bench'; b.add(k); }
  });
  // the plaza picture's bare cobble patches: trodden snow over them (the plaza's own paths and light stay)
  world.scene.traverse(o => { const mt = o.material; if (o.isMesh && o.geometry?.type === 'CircleGeometry' && mt?.map && Math.abs(o.geometry.parameters.radius - 8.05) < .01) {
    mt.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(.333)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .925, .955), smoothstep(.8, .6, l) * .92); }'); };
    mt.customProgramCacheKey = () => 'r7c-plaza'; mt.needsUpdate = true; world.r7cPlaza = o; } });
}

// R01 spruce cards outside the slope forest's distance thinning: [x, z, scale, picture 0-2, flip]. Lit like the forest cards
// (normals toward the sun, the warm low sun above y 10). cast: shadows (the square tree only).
function spruceStand(world, list, cast) {
  const base = world.r7Spruce?.mat; if (!base?.map) return null;
  const mat = world.r7cSpruceMat ||= (() => { const mt = new THREE.MeshStandardMaterial({ map: base.map, alphaTest: .5, roughness: .95 }), pick = pickUVn(3);
    mt.onBeforeCompile = sh => { pick(sh); Object.assign(sh.uniforms, GLOW);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vR7Y;').replace('#include <project_vertex>', '#include <project_vertex>\nvR7Y = (modelMatrix * instanceMatrix * vec4(0., 1., 0., 1.)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR7Y; uniform float uGlowK; uniform vec3 uGlowC;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#if NUM_DIR_LIGHTS > 0\nnormal = normalize(normal + directionalLights[0].direction * .9);\n#endif')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          { float gk = uGlowK * smoothstep(10., 26., vR7Y); vec3 dd = reflectedLight.directDiffuse; float L = dot(dd, vec3(.2126, .7152, .0722)); reflectedLight.directDiffuse = mix(dd, L * uGlowC, gk); }`); };
    mt.customProgramCacheKey = () => 'r7c-spruce'; return mt; })();
  const n = list.length, geo = spruceCardGeo(), tv = new Float32Array(n), tf = new Float32Array(n), im = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach(([x, z, s, v, f], i) => { tv[i] = v; tf[i] = f; M.compose(new THREE.Vector3(x, H(x, z) - .08, z), q.setFromAxisAngle(Y, i * 2.39), new THREE.Vector3(s, s * (.92 + .16 * ((i * 7) % 5) / 4), s)); im.setMatrixAt(i, M); im.setColorAt(i, c.setHSL(.58, .08, .8 + .18 * ((i * 13) % 7) / 6)); });
  geo.setAttribute('tv', new THREE.InstancedBufferAttribute(tv, 1)); geo.setAttribute('tf', new THREE.InstancedBufferAttribute(tf, 1));
  im.receiveShadow = true; im.castShadow = !!cast; if (cast) im.customDepthMaterial = world.trees?.customDepthMaterial; im.computeBoundingSphere(); return im;
}

// ---- 4. the forest edge at the foot of the walls: R01 stands planted along the lowest slopes (y 2-11), denser than the slope forest,
// outside its distance thinning (the forest picture takes over above). Clear of the cable line, the penstocks, the power station lot
// and the walking lines up to the ledge and the ridge. No shadows (as the slope forest). R29 stand pictures not delivered yet.
function edgeStand(world) {
  const list = [], rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(29), N = world.low ? 520 : 800;
  for (let tries = 0; list.length < N && tries < N * 60; tries++) {
    const x = (rnd() - .5) * 360, north = rnd() < .62, z = north ? -24 - rnd() * 34 : 24 + rnd() * 34, y = H(x, z);
    if (y < 1.8 || y > 11 + 3 * rnd()) continue;
    const ny = normalAt(x, z).y; if (ny > .985 || ny < .55) continue;
    if (Math.abs(x - 40) < 4.5 && z < -18) continue;                     // the cable-car line and its valley station
    if (Math.abs(x + 130) < 8 && z < -8) continue;                       // the penstocks
    if (x > -152 && x < -116 && z < -2) continue;                         // the power station lot
    if ((north && Math.abs(x) < 5) || (!north && Math.abs(x + 42) < 5)) continue;   // the walking lines up to the ledge and the ridge
    const y01 = (y - 1.8) / 9; if (rnd() > .35 + .65 * Math.min(1, y01 * 2.2)) continue; // a soft lower edge: sparse first trees, then the stand
    const r = rnd(); list.push([x, z, .5 + rnd() * .5, r < .5 ? 0 : r < .85 ? 1 : 2, rnd() < .5 ? 1 : -1]);
  }
  const im = spruceStand(world, list, false); if (!im) return; im.name = 'r7c-edge-stand'; world.scene.add(im); world.r7cEdge = im;
}

// ---- 5. the power station (Vemork): the owner's R26 pictures on the same hall, tower and valve house (same footprint and place):
// the front with the tall lit arched windows to the town (+z), the back to the mountain, the gable end on the short sides and the tower;
// the lit windows glow from a mask of the picture's own warm windows. The penstocks wear the R28 riveted pipe (collar to collar, repeated).
function vemork(world) {
  const g = world.vemork; if (!g) return;
  const mk = (n, glowI = 1.2) => { const t = tex(`img/look/${n}.webp`, false, 8), e = tex(`img/look/${n}-glow.webp`, false, 4); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: glowI, roughness: .88, color: new THREE.Color().setScalar(1.3) }); }; // the picture is a dusk photo: lifted to sit with the lit scene
  const front = mk('vemork-front'), back = mk('vemork-back', 1), side = mk('vemork-side', 1);
  const [, hall, , tower] = g.children; const endM = hall?.material?.[0];
  if (Array.isArray(hall?.material)) { const a = hall.material.slice(); a[0] = a[1] = side; a[4] = front; a[5] = back; hall.material = a; }
  if (Array.isArray(tower?.material)) { const a = tower.material.slice(); a[0] = a[1] = a[4] = a[5] = side; tower.material = a; }
  world.scene.traverse(o => {
    if (o.isMesh && Array.isArray(o.material) && o.material[0] === endM && o.geometry?.type === 'BoxGeometry' && o !== hall && o !== tower) { const a = o.material.slice(); a[0] = a[1] = a[4] = a[5] = side; o.material = a; } // the valve house up the slope
    if (o.isMesh && o.geometry?.type === 'TubeGeometry' && Math.abs(o.geometry.parameters.radius - .46) < .01) {
      const L = o.geometry.parameters.path.getLength(), t = o.material.userData.r7c ||= (() => { const tt = tex('img/look/pipe.webp', true, 8); o.material.map = tt; o.material.color.set(0xd6d8dc); o.material.metalness = .35; o.material.roughness = .5; o.material.needsUpdate = true; return tt; })();
      t.repeat.set(L / 1.93, 3);
    }
  });
}

// ---- 7. the cable-car twin (look-only, slice 2): it took the sun inside the wall's shadow (it never received shadows) and the steep cable
// crossed its front (hanger too short). Both cabins now receive shadows; the twin hangs .3 lower on a longer hanger.
function cabin(world) {
  for (const c of [world.cabin, world.r7bTwin]) c?.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  const tw = world.r7bTwin; if (!tw || tw.children.length < 6) return;
  const [body, roof, skirt, hang, yoke] = tw.children, d = .3;
  for (const o of [body, roof, skirt, yoke]) o.position.y -= d;
  hang.scale.y = (.3 + d) / .3; hang.position.y = -.14 - d / 2;
}

// ---- 8. snow at walking height: crisp boot prints (a small decal each, instanced) along the square's trodden paths instead of the
// blurred canvas ovals, and a fine snow grain on the plaza near the camera (colour only, mipmapped: no sparkle, no bump).
// R33 near-snow pictures not delivered yet.
function nearSnow(world) {
  const print = canvasT(64, 128, (c, w, h) => {
    const shape = (cx, cy, rx, ry) => { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 6.29); };
    for (const [cy, rx, ry] of [[44, 21, 38], [104, 17, 20]]) { // sole and heel: a dark pressed floor, a bright rim toward the light
      const g = c.createRadialGradient(32, cy - ry * .25, 2, 32, cy, ry); g.addColorStop(0, 'rgba(40,58,96,.62)'); g.addColorStop(.75, 'rgba(52,70,110,.5)'); g.addColorStop(1, 'rgba(70,90,130,0)');
      c.fillStyle = g; shape(32, cy, rx, ry); c.fill(); c.strokeStyle = 'rgba(30,44,80,.55)'; c.lineWidth = 2; shape(32, cy, rx - 2, ry - 2); c.stroke();
      c.fillStyle = 'rgba(30,44,80,.25)'; for (let y = cy - ry + 8; y < cy + ry - 6; y += 7) c.fillRect(32 - rx * .6, y, rx * 1.2, 2); } // the tread
  });
  print.anisotropy = 8;
  const pts = []; for (const path of TRACK_PATHS) for (let i = 1; i < path.length; i++) { const [x0, z0] = path[i - 1], [x1, z1] = path[i], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, nn = Math.max(1, Math.round(L / .07));
    for (let k = 0; k < nn; k++) { const t = k / nn, side = (pts.length % 2 ? 1 : -1); pts.push([x0 + dx * t - dz / L * .016 * side, z0 + dz * t + dx / L * .016 * side, Math.atan2(dx, dz)]); } }
  const n = Math.min(pts.length, 4000), geo = new THREE.PlaneGeometry(.022, .045).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ map: print, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -5 });
  const im = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(33);
  let k = 0; for (let i = 0; i < pts.length && k < n; i++) { const [x, z, a] = pts[i]; if (Math.hypot(x, z) > 9.6 || rnd() < .12) continue; // not off the plaza; a few missing (snow drifted in)
    M.compose(new THREE.Vector3(x, .036, z), q.setFromAxisAngle(Y, a + Math.PI + (rnd() - .5) * .25), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(k++, M); }
  im.count = k; im.renderOrder = 2; im.receiveShadow = true; im.name = 'r7c-prints'; world.scene.add(im); world.r7cPrints = im;
  // fine grain on the plaza near the camera: the terrain's own clean snow picture (shared source), high frequency, faded out by 9 units
  const o = world.r7cPlaza || (() => { let f; world.scene.traverse(p => { if (p.isMesh && p.geometry?.type === 'CircleGeometry' && p.material?.map && Math.abs(p.geometry.parameters.radius - 8.05) < .01) f = p; }); return f; })();
  const sn = world.terrainU?.snowMap?.value; if (!o || !sn) return;
  const mt = o.material, prev = mt.onBeforeCompile;
  mt.onBeforeCompile = (sh, r) => { prev?.call(mt, sh, r); sh.uniforms.grainMap = { value: sn };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR7W;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR7W = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grainMap; varying vec3 vR7W;').replace('#include <map_fragment>', `#include <map_fragment>
      { float gd = length(vViewPosition); { float g1 = dot(texture2D(grainMap, vR7W.xz * 3.1).rgb, vec3(.333)), g2 = dot(texture2D(grainMap, vR7W.xz * 1.37 + .5).rgb, vec3(.333));
        diffuseColor.rgb *= 1. + (g1 * .6 + g2 * .4 - .62) * .32 * smoothstep(10., 3., gd); } }`); };
  mt.customProgramCacheKey = () => 'r7c-plaza-grain' + [...OFF].join(''); mt.needsUpdate = true;
}

// ---- 9. the town rows beyond the square: the owner's R15 house walls (red cottage, ochre residence, white cottage: the back picture on
// the long walls, the side picture's lower part on the gable ends) on the same boxes, a kind picked from each house's old colour,
// mirrored for every second house and lightly tinted, so neighbours never repeat in a line. The lit-window quads (the town's reward
// lights, alive()) become a soft glow over the picture's own windows. Footprints, heights, rotations and counts are untouched.
function townRows(world) {
  let bodies = null; world.scene.traverse(o => { if (!bodies && o.isInstancedMesh && Array.isArray(o.material) && o.material.length === 6 && o.count === world.houseAt?.length) bodies = o; });
  if (!bodies) return;
  const oldWall = bodies.material[0], atlas = tex('img/look/town-atlas.webp', false, 8), n = bodies.count, kind = new Float32Array(n), flip = new Float32Array(n), c = new THREE.Color();
  // old palette -> [kind, tint]: kinds 0 red cottage, 1 ochre residence, 2 white cottage
  const MAP = { '9b3324': [0, 0xffffff], 'c8a24a': [1, 0xffffff], 'e9e2d2': [2, 0xfffaf0], 'd8d0bd': [2, 0xefe3c8], '6f8193': [2, 0xb3c2d6], 'b4562f': [1, 0xf0a878], 'e6dccb': [2, 0xf6ecd8], '7d2a22': [0, 0xc4b0aa] };
  const WALL = [0x8e2a22, 0xc99a3e, 0xe6e6e2];
  for (let i = 0; i < n; i++) { bodies.getColorAt(i, c); const [k, tint] = MAP[c.getHexString()] || [2, 0xffffff]; kind[i] = k; flip[i] = (i * 5 + k) % 2 ? 1 : -1;
    const v = .93 + .07 * ((i * 11) % 5) / 4; bodies.setColorAt(i, c.setHex(tint).multiplyScalar(v)); }
  bodies.instanceColor.needsUpdate = true;
  const geo = bodies.geometry.clone(); geo.setAttribute('tk', new THREE.InstancedBufferAttribute(kind, 1)); geo.setAttribute('tf', new THREE.InstancedBufferAttribute(flip, 1)); bodies.geometry = geo;
  const wallMat = (col, key) => { const m = new THREE.MeshStandardMaterial({ map: atlas, roughness: .9 });
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tk; attribute float tf;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2((mix(1. - vMapUv.x, vMapUv.x, step(0., tf)) + ${col}.) * .5, (vMapUv.y + 2. - tk) / 3.);\n#endif`); };
    m.customProgramCacheKey = () => key; return m; };
  const longM = wallMat(0, 'r7c-row-long'), gableM = wallMat(1, 'r7c-row-gable');
  const a = bodies.material.slice(); a[0] = a[1] = gableM; a[4] = a[5] = longM; bodies.material = a;
  // the gable triangles: bare white planks from the atlas, in the house's own wall colour
  world.scene.traverse(o => { if (o.isInstancedMesh && o !== bodies && o.material === oldWall && o.instanceColor) {
    const t = atlas.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.12, .2); t.offset.set(.845, .05);
    o.material = new THREE.MeshStandardMaterial({ map: t, roughness: .9 });
    for (let i = 0; i < Math.min(o.count, n); i++) { bodies.getColorAt(i, c); o.setColorAt(i, c.multiply(new THREE.Color(WALL[kind[i]]))); } o.instanceColor.needsUpdate = true; } });
  // the reward window lights: a soft warm glow over the picture's windows (not flat orange cards)
  const w = world.townWindows; if (w) {
    const soft = canvasT(64, 64, (g2, W, Hh) => { const rg = g2.createRadialGradient(32, 32, 2, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.55, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = rg; g2.fillRect(0, 0, W, Hh); });
    w.material = new THREE.MeshBasicMaterial({ map: soft, color: 0xffb466, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false });
  }
}
