// Round 7 look pass, slice 2 (2026-11-24): look only, towards the owner's photo targets. Called at the end of r7.js applyLook().
// Nothing here changes a height, the sun's path, a mirror's position or any light check. The lit/shadow line stays the shadow
// map's own: the warm alpenglow only recolours the sun's direct light where it already falls (reflectedLight.directDiffuse).
// VITE_R7B_OFF=A,B,C,D,E (build time) switches pieces off, for the paired A/B and fps runs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { applyLook3 } from './r7c.js'; // round 7 slice 3

const OFF = new Set(String(import.meta.env?.VITE_R7B_OFF || '').split(',').filter(Boolean));
const TL = new THREE.TextureLoader();
const tex = (url, rep = true, aniso = 4) => { const t = TL.load(url); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };

// the low sun's warm light on snow, rock and trees (the targets: pink-orange where it hits, blue in the shade)
export const GLOW = { uGlowK: { value: 0 }, uGlowC: { value: new THREE.Color(1.3, 1., .8) } };   // round 8 (R8b): a pale gold, not pink-orange (the sunlit snow and the trees in it read as pink)
const GLOW_FRAG = `{ float gk = uGlowK * smoothstep(10., 26., vR7Y); vec3 dd = reflectedLight.directDiffuse; float L = dot(dd, vec3(.2126, .7152, .0722));
  reflectedLight.directDiffuse = mix(dd, L * uGlowC, gk); }`;

export function applyLook2(world) {
  if (!OFF.has('A')) { terrainA(world); spruceA(world); glowSun(world); }
  if (!OFF.has('B')) { ledgeB(world); }
  if (!OFF.has('C')) { skyC(world); plazaC(world); }
  if (!OFF.has('D')) { wallsD(world); }
  if (!OFF.has('E')) { cabinE(world); }
  applyLook3(world);
}

// ---- E. the cable-car cabin: the owner's red cabin (R12 side picture, its body) on both long sides of the box that rides the cable;
// a grey steel roof as in the picture. The cabin group, its size, its hanger and its ride are untouched.
function cabinE(world) {
  const cab = world.cabin; if (!cab) return;
  const t = tex('img/look/cabin-side.webp', false, 8), side = new THREE.MeshStandardMaterial({ map: t, roughness: .6 });
  for (const o of cab.children) {
    if (o.isMesh && Array.isArray(o.material) && o.material.length === 6) { const m = o.material.slice(); m[0] = m[1] = side; o.material = m; }
    else if (o.isMesh && o.geometry.type === 'CylinderGeometry' && o.material.color?.getHex() === 0xeeeeea) { o.material = o.material.clone(); o.material.color.set(0x9aa0a8); o.material.metalness = .4; o.material.roughness = .45; }
  }
  // At rest the game's cabin is parked inside the valley station (t = 0), so nobody ever saw it. Krossobanen runs two cabins: the
  // second one is a look-only copy that shuttles slowly along the cable while the game's cabin is parked, and hides during the ride.
  // It is not world.cabin: nothing in the game reads it.
  const twin = cab.clone(); twin.name = 'r7b-cabin-twin'; world.scene.add(twin); world.r7bTwin = twin;
  const P = new THREE.Vector3();
  world.tick.push((dt, t) => {
    const idle = !world.cabinT && !world.shadowFocus; twin.visible = idle; if (!idle) return;
    const u = .5 - .5 * Math.cos(t * 2 * Math.PI / 150), s = window.R7B_TWIN_S ?? .07 + .86 * u; /* R7B_TWIN_S: QA shots pin it */ // 150 s up and down, eased at both stations
    world.cableCurve.getPoint(s, P); twin.position.copy(P);
  });
}

// ---- D. the houses round the square: the owner's side and back pictures (R15, the wall below the eaves) on the boxes behind the
// picture fronts. Box face order: +x, -x (the gable sides), +y, -y, +z (hidden behind the front picture), -z (the back).
// Footprints, heights and positions are untouched: only the boxes' materials change. The houses load their fronts late, so poll.
const KIND = { 'v02/cafe.webp': 'cafe', 'v02/church.webp': 'church', 'v02/station.webp': 'gondola', 'v02/house-red.webp': 'redcottage', 'v02/house-white.webp': 'whitecottage', 'v02/house-ochre.webp': 'residence' };
function wallsD(world) {
  const mats = {}, wallMat = (kind, part) => mats[kind + part] ||= new THREE.MeshStandardMaterial({ map: tex(`img/look/walls/${kind}_${part}.webp`, false, 4), emissiveMap: null, roughness: .9 });
  // the gable triangles above the side walls: the same planks or stone, sampled from a bare corner of the side picture (no windows)
  const gable = k => mats[k + 'gable'] ||= (() => { const t = tex(`img/look/walls/${k}_side.webp`, true, 4); t.repeat.set(.14, .14); t.offset.set(.03, .78); return new THREE.MeshStandardMaterial({ map: t, color: 0x6a6e78, roughness: .9 }); })(); // the gable mesh takes more light than the walls (its normals): darkened to sit with them
  const kindOf = m => { const s = m?.map?.image?.src || m?.map?.source?.data?.src || ''; for (const k in KIND) if (s.includes(k)) return KIND[k]; return null; };
  // three groups, not six (sides, top+bottom+front, back): fewer draw calls
  const regroup = (box, m) => { const g = box.geometry.clone(); g.clearGroups(); g.addGroup(0, 12, 0); g.addGroup(12, 18, 1); g.addGroup(30, 6, 2); box.geometry = g; box.material = m; };
  const done = new Set(); let tries = 0;
  const scan = () => {
    const sc = world.scene.children;
    for (let i = 0; i < sc.length; i++) {
      const o = sc[i]; if (done.has(o)) continue;
      if (o.isGroup && o.children.length === 4 && o.children[3].isMesh && o.children[0].geometry?.type === 'BoxGeometry') { // buildFacades: [box, roof, gable ends, front]
        const k = kindOf(o.children[3].material); if (!k) continue; const box = o.children[0], old = box.material;
        regroup(box, [wallMat(k, 'side'), old, wallMat(k, 'back')]); o.children[2].material = gable(k); done.add(o);
      } else if (o.isInstancedMesh && o.geometry.type === 'PlaneGeometry' && sc[i + 1]?.isInstancedMesh && sc[i + 1].geometry.type === 'BoxGeometry') { // buildRing: faces, boxes, roofs, ends
        const k = kindOf(o.material); if (!k) continue; const box = sc[i + 1], old = box.material;
        regroup(box, [wallMat(k, 'side'), old, wallMat(k, 'back')]); done.add(o);
        const ends = sc[i + 3]; if (ends?.isInstancedMesh && ends.material === old) ends.material = gable(k);
        for (const b of [box, ends]) if (o.instanceColor && b?.instanceColor) { b.instanceColor.array.set(o.instanceColor.array); b.instanceColor.needsUpdate = true; } // the front's own tint (the picture carries the wall colour)
      }
    }
    if (done.size < 10 && ++tries < 60) setTimeout(scan, 500); else world.r7bWalls = done.size;
  };
  scan();
}

// ---- C. the square's plaza disc: its relief was a hard procedural canvas (pixel patterns at walking height); the owner's clean snow, gentle
function plazaC(world) {
  const t = tex('img/look/snow-clean.webp', true, 8); t.repeat.set(3.5, 3.5);
  world.scene.traverse(o => { const m = o.material; if (o.isMesh && o.geometry?.type === 'CircleGeometry' && m?.bumpMap && m.bumpScale === 2.5) { m.bumpMap = t; m.bumpScale = .6; m.needsUpdate = true; } });
}

// ---- C. the sky: the owner's clear winter sky (R18, an upper-hemisphere panorama, horizon at the bottom) by day; the dome's own
// sun glow, dusk colours, clouds and stars stay on top. The panorama is mirrored around the sun's bearing (no seam; its warm side to the sun).
function skyC(world) {
  const m = world.sky?.material; if (!m?.fragmentShader) return;
  const t = TL.load('img/look/sky.webp'); t.colorSpace = THREE.NoColorSpace; // the dome writes raw colours: keep the picture's own
  m.uniforms.skyMap = { value: t }; m.uniforms.uDay = { value: 1 };
  const a = 'void main(){ float y = max(vd.y, 0.); vec3 c = mix(hor, top, pow(y, .55));';
  if (!m.fragmentShader.includes(a)) return console.warn('look r7b: sky patch skipped');
  m.fragmentShader = m.fragmentShader.replace('uniform vec3 sunDir', 'uniform sampler2D skyMap; uniform float uDay; uniform vec3 sunDir').replace(a, `${a}
    { vec2 hd = normalize(vd.xz + 1e-5), hs = normalize(sunDir.xz + 1e-5); float u = acos(clamp(dot(hd, hs), -1., 1.)) / 3.14159;
      vec3 st = texture2D(skyMap, vec2(.02 + u * .96, clamp(asin(y) / 1.5708, .004, .996))).rgb; c = mix(c, st, uDay * smoothstep(-.02, .04, vd.y)); }`);
  m.needsUpdate = true;
  const setSun = world.setSun.bind(world);
  world.setSun = (...q) => { const out = setSun(...q); m.uniforms.uDay.value = THREE.MathUtils.smoothstep(world.day01 ?? 1, .35, .9) * .92; return out; };
  world.setSun(world.day ?? 335, world.hour ?? 14.5);
}

function glowSun(world) {
  const setSun = world.setSun.bind(world);
  world.setSun = (...a) => { const out = setSun(...a); const el = (world.sunA?.el ?? .2) * 180 / Math.PI;
    GLOW.uGlowK.value = .8 * (1 - THREE.MathUtils.smoothstep(el, 14, 28)) * THREE.MathUtils.smoothstep(el, -1, 2); return out; };
  world.setSun(world.day ?? 335, world.hour ?? 14.5);
}

// ---- A. the mountain: a dense snowy spruce forest surface (R17 forest) on the wooded band, dark rock with snow (R17 rock) on the
// steep upper wall, both at two scales chosen by a slow noise (no tiling, no stripes), on an "unrolled" slope coordinate
// (x across, height plus distance up the slope along), so the 45-degree walls are not stretched.
function terrainA(world) {
  const m = world.terrain?.material, U = world.terrainU; if (!m || !U) return;
  const forest = tex('img/look/slope-forest.webp', true, 8), rock = tex('img/look/slope-rock.webp', true, 8);
  U.rockMap.value = rock; // the shader's crags now read the owner's rock (its own snow ledges included)
  Object.assign(U, { forestMap: { value: forest } }, GLOW);
  const prev = m.onBeforeCompile, miss = [];
  const P = [
    ['uniform sampler2D snowMap, rockMap;', 'uniform sampler2D snowMap, rockMap, forestMap; uniform float uGlowK; uniform vec3 uGlowC;'],
    // the far forest: the photo surface instead of painted discs; near the camera the 3D spruce cards stand on the darker floor
    ['vec3 canopy = mix(diffuseColor.rgb * sn.rgb * .55, mix(vec3(.04, .07, .06), vec3(.62, .68, .76), capS * .45), crown);',
     `vec2 uw = vec2(vWP.x, (vWP.y + abs(vWP.z)) * .75), uA = uw * .034, uB = uw * .0145 + .37, gA = dFdx(uA), gB = dFdy(uA); float nA = r7n(uw * .021 + 3.1), sw = smoothstep(.38, .62, nA);
          float upW = smoothstep(vWP.z < -30. ? 47. : 64., vWP.z < -30. ? 57. : 76., vWP.y + 12. * (nA - .5) + 3. * (fract(nA * 9.7) - .5)); fw *= 1. - upW; /* one value-noise read for all of A (perf) */
          vec3 fT = vec3(.5); if (fw > .002) fT = mix(textureGrad(forestMap, uA, gA, gB).rgb, textureGrad(forestMap, uB, gA * .4265, gB * .4265).rgb, sw); /* reads only where the forest is (perf) */
          vec3 canopy = pow(fT, vec3(1.45)) * vec3(1.12, 1.16, 1.22);
          crown = 0.;`],
    // (the forest surface keeps its own fade-in from 14 units: under the near cards it reads as forest floor, not a flat dark sheet)
    // the rock keeps its own snow and grey (it was darkened for the old procedural rock)
    ['rk.rgb * vec3(.6, .64, .72), rockW);', 'rk.rgb * vec3(.92, .95, 1.), rockW);'],
    // above the forest: the rock wall with snow on its ledges (R17 rock), white snow where it lies flat
    ['diffuseColor.rgb *= mix(vec3(1.), vec3(.74, .87, 1.2)', `{ vec2 rA = uw * .05, rB = uw * .021 + .61, hA = dFdx(rA), hB = dFdy(rA);
            float rW = upW * smoothstep(.84, .66, wn.y + .25 * (fract(nA * 5.3) - .5)) * mix(.45, 1., smoothstep(.3, .7, nA)); ${OFF.has('B') ? '' : `
            /* B. the mirrors' ledge: a natural snowy rock shelf with a ragged edge (no pale clearing rectangle in the forest) */
            vec2 lq = vec2(vWP.x / 12.5, (vWP.z + 77.6) / 9.5); if (dot(lq, lq) < 2.5) { float le = length(lq) + .45 * (r7f(vWP.xz * .22 + 4.1) - .5) + .2 * (r7n(vWP.xz * .9) - .5);
            float lw = smoothstep(1.02, .78, le); rW = max(rW, lw * mix(.5, .92, smoothstep(.35, .65, r7n(vWP.xz * .35 + 2.2)))); }`}
            if (rW > .002) { vec3 rT = mix(textureGrad(rockMap, rA, hA, hB).rgb, textureGrad(rockMap, rB, hA * .42, hB * .42).rgb, sw); diffuseColor.rgb = mix(diffuseColor.rgb, rT * vec3(.95, .97, 1.02), rW); } }
          diffuseColor.rgb *= mix(vec3(1.), vec3(.74, .87, 1.2)`],
    ['rH = clamp((pow(dot(rk.rgb, vec3(.3333)), .4545) - .24) * 5., 0., 1.);', 'rH = clamp(.5 + (pow(dot(rk.rgb, vec3(.3333)), .4545) - .55) * 1.2, 0., 1.); /* the owner rock is far more contrasty than the old one */'],
    // the rock on the unrolled slope coordinate (no vertical stretch on the 45-degree wall), one read instead of two
    ['rk = (texture2D(rockMap, vWP.xy * .09) * wz + texture2D(rockMap, vWP.xz * .09) * wy) / (wz + wy);', 'rk = texture2D(rockMap, vec2(vWP.x, (vWP.y + abs(vWP.z)) * .75) * .07);'],
    ['rk = mix(rk, texture2D(rockMap, vWP.xy * .6), .3 * (1. - an.y));', 'rk = mix(rk, texture2D(rockMap, vec2(vWP.x, (vWP.y + abs(vWP.z)) * .75) * .19 + .5), .3 * (1. - an.y));'],
    // the relief from the contrasty photo textures speckled the mountain with blue pixels: gentle bump up there, full on the floor
    ['vec2 dH = vec2(dFdx(tH), dFdy(tH)) * uBump;', 'vec2 dH = vec2(dFdx(tH), dFdy(tH)) * uBump * mix(1., .12, smoothstep(12., 26., vWP.y)) * mix(1., .15, smoothstep(5., 22., length(vViewPosition))); /* and fading with distance: a per-pixel bump far away only sparkles */'],
    ['rH, rockW);','rH * .3, rockW); /* the owner rock is contrasty: its full relief speckled the snow */'],
    ['#include <aomap_fragment>', '#include <aomap_fragment>\nfloat vR7Y = vWP.y;\n' + GLOW_FRAG],
  ];
  if (!OFF.has('C')) { // C. the ground: the owner's clean snow (R16) everywhere, his trodden snow (tracks, footprints) on the floor's paths
    U.snowMap.value = tex('img/look/snow-clean.webp', true, 8); U.tracksMap = { value: tex('img/look/snow-tracks.webp', true, 8) };
    P.unshift(['uniform float uBump;', 'uniform float uBump; uniform sampler2D tracksMap;'],
      ['vec4 sn = texture2D(snowMap, vWP.xz * .55), sB = sn;', `vec4 sn = texture2D(snowMap, vWP.xz * .21); float r7v = length(vViewPosition); if (r7v < 26.) sn = mix(sn, texture2D(snowMap, vWP.xz * .83 + .37), .55 * smoothstep(26., 8., r7v)); /* finer grain near her feet */ sn.rgb = sn.rgb / vec3(.476, .592, .79) * vec3(.9, .93, .98) * (.95 + .09 * r7n(vWP.xz * .045 + 1.7)); vec4 sB = sn; /* a large soft variation, so it neither tiles nor sparkles */`],
      ['f = mix(f, f * vec3(.86, .9, .96), max(tk, tk2 * .5)', 'f = mix(f, f * clamp(texture2D(tracksMap, vWP.xz * .26).rgb / vec3(.356, .43, .6), .6, 1.15) * vec3(.9, .93, .98), max(tk, tk2 * .5)'],
      ['vec3 f = diffuseColor.rgb * vec3(.94, .98, 1.05) * (.93 + .12 * dr);', 'vec3 f = diffuseColor.rgb * vec3(.94, .98, 1.05) * (.93 + .12 * dr) * mix(vec3(1.), clamp(texture2D(tracksMap, vWP.xz * .11 + .7).rgb / vec3(.356, .43, .6), .75, 1.1), .35 * smoothstep(30., 6., length(vViewPosition)));']);
  }
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, U);
    for (const [a, b] of P) { if (sh.fragmentShader.includes(a)) sh.fragmentShader = sh.fragmentShader.replace(a, b); else miss.push(a.slice(0, 50)); }
    if (miss.length) console.warn('look r7b: terrain patch skipped', miss);
  };
  m.customProgramCacheKey = () => 'terrain-r7b'; m.needsUpdate = true;
}

// ---- B. the heliostats on a natural rock ledge, with the R03 look (steel frame and post, motor box, a face of bright sky) ----
// Their groups, positions, pivots and glass meshes stay (they turn with the light maths); only materials and the rocks under them change.
function ledgeB(world) {
  const face = tex('img/look/mirror-face.webp', false, 8);
  const snowTop = (m, key) => { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUpN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUpN = normalize(mat3(modelMatrix) * normal).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUpN;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, 1.), smoothstep(.45, .75, vUpN));'); }; m.customProgramCacheKey = () => key; return m; };
  const rockM = snowTop(new THREE.MeshStandardMaterial({ map: tex('img/look/slope-rock.webp', true, 4), color: 0xb4b6ba, roughness: .95 }), 'r7b-pad');
  rockM.map.repeat.set(.35, .35);
  for (const M of world.mirrors || []) {
    M.g.traverse(o => {
      if (!o.isMesh) return; const t = o.geometry.type;
      if (t === 'IcosahedronGeometry') o.visible = false;                                   // the floating low-poly lumps
      else if (o.material.color?.getHex() === 0x9a9894) { o.material = rockM; o.scale.set(.82, 1, .7); } // the pad, tucked inside the rock below // the pad cut into the slope
    });
    // the face: the R03 sky picture as its map and glow (metal, so the real sky still plays on it); same material object, same emissive
    const gm = M.glass.material; gm.map = face; gm.emissiveMap = face; gm.emissive.set(0xdfeeff); gm.needsUpdate = true;
  }
  // a real rock outcrop under each heliostat (Poly Haven "Rock Face 01", CC0, 4.9 x 3.6 x 3.8 m), snow on its top faces
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  gl.load('models/lib/rock_face_01.glb', ({ scene }) => {
    const box = new THREE.Box3().setFromObject(scene), sz = box.getSize(new THREE.Vector3()), s = 2.9 / sz.x;
    scene.traverse(o => { if (o.isMesh) { const m = o.material.clone(); m.color.setRGB(.82, .82, .85); o.material = snowTop(m, 'r7b-rockface'); o.receiveShadow = true; } }); // no shadow casting: small, and the ridge view draws the whole valley
    (world.mirrors || []).forEach((M, i) => {
      const r = scene.clone(); r.scale.setScalar(s * (1 + .08 * (i - 1))); r.rotation.y = Math.PI + [0.25, -0.15, 0.4][i];
      const c = box.getCenter(new THREE.Vector3()).multiplyScalar(r.scale.x).applyAxisAngle(new THREE.Vector3(0, 1, 0), r.rotation.y);
      r.position.set(-c.x, -box.max.y * r.scale.x + .02, -c.z + .35); r.name = 'r7b-ledge-rock'; M.g.add(r);
    });
  });
}

// ---- A. the 3D spruce cards: only near the player (40-70 units, thinned per tree), facing the sun's light, warm where it hits ----
function spruceA(world) {
  const mat = world.r7Spruce?.mat; if (!mat) return;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, GLOW);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vR7Y;').replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vec4 r7c = modelMatrix * instanceMatrix * vec4(0., 1., 0., 1.);
      #else
        vec4 r7c = modelMatrix * vec4(0., 1., 0., 1.);
      #endif
      vR7Y = r7c.y; float r7h = fract(sin(dot(floor(r7c.xz * 7.), vec2(12.9898, 78.233))) * 43758.5);
      if (abs(r7c.z) > 27. && distance(r7c.xyz, cameraPosition) > 40. + 30. * r7h) gl_Position = vec4(2., 2., 2., 1.);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR7Y; uniform float uGlowK; uniform vec3 uGlowC;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #if NUM_DIR_LIGHTS > 0
        normal = normalize(normal + directionalLights[0].direction * .9); /* a card takes the low sun like a whole tree does */
      #endif`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + GLOW_FRAG);
  };
  mat.customProgramCacheKey = () => 'r7b-spruce'; mat.needsUpdate = true;
}
