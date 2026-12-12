// Round 7 look pass (2026-11-24): look only, towards the owner's photo targets (assets-in/handoff-2026-11-24/sheets).
// Nothing here changes a height, the sun's path or direction, a mirror, or any light check: it patches the terrain's colour
// shader (rock crags, cooler snow near the camera, trodden floor), deepens the sky, and lays warm window-light pools on the snow.
// The town's lit/shadow state still comes from the real shadow map; the pools are artificial window light, kept small and orange.
import * as THREE from 'three';
import { applyLook2 } from './r7b.js'; // round 7 slice 2

const NOISE = `
float r7h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float r7n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r7h(i), r7h(i + vec2(1, 0)), f.x), mix(r7h(i + vec2(0, 1)), r7h(i + vec2(1, 1)), f.x), f.y); }
float r7f(vec2 p){ return .55 * r7n(p) + .3 * r7n(p * 2.07 + 5.3) + .15 * r7n(p * 4.3 + 1.7); }`;

// exact pieces of the terrain shader in world.js buildTerrain(); if one is missing the patch skips it (and says so)
const PATCHES = [
  // (also dropped after blind A/B round 2: fading the painted crowns into their average far away. The shaded wall turned into a
  //  flat near-black void; the old crown grain reads as forest from the square.)
  // 3. rock outcrops and crags on the upper wall (target: grey rock bands in the snow up to the sunlit crest), from the same rock texture
  ['rockW *= smoothstep(.15, .45, rH + .25 * (1. - wn.y));',
   `rockW *= smoothstep(.15, .45, rH + .25 * (1. - wn.y));
          if (wn.y < .985) { float o = r7f(vWP.xz * .07 + 7.3) + .25 * (rH - .5); rockW = max(rockW, smoothstep(.6, .74, o) * smoothstep(26., 44., vWP.y) * smoothstep(.985, .86, wn.y) * .8);
            /* snow lies on every ledge: the steep wall breaks into crags and snow bands instead of one smooth rock sheet */
            rockW *= mix(1., smoothstep(.36, .58, r7f(vec2(vWP.x * .22, vWP.y * .55 + vWP.z * .08) + 2.3)), .8); }`],
  // 4. the valley floor: blue-tinted snow with soft drifts and wandering trodden paths (the target's tracks), not one flat grey
  ['rk.rgb * vec3(.82, .84, .9), rockW);',
   `rk.rgb * vec3(.6, .64, .72), rockW);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.74, .87, 1.2), smoothstep(48., 12., length(vViewPosition)) * (1. - rockW)); /* near: white snow with blue in it, not gold sand (far keeps the gold) */
          float fl = smoothstep(.95, .995, wn.y) * (1. - smoothstep(2., 5., vWP.y)); if (fl > 0.) {
            float dr = r7f(vWP.xz * .07), pn = r7f(vWP.xz * .16) + .35 * r7n(vWP.xz * .9), tk = .7 * (1. - smoothstep(.012, .07, abs(pn - .52))); /* soft-edged (slice 2: no hard lines at walking height) */
            float tk2 = .7 - .7 * smoothstep(.008, .05, abs(r7f(vWP.xz * .11 + 9.1) - .5));
            vec3 f = diffuseColor.rgb * vec3(.94, .98, 1.05) * (.93 + .12 * dr);
            f = mix(f, f * vec3(.86, .9, .96), max(tk, tk2 * .5) * smoothstep(40., 8., length(vViewPosition)) );
            diffuseColor.rgb = mix(diffuseColor.rgb, f, fl); }`],
  // (tried and dropped after the blind A/B, 2026-11-24: snow chutes and stands cut into the forest, a white forest floor, and a
  //  darker sunlit canopy. They lost 4 of 5 views: the wall read bare and streaky, and pale chutes blurred the shadow line.)
];

export function applyLook(world) {
  if (import.meta.env?.VITE_NOLOOK7) return; // QA only: a second dev server with VITE_NOLOOK7=1 serves the old look for paired fps / A/B runs
  const m = world.terrain?.material; if (!m) return;
  const prev = m.onBeforeCompile, miss = [];
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE);
    for (const [a, b] of PATCHES) { if (sh.fragmentShader.includes(a)) sh.fragmentShader = sh.fragmentShader.replace(a, b); else miss.push(a.slice(0, 40)); }
    if (miss.length) console.warn('look r7: terrain patch skipped', miss);
  };
  m.customProgramCacheKey = () => 'terrain-r7'; m.needsUpdate = true;

  // the sun's colour: setSun paints it fully saturated gold, which turned sunlit snow into sand. Keep its hue and strength,
  // halve the saturation, and keep the warm "alpenglow" for the low sun only. Direction, path and intensity are untouched.
  const setSun = world.setSun.bind(world), hsl = {};
  world.setSun = (...a) => {
    const out = setSun(...a);
    world.sun.color.getHSL(hsl); const el = world.sunA?.el ?? 10, low = 1 - THREE.MathUtils.smoothstep(el, 3, 18);
    /* round 3 A/B: a paler sun lost the gold the wall needs from afar (the colour of the sun line). The sun keeps its gold; up close the snow is cooled in the terrain shader instead. */
    // a clearer, deeper winter sky (target: a cloudless deep blue above, pale at the horizon)
    if (world.skyU && (world.day01 ?? 1) > .2) { world.skyU.top.value.offsetHSL(.01, .12, -.04); world.skyU.hor.value.offsetHSL(0, .05, .05); }
    return out;
  };

  // warm window light on the snow in front of the lit houses around the square (small, orange, artificial light only)
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,190,110,1)'); rg.addColorStop(.45, 'rgba(255,160,80,.45)'); rg.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.NormalBlending, opacity: .3, fog: true, polygonOffset: true, polygonOffsetFactor: -4 });
  // x, z, width, depth (units): cafe front, the candle window, the four picture houses (fronts face the square)
  const POOLS = [[4.3, -5.6, 3.2, 2.4], [-4.2, -5.5, 1.6, 1.8], [-6.8, -4.7, 1.9, 2.4], [6.8, -4.7, 1.9, 2.4], [-6.7, 3.3, 1.9, 3], [6.8, 3.4, 1.9, 2.6]];
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), grp = new THREE.Group(); grp.name = 'r7-window-pools';
  for (const [x, z, w, d] of POOLS) { const p = new THREE.Mesh(geo, mat); p.scale.set(w, 1, d); p.position.set(x, .035, z); p.renderOrder = 2; grp.add(p); }
  world.scene.add(grp); world.r7Pools = grp;
  world.tick.push(() => { mat.opacity = .42 + .25 * (1 - (world.day01 ?? 1)); });
  world.scene.add(world.r7Tracks = tracks());
  spruceCards(world); mirrorDress(world); birches(world);
  applyLook2(world);
}

// trodden paths, footprints and one sled track across the square (target: a used town square, not a clean sheet).
// A canvas drawn once (1024 px over 24 x 24 units, about 2.3 cm a pixel), laid over the plaza disc as a soft blue-grey stain.
export const TRACK_PATHS = []; // slice 3 lays crisp footprint decals along the same paths (src/look/r7c.js)
const R7C_PRINTS = String(import.meta.env?.VITE_R7C_OFF || '').split(',').includes('8') === false;
function tracks() {
  const S = 1024, A = 12, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const P = (x, z) => [(x + A) / (2 * A) * S, (z + A) / (2 * A) * S], rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7);
  const walk = (a, b, wob = .9) => { // a wandering line from a to b, returned as points in units
    const pts = [], n = 60, nx = -(b[1] - a[1]), nz = b[0] - a[0], L = Math.hypot(nx, nz) || 1, k1 = (rnd() - .5) * wob, k2 = (rnd() - .5) * wob * .5;
    for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(Math.PI * t) * k1 + Math.sin(2 * Math.PI * t) * k2; pts.push([a[0] + (b[0] - a[0]) * t + nx / L * s, a[1] + (b[1] - a[1]) * t + nz / L * s]); }
    return pts;
  };
  const stroke = (pts, w, a) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = `rgba(70,88,125,${a})`; g.lineWidth = w / (2 * A) * S; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P(...p))); g.stroke(); };
  const prints = pts => { for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
    const side = i % 2 ? 1 : -1, [px, py] = P(x1 - dz / L * .06 * side, z1 + dx / L * .06 * side); g.save(); g.translate(px, py); g.rotate(Math.atan2(dz, dx)); g.fillStyle = 'rgba(60,78,118,.2)'; g.beginPath(); g.ellipse(0, 0, 1.4, .8, 0, 0, 6.29); g.fill(); g.restore(); } };
  const ends = [[4.3, -6.4], [-4.2, -6.3], [-7.6, -4.7], [7.6, -4.7], [-7.5, 3.3], [7.6, 3.4], [3.2, -3.4], [-2, -11], [2.5, -11], [0, 11], [-11, 0], [11, 1]];
  const hub = [[.4, -.6], [-.8, .9]];
  for (const e of ends) { const h = hub[(rnd() * 2) | 0]; const pts = walk(h, e, 1.4);
    for (const [w, a] of [[.5, .03], [.32, .05], [.18, .07]]) stroke(pts, w, a); TRACK_PATHS.push(pts); if (!R7C_PRINTS) prints(pts); }
  // a sled: two thin runners in a long curve
  const sl = walk([-10, 6], [9, -7], 3); for (const o of [-.09, .09]) stroke(sl.map(([x, z]) => [x + o, z + o * .6]), .035, .22);
  // fade out at the edge of the square
  g.globalCompositeOperation = 'destination-in'; const rg = g.createRadialGradient(S / 2, S / 2, S * .3, S / 2, S / 2, S * .5); rg.addColorStop(0, '#000'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * A, 2 * A).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.position.y = .03; m.renderOrder = 1; m.receiveShadow = true; m.name = 'r7-tracks'; return m;
}

// ---- the forest: the owner's snow-laden spruce cut-outs (R01 a, c, b) on crossed cards, in place of the code cones ----
// Every tree stays exactly where its cone stood (same instance matrices, same counts, the automatic quality step still thins
// them). One atlas (public/img/look/spruce-atlas.webp, 3 cells), a picture and a mirror flip per tree, alpha-tested (no sorting).
export function spruceCardGeo() {
  const W = 1.575, Y0 = -.05, Y1 = 2.05, pos = [], nor = [], uv = [], idx = [], up = new THREE.Vector3(0, 1, 0);
  for (const a of [0, Math.PI / 2]) for (const s of [1, -1]) {
    const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), n = new THREE.Vector3().crossVectors(d, up).multiplyScalar(s);
    const nn = n.clone().multiplyScalar(.55).add(up).normalize(), o = pos.length / 3; // leaning up: every card takes the sun and sky alike
    for (const [t, y, v] of [[-.5, Y0, 0], [.5, Y0, 0], [.5, Y1, 1], [-.5, Y1, 1]]) { pos.push(d.x * t * W, y, d.z * t * W); nor.push(nn.x, nn.y, nn.z); uv.push(t + .5, v); }
    idx.push(...(s > 0 ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
export const pickUVn = cells => sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tv; attribute float tf;')
  .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv.x = (tv + mix(1. - vMapUv.x, vMapUv.x, step(0., tf))) / CELLS.;\n#endif').replace("CELLS.", cells.toFixed(1)); }; const pickUV = pickUVn(3);
export function spruceCards(world) {
  const old = world.trees?.material; if (!old) return;
  const tex = new THREE.TextureLoader().load('img/look/spruce-atlas.webp'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: .95 }); mat.onBeforeCompile = pickUV; mat.customProgramCacheKey = () => 'r7-spruce';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .5 }); depth.onBeforeCompile = pickUV; depth.customProgramCacheKey = () => 'r7-spruce-depth';
  const geo = spruceCardGeo(), c = new THREE.Color(); let n = 0;
  world.scene.traverse(o => {
    if (!o.isInstancedMesh || o.material !== old) return;
    const cap = o.instanceMatrix.count, g = geo.clone(), tv = new Float32Array(cap), tf = new Float32Array(cap);
    for (let i = 0; i < cap; i++) { const r = Math.random(); tv[i] = r < .5 ? 0 : r < .85 ? 1 : 2; tf[i] = Math.random() < .5 ? 1 : -1; }
    g.setAttribute('tv', new THREE.InstancedBufferAttribute(tv, 1)); g.setAttribute('tf', new THREE.InstancedBufferAttribute(tf, 1));
    o.geometry.dispose(); o.geometry = g; o.material = mat; o.customDepthMaterial = depth;
    if (o.instanceColor) { for (let i = 0; i < cap; i++) o.setColorAt(i, c.setHSL(.58, .08, .78 + Math.random() * .2)); o.instanceColor.needsUpdate = true; } // the picture carries the colour now
    o.computeBoundingSphere?.(); n++;
  });
  world.r7Spruce = { mat, n };
}

// ---- the three heliostats: dressed like the owner's R03 picture (grey rock with snow on top under the post, not a brown lump) ----
// The 3D heliostat stays: it turns with the sun maths, which a flat picture cannot. Positions, pivots and glass are untouched.
export function mirrorDress(world) {
  for (const M of world.mirrors || []) M.g.traverse(o => {
    if (!o.isMesh || o.geometry.type !== 'IcosahedronGeometry') return;
    const m = o.material.clone(); m.color.set(0x8f949c);
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUpN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUpN = normalize(mat3(modelMatrix) * normal).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUpN;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, 1.), smoothstep(.3, .6, vUpN));'); };
    m.customProgramCacheKey = () => 'r7-ledge-rock'; o.material = m;
  });
}

// ---- bare birches by the houses at the square's edges (owner's R02 a thin, b wide; target: birches by the houses) ----
// Placed at the square's corners and beside the cafe and the candle house, close to the walls, clear of everything parts.js taps.
export function birches(world) {
  const tex = new THREE.TextureLoader().load('img/look/birch-atlas.webp'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .4, roughness: .9 }), pick = pickUVn(2); mat.onBeforeCompile = pick; mat.customProgramCacheKey = () => 'r7-birch';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .4 }); depth.onBeforeCompile = pick; depth.customProgramCacheKey = () => 'r7-birch-depth';
  //  x, z, height scale, picture (0 thin, 1 wide)
  const AT = [[-8.9, -8.0, .82, 1], [8.9, -8.0, .74, 0], [-8.9, 8.0, .7, 0], [8.9, 8.1, .86, 1], [2.85, -8.1, .62, 0], [5.8, -8.15, .7, 1], [-6.25, -7.95, .66, 0]];
  const g = spruceCardGeo(), n = AT.length, tv = new Float32Array(n), tf = new Float32Array(n), m = new THREE.InstancedMesh(g, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  AT.forEach(([x, z, s, v], i) => { tv[i] = v; tf[i] = i % 2 ? 1 : -1; M.compose(new THREE.Vector3(x, -.02, z), q.setFromAxisAngle(Y, .4 + i * .9), new THREE.Vector3(s, s, s)); m.setMatrixAt(i, M); });
  g.setAttribute('tv', new THREE.InstancedBufferAttribute(tv, 1)); g.setAttribute('tf', new THREE.InstancedBufferAttribute(tf, 1));
  m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.name = 'r7-birches'; world.scene.add(m); world.r7Birches = m;
}
