// New round, step 2 (2026-11-30): the two weak views. Look only: nothing here is in the light rule; every position comes from it
// (M.hit, M.pos, the aiming card's rays, all from src/open/light-core.js through world.js and day.js).
//  1. The aiming view's rays (the sun into the big mirror, the light out to where it lands) were flat opaque yellow sticks. Now they
//     are shafts of light: a warm white core in a soft gold halo, edges fading, and a width that grows with the distance from the
//     camera so the far end still reads (it keeps about its screen width instead of thinning to a hair).
//  2. The big mirrors' haze beams (round 8) vanished from the mountain: they get the same widening and a little more glow from far.
//  3. The lit patch from far was a faint additive disc that disappears on white snow (a "tiny dot"). From far (the ledge, the ridge,
//     the hit view) a warm pool now lies over the rule's circle in ordinary blending, so it reads against white, never smaller on screen
//     than about 30 px across its radius; near (from the square) it fades out and the round-8 pool of real light speaks.
// Numbers are look numbers (sizes on screen, distances to fade); the light rule's numbers stay in src/data/light.json.
import * as THREE from 'three';
import { normalAt } from '../world.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const LOOK9 = {
  shaft: { d0: 40, max: 6, fat: 2.4, core: 0xfffaf0, halo: 0xffd27a },   // fat: the rod is drawn 2.4 times wider so the glow has room; the core stays thin          // width grows past 40 units of distance (the aiming camera stands about 37 from the mirror), up to 6 times
  haze: { d0: 30, max: 4, far0: 25, far1: 90, farGain: 2.6 },        // the mirrors' beams from far
  tint: { col: 0xf2b060, k: .8, maxA: .26, far0: 25, far1: 80, edge: 3, fat: .6, max: 2.5 },     // the gold veil over the snow (multiply), from far
  pool: { minPx: 48, glow: 2.6, near: 10, far: 22, el0: .22, el1: .45, op: .55, core: .7, r: 1.5 },   // core = the rule's circle (1.5), the glow 1.7 times wider, never under 34 px   // shown when the eye is 100 m+ away AND looks down on it (not from the square)  // the far pool (r: round 8's R_OUT, the rule's 1.5 edge through its soft rim)
};

// the widening, shared: the vertex's distance from the camera along the rod's axis scales its radius (between 1 and max)
const WIDEN = `uniform float uD0, uMax; varying float vD;
  uniform float uFat; vec4 widen(vec3 p) { vec4 ax = modelMatrix * vec4(0., p.y, 0., 1.); vD = distance(cameraPosition, ax.xyz); float f = clamp(vD / uD0, 1., uMax) * uFat; return modelMatrix * vec4(p.x * f, p.y, p.z * f, 1.); }`;

// 1. a rod of the aiming card becomes a shaft of light ('in': fades toward the sky; 'out': full to the landing)
export function shaft(mesh, kind = 'out') {
  const S = LOOK9.shaft;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uOp: { value: .95 }, uFat: { value: S.fat }, uD0: { value: S.d0 }, uMax: { value: S.max }, uCore: { value: new THREE.Color(S.core) }, uHalo: { value: new THREE.Color(S.halo) } },
    vertexShader: `${WIDEN} varying float vY; varying vec3 vN, vV;
      void main(){ vY = uv.y; vec4 wp = widen(position); vec4 mv = viewMatrix * wp; vN = normalize(mat3(viewMatrix) * normalize(mat3(modelMatrix) * normal)); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uOp; uniform vec3 uCore, uHalo; varying float vY, vD; varying vec3 vN, vV;
      void main(){ float e = abs(dot(normalize(vN), normalize(vV))), core = pow(e, 18.), halo = pow(e, 2.2);
        float along = ${kind === 'in' ? 'smoothstep(0., .55, vY)' : '1. - .25 * smoothstep(.85, 1., vY)'};
        vec3 c = mix(uHalo, uCore, core);
        gl_FragColor = vec4(c, uOp * along * clamp(.34 * halo + .85 * core, 0., 1.)); }`,
  });
  mesh.material = m; mesh.renderOrder = 6;
  mesh.onBeforeRender = () => { m.uniforms.uOp.value = m.opacity; };   // world.setBeam sets material.opacity
  return mesh;
}

// 2. the mirrors' haze beams (round 8 hazeBeam ShaderMaterials): widen with distance, glow a little more from far
function wideHaze(b) {
  const m = b.material; if (!m?.isShaderMaterial || m.userData.r9) return; const H9 = LOOK9.haze;
  m.userData.r9 = true;
  Object.assign(m.uniforms, { uFat: { value: 1 }, uD0: { value: H9.d0 }, uMax: { value: H9.max }, uF0: { value: H9.far0 }, uF1: { value: H9.far1 }, uFG: { value: H9.farGain } });
  m.vertexShader = m.vertexShader.replace('varying float vY;', WIDEN + ' varying float vY;').replace('vec4 mv = modelViewMatrix * vec4(position, 1.);', 'vec4 mv = viewMatrix * widen(position);');
  m.fragmentShader = m.fragmentShader.replace('uniform float op;', 'uniform float op, uF0, uF1, uFG; varying float vD;').replace('gl_FragColor = vec4(col * op * e * ', 'gl_FragColor = vec4(col * op * e * (1. + uFG * smoothstep(uF0, uF1, vD)) * ');
  m.needsUpdate = true;
  tintOver(b, m);
}

// 2b (next round of the beam, 2026-11-30): over the white town the additive shaft vanished (light added to white stays white), so the
// beam seemed to stop at the forest edge. A second layer in multiply blending (the snow times a warm gold) tints what lies behind the
// shaft: on white snow it reads as a gold veil, on the dark forest it changes almost nothing (dark times gold stays dark). From far only,
// like the additive gain; it follows the haze beam's own strength every frame.
function tintOver(b, hm) {
  const T = LOOK9.tint;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    uniforms: { op: { value: 0 }, uFat: { value: T.fat }, uD0: { value: LOOK9.haze.d0 }, uMax: { value: T.max }, uF0: { value: T.far0 }, uF1: { value: T.far1 }, uK: { value: T.k }, uMaxA: { value: T.maxA }, col: { value: new THREE.Color(T.col) } },
    vertexShader: `${WIDEN} varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = viewMatrix * widen(position); vN = normalize(mat3(viewMatrix) * normalize(mat3(modelMatrix) * normal)); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float op, uF0, uF1, uK, uMaxA; uniform vec3 col; varying float vY, vD; varying vec3 vN, vV;
      void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), ${T.edge.toFixed(1)}), prof = (.85 * exp(-vY * 6.) + .3) * (1. - smoothstep(.8, .97, vY));
        float a = clamp(op * uK * e * prof * smoothstep(uF0, uF1, vD), 0., uMaxA);
        gl_FragColor = vec4(mix(vec3(1.), col, a), 1.); }`,
  });
  const t = new THREE.Mesh(b.geometry, m); t.renderOrder = (b.renderOrder || 0) + 1; t.frustumCulled = false; t.name = 'r9-tint';
  t.onBeforeRender = () => { m.uniforms.op.value = hm.uniforms.op.value; };
  b.add(t);
}

// 3. the far pool over each big mirror's landing
function softDisc() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 1], [.55, .92], [.78, .55], [.92, .18], [1, 0]].forEach(([s, a]) => gr.addColorStop(s, `rgba(255,255,255,${a})`)); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function farPools(world) {
  const P = LOOK9.pool, tex = softDisc(), Z = new THREE.Vector3(0, 0, 1);
  const mk = (col, ro) => { const d = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6 })); d.visible = false; d.renderOrder = ro; world.scene.add(d); return d; };
  const halos = world.mirrors.map(() => [mk(0xffad42, 3), mk(0xffe2a0, 3)]);   // the warm glow, and the pool itself (warm, never white: white is lost on the snow)
  const farK = world.mirrors.map(() => 0);
  const cam = world.camera, cv = world.renderer.domElement;
  world.r9 = Object.assign(world.r9 || {}, { halos, farK });
  const K = world.mirrors.map(() => 0); let last = performance.now();
  world.tick.push(() => {
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
    const tanH = Math.tan((cam.fov || 50) * Math.PI / 360), hh = (cv.clientHeight || innerHeight) / 2;
    world.mirrors.forEach((M, i) => {
      // its own bloom (0 to 1 in 1.2 s when the light arrives): the round-8 pool hides with the mirrors in the hit view, this must not
      const [h, c] = halos[i], live = !!(M.on && M.hit && M.spot?.intensity > 0);
      if (!live) { K[i] = 0; farK[i] = 0; h.visible = c.visible = false; return; }
      const k = K[i] = Math.min(1, K[i] + dt / 1.2);
      const d = cam.position.distanceTo(M.hit), el = (cam.position.y - M.hit.y) / Math.max(d, .01), f = sstep(P.near, P.far, d) * sstep(P.el0, P.el1, el); farK[i] = f * K[i]; if (f < .01) { h.visible = c.visible = false; return; }
      const n = normalAt(M.hit.x, M.hit.z), rMin = P.minPx * d * tanH / hh, R = Math.max(P.r * P.glow, rMin);
      for (const [disc, r, op] of [[h, R, P.op], [c, Math.max(P.r, R * .5), P.core]]) {
        disc.visible = true; disc.position.copy(M.hit).addScaledVector(n, .08); disc.quaternion.setFromUnitVectors(Z, n); disc.scale.set(r, r, 1); disc.material.opacity = op * f * k;
      }
    });
  });
}

export function applyLook6(world) {
  world.r9 = {};
  for (const M of world.mirrors || []) wideHaze(M.beamOut);
  farPools(world);
  world.r9.shaft = shaft;
}
