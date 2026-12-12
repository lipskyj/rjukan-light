// The Rjukan valley, built in code. 1 unit = 10 m. South = +z, north = -z, east = +x.
// The physics is real: the sun sits where it really is over Rjukan (59.88°N) for a date and hour, the south ridge
// casts a real shadow map, mirrors reflect by r = d − 2(d·n)n, and a point is lit only if its line to the sun clears the terrain.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { PLAN, u, doorW, DOORS } from './plan.js';
import { PaintPass } from './look/painted.js'; /* the painted-realism look test (2026-12-01): a second look preset, off unless ad.look */
import { applyLook } from './look/r7.js'; // round 7 look pass (look only: terrain colours, sun colour, sky, window-light pools)
import { snowTex, rockTex, sidingWithWindow, houseAtlas, roofTex, stoneTex, vemorkFacade, pipeTex, concreteTex, plazaTex, awningTex, woodTex, stationTex, iceTex, vemorkGlow } from './tex3d.js';
// the downloaded one-file game carries its pictures and the lamp model inside (tools/offline.mjs sets RJ_ASSET)
if (window.RJ_ASSET) THREE.DefaultLoadingManager.setURLModifier(window.RJ_ASSET);

// step 1 (2026-11-30): the sun, the line-to-the-sun test and every bounce live in the one light rule (src/open/light-core.js, numbers in
// src/data/light.json); this file draws what the rule answers and keeps the terrain (H, normalAt, rayTerrain).
import { sunAngles, sunDir, sunlit, longThrow, mirrorNormal as normalOf, aimNormal } from './open/light-core.js';
// ChatGPT house fronts on the east and west edges of the square, facing in (Drive images 19-22). Clear of the north mirrors, the south ridge and the part-4 flag view.
// every house this close to the square is a picture house facing it (no plain boxes in view, Jonatan 2026-10-28)
const RING = { x: 32, z: 22 };
// the repeating fronts: tints and mirroring give a row of different houses from four pictures (Drive 05, 19, 20, 22)
const RING_KINDS = [
  { url: 'img/v02/house-white.webp', n: 4, wall: 0xe4ddcc, eave: .62, mirror: true, tints: [0xffffff, 0xf3e2a0, 0xbcd3ea, 0xc6dcb6, 0xf2c6ae] },
  { url: 'img/v02/house-red.webp', n: 3, wall: 0x8e2f22, eave: .6, mirror: true, tints: [0xffffff, 0xffe2c8] },
  { url: 'img/v02/house-ochre.webp', n: 2, wall: 0xc8a24a, eave: .7, mirror: true, tints: [0xffffff, 0xffd6c4, 0xdde9cc] },
  { url: 'img/v02/cafe.webp', n: 1, wall: 0xb9ad94, eave: .62, mirror: false, tints: [0xffffff] }, // a shop sign: never mirrored
];
const FRONTS = [
  { url: 'img/v02/house-red.webp', x: -8.5, z: -4.7, w: u(doorW('img/v02/house-red.webp')), ry: Math.PI / 2, wall: 0x8e2f22 },
  { url: 'img/v02/church.webp', x: -8.7, z: 3.3, w: u(doorW('img/v02/church.webp')), ry: Math.PI / 2, wall: 0x8c8780, eave: .4, depth: 1.4, nave: .05 },
  { url: 'img/v02/house-white.webp', x: 8.5, z: -4.7, w: u(doorW('img/v02/house-white.webp')), ry: -Math.PI / 2, wall: 0xe4ddcc },
  { url: 'img/v02/house-ochre.webp', x: 8.7, z: 3.4, w: u(doorW('img/v02/house-ochre.webp')), ry: -Math.PI / 2, wall: 0xc8a24a, eave: .7 },
];
const D2R = Math.PI / 180;

// ---------- terrain ----------
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, z * f); t += a; a *= .5; f *= 2.1; } return s / t; }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const CREST_Z = 125, CREST_H = 65; // the south ridge: 650 m above the square, 1.25 km away → 27.5° from the square
export function H(x, z) {
  let y = 0;
  if (z > 25) { const t = Math.min(1, (z - 25) / 100); y = CREST_H * Math.pow(t, 1.35); if (z > CREST_Z) y = CREST_H + (z - CREST_Z) * 0.06; }
  else if (z < -25) { const t = Math.min(1.3, (-z - 25) / 85); y = 80 * Math.pow(t, 1.2); }
  // Gaustatoppen, south-east (1,883 m: ~158 units above the town)
  y += 92 * Math.exp(-((x - 120) ** 2 + (z - 205) ** 2) / (2 * 42 * 42));
  const slope = sstep(18, 45, Math.abs(z));
  y += (fbm(x * .03 + 7, z * .03) - .5) * 14 * slope + (fbm(x * .12, z * .12) - .5) * 3 * slope;
  // river Måna along the floor
  y -= .35 * Math.exp(-((z - 16) ** 2) / 3);
  return y;
}
export function normalAt(x, z) { const e = .5; return new THREE.Vector3(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(); }

// ---------- the sun: see src/open/light-core.js (step 1) ----------
export function rayTerrain(o, d, max = 900, step = .5) { // first hit of a ray with the terrain (step: the open valley's light rule marches short rays finer)
  let prev = 0;
  for (let s = step; s < max; s += step) { const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (y < H(x, z)) { let a = prev, b = s; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; const yy = o.y + d.y * m; if (yy < H(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return o.clone().addScaledVector(d, b); } prev = s; }
  return null;
}

// ---------- materials & textures ----------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let glowTexC = null; const glowTex = () => glowTexC || (glowTexC = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }));
function rngSeed(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function glowSprite(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}

// a snow-laden spruce, 2.2 units (22 m) tall: three skirts and a trunk; vertex colours put snow on the upper face of each skirt
function spruceGeo() {
  const parts = [], dark = new THREE.Color(0x1c2f25), snowC = new THREE.Color(0xe8eef6), trunkC = new THREE.Color(0x3a2a20);
  const add = (geo, colorOf) => { geo = geo.toNonIndexed(); const p = geo.attributes.position, n = geo.attributes.normal, cc = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { colorOf(c, p.getY(i), n.getY(i), p.getX(i), p.getZ(i)); cc.set([c.r, c.g, c.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(cc, 3)); parts.push(geo); };
  // 36 triangles: three open skirts whose rims alternate long and short branch tips, drooping a little (smooth cones read as code shapes).
  // No trunk: 7,500 trees of the first version cost 1.2 M triangles with the shadow pass.
  [[.64, 1.05, .06], [.5, .86, .7], [.34, .74, 1.26]].forEach(([r, h, y], t) => {
    const geo = new THREE.ConeGeometry(r, h, 12, 1, true).translate(0, y + h / 2, 0), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < y + .01) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.round(a / (Math.PI / 6)) % 2 ? .72 : 1.08; p.setXYZ(i, p.getX(i) * k, p.getY(i) - (k > 1 ? .07 : -.03), p.getZ(i) * k); }
    geo.computeVertexNormals();
    add(geo, (c, py, ny, px, pz) => { const up = py - y > h * .22 && ny > .15, sp = Math.sin(px * 41 + pz * 37 + t) > .05 ? 1 : .5; c.copy(dark).lerp(snowC, up ? .8 * sp : py - y < .1 ? .25 : 0); });
  });
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
// a terrace block under a heliostat: top flat at the foot (local y 0), the four bottom corners pushed down to the terrain
function padGeo(base) {
  const g = new THREE.BoxGeometry(2.2, 1, 2, 4, 1, 4).translate(0, -.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -.5) p.setY(i, H(base.x + p.getX(i), base.z + p.getZ(i)) - base.y - 1.6);
  g.computeVertexNormals(); return g;
}
// a gable roof with UVs (v = 0 at the eaves, 1 at the ridge), ridge along x, 1.1 × 1.16 footprint, .45 high
function gableRoof() {
  const P = [], UV = [], q = (a, b, c, d, ua, ub, uc, ud) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); UV.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
  q([-.55, 0, -.58], [-.55, .45, 0], [.55, .45, 0], [.55, 0, -.58], [0, 0], [0, 1], [1, 1], [1, 0]); // wound outward (the old roof's slopes faced inwards)
  q([.55, 0, .58], [.55, .45, 0], [-.55, .45, 0], [-.55, 0, .58], [0, 0], [0, 1], [1, 1], [1, 0]);
  P.push(-.55, 0, .58, -.55, .45, 0, -.55, 0, -.58, .55, 0, -.58, .55, .45, 0, .55, 0, .58); UV.push(.5, .03, .5, .03, .5, .03, .5, .03, .5, .03, .5, .03);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.computeVertexNormals(); return g;
}
function roofSlopes() { const g = gableRoof(), n = 12; for (const k of ['position', 'uv', 'normal']) { const a = g.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(0, n * a.itemSize), a.itemSize)); } return g; }
function gableEnds() { // u/v point at the plank band above the windows in the house atlas
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, .5, -.5, .45, 0, -.5, 0, -.5, .5, 0, -.5, .5, .45, 0, .5, 0, .5], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([.1, .86, .5, .99, .9, .86, .1, .86, .5, .99, .9, .86], 2)); g.computeVertexNormals(); return g;
}
// the picture's walls: the run of columns through the middle that is solid at three heights between the ground and the eaves (bushes and
// lamps beside the walls are not; a church's tower above its eaves is not its walls)
function wallSpan(img, eave = .62) {
  const N = 96, c = document.createElement('canvas'); c.width = N; c.height = 3; const g = c.getContext('2d', { willReadFrequently: true });
  [.35, .55, .75].forEach((f, i) => g.drawImage(img, 0, img.height * (1 - eave * f), img.width, 1, 0, i, N, 1));
  const d = g.getImageData(0, 0, N, 3).data, ok = x => [0, 1, 2].every(r => d[(r * N + x) * 4 + 3] > 200);
  let a = N >> 1, b = N >> 1; if (!ok(a)) return [.02, .98]; while (a > 0 && ok(a - 1)) a--; while (b < N - 1 && ok(b + 1)) b++;
  return (b - a) / N < .3 ? [.02, .98] : [a / N, (b + 1) / N];
}
function wallColor(img, x0 = .1, x1 = .9, y0 = .3, y1 = .8) {
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, img.width * x0, img.height * y0, img.width * (x1 - x0), img.height * (y1 - y0), 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data, px = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2], d[i] + d[i + 1] + d[i + 2]]);
  if (!px.length) return null; px.sort((a, b) => b[3] - a[3]); const top = px.slice(0, Math.max(1, px.length >> 1)), avg = k => top.reduce((a, p) => a + p[k], 0) / top.length / 255;
  return new THREE.Color().setRGB(avg(0), avg(1), avg(2), THREE.SRGBColorSpace);
}
// texture helper: a cloned map with its own repeat
// fix round X: a ploughed street, packed snow with sand and two wheel ruts; alpha fades at both edges. along = ruts run along u.
function rutsTex(along) {
  const L = 256, A = 128, t = canvasTex(along ? L : A, along ? A : L, (g, w, h) => {
    const img = g.createImageData(w, h), d = img.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = along ? i / w : j / h, c = along ? j / h : i / w;            // a: along the street (tiles), c: across (0..1)
      const n = Math.sin(a * 6.283 * 3 + c * 9) * .5 + Math.sin(a * 6.283 * 7 - c * 21) * .3 + Math.sin(a * 6.283 * 13 + c * 47) * .2, gr = (Math.random() - .5) * 14;
      const rut = Math.exp(-Math.pow((c - .33) / .045, 2)) + Math.exp(-Math.pow((c - .67) / .045, 2)), mid = Math.exp(-Math.pow((c - .5) / .08, 2)) * .35;
      const k = .78 - .1 * rut + .05 * mid + .03 * n;                       // packed snow, the ruts darker
      const o = (i + j * w) * 4; d[o] = 228 * k + 14 + gr; d[o + 1] = 226 * k + 8 + gr; d[o + 2] = 222 * k + gr; // a little sand-warm
      d[o + 3] = 255 * Math.min(1, Math.min(c, 1 - c) / .2) ** 1.5;
    }
    g.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// fix round X: a snow drift's height (0..1 of the pile's height) at a distance u from its middle (in the pile's own radius): the old
// ellipsoid sqrt(1 - u^2) to u = 0.8, then a smooth tail that meets the ground flat at u = BANK_R. places.js bankY can read this.
export const BANK_R = 1.4;
export function bankProfile(u) { u = Math.abs(u); if (u <= .8) return Math.sqrt(1 - u * u); if (u >= BANK_R) return 0;
  const s = (u - .8) / (BANK_R - .8); return (2 * s ** 3 - 3 * s * s + 1) * .6 + (s ** 3 - 2 * s * s + s) * (-.8); }
const rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; return c; };

export class World {
  constructor(canvas, { low = false } = {}) {
    this.low = low;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, low ? 1.25 : 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; // AgX was tried in round 1: flatter and greyer
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; // three r186 has dropped PCFSoft (it falls back to PCF); VSM halved the frame rate in Caesarea
    const sc = this.scene = new THREE.Scene();
    sc.fog = new THREE.FogExp2(0x9fb4cf, .0024); // more aerial depth along the valley (was .0016)
    // art-director settings (tuner sliders; multipliers on top of the real sun, which the lesson fixes)
    this.ad = { sun: 1.1, fill: 1.35, exp: 1, env: .7, ao: 0, fog: 1, bump: 1, snow: 0, look: 0, key: 1, ink: 1, tone: .6 }; /* look 0 photoreal, 1 painted (key, ink, tone are the painted sliders) */ /* sun and fill raised to match the photo targets (round 6) */ // ao 0: GTAO cost ~40% at 1920 (tuner can try it)
    this.camera = new THREE.PerspectiveCamera(60, 1, .03, 4000);
    this.tick = []; this.timer = new THREE.Timer();
    this.buildSky(); this.buildLights(); this.buildTerrain(); this.buildTown(); this.buildSquare(); this.buildMirrors(); this.buildGondola(); this.buildFestival(); this.buildLife(); this.buildFacades(); this.buildRing();
    applyLook(this);
    this.pmrem = new THREE.PMREMGenerator(r);
    { /* the post chain: render, painted look (off unless ad.look), contact shadows (desktop only), output. frame() uses it only when a pass is on */
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1), samples: low ? 0 : 4 }); /* the depth feeds the ink outlines */
      const cp = this.composer = new EffectComposer(r, rt); cp.addPass(new RenderPass(sc, this.camera));
      this.paint = new PaintPass(this); this.paint.enabled = false; cp.addPass(this.paint);
    }
    if (!low) { // soft contact shadows where things meet (ambient occlusion), desktop only
      const cp = this.composer;
      const ao = this.aoPass = new GTAOPass(sc, this.camera, 1, 1); ao.blendIntensity = this.ad.ao; ao.updateGtaoMaterial({ radius: .35, distanceExponent: 1.4, thickness: 1, scale: 1 }); cp.addPass(ao);
      // sprites, beams and glows must not write into the AO depth/normal pass (they turn into black squares)
      const aoRender = ao.render.bind(ao); ao.render = (...a) => { const hid = []; sc.traverseVisible(o => { if (o.isSprite || o.isPoints || o.isLine || (o.material?.transparent && o.material.depthWrite === false) || o === this.sky) hid.push(o); }); hid.forEach(o => o.visible = false); aoRender(...a); hid.forEach(o => o.visible = true); };
    }
    this.outPass = new OutputPass(); this.composer.addPass(this.outPass);
    this.setSun(335, 14.5);
    addEventListener('resize', () => this.resize()); this.resize();
    r.setAnimationLoop(() => this.frame());
  }
  resize() { const c = this.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.renderer.setSize(w, h, false); this.composer?.setPixelRatio(this.renderer.getPixelRatio()); this.composer?.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  // while a film plays the 3D world stands still: re-rendering it under the dimmed card made the video drop frames
  // automatic quality: after the scene settles, measure the frame rate once or twice; on a slow computer thin the forest
  // (instances are in random order, so a lower count thins evenly) and cap the pixel ratio. Fast computers keep everything.
  autoQuality(dt) {
    const q = this.aq ||= { t: 0, n: 0, sum: 0, step: 0, full: { trees: this.trees.count, floor: this.floorTrees?.count || 0 } };
    if (q.step >= 2 || this.low) return; q.t += dt; q.life = (q.life || 0) + dt; if (q.t < 3 || q.life > 90) return; q.n++; q.sum += dt; if (q.n < 60) return;
    const fps = q.n / q.sum; q.n = q.sum = 0; q.t = 2; /* keeps watching for the first 90 s: views differ (the valley costs more than the square) */
    if (fps >= (q.step ? 38 : 50)) return;
    q.step++; const k = q.step === 1 ? .55 : .3; this.trees.count = Math.floor(q.full.trees * k); if (this.floorTrees) this.floorTrees.count = Math.floor(q.full.floor * (k + .2));
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q.step === 1 ? 1.25 : 1)); this.resize(); this.quality = q.step;
  }
  frame() { this.timer.update(); if (document.querySelector('#sheet:not([hidden]) video')) return; const dt = Math.min(.05, this.timer.getDelta()), t = this.timer.getElapsed(); this.autoQuality(this.timer.getDelta()); for (const f of this.tick) f(dt, t); if (this.composer && (this.ad.ao > 0 || this.ad.look > 0)) this.composer.render(); else this.renderer.render(this.scene, this.camera); }
  // the sky as an environment map, so the mirrors and steel reflect it (made again when the sun moves enough)
  updateEnv() {
    if (!this.pmrem) return; const s = new THREE.Scene(), m = this.sky.clone(); s.add(m);
    const g = new THREE.Mesh(new THREE.CircleGeometry(1900, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x56657a).multiplyScalar(.25 + .75 * (this.day01 ?? 1)) })); g.position.y = -40; s.add(g);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1800, 1800, 520, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4a5868).multiplyScalar(.3 + .7 * (this.day01 ?? 1)), side: THREE.BackSide })); ring.position.y = 120; s.add(ring);
    const old = this.envRT; this.envRT = this.pmrem.fromScene(s, .02); // only the metals get it: as scene.environment every material sampled it (a third of the frame time at 1920)
    this.scene.traverse(o => { for (const m of [].concat(o.material || [])) if (m.metalness > .3 && m.isMeshStandardMaterial) { if (!m.envMap) m.needsUpdate = true; m.envMap = this.envRT.texture; m.envMapIntensity = (m.userData.env ??= m.envMapIntensity) * this.ad.env; } }); old?.dispose(); g.geometry.dispose(); ring.geometry.dispose();
    this.envEl = this.sunA?.el;
  }
  setAD(o = {}) {
    Object.assign(this.ad, o); if (this.aoPass) this.aoPass.blendIntensity = this.ad.ao;
    if (this.paint) { this.paint.apply(this.ad); const p = this.ad.look > 0; if (this.aoPass) this.aoPass.enabled = !p; if (this.outPass) this.outPass.enabled = !p; } /* painted: its pass makes the final picture itself */
    if (this.terrainU) this.terrainU.uBump.value = .8 * this.ad.bump;
    const w = this.ad.snow; for (const m of this.snowMats || []) m.color.copy(m.userData.base).lerp(new THREE.Color(w >= 0 ? 0xfff0dc : 0xd6e2f4), Math.abs(w) * .6);
    this.setSun(this.day, this.hour); this.updateEnv();
  }

  // ---- sky: a gradient dome that follows the sun (deep blue polar dusk above, warm band at the sun's side) ----
  buildSky() {
    const u = this.skyU = { sunDir: { value: new THREE.Vector3(0, .1, 1) }, top: { value: new THREE.Color(0x14284a) }, hor: { value: new THREE.Color(0x9fb4cf) }, warm: { value: new THREE.Color(0xffb37a) }, night: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 sunDir, top, hor, warm; uniform float night; varying vec3 vd;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= .5; } return s; }
        void main(){ float y = max(vd.y, 0.); vec3 c = mix(hor, top, pow(y, .55));
          float s = max(dot(vd, sunDir), 0.); c += warm * pow(s, 6.) * .55 * (1. - y) + vec3(1., .9, .7) * pow(s, 400.) * 2.;
          vec2 cu = vd.xz / (vd.y + .1) * 1.2; float cl = .35 * smoothstep(.62, .82, fb(cu + vec2(5.3, 1.7))) /* target A: a clear December sky, only faint high cloud */ * smoothstep(.02, .18, vd.y) * (1. - night);
          c = mix(c, mix(hor * 1.08, vec3(1., .93, .86), .5) + warm * pow(s, 3.) * .4, cl * .7);
          vec2 g = floor(vd.xz / (vd.y + .3) * 260.); float st = step(.9965, h(g)) * smoothstep(.15, .5, vd.y) * night; c += st;
          gl_FragColor = vec4(c, 1.); }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), m); this.scene.add(this.sky);
    this.sunSprite = glowSprite(0xfff1d0, 140); this.scene.add(this.sunSprite);
    this.moon = new THREE.Group();
    const md = new THREE.Mesh(new THREE.CircleGeometry(14, 32), new THREE.MeshBasicMaterial({ color: 0xf3f1e6, fog: false }));
    this.moon.add(md, glowSprite(0xcfe0ff, 90, .6)); this.scene.add(this.moon);
    this.moonDisc = md;
  }
  buildLights() {
    const sc = this.scene;
    this.hemi = new THREE.HemisphereLight(0xa9c4ef, 0x7d8a9e, .9); /* ground colour = light bounced off snow (was a dark 0x2a3348) */ sc.add(this.hemi);
    const s = this.sun = new THREE.DirectionalLight(0xffe2b8, 3.2);
    s.castShadow = true; s.shadow.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048);
    const c = s.shadow.camera; c.left = -230; c.right = 230; c.top = 230; c.bottom = -230; c.near = 10; c.far = 1400;
    s.shadow.bias = -.0004; s.shadow.normalBias = .6; sc.add(s, s.target);
    this.tick.push(() => { if (this.shadowFocus) this.fitShadow(); });
  }
  // the sun's shadow map covers the whole valley (±230 units, 2 m a texel). Close to a small thing (the cable car on its ride)
  // it narrows around it, so its shadow is sharp and reads as its own (2026-11-03 judge: "a vague blob far from the cabin").
  // The casters along the sun ray (the ridge) stay inside the map's depth, so the ridge shadow on the slope stays right.
  fitShadow() {
    const f = this.shadowFocus, s = this.sun, c = s.shadow.camera, R = f ? f.r : 230;
    const ctr = f ? f.obj.getWorldPosition(this._fc ||= new THREE.Vector3()) : (this._f0 ||= new THREE.Vector3());
    s.target.position.copy(ctr); s.position.copy(ctr).addScaledVector(this.sunV, 600);
    if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix(); s.shadow.normalBias = .6 * R / 230; }
  }
  buildTerrain() {
    // 2026-11-03 judge: the open snow in the forest on the shaded south wall, seen from the square, read as lights. Fewer, smaller clearings there
    const fo = z => .14 * sstep(-30, -50, z), ft = z => 13 * sstep(-30, -50, z); /* and the forest climbs up to the sun line there (no pale band under it) */
    const W = 640, D = 460, nx = this.low ? 160 : 240, nz = this.low ? 115 : 172;
    // walk round (2026-11-30): rows 2.7 units apart could not draw the river's 24 m dip (the ice ribbon sank under the snow and Ingrid
    // stood in it). The rows are dense (0.4) across the river and its banks, z 10 to 22; elsewhere as before. src/open/places.js reads
    // the rows back (meshH), so her feet stand on the ground that is drawn, not on the formula H between two far rows.
    const zs = []; { const st = D / nz; let z = -220; while (z < 10) { zs.push(z); z += st; } for (z = 10; z < 22; z += .4) zs.push(z); for (z = 22; z < 240 - st * .5; z += st) zs.push(z); zs.push(240); }
    const g = new THREE.PlaneGeometry(W, D, nx, zs.length - 1); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = zs[Math.floor(i / (nx + 1))]; p.setZ(i, z); p.setY(i, H(x, z)); }
    g.userData.rows = zs; g.userData.nx = nx;
    g.computeVertexNormals();
    // vertex colour = the macro tint only (snow, the darker forest floor, the river ice); rock and relief come from the shader below
    const snow = new THREE.Color(0xf2f6fc), forest = new THREE.Color(0x5d6b66), river = new THREE.Color(0x9fb8c8);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), alt = sstep(30, 70, y), wood = (1 - alt) * sstep(4, 10, y) * sstep(.36, .5, fbm(x * .08, z * .08));
      c.copy(snow).lerp(forest, sstep(.33 - fo(z), .43 - fo(z), fbm(x * .08, z * .08)) * (1 - sstep(45 + ft(z), 62 + ft(z), y)) * sstep(2, 6, y) * (1 - sstep(9.5, 7, Math.abs(x)) * sstep(-88, -84, z) * sstep(-67, -71, z))); /* no forest on the mirror ledge (soft edges and only the ledge: a hard box read as a pale rectangle in the shade, 2026-11-03) */ /* forest weight (the shader paints crowns here) */
      if (y < -.15 && Math.abs(z - 16) < 2) c.copy(river);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // 3D loop: snow and Telemark rock painted in code. Snow on the flats, rock on the steep walls (triplanar, so cliffs don't smear),
    // relief bumped from each texture's height channel. The heights H() themselves are the lesson's physics and stay untouched.
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
    const U = this.terrainU = { snowMap: { value: snowTex() }, rockMap: { value: rockTex() }, uBump: { value: .8 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * normal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D snowMap, rockMap; uniform float uBump; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 wn = normalize(vWN), an = pow(abs(wn), vec3(4.)); an /= an.x + an.y + an.z;
          /* 1920 fps: 4 texture reads at most (was 8). One snow read; rock from the two planes the valley walls face (they run east-west, so x-facing walls are rare) */
          vec4 sn = texture2D(snowMap, vWP.xz * .55), sB = sn;
          vec4 rk = vec4(.5);
          if (wn.y < .9) { /* flat valley floor: no rock reads */
            float wz = an.z + an.x, wy = an.y; rk = (texture2D(rockMap, vWP.xy * .09) * wz + texture2D(rockMap, vWP.xz * .09) * wy) / (wz + wy);
            rk = mix(rk, texture2D(rockMap, vWP.xy * .6), .3 * (1. - an.y)); rk.rgb = mix(vec3(dot(rk.rgb, vec3(.333))), rk.rgb, .35); } /* grey rock: the lichen tint went brown in the gold sun */
          float sH = clamp((pow(dot(sn.rgb, vec3(.3333)), .4545) - .84) * 10.6, 0., 1.), sBH = clamp((pow(dot(sB.rgb, vec3(.3333)), .4545) - .84) * 10.6, 0., 1.), rH = clamp((pow(dot(rk.rgb, vec3(.3333)), .4545) - .24) * 5., 0., 1.); /* relief = brightness (the baked WebPs carry no alpha) */
          float rockW = smoothstep(.74, .54, wn.y /* round 9: more snow, rock only on the steeper cliffs (the photos: snow and grey crags) */ + (sBH - .5) * .28 + (rH - .5) * .25);
          rockW *= smoothstep(.15, .45, rH + .25 * (1. - wn.y)); /* snow clings on ledges: the rock shows in bands */
          /* painted crowns (photo targets): two jittered layers, irregular sizes, soft snow caps; faded near the camera, where the 3D trees take over (round 7 judges: a regular disc grid at eye level) */
          float fw = clamp((.93 - vColor.g) / .5, 0., 1.) * smoothstep(14., 45., length(vViewPosition));
          float crown = 0., capS = 0.;
          for (int L = 0; L < 2; L++) { vec2 cp = (L == 0 ? vWP.xz : mat2(.8, -.6, .6, .8) * vWP.xz + 17.3) * (L == 0 ? 1.7 : 2.3), ci = floor(cp), cf = fract(cp);
            float h1 = fract(sin(dot(ci, vec2(12.9898, 78.233))) * 43758.5), h2 = fract(sin(dot(ci, vec2(39.35, 11.13))) * 24634.6), h3 = fract(sin(dot(ci, vec2(7.7, 3.3))) * 9631.7);
            vec2 co = .5 + .42 * (vec2(h1, h2) - .5); float r = .2 + .2 * h3, cd = length((cf - co) * vec2(1., 1. + .3 * (h1 - .5)));
            float c = smoothstep(r + .06, r - .04, cd) * step(.3, h3); crown = max(crown, c); capS = max(capS, c * smoothstep(-.02, .2, (co.y - cf.y) * sign(wn.z) + .05)); }
          vec3 canopy = mix(diffuseColor.rgb * sn.rgb * .55, mix(vec3(.04, .07, .06), vec3(.62, .68, .76), capS * .45), crown);
          float tH = mix(sH * .35 + crown * fw * .5, rH, rockW);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb * sn.rgb * 1.02, canopy, fw), rk.rgb * vec3(.82, .84, .9), rockW);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition); vec2 dH = vec2(dFdx(tH), dFdy(tH)) * uBump;
            vec3 R1 = cross(sY, normal), R2 = cross(normal, sX); float fDet = dot(sX, R1) * faceDirection;
            normal = normalize(abs(fDet) * normal - sign(fDet) * (dH.x * R1 + dH.y * R2)); }`);
    };
    const t = this.terrain = new THREE.Mesh(g, m); t.receiveShadow = true; t.castShadow = true; this.scene.add(t);
    const sk = new THREE.PlaneGeometry(2600, 1700, 96, 64); sk.rotateX(-Math.PI / 2); sk.translate(0, 0, 10); const sp = sk.attributes.position, skc = new Float32Array(sp.count * 3).fill(.95);
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), inside = Math.abs(x) < 316 && z > -216 && z < 236; sp.setY(i, H(x, z) + (Math.abs(x) > 300 ? 8 * sstep(300, 900, Math.abs(x)) * fbm(x * .01, z * .01) : 0) - (inside ? 3 : 0)); }
    sk.setAttribute('color', new THREE.BufferAttribute(skc, 3)); sk.computeVertexNormals();
    const idx = sk.index.array, keep = [], inn = i => Math.abs(sp.getX(i)) < 316 && sp.getZ(i) > -216 && sp.getZ(i) < 236;
    for (let i = 0; i < idx.length; i += 3) if (!(inn(idx[i]) && inn(idx[i + 1]) && inn(idx[i + 2]))) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    sk.setIndex(keep); this.scene.add(new THREE.Mesh(sk, m));
    // forest: snow-laden spruces, three skirts each, clustered in stands (instanced: one draw call)
    const tree = spruceGeo(), N = this.low ? 3500 : 9500, /* target A: dense dark spruce on the lower slopes */ trees = new THREE.InstancedMesh(tree, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), N);
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), tc = new THREE.Color(); let k = 0, tries = 0;
    while (k < N && tries < N * 40) {
      tries++; const x = (Math.random() - .5) * 600, z = -150 + Math.random() * 330, y = H(x, z);
      if (Math.abs(z) < 27 || y > 58 + ft(z) || y < 2.5 || fbm(x * .08, z * .08) < .34 - fo(z) - .08 * (1 - sstep(10, 40, y))) continue;
      if (normalAt(x, z).y < .62 && Math.random() < .7) continue; // few trees on the cliffs
      if (Math.abs(x - u(PLAN.cable.x)) < 4 && z < -20 && z > -106) continue; // keep the cable-car line clear
      if (Math.abs(x) < 8 && z < -70 && z > -86) continue;     // and the mirror ledge
      if (Math.abs(x - u(PLAN.vemork.x) - 3) < 6 && z < -10 && z > -74) continue; // and the penstocks
      const s = .55 + Math.random() * .55; sc.set(s, s * (.85 + Math.random() * .5), s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28);
      mt.compose(new THREE.Vector3(x, y - .15, z), q, sc); trees.setMatrixAt(k, mt); trees.setColorAt(k++, tc.setHSL(.36 + Math.random() * .06, .2 + Math.random() * .15, .32 + Math.random() * .22) /* darker than the forest floor (round 8: pale ghost trees in the ride) */);
    }
    trees.count = k; trees.castShadow = false; trees.receiveShadow = true; /* the slope forest casts no shadows: it doubled 400k triangles and halved the 1920 frame rate; the slopes sit in the ridge shadow anyway */ this.scene.add(trees); this.trees = trees;
  }
  buildTown() {
    const body = new THREE.BoxGeometry(1, 1, 1); body.translate(0, .5, 0);
    const roof = gableRoof();
    const spots = []; this.ringAt = []; this.roofGeo = roof;
    const S = PLAN.streets, K = PLAN.square.keepClear, V = PLAN.vemork;
    // 3D loop: rows along the two streets with uneven gaps and small turns (the old layout was a perfect grid of boxes)
    for (let x = -170; x <= 170; x += 2.6) for (let z = -21; z <= 21; z += 2.4) {
      if (Math.abs(x) < u(K.x[1]) && Math.abs(z) < u(K.z[1])) continue; // the market square
      if (Math.abs(z - u(PLAN.river.z)) < 2.4) continue;               // river
      if (S.z.some(sz => Math.abs(z - u(sz)) < .9) || Math.abs(x % u(S.everyX)) < 2) continue; // streets
      const dens = Math.abs(x) < 60 ? .82 : Math.abs(x) < 120 ? .55 : .3;
      if (Math.random() > dens) continue;
      if (x < u(V.x) + 16 && x > u(V.x) - 16 && z < -4) continue; // Vemork plant lot
      if (FRONTS.some(f => Math.abs(x - f.x) < 2.2 && Math.abs(z - f.z) < f.w / 2 + 1)) continue; // room for the picture houses
      if (Math.abs(x) < u(PLAN.ring.x) && Math.abs(z) < u(PLAN.ring.z)) { this.ringAt.push([x + (Math.random() - .5) * .3, z]); continue; } // around the square: picture houses (buildRing)
      spots.push([x + (Math.random() - .5) * .9, z + (Math.random() - .5) * .5, (Math.random() - .5) * .16 + (Math.random() < .12 ? Math.PI / 2 : 0)]);
    }
    const N = spots.length, palette = [0x9b3324, 0x9b3324, 0xc8a24a, 0xe9e2d2, 0xd8d0bd, 0x6f8193, 0xb4562f, 0xe6dccb, 0x7d2a22];
    const wallM = new THREE.MeshStandardMaterial({ map: houseAtlas(), roughness: .85 }), topM = new THREE.MeshStandardMaterial({ color: 0xdfe5ee, roughness: .9 });
    const bodies = new THREE.InstancedMesh(body, [wallM, wallM, topM, topM, wallM, wallM], N); // box faces +x −x +y −y +z −z: no windows on the top
    const roofs = new THREE.InstancedMesh(roofSlopes(), new THREE.MeshStandardMaterial({ map: roofTex(), roughness: .9 }), N), ends = new THREE.InstancedMesh(gableEnds(), wallM, N);
    const capM = new THREE.MeshStandardMaterial({ map: rep(snowTex(), .6, .6), color: 0xf3f6fb, roughness: .95, emissive: 0x8fa6c4, emissiveIntensity: .16 }), caps = new THREE.InstancedMesh(roofSlopes(), capM, N), chimCap = new THREE.InstancedMesh(new THREE.BoxGeometry(.19, .06, .19).translate(0, .03, 0), capM, N);
    const chim = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, .55, .14).translate(0, .275, 0), new THREE.MeshStandardMaterial({ map: rep(stoneTex(), .3, .6), color: 0xd8a088, roughness: .9 }), N);
    // lit windows sit exactly on the atlas's painted windows (u .19 / .81, two floors)
    const winGeo = new THREE.PlaneGeometry(1, 1), win = new THREE.InstancedMesh(winGeo, new THREE.MeshBasicMaterial({ color: 0xffc56b }), N * 4);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), o = new THREE.Vector3(); let wi = 0, ci = 0;
    this.houseAt = [];
    spots.forEach(([x, z, ry], i) => {
      const row = Math.random() < .17, w = row ? 2.6 + Math.random() * 1.2 : 1.1 + Math.random() * .5, h = row ? .62 + Math.random() * .14 : .55 + Math.random() * .2, d = .85 + Math.random() * .2;   // walk round: two storeys of about 3 m (was 8-13.5 m walls, the windows 2.3 m tall)
      const y = H(x, z) - .05; q.setFromAxisAngle(Y, ry);
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d)); bodies.setMatrixAt(i, m); bodies.setColorAt(i, c.setHex(palette[i % palette.length]));
      const rh = .45 + Math.random() * .3; m.compose(new THREE.Vector3(x, y + h, z), q, new THREE.Vector3(w, rh, d)); roofs.setMatrixAt(i, m); ends.setMatrixAt(i, m); ends.setColorAt(i, c);
      m.compose(new THREE.Vector3(x, y + h + .035, z), q, new THREE.Vector3(w * 1.07, rh * 1.04, d * 1.13)); caps.setMatrixAt(i, m);
      if (Math.random() < .7) { o.set((Math.random() - .5) * w * .6, 0, (Math.random() - .5) * .3).applyQuaternion(q); m.compose(new THREE.Vector3(x + o.x, y + h, z + o.z), q, new THREE.Vector3(1, 1, 1)); chim.setMatrixAt(ci, m); m.compose(new THREE.Vector3(x + o.x, y + h + .55, z + o.z), q, new THREE.Vector3(1, 1, 1)); chimCap.setMatrixAt(ci++, m); }
      for (let k = 0; k < 4; k++) {
        if (Math.random() < .45) continue; const side = k < 2 ? 1 : -1;
        o.set((k % 2 ? .3125 : -.3125) * w, h * (Math.random() < .5 ? .34 : .73), side * (d / 2 + .01)).applyQuaternion(q);
        m.compose(new THREE.Vector3(x + o.x, y + o.y, z + o.z), new THREE.Quaternion().setFromAxisAngle(Y, ry + (side > 0 ? 0 : Math.PI)), new THREE.Vector3(w * .172, h * .234, 1)); win.setMatrixAt(wi++, m);
      }
      this.houseAt.push([x, z, w, h, ry, d]); // ry and d: the open valley (src/open/places.js) keeps Ingrid out of the houses
    });
    win.count = wi; chim.count = chimCap.count = ci;
    for (const o of [bodies, roofs, ends, chim, caps, chimCap]) { o.castShadow = true; o.receiveShadow = true; this.scene.add(o); }
    this.scene.add(win); this.townWindows = win;
    const yard = new THREE.InstancedMesh(spruceGeo(), this.trees.material, Math.ceil(N * .35)), ym = new THREE.Matrix4(); let yi = 0;
    for (const [x, z] of spots) { if (Math.random() > .35 || yi >= yard.count) continue; const tx = x + (Math.random() < .5 ? -1 : 1) * (.9 + Math.random() * .3), tz = z + (Math.random() - .5) * .8, s2 = .25 + Math.random() * .2; ym.compose(new THREE.Vector3(tx, H(tx, tz) - .05, tz), new THREE.Quaternion().setFromAxisAngle(Y, Math.random() * 6), new THREE.Vector3(s2, s2 * 1.2, s2)); yard.setMatrixAt(yi++, ym); }
    yard.count = yi; yard.castShadow = yard.receiveShadow = true; this.scene.add(yard);
    const FT = 900, ft = new THREE.InstancedMesh(spruceGeo(), this.trees.material, FT); let fi = 0, tries = 0;
    while (fi < FT && tries++ < FT * 30) {
      const x = (Math.random() - .5) * 330, z = (Math.random() - .5) * 48, near = Math.abs(x - u(V.x)) < 30 ? 1 : 0;
      if (Math.random() > .35 + .5 * near) continue;
      if (Math.abs(x) < u(K.x[1]) + 1.5 && Math.abs(z) < u(K.z[1]) + 1.5) continue;
      if (S.z.some(sz => Math.abs(z - u(sz)) < 1.4) || Math.abs(x % u(S.everyX)) < 1.6 || Math.abs(z - u(PLAN.river.z)) < 2.2) continue;
      if (Math.abs(x - u(V.x)) < u(V.len) / 2 + 2 && Math.abs(z - u(V.z)) < u(V.depth) / 2 + 2.5) continue;
      if (this.houseAt.some(([hx, hz, hw]) => Math.abs(hx - x) < hw / 2 + .6 && Math.abs(hz - z) < 1.1) || this.ringAt.some(([hx, hz]) => Math.abs(hx - x) < 1.6 && Math.abs(hz - z) < 1.6)) continue;
      const s2 = .3 + Math.random() * .35; ym.compose(new THREE.Vector3(x, H(x, z) - .05, z), new THREE.Quaternion().setFromAxisAngle(Y, Math.random() * 6), new THREE.Vector3(s2, s2 * (1 + Math.random() * .3), s2)); ft.setMatrixAt(fi++, ym);
    }
    ft.count = fi; ft.castShadow = ft.receiveShadow = true; this.floorTrees = ft; this.scene.add(ft);
    // fix round X (2026-11-29, finding 14): the streets were pale bands of the snow picture, so from the ridge the town had no streets.
    // Now ploughed packed snow, a little darker and sanded, with two wheel ruts and soft edges that fade into the snow (no hard band).
    const roadM = along => new THREE.MeshStandardMaterial({ map: rutsTex(along), color: 0xdfe3e8, roughness: .9, transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    const road = roadM(true), lane = roadM(false); road.map.repeat.set(340 / 3, 1); lane.map.repeat.set(1, 30 / 3);
    for (const sz of S.z.map(u)) { const r = new THREE.Mesh(new THREE.PlaneGeometry(340, 1.7).rotateX(-Math.PI / 2), road); r.position.set(0, .03, sz); r.receiveShadow = true; this.scene.add(r); }
    for (let x = -156; x <= 156; x += u(S.everyX)) { if (Math.abs(x) < 1) continue; const r = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 30).rotateX(-Math.PI / 2), lane); r.position.set(x, .03, -4); r.receiveShadow = true; this.scene.add(r); }
    this.buildRiver();
    this.buildVemork();
    // the old stone church in the west of town, with a slate spire
    const ch = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ map: rep(stoneTex(), .8, .5), color: 0xb0aaa0, roughness: .9 });
    const nave = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.4), stone); nave.position.y = .8;
    const nr = new THREE.Mesh(roof, new THREE.MeshStandardMaterial({ map: roofTex(), roughness: .9 })); nr.scale.set(2.4 / 1.1, 1.3, 1.4 / 1.16 * 1.05); nr.position.y = 1.6;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(.8, 2.6, .8), stone); tower.position.set(1.4, 1.3, 0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(.6, 1.8, 4), new THREE.MeshStandardMaterial({ color: 0x3c4a44, roughness: .55, metalness: .3 })); spire.position.set(1.4, 3.5, 0); spire.rotation.y = Math.PI / 4;
    ch.add(nave, nr, tower, spire); ch.position.set(u(PLAN.church.x), H(u(PLAN.church.x), u(PLAN.church.z)), u(PLAN.church.z)); ch.traverse(o => { o.castShadow = o.receiveShadow = true; }); this.scene.add(ch);
  }
  // Måna, frozen: a ribbon of blue-grey ice with snow drifted on its edges, sitting in the river's dip of H(); three plank bridges
  buildRiver() {
    // walk round (2026-11-30, picture 7): the ice was a see-through pale sheet 36 m wide that sank under the snow between the terrain's
    // far rows, and Ingrid stood in it. Now opaque ice, 26 m wide (where the dip is deeper than 1.2 m), on the dense rows, lying flat
    // at the level of its own banks' foot; nobody walks on it (src/open/places.js blocks it, the bridges cross it)
    const rz = u(PLAN.river.z), RW = 1.3, ice = new THREE.MeshStandardMaterial({ map: rep(iceTex(), 30, 1), color: 0xd6e2ec, roughness: .45, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
    const g = new THREE.PlaneGeometry(340, RW * 2, 340, 26).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = rz + p.getZ(i); p.setY(i, Math.max(H(x, z), H(x, rz + RW)) + .012); p.setZ(i, z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, ice); m.receiveShadow = true; m.name = 'river-ice'; this.scene.add(m); this.riverIce = { z: rz, half: RW };
    const wood = new THREE.MeshStandardMaterial({ map: rep(woodTex(), 1, .4), color: 0x8a6a50, roughness: .85 }), snowTop = new THREE.MeshStandardMaterial({ color: 0xeef3f9, roughness: .9 });
    for (const x of [-52, 0, 52]) {
      const b = new THREE.Group(), deck = new THREE.Mesh(new THREE.BoxGeometry(1.4, .08, 3.2), wood), cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, .03, 3.1), snowTop); deck.position.y = .12; cap.position.y = .175;
      b.add(deck, cap); for (const sx of [-.66, .66]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 3.2), wood); rl.position.set(sx, .32, 0); b.add(rl); for (const z of [-1.5, -.5, .5, 1.5]) { const po = new THREE.Mesh(new THREE.BoxGeometry(.05, .22, .05), wood); po.position.set(sx, .22, z); b.add(po); } }
      b.position.set(x, 0, rz); b.traverse(o => { o.castShadow = o.receiveShadow = true; }); this.scene.add(b);
    }
  }
  // Vemork power station (1911): a long hall of rough-cut stone with tall arched windows on a stone terrace, a taller turbine-hall end,
  // a snowy slate roof, and two riveted steel penstocks that follow the slope up to a valve house (anchor blocks every 60 m)
  buildVemork() {
    const V = PLAN.vemork, x0 = u(V.x), z0 = u(V.z), y0 = H(x0, z0), g = this.vemork = new THREE.Group(); g.position.set(x0, y0, z0); this.scene.add(g);
    const L = u(V.len), D = u(V.depth), Hh = u(V.h), fac = vemorkFacade();
    const glow = vemorkGlow(), lit = (rx) => ({ emissive: 0xffc27a, emissiveMap: rep(glow, rx, 1), emissiveIntensity: 1.15 });
    const longM = new THREE.MeshStandardMaterial({ map: rep(fac, 3, 1), roughness: .88, ...lit(3) }), endM = new THREE.MeshStandardMaterial({ map: rep(fac, 1, 1), roughness: .88, ...lit(1) });
    const roofM = new THREE.MeshStandardMaterial({ map: roofTex(), roughness: .9 }), stoneM = new THREE.MeshStandardMaterial({ map: rep(stoneTex(), 4, .5), roughness: .95 });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(L + 2, u(V.terrace), D + 2.4), stoneM); terrace.position.y = u(V.terrace) / 2 - .3;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(L, Hh, D), [endM, endM, roofM, roofM, longM, longM]); hall.position.y = u(V.terrace) - .3 + Hh / 2;
    const hr = new THREE.Mesh(this.roofGeo, roofM); hr.scale.set(L / 1.1, 2.4, D / 1.16 * 1.08); hr.position.y = u(V.terrace) - .3 + Hh;
    const tw = 3, tH = Hh * 1.35, tower = new THREE.Mesh(new THREE.BoxGeometry(tw, tH, D * 1.05), [endM, endM, roofM, roofM, new THREE.MeshStandardMaterial({ map: rep(fac, .75, 1), roughness: .88, ...lit(.75) }), new THREE.MeshStandardMaterial({ map: rep(fac, .75, 1), roughness: .88, ...lit(.75) })]);
    tower.position.set(-L / 2 + tw / 2 - .2, u(V.terrace) - .3 + tH / 2, 0);
    const tr = new THREE.Mesh(this.roofGeo, roofM); tr.rotation.y = Math.PI / 2; tr.scale.set(D * 1.05 / 1.1, 2.6, tw / 1.16 * 1.08); tr.position.set(tower.position.x, u(V.terrace) - .3 + tH, 0);
    g.add(terrace, hall, hr, tower, tr); g.traverse(o => { o.castShadow = o.receiveShadow = true; });
    // penstocks: tubes along the terrain, a little above it, on concrete anchor blocks
    const pipeM = new THREE.MeshStandardMaterial({ map: rep(pipeTex(), 14, 1), metalness: .45, roughness: .55 }), conc = new THREE.MeshStandardMaterial({ map: concreteTex(), roughness: .95 });
    const blocks = [];
    for (const px of V.penstocks.x.map(u)) {
      const pts = []; for (let z = u(V.penstocks.from); z >= u(V.penstocks.to); z -= 2) pts.push(new THREE.Vector3(px, Math.max(H(px, z), y0 + u(V.terrace)) + .45, z));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, .46, 12), pipeM); tube.castShadow = tube.receiveShadow = true; this.scene.add(tube);
      for (let i = 2; i < pts.length; i += 3) blocks.push(pts[i]);
    }
    const ab = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .8, .9), conc, blocks.length), mm = new THREE.Matrix4();
    blocks.forEach((p, i) => { mm.makeTranslation(p.x, p.y - .55, p.z); ab.setMatrixAt(i, mm); }); ab.castShadow = ab.receiveShadow = true; this.scene.add(ab);
    const top = new THREE.Vector3(u(V.penstocks.x[0] + 10), H(u(V.penstocks.x[0] + 10), u(V.penstocks.to)), u(V.penstocks.to));
    const vh = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 2.4), [endM, endM, roofM, roofM, endM, endM]); vh.position.copy(top).add(new THREE.Vector3(0, .8, -.6));
    const vr = new THREE.Mesh(this.roofGeo, roofM); vr.scale.set(4 / 1.1, 1.4, 2.4 / 1.16 * 1.08); vr.position.copy(vh.position).add(new THREE.Vector3(0, .8, 0));
    vh.castShadow = vr.castShadow = true; this.scene.add(vh, vr);
  }
  // ---- the market square (Torget): the stage of the whole game ----
  buildSquare() {
    const g = this.sq = new THREE.Group(); this.scene.add(g);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(u(PLAN.square.r) * 1.15, 64), new THREE.MeshStandardMaterial({ map: plazaTex(), bumpMap: rep(snowTex(), 9, 9), bumpScale: 2.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: .92 })); plaza.rotation.x = -Math.PI / 2; plaza.position.y = .02; plaza.receiveShadow = true; g.add(plaza);
    // the goal ring (painted on the snow when needed)
    const ring = this.goalRing = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.75, 48), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .95, depthWrite: false, fog: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .05; ring.visible = false; g.add(ring);
    const halo = glowSprite(0xffd36b, 7, .5); halo.position.y = .6; ring.add(halo); halo.position.set(0, 0, .6);
    this.tick.push((dt, t) => { if (ring.visible) { const k = 1 + Math.sin(t * 3) * .06; ring.scale.set(k, k, 1); } });
    // street lamp (a light source)
    const lamp = this.lamp = new THREE.Group(); lamp.position.set(3.2, 0, -3.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.025, .035, .5, 8), new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: .4, roughness: .5 })); pole.position.y = .25;
    this.lampGlass = [];
    const head = this.lampHead = new THREE.Mesh(new THREE.SphereGeometry(.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); head.position.y = .52;
    const lg = this.lampGlow = glowSprite(0xffd38a, .35, .7); lg.position.y = .52;   /* walk round: 3.5 m (was 9 m: with the true-size houses it stood out over the dark hill as a pale blob) */
    const pl = this.lampLight = new THREE.PointLight(0xffd7a0, 2.2, 7, 1.2); pl.position.y = .5;
    lamp.add(pole, head, lg, pl); g.add(lamp);
    const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
    gl.load('models/street_lamp.glb', ({ scene: m }) => { // Poly Haven "Street Lamp 01", CC0
      const bb = new THREE.Box3().setFromObject(m), k = .6 / (bb.max.y - bb.min.y);
      m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
      m.traverse(o => { if (o.isMesh) { o.castShadow = true; const mt = o.material; if (mt.transparent || /glass/i.test(mt.name)) { mt.emissive = new THREE.Color(0xffd79a); this.lampGlass.push(mt); } } });
      lamp.add(m); pole.visible = false; head.scale.setScalar(.55); this.setLamp(this.lampOn);
    }, undefined, () => {});
    // reflective road sign (only returns the lamp's light)
    const sign = this.sign = new THREE.Group(); sign.position.set(2.0, 0, -4.4); sign.rotation.y = -.35;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 6), pole.material); sp.position.y = .15;
    const tri = new THREE.Shape(); tri.moveTo(-.12, 0); tri.lineTo(.12, 0); tri.lineTo(0, .21); tri.lineTo(-.12, 0);
    const face = this.signFace = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: 0x7d838c, emissive: 0xfff2c8, emissiveIntensity: .9, roughness: .6, side: THREE.DoubleSide }));
    face.position.y = .3;
    const rim = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: 0x5a1a1c, emissive: 0xd8282e, emissiveIntensity: .6, side: THREE.DoubleSide })); rim.scale.setScalar(1.18); rim.position.set(.0, .285, -.004);
    sign.add(sp, face, rim); sign.traverse(o => { o.receiveShadow = true; }); g.add(sign); /* in the ridge shadow like everything else: without this the low sun lit the sign and it never went dark */
    // window with a candle (a light source)
    const house = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.2), new THREE.MeshStandardMaterial({ map: sidingWithWindow(), color: 0x9b3324, roughness: .85 })); house.position.set(-4.8, .65, -7.2); house.castShadow = house.receiveShadow = true; g.add(house);
    const hr = new THREE.Mesh(gableRoof(), new THREE.MeshStandardMaterial({ map: roofTex(), roughness: .9 })); hr.position.set(-4.8, 1.3, -7.2); hr.scale.set(2.2 / 1.1, 1.5, 1.2 / 1.16 * 1.08); hr.castShadow = true; g.add(hr);
    // its front is the red-house picture (Drive 19); the candle sits exactly on the picture's lower right window
    const wnd = this.candleWin = new THREE.Mesh(new THREE.PlaneGeometry(.26, .33), new THREE.MeshBasicMaterial({ color: 0xffb648 })); wnd.position.set(-4.2, .57, -6.575); g.add(wnd);
    const cg = this.candleGlow = glowSprite(0xffa640, .7, .9); cg.position.set(-4.2, .55, -6.5); g.add(cg);
    new THREE.TextureLoader().load('img/v02/house-red.webp', t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const w = 2.2, h = w * t.image.height / t.image.width;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .3, alphaTest: .5, roughness: .85, side: THREE.DoubleSide }));
      face.position.set(-4.8, 0, -6.585); face.castShadow = face.receiveShadow = true; g.add(face);
      hr.scale.x *= .96; hr.scale.y = 1; hr.position.z = -7.35; house.material.color.copy(wallColor(t.image) || house.material.color); // the painted roof leads at the front; the snowy roof covers the box behind it
      face.material.userData.glow = .3; (this.frontMats ||= []).push(face.material); if (this.stageLight?.intensity) this.setStage(this.stageLight.color);
    }, undefined, () => {});
    // cat's eyes (Nitzan, 2026-11-02, instead of the torch): a roadside reflector post by the lamp with two amber reflectors.
    // They seem to glow, but only send back the street lamp's light: when the lamp goes off they go dark with the sign (the misconception, tested).
    const ce = this.catEyes = new THREE.Group(); ce.position.set(2.6, 0, -2.4); ce.rotation.y = Math.atan2(-2.6, 3.6); // faces where the children stand
    const postTex = canvasTex(128, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#e9ebe8'); gr.addColorStop(.5, '#ffffff'); gr.addColorStop(1, '#dfe1de'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#121416'; c.beginPath(); c.moveTo(0, h * .06); c.lineTo(w, h * .02); c.lineTo(w, h * .27); c.lineTo(0, h * .31); c.fill(); /* black slanted head band, as on Norwegian road posts */
      for (let y = h * .34; y < h; y += 46) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, y, w, 2); } /* moulding ribs */
      c.fillStyle = '#2b4a8a'; c.fillRect(w * .3, h * .5, w * .4, h * .05); c.fillStyle = '#fff'; c.font = 'bold 14px sans-serif'; c.fillText('VEG', w * .36, h * .54); /* road-authority tag */
      const dirt = c.createLinearGradient(0, h * .65, 0, h); dirt.addColorStop(0, 'rgba(90,75,60,0)'); dirt.addColorStop(1, 'rgba(90,75,60,.55)'); c.fillStyle = dirt; c.fillRect(0, h * .65, w, h * .35);
      c.fillStyle = 'rgba(70,60,50,.35)'; for (let i = 0; i < 60; i++) c.fillRect(Math.random() * w, h * .7 + Math.random() * h * .3, 2 + Math.random() * 5, 1 + Math.random() * 3); });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.014, .019, .15, 6).translate(0, .075, 0), new THREE.MeshStandardMaterial({ map: postTex, roughness: .55, flatShading: true })); /* a moulded six-sided post, slightly tapered */
    const drift = new THREE.Mesh(new THREE.SphereGeometry(.05, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf3f6fb, roughness: .95 })); drift.scale.set(1, .35, .8); drift.position.z = .012; ce.add(drift);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.016, .015, .01, 6), new THREE.MeshStandardMaterial({ color: 0xf2f5fa, roughness: .95 })); cap.position.y = .155;
    // each eye: retro-reflector prisms (a honeycomb of facets) under amber glass, in a black bezel
    const eyeTex = canvasTex(128, 128, (c, w) => { c.fillStyle = '#7a3a00'; c.fillRect(0, 0, w, w); const r = 7;
      for (let y = 0; y < w + r; y += r * 1.5) for (let x = 0; x < w + r; x += r * 1.732) { const ox = x + ((y / (r * 1.5)) % 2 ? r * .866 : 0), g = c.createRadialGradient(ox - 2, y - 2, 1, ox, y, r); g.addColorStop(0, '#ffd27a'); g.addColorStop(1, '#c85a00'); c.fillStyle = g; c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(ox + Math.cos(a) * r * .92, y + Math.sin(a) * r * .92); } c.fill(); } });
    const eyeM = this.catEyeMat = new THREE.MeshStandardMaterial({ map: eyeTex, emissive: 0xffa22a, emissiveMap: eyeTex, emissiveIntensity: 1.6, roughness: .25, metalness: .1 });
    const bezM = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .5 });
    this.catEyeGlow = [];
    for (const x of [-.0085, .0085]) {
      const bez = new THREE.Mesh(new THREE.CircleGeometry(.0085, 20), bezM); bez.position.set(x, .118, .0168);
      const eye = new THREE.Mesh(new THREE.CircleGeometry(.0068, 20), eyeM); eye.position.set(x, .118, .0172);
      const gl = glowSprite(0xffa640, .07, .85); gl.position.set(x, .118, .024); this.catEyeGlow.push(gl);
      ce.add(bez, eye, gl);
    }
    ce.add(post, cap); ce.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(ce);
    this.tick.push((dt, t) => { cg.material.opacity = .8 + Math.sin(t * 9) * .1; });
    this.torchOn = false; this.lampOn = true;
    // benches & a few kids' snow figures for scale
    const bench = new THREE.Group(), bw = new THREE.MeshStandardMaterial({ map: rep(woodTex(), 1, .3), roughness: .8 }), bi = new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: .5, roughness: .5 });
    for (const [y, z, h] of [[.045, 0, .012], [.085, -.05, .03]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.5, h, .05), bw); b.position.set(0, y, z); bench.add(b); }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(.5, .012, .1), bw); seat.position.y = .045; bench.add(seat);
    for (const x of [-.21, .21]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.012, .1, .1), bi); l.position.set(x, .045, -.01); bench.add(l); }
    const snowTop = new THREE.Mesh(new THREE.BoxGeometry(.48, .01, .09), new THREE.MeshStandardMaterial({ color: 0xf3f6fb, roughness: .9 })); snowTop.position.y = .056; bench.add(snowTop);
    bench.position.set(u(PLAN.bench.x), 0, u(PLAN.bench.z)); bench.traverse(o => { o.castShadow = o.receiveShadow = true; }); g.add(bench); this.bench = bench;
    this.buildSquareProps(g);
  }
  // snowbanks pushed against the edges by the plough, kick-sleds (spark) by the doors, a split-rail fence and a covered woodpile.
  // Kept to the rim: the middle stays clear for the mirrors' light, the tap targets of part 1 and the part-4 flag view.
  buildSquareProps(g) {
    const snowM = new THREE.MeshStandardMaterial({ map: rep(snowTex(), 3, 3), color: 0xf4f7fc, roughness: .95 }); (this.snowMats ||= []).push(snowM); snowM.userData.base = snowM.color.clone();
    // fix round X (2026-11-29, finding 5: "hard-edged flat snow slabs"): a half-ellipsoid meets the ground at a right angle, so every
    // pile had a hard rim. The pile is now a drift: the same ellipsoid in its middle (to 0.8 of its radius, where people stand on it:
    // places.js bankY), then a long tail that reaches the ground flat at 1.4 (bankProfile), its outline irregular, its rim darkened to
    // the ground's own snow. Still a SphereGeometry (props.js finds the piles by it), more rings for the tail.
    const bank = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), p = bank.attributes.position, bc = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = Math.acos(Math.min(1, Math.max(0, y))) / (Math.PI / 2);
      const n = Math.sin(a * 3 + 1.3) * .08 + Math.sin(a * 7 - .4) * .05 + Math.sin(a * 13 + 2.1) * .025, rho = BANK_R * t * (1 + n * t), h = bankProfile(rho / (1 + n * t)) * (1 + .12 * Math.sin(a * 5 + 2) * (1 - t));
      p.setXYZ(i, Math.cos(a) * rho, h, Math.sin(a) * rho); const k = .9 + .1 * (1 - sstep(.55, 1, t)); bc[i * 3] = k * .97; bc[i * 3 + 1] = k * .98; bc[i * 3 + 2] = k; }
    bank.setAttribute('color', new THREE.BufferAttribute(bc, 3)); bank.computeVertexNormals();
    const bankM = snowM.clone(); bankM.vertexColors = true; this.snowMats.push(bankM); bankM.userData.base = snowM.userData.base;
    const spots = [[-7.6, -5.5, 1.4, .5], [-7.7, 1.2, 1.6, .5], [-7.6, 5.6, 1.2, .45], [7.6, -5.8, 1.3, .5], [7.7, 1.6, 1.5, .5], [7.6, 6, 1.2, .45], [-1.8, -7.4, 1.2, .4], [6.8, -7.2, 1, .4], [-2.5, 7.4, 1.6, .45], [2.6, 7.3, 1.4, .45],
      [-5.6, -5.2, .9, .6], [5.9, -4.6, .8, .55], [-6.2, -1.8, .7, .5], [6.4, -.8, .75, .5]]; // plough piles in view of the standing camera (clear of the candle and sign sight lines)
    const banks = new THREE.InstancedMesh(bank, bankM, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    spots.forEach(([x, z, l, w], i) => { q.setFromAxisAngle(Y, Math.abs(x) > 7 ? Math.PI / 2 : 0); m.compose(new THREE.Vector3(x, -.02, z), q, new THREE.Vector3(l, .16 + w * .1, w)); banks.setMatrixAt(i, m); });
    banks.castShadow = banks.receiveShadow = true; g.add(banks);
    // kick-sleds: a wooden seat on two long steel runners with a tall handle
    const wood = new THREE.MeshStandardMaterial({ map: rep(woodTex(), .4, .4), color: 0xb0603a, roughness: .7 }), steel = new THREE.MeshStandardMaterial({ color: 0x2b2f35, metalness: .7, roughness: .4 });
    const sled = () => { const k = new THREE.Group(); for (const x of [-.022, .022]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.004, .004, .2), steel); r.position.set(x, .003, .02); k.add(r); const h = new THREE.Mesh(new THREE.BoxGeometry(.004, .11, .004), steel); h.position.set(x, .06, -.06); h.rotation.x = -.15; k.add(h); }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(.05, .006, .045), wood); seat.position.set(0, .04, -.045); const bar = new THREE.Mesh(new THREE.BoxGeometry(.05, .006, .006), wood); bar.position.set(0, .115, -.075); k.add(seat, bar); k.traverse(o => { o.castShadow = true; }); return k; };
    for (const [x, z, r] of [[-6.9, -3.6, 1.2], [6.6, 2.9, -1.9], [-6.5, 4.2, 1.5], [4.9, -6.6, .3]]) { const k = sled(); k.position.set(x, 0, z); k.rotation.y = r; k.scale.setScalar(1.6); g.add(k); }
    // split-rail fence along the south-west corner, a woodpile under a snow cap by the candle house
    const rail = new THREE.MeshStandardMaterial({ map: rep(woodTex(), .3, 1), color: 0x8a6a50, roughness: .85 });
    for (let i = 0; i < 6; i++) { const x = -6.8 + i * .5, z = 6.6 + Math.sin(i) * .05; const post = new THREE.Mesh(new THREE.BoxGeometry(.03, .14, .03), rail); post.position.set(x, .07, z); g.add(post); if (i) for (const y of [.06, .11]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .018, .018), rail); b.position.set(x - .25, y, z); b.rotation.z = (i % 2 ? .04 : -.04); g.add(b); } }
    const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, .4, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: rep(woodTex(), .2, .2), color: 0xb08a66, roughness: .9 }), 18); let li = 0;
    for (let row = 0; row < 3; row++) for (let k = 0; k < 6 - row; k++) { m.makeTranslation(-6.3 + k * .062 + row * .031, .03 + row * .052, -6.55); logs.setMatrixAt(li++, m); }
    logs.count = li; logs.castShadow = true; g.add(logs);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(.45, .035, .1), snowM); cap.position.set(-6.15, .18, -6.55); g.add(cap);
    const stoneM = new THREE.MeshStandardMaterial({ map: rep(stoneTex(), .5, .3), color: 0xe2ddd4, roughness: .9 });
    const prof = [[0, 0], [.42, 0], [.44, .02], [.44, .09], [.4, .1], [.38, .06], [.12, .06], [.1, .2], [.13, .22], [.13, .26], [0, .26]].map(([x, y]) => new THREE.Vector2(x, y));
    const ftn = new THREE.Group(), basin = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), stoneM);
    const sn = new THREE.Mesh(new THREE.SphereGeometry(.4, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowM); sn.scale.set(1, .16, 1); sn.position.y = .075;
    const top = new THREE.Mesh(new THREE.SphereGeometry(.14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowM); top.scale.set(1, .5, 1); top.position.y = .26;
    ftn.add(basin, sn, top); ftn.visible = false; /* judged a dark slab from eye height; kept for a later picture-based version */ ftn.position.set(-2.4, 0, -1.8); ftn.scale.setScalar(1.7); /* a town fountain is ~7 m across; the square itself is 140 m */ ftn.traverse(o => { o.castShadow = o.receiveShadow = true; }); g.add(ftn);
    for (const [x, z, ry] of [[-3.3, -.5, 1.1]]) { const b = this.bench.clone(); b.position.set(x, 0, z); b.rotation.y = ry; b.scale.setScalar(1.6); g.add(b); }
    const tree = new THREE.Mesh(spruceGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); tree.position.set(-6.3, 0, -3.6); tree.scale.set(.42, .5, .42); tree.castShadow = true; g.add(tree);
  }
  setLamp(on) { this.lampOn = on; if (this.catEyeMat) { this.catEyeMat.emissiveIntensity = on ? 1.6 : 0; this.catEyeMat.color.setScalar(on ? 1 : .025); /* with no light to send back they go dark, like the sign */ for (const s of this.catEyeGlow) s.visible = on; } for (const m of this.lampGlass || []) m.emissiveIntensity = on ? 1.4 : 0; this.lampLight.intensity = on ? 2.2 : 0; this.lampGlow.visible = on; this.lampHead.material.color.set(on ? 0xffe2a8 : 0x3a3a3a); this.signFace.material.emissiveIntensity = on ? .9 : 0; this.sign.children[2].material.emissiveIntensity = on ? .6 : 0; }

  // ---- three heliostats on the north wall, ~450 m above the square ----
  buildMirrors() {
    this.mirrors = [];
    const mz = -77.6;
    [-3.2, 0, 3.2].forEach((x, i) => {
      const base = new THREE.Vector3(x, H(x, mz), mz);
      const g = new THREE.Group(); g.position.copy(base); this.scene.add(g);
      const { glass } = this.heliostat(g), pivot = glass.parent;
      const glint = glowSprite(0xffffff, 6, 0); glint.position.z = .2; pivot.add(glint);
      const spot = new THREE.SpotLight(0xfff0d0, 0, 1400, .03, .45, 0); spot.position.copy(base).add(new THREE.Vector3(0, 1.1, 0)); this.scene.add(spot, spot.target);
      const beamIn = this.beam(0xfff3d6), beamOut = this.beam(0xfff3d6);
      const decal = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      this.scene.add(decal);
      g.visible = false;
      this.mirrors.push({ i, g, pivot, glass, glint, spot, beamIn, beamOut, decal, tilt: 0, turn: 0, on: false, hit: null, pos: spot.position.clone() });
    });
    this.tick.push(() => { const c = this.camera.position; for (const M of this.mirrors) { const k = sstep(3, 12, c.distanceTo(M.pos)); for (const b of [M.beamIn, M.beamOut]) if (b.visible) b.material.opacity = (b.userData.op ?? 0) * k; } });
  }
  // one heliostat, built like the real Rjukan ones: concrete foot, galvanised post, a small solar panel for the motors,
  // a gearbox with a fork, and a steel frame carrying 12 mirror panels. The pivot's +z is the mirror's face.
  heliostat(g) {
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: .8, roughness: .42 }), dark = new THREE.MeshStandardMaterial({ color: 0x2b3036, metalness: .6, roughness: .5 }); // galvanised steel, lit by the sky's reflection
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, .16, 12), new THREE.MeshStandardMaterial({ map: concreteTex(), roughness: .95 })); foot.position.y = .02;
    // a concrete pad cut into the slope: flat top at the foot, its downhill face a retaining wall (the slope drops ~17 m across the ledge)
    const pad = new THREE.Mesh(padGeo(g.position), new THREE.MeshStandardMaterial({ map: rep(rockTex(), .5, .6), color: 0x9a9894, roughness: .95 }));
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.24, .08, 2.44).translate(0, -.04, .3), new THREE.MeshStandardMaterial({ map: rep(concreteTex(), .6, .6), color: 0xb8b6b0, roughness: .95 })); cap.receiveShadow = true; g.add(cap); pad.receiveShadow = pad.castShadow = true;
    const rail = new THREE.Group(), rm = new THREE.MeshStandardMaterial({ color: 0x6d747c, metalness: .6, roughness: .45 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, .02, .02), rm); bar.position.set(0, .22, 1.48); rail.add(bar);
    for (const x of [-1.05, -.35, .35, 1.05]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.025, .22, .025), rm); p.position.set(x, .11, 1.48); rail.add(p); }
    const shelf = new THREE.IcosahedronGeometry(1, 2), sp = shelf.attributes.position;
    for (let i = 0; i < sp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(sp, i), n = 1 + .22 * Math.sin(v.x * 5.1 + v.z * 3.7) + .14 * Math.sin(v.y * 7.3 - v.x * 4.1); v.multiplyScalar(n); sp.setXYZ(i, v.x * 1.5, Math.min(v.y, .1) * 1.6 - .5, v.z * 1.25 + .5); }
    shelf.computeVertexNormals(); const rockM = new THREE.MeshStandardMaterial({ map: rep(rockTex(), .8, .8), color: 0xa9a6a0, roughness: .95, flatShading: true }), sh = new THREE.Mesh(shelf, rockM); sh.receiveShadow = sh.castShadow = true;
    g.add(pad, rail, sh);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .95, 12), steel); post.position.y = .55; post.castShadow = true;
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .03, 12), steel); flange.position.y = .1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .32), steel); arm.position.set(.08, .45, .12); arm.rotation.x = -.3;
    const cells = canvasTex(128, 96, (c, w, h) => { c.fillStyle = '#1b2c55'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8ea4c8'; c.lineWidth = 2; for (let x = 0; x <= w; x += w / 6) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += h / 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(.34, .02, .24), new THREE.MeshStandardMaterial({ map: cells, metalness: .3, roughness: .25 }));
    panel.position.set(.1, .5, .28); panel.rotation.x = .55; g.add(foot, flange, post, arm, panel);
    // the gearbox on top turns the mirror left-right; the hub tilts it
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .18, 14), dark); gear.position.y = 1.0;
    const motor = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, .16), new THREE.MeshStandardMaterial({ color: 0xd9d4c4, roughness: .6 })); motor.position.set(-.14, 1.0, 0);
    g.add(gear, motor);
    const pivot = new THREE.Group(); pivot.position.y = 1.1; g.add(pivot);
    // back frame: rim + ribs, and the hub
    const rt = .04, S = 1.3, bars = [[0, S / 2, S, rt], [0, -S / 2, S, rt], [S / 2, 0, rt, S], [-S / 2, 0, rt, S], [0, 0, rt, S], [0, 0, S, rt], [-S / 4, 0, rt * .7, S], [S / 4, 0, rt * .7, S]];
    for (const [x, y, w, h] of bars) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), steel); b.position.set(x, y, -.03); pivot.add(b); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .34, 12), dark); hub.rotation.z = Math.PI / 2; hub.position.z = -.1; pivot.add(hub);
    // the glass: 4 x 3 panels with thin gaps; it shows a cold sky so it reads as a mirror, not a white card
    const glassTex = this.mirrorTex ||= canvasTex(512, 512, (c, w, h) => { // silvered panels: the map only darkens the gaps; the colour comes from the reflected sky
      c.fillStyle = '#eef3f8'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${.04 + Math.random() * .05})`; c.fillRect(Math.random() * w, Math.random() * h, 60, 3); }
      c.fillStyle = '#1d2228'; for (let i = 0; i <= 4; i++) c.fillRect(i * w / 4 - 4, 0, 8, h); for (let j = 0; j <= 3; j++) c.fillRect(0, j * h / 3 - 4, w, 8);
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), new THREE.MeshStandardMaterial({ map: glassTex, /* one material per mirror: it blazes alone */ metalness: 1, roughness: .07, emissive: 0xcfe2f6, emissiveMap: glassTex, emissiveIntensity: .32, envMapIntensity: 1.6 /* a silver sheen: from the square the mirrors read as bright panels, not dark blobs */ })); glass.position.z = .005; pivot.add(glass);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.26), new THREE.MeshStandardMaterial({ color: 0x6f767e, metalness: .5, roughness: .6 })); back.rotation.y = Math.PI; back.position.z = -.002; pivot.add(back);
    return { glass };
  }
  beam(color) {
    const geo = new THREE.CylinderGeometry(.18, .18, 1, 10, 1, true); geo.translate(0, .5, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.scene.add(m); return m;
  }
  setBeam(b, a, c, op = .35, w = 1) { const d = c.clone().sub(a), L = d.length(); b.position.copy(a); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); b.scale.set(w, L, w); b.material.opacity = op; b.userData.op = op; b.visible = op > 0; }
  // mirror normal from tilt (down/up) and turn (left/right), both in degrees. tilt 0 / turn 0 = facing due south, upright.
  mirrorNormal(M) { return normalOf(M.tilt, M.turn); }
  showMirrors(v) { for (const M of this.mirrors) M.g.visible = v; }
  // step 1: the light rule answers (light-core longThrow), this draws it; listeners (the event watcher) hear every update
  updateMirror(M) { const hit = this.drawMirror(M); for (const f of this.onMirror || []) f(M, hit); return hit; }
  drawMirror(M) {
    const n = this.mirrorNormal(M);
    M.pivot.lookAt(M.pivot.getWorldPosition(new THREE.Vector3()).add(n));
    if (!M.on) { M.spot.intensity = 0; M.beamIn.visible = M.beamOut.visible = false; M.decal.material.opacity = 0; M.glint.material.opacity = 0; M.hit = null; return null; }
    const s = this.sunV, T = longThrow(M.pos, n, s), lit = T.lit;
    this.setBeam(M.beamIn, M.pos.clone().addScaledVector(s, 260), M.pos, lit ? .22 : 0, 1.4);
    if (!lit || !T.facing) { M.spot.intensity = 0; M.beamOut.visible = false; M.decal.material.opacity = 0; M.glint.material.opacity = 0; M.hit = null; return null; }
    const r = T.r;
    M.r = r;
    const hit = T.hit;
    M.glint.material.opacity = .9;
    if (!hit) { M.spot.intensity = 0; this.setBeam(M.beamOut, M.pos, M.pos.clone().addScaledVector(r, 400), .3, 1.2); M.decal.material.opacity = 0; M.hit = null; return null; }
    this.setBeam(M.beamOut, M.pos, hit, .3, 1.2);
    M.spot.target.position.copy(hit); M.spot.intensity = 5; // was 9: three overlapping clipped the square to white M.spot.angle = Math.atan2(1.7, M.pos.distanceTo(hit));
    const nn = normalAt(hit.x, hit.z); M.decal.position.copy(hit).addScaledVector(nn, .06); M.decal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nn);
    const sl = 1 / Math.max(.25, Math.abs(r.dot(nn))); M.decal.scale.set(1.5, 1.5 * Math.min(sl, 4), 1); M.decal.lookAt(hit.clone().add(nn)); M.decal.material.opacity = .2;
    M.hit = hit; return hit;
  }
  // aim a mirror so its reflection lands on `target` (used to set starting states and to check the kid's answer)
  aimAt(M, target) {
    const n = aimNormal(this.sunV, M.pos, target);
    M.tilt = Math.asin(-n.y) / D2R; M.turn = Math.atan2(n.x, n.z) / D2R; return n;
  }

  // ---- Krossobanen (1928): cable from the valley floor up the north (sunny) side ----
  buildGondola() {
    const a = this.gA = new THREE.Vector3(40, H(40, -24) + 1.2, -24), b = this.gB = new THREE.Vector3(40, H(40, -100) + 1.3, -100);   // walk round: the cable ends 13 m above the snow, in the top chalet's wheel opening; the chalet stands on a rocky crag (walkfix.js cragUnder; was 22 m on a tower, then 5 m on a plinth)
    const stTex = stationTex();
    const stM = new THREE.MeshStandardMaterial({ map: stTex, roughness: .9 }), rfM = new THREE.MeshStandardMaterial({ map: roofTex(), roughness: .9 });
    for (const p of [a, b]) { const st = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 1.6), stM); st.position.copy(p).add(new THREE.Vector3(0, -.4, 0)); const rf = new THREE.Mesh(gableRoof(), rfM); rf.rotation.y = Math.PI / 2; rf.scale.set(1.6 / 1.1 * 1.1, 1.4, 2.2 / 1.16 * 1.1); rf.position.copy(st.position).add(new THREE.Vector3(0, .8, 0)); st.castShadow = st.receiveShadow = rf.castShadow = true; this.scene.add(st, rf); }
    const pts = [], N = 40; for (let i = 0; i <= N; i++) { const t = i / N, p = a.clone().lerp(b, t); p.y -= Math.sin(Math.PI * t) * 2.4; pts.push(p); }
    this.cableCurve = new THREE.CatmullRomCurve3(pts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(this.cableCurve, 60, .03, 4), new THREE.MeshBasicMaterial({ color: 0x15181c })); cable.castShadow = true; this.scene.add(cable); /* on the ride its shadow line leads to the cabin's */
    const lat = canvasTex(64, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#2a2e33'; c.lineWidth = 5; c.strokeRect(2, 0, w - 4, h); c.lineWidth = 3; for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 32); c.moveTo(w, y); c.lineTo(0, y + 32); c.stroke(); } });
    lat.wrapS = THREE.RepeatWrapping; lat.repeat.set(4, 1); /* one X brace per face (it wound round as a spiral) */
    const pyl = new THREE.MeshStandardMaterial({ map: lat, alphaTest: .5, side: THREE.DoubleSide, metalness: .4, roughness: .6 });
    for (const t of [.22, .5, .78]) { const q = this.cableCurve.getPoint(t), gy = H(q.x, q.z), hgt = q.y - gy + .15; const pm = new THREE.Mesh(new THREE.CylinderGeometry(.12, .45, hgt, 4, 1, true), pyl); pm.position.set(q.x, gy + hgt / 2 - .05, q.z); pm.rotation.y = Math.PI / 4; pm.castShadow = true; const arm = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .1), new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: .5 })); arm.position.set(q.x, q.y + .1, q.z); this.scene.add(pm, arm); }
    const cab = this.cabin = new THREE.Group(); this.buildCabin(cab, Math.atan2(b.y - a.y, a.z - b.z));
    this.scene.add(cab); this.setCabin(0);
  }
  // the 1928 Krossobanen cabin: red panel body with a window band and a door, a white roof, a hanger and a wheel trolley on the cable
  buildCabin(cab, slope) {
    const side = (door) => canvasTex(512, 384, (c, w, h) => {
      const red = c.createLinearGradient(0, 0, 0, h); red.addColorStop(0, '#d8492f'); red.addColorStop(1, '#9a2a1d'); c.fillStyle = red; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f1ece2'; c.fillRect(0, h * .08, w, 10); c.fillRect(0, h * .74, w, 8);
      const n = door ? 3 : 4, ww = (w - 40) / n;
      for (let i = 0; i < n; i++) {
        const x = 20 + i * ww + 8, y = h * .16, wh = h * .38, gl = c.createLinearGradient(x, y, x + ww, y + wh);
        gl.addColorStop(0, '#cfe2f2'); gl.addColorStop(.5, '#4f6b86'); gl.addColorStop(1, '#22344a');
        c.fillStyle = '#f1ece2'; c.fillRect(x - 5, y - 5, ww - 6, wh + 10); c.fillStyle = gl; c.fillRect(x, y, ww - 16, wh);
      }
      if (door) { const x = w - 20 - ww + 10; c.fillStyle = '#7f2216'; c.fillRect(x, h * .14, ww - 20, h * .8); c.fillStyle = '#cfe2f2'; c.fillRect(x + 10, h * .2, ww - 40, h * .28); c.fillStyle = '#e7d9a8'; c.fillRect(x + ww - 44, h * .58, 10, 26); }
      c.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 6; x < w; x += 42) for (const y of [h * .11, h * .78, h * .95]) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); }
    });
    const end = canvasTex(384, 384, (c, w, h) => {
      c.fillStyle = '#b8361f'; c.fillRect(0, 0, w, h); c.fillStyle = '#f1ece2'; c.fillRect(0, h * .08, w, 10); c.fillRect(0, h * .74, w, 8);
      const gl = c.createLinearGradient(0, h * .16, w, h * .55); gl.addColorStop(0, '#d7e8f5'); gl.addColorStop(1, '#2b4058');
      c.fillStyle = '#f1ece2'; c.fillRect(34, h * .14, w - 68, h * .42); c.fillStyle = gl; c.fillRect(44, h * .17, w - 88, h * .36); c.fillStyle = '#f1ece2'; c.fillRect(w / 2 - 4, h * .17, 8, h * .36);
    });
    const mS = new THREE.MeshStandardMaterial({ map: side(false), roughness: .55 }), mD = new THREE.MeshStandardMaterial({ map: side(true), roughness: .55 }), mE = new THREE.MeshStandardMaterial({ map: end, roughness: .55 }), mR = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: .5 });
    // long axis along the cable (z). Box faces: +x, -x, +y, -y, +z, -z
    const body = new THREE.Mesh(new THREE.BoxGeometry(.56, .58, .82), [mD, mS, mR, mR, mE, mE]); body.position.y = -.6; body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .86, 18, 1, false, -Math.PI / 2, Math.PI), mR); roof.rotation.x = Math.PI / 2; roof.scale.set(1, 1, .28); roof.position.y = -.31;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .86), new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: .7 })); skirt.position.y = -.9;
    const steel = new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: .6, roughness: .4 });
    const hang = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .3, 8), steel); hang.position.y = -.14;
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(.09, .02, 6, 12, Math.PI), steel); yoke.position.y = -.27; yoke.rotation.z = Math.PI;
    const trolley = new THREE.Group(); trolley.rotation.x = slope;
    trolley.add(new THREE.Mesh(new THREE.BoxGeometry(.06, .06, .42), steel));
    for (const z of [-.16, .16]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .04, 14), new THREE.MeshStandardMaterial({ color: 0x5b6168, metalness: .8, roughness: .3 })); wh.rotation.z = Math.PI / 2; wh.position.set(0, .05, z); trolley.add(wh); }
    cab.add(body, roof, skirt, hang, yoke, trolley);
  }
  setCabin(t) { const p = this.cableCurve.getPoint(t); this.cabin.position.copy(p); this.cabinT = t; return p; }

  // ---- part 4: festival corner of the square: three flags, a snowman, a coloured stage light, a crystal ----
  buildFestival() {
    const g = this.fest = new THREE.Group(); g.position.set(-1.2, 0, -5.6); g.visible = false; this.scene.add(g);
    // one big Norwegian flag: three colours in one cloth, so every stage light tells a different story.
    // The red has no blue in it and the blue no red, so under a coloured light each part really goes dark (Jonatan, v02).
    const flagTex = canvasTex(440, 320, (c) => { c.fillStyle = '#c80000'; c.fillRect(0, 0, 440, 320); c.fillStyle = '#ffffff'; c.fillRect(120, 0, 80, 320); c.fillRect(0, 120, 440, 80); c.fillStyle = '#002a8a'; c.fillRect(140, 0, 40, 320); c.fillRect(0, 140, 440, 40); });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.15, 8), new THREE.MeshStandardMaterial({ color: 0xdedede })); pole.position.set(-.8, .575, 0);
    const cloth = this.norway = new THREE.Mesh(new THREE.PlaneGeometry(.92, .67, 12, 1), new THREE.MeshStandardMaterial({ map: flagTex, roughness: .8, side: THREE.DoubleSide })); cloth.position.set(-.32, .8, 0);
    g.add(pole, cloth); this.flags = { norway: cloth };
    const sm = this.snowman = new THREE.Group(), wm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 });
    [[.2, .2], [.14, .5], [.1, .72]].forEach(([r, y]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), wm); s.position.y = y; sm.add(s); });
    const coal = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .7 }), carrot = new THREE.MeshStandardMaterial({ color: 0xe0701e, roughness: .6 }), twig = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: .9 });
    for (const [x, y, z] of [[-.035, .75, .088], [.035, .75, .088], [0, .55, .135], [0, .48, .138], [0, .41, .13]]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.013, 8, 6), coal); e.position.set(x, y, z); sm.add(e); }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.016, .09, 8).rotateX(Math.PI / 2), carrot); nose.position.set(0, .72, .135); sm.add(nose);
    for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.006, .009, .3, 5), twig); arm.position.set(sx * .23, .56, 0); arm.rotation.z = sx * -1.05; sm.add(arm); const fork = new THREE.Mesh(new THREE.CylinderGeometry(.004, .005, .08, 4), twig); fork.position.set(sx * .35, .66, 0); fork.rotation.z = sx * -.4; sm.add(fork); }
    sm.position.set(2.1, 0, .2); sm.rotation.y = -.35; sm.traverse(o => { o.castShadow = true; }); g.add(sm);
    { const cp = cloth.geometry.attributes.position, x0 = Float32Array.from({ length: cp.count }, (_, i) => cp.getX(i)); this.tick.push((dt, t) => { if (!g.visible) return; for (let i = 0; i < cp.count; i++) { const k = (x0[i] + .46) / .92; cp.setZ(i, Math.sin(x0[i] * 7 - t * 2.2) * .035 * k); } cp.needsUpdate = true; cloth.geometry.computeVertexNormals(); }); }
    // the stage lamp stands in view, on the left (2026-11-03 judge: "a pool of light with no visible source, and no shadows"):
    // a black can on a tripod, its lens glows in the light's colour, a faint beam to the flag, and the flag and the snowman cast shadows
    const stage = this.stageLight = new THREE.SpotLight(0xffffff, 0, 6, .58, .45, .6); stage.position.set(-1.4, 1.05, .7); stage.target.position.set(.15, .4, .05); g.add(stage, stage.target);
    stage.castShadow = true; stage.shadow.mapSize.set(1024, 1024); stage.shadow.bias = -.0006; stage.shadow.normalBias = .01; stage.shadow.camera.near = .1; stage.shadow.camera.far = 8;
    pole.castShadow = cloth.castShadow = true;
    { const fx = this.stageLamp = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: 0x1b1d21, metalness: .5, roughness: .45 });
      const head = new THREE.Group(); head.position.copy(stage.position); head.lookAt(stage.target.position.clone().add(g.position)); /* aimed in world space below */
      const can = new THREE.Mesh(new THREE.CylinderGeometry(.075, .095, .26, 18, 1, true).rotateX(Math.PI / 2), blk), back = new THREE.Mesh(new THREE.CircleGeometry(.075, 18).rotateY(Math.PI), blk); back.position.z = -.13;
      const lens = this.stageLens = new THREE.Mesh(new THREE.CircleGeometry(.088, 24), new THREE.MeshBasicMaterial({ color: 0x15171a })); lens.position.z = .131;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.092, .01, 6, 24), blk); rim.position.z = .13;
      const glow = this.stageGlow = glowSprite(0xffffff, .55, .9); glow.position.z = .2; glow.visible = false;
      const yoke = new THREE.Mesh(new THREE.TorusGeometry(.11, .008, 5, 16, Math.PI), blk); yoke.rotation.z = Math.PI;
      head.add(can, back, lens, rim, glow, yoke);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.012, .014, stage.position.y, 8), blk); mast.position.set(stage.position.x, stage.position.y / 2, stage.position.z);
      fx.add(head, mast);
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4, leg = new THREE.Mesh(new THREE.CylinderGeometry(.007, .009, .42, 5), blk); leg.position.set(stage.position.x + Math.cos(a) * .11, .19, stage.position.z + Math.sin(a) * .11); leg.lookAt(stage.position.x + Math.cos(a) * .3, -.2, stage.position.z + Math.sin(a) * .3); leg.rotateX(Math.PI / 2); fx.add(leg); }
      // the beam: a soft additive cone from the lens toward the flag, only visible a little (light in clear air hardly shows)
      const len = stage.position.distanceTo(stage.target.position), bg = new THREE.CylinderGeometry(.08, len * Math.tan(.42), len, 28, 1, true); bg.translate(0, -len / 2, 0); bg.rotateX(-Math.PI / 2);
      const bt = canvasTex(64, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
      const beam = this.stageBeam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: bt, color: 0xffffff, transparent: true, opacity: .04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.copy(stage.position); beam.lookAt(stage.target.position.clone().add(g.position)); beam.visible = false; /* lookAt after g is placed: see below */
      fx.add(beam); g.add(fx);
      this._aimStage = () => { g.updateMatrixWorld(true); const tw = g.localToWorld(stage.target.position.clone()); head.lookAt(tw); beam.lookAt(tw); };
      this._aimStage();
    }
    // the hanging crystal (prism) and its rainbow fan on the snow
    // a real glass prism: bevelled triangle, refracting glass with rainbow edges, hanging on a thread
    const pr = this.prism = new THREE.Group(), tri = new THREE.Shape(), R = .3;
    for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 3, x = Math.cos(a) * R, y = Math.sin(a) * R; if (i) tri.lineTo(x, y); else tri.moveTo(x, y); }
    const pg = new THREE.ExtrudeGeometry(tri, { depth: .56, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 }); pg.translate(0, 0, -.28); pg.rotateY(Math.PI / 2);
    const glassM = new THREE.MeshPhysicalMaterial({ color: 0xf2fbff, metalness: 0, roughness: .04, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, transparent: true, opacity: .55, emissive: 0xbfe9ff, emissiveIntensity: .3, side: THREE.DoubleSide, depthWrite: false });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(pg, 30), new THREE.LineBasicMaterial({ color: 0xffffff }));
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.4, 4), new THREE.MeshBasicMaterial({ color: 0x3a3a3a })); thread.position.y = R + .7;
    const tiltG = new THREE.Group(); tiltG.rotation.set(.25, .6, 0); tiltG.add(new THREE.Mesh(pg, glassM), edges); // turned so a triangle end shows
    pr.add(tiltG, thread, glowSprite(0xdff4ff, 1.4, .45)); pr.visible = false; this.scene.add(pr);
    const rb = canvasTex(256, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); ['#ff2a2a', '#ff8a00', '#ffe600', '#2bd52b', '#1e90ff', '#3b2bd6', '#9b2bd6'].forEach((s, i, a) => gr.addColorStop(i / (a.length - 1), s)); c.fillStyle = gr; c.fillRect(0, 0, w, h); const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.95)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = v; c.fillRect(0, 0, w, h); });
    const fan = this.rainbow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), new THREE.MeshBasicMaterial({ map: rb, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.scene.add(fan);
    const bank = this.bank = new THREE.Mesh(new THREE.BoxGeometry(3.9, 2.4, .24), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .95 })); bank.visible = false; bank.receiveShadow = true; this.scene.add(bank);
  }
  // ---- the town comes alive as parts are finished (v02 reward): windows, chimney smoke, villagers, a market stall, flags ----
  buildLife() {
    const win = this.townWindows, all = [], m = new THREE.Matrix4(), r = rngSeed(7);
    for (let i = 0; i < win.count; i++) { win.getMatrixAt(i, m); all.push(m.clone()); }
    this.winAll = all; this.winOrder = all.map((_, i) => i).sort(() => r() - .5);
    const g = this.life = new THREE.Group(); this.scene.add(g);
    // chimney smoke over the houses around the square
    this.smoke = [];
    for (const [x, z] of [[-4.8, -7.2], [6, -8.4], [-7.5, 5.2], [8.4, 4.6]]) for (let k = 0; k < 4; k++) {
      const s = glowSprite(0xc9d2dc, .9, 0); s.material.blending = THREE.NormalBlending; s.userData = { x, z, k }; g.add(s); this.smoke.push(s);
    }
    this.tick.push((dt, t) => { for (const s of this.smoke) { if (!s.visible) continue; const { x, z, k } = s.userData, p = (t * .12 + k / 4) % 1; s.position.set(x + Math.sin(t * .4 + k) * .3 * p, 2.3 + p * 3, z); s.material.opacity = .22 * (1 - p) * this.smokeOn; s.scale.setScalar(.6 + p * 1.6); } });
    // villagers: ChatGPT cut-outs (no code figures, Jonatan 2026-10-27). A file that is not there yet is simply skipped.
    // Spots keep the line from the part-4 camera to the flag and snowman clear.
    this.folk = [];
    const spots = [[-4.4, 1.0], [3.8, 2.2], [5.3, -3.6], [-5.6, -1.4], [1.6, 3.8], [-2.8, 3.6], [6.2, .4], [-6.4, 2.6], [4.4, 4.6], [-4.6, 5.0], [2.9, -4.9], [7.0, -2.0]];
    const people = ['mother', 'sled', 'worker', 'girl']; // Drive images 24, 25, 26, 23
    spots.forEach(([x, z], i) => new THREE.TextureLoader().load(`img/v02/${people[i % people.length]}.webp`, t => {
      t.colorSpace = THREE.SRGBColorSpace; const h = .2 * (.92 + r() * .16), w = h * t.image.width / t.image.height;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .25, alphaTest: .5, roughness: .9, side: THREE.DoubleSide }));
      m.geometry.translate(0, h / 2, 0); m.position.set(x, H(x, z), z); m.castShadow = true; m.userData.k = i; g.add(m); this.folk.push(m);
      this.alive(this.aliveN || 0);
    }, undefined, () => {}));
    this.tick.push(() => { for (const p of this.folk) if (p.visible) p.rotation.y = Math.atan2(this.camera.position.x - p.position.x, this.camera.position.z - p.position.z); });
    // a market stall (n ≥ 3)
    const stall = this.stall = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .5), [0, 0, 0, 0, 0, 0].map(() => new THREE.MeshStandardMaterial({ map: awningTex(), roughness: .8 }))); top.position.y = .62; top.rotation.x = .12;
    const table = new THREE.Mesh(new THREE.BoxGeometry(.8, .3, .4), new THREE.MeshStandardMaterial({ map: rep(woodTex(), 1.5, 1), roughness: .8 })); table.position.y = .15;
    stall.add(top, table); for (const sx of [-.4, .4]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .62, 6), table.material); post.position.set(sx, .31, -.2); stall.add(post); }
    stall.position.set(4.6, 0, 1.4); stall.rotation.y = -.6; stall.visible = false; g.add(stall);
    // Norwegian flags around the square (n = 4)
    const flagTex = canvasTex(120, 88, (c) => { c.fillStyle = '#ba0c2f'; c.fillRect(0, 0, 120, 88); c.fillStyle = '#fff'; c.fillRect(32, 0, 24, 88); c.fillRect(0, 32, 120, 24); c.fillStyle = '#00205b'; c.fillRect(38, 0, 12, 88); c.fillRect(0, 38, 120, 12); });
    this.flagsUp = [];
    for (const [x, z] of [[-6.2, -2], [6.2, -2.4], [-5.6, 3.6], [5.8, 3.4]]) {
      const f = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.006, .009, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: .35 })); pole.position.y = .6;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.016, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd8aa3a, metalness: .9, roughness: .3 })); ball.position.y = 1.21; f.add(ball);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(.42, .31), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: .8 })); cloth.position.set(.22, 1.02, 0);
      f.add(pole, cloth); f.position.set(x, 0, z); f.rotation.y = Math.atan2(-x, -z) + Math.PI / 2 + (r() - .5) * .4; f.visible = false; g.add(f); this.flagsUp.push(f);
    }
    this.smokeOn = 0; this.alive(0);
  }
  // ---- v02: ChatGPT pictures in the town (1881 technique: a cut-out front on a solid box), and a villager cut-out ----
  buildFacades() {
    const load = (url, fn) => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; fn(t); }, undefined, () => {});
    const front = (url, { x, z, w, ry = 0, wall = 0x9a8f80, eave = .62, depth = 1.1, nave = 0 }) => load(url, t => {
      const h = w * t.image.height / t.image.width, y = H(x, z) - .04, g = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: this.stageLight?.intensity ? .04 : .3, alphaTest: .5, roughness: .85, side: THREE.DoubleSide })); // a soft glow from the picture itself, so its lit windows read at night
      face.material.userData.glow = .3; (this.frontMats ||= []).push(face.material); if (this.stageLight?.intensity) this.setStage(this.stageLight.color);
      face.position.y = h / 2; face.castShadow = true; face.receiveShadow = true;
      // walk round (merged gate try 2): the box only as wide as the picture's own walls (it stood out as grey strips beside them), and the
      // roof inside the box's front (its eave poked 2 cm through the picture: a black line across the smaller white house), its roof
      // texture repeated at the ring houses' size (the church's big roof read as one blank grey slab)
      const [sx0, sx1] = wallSpan(t.image, eave), bw = Math.max(.3, (sx1 - sx0) * w - .01), bx = ((sx0 + sx1) / 2 - .5) * w;
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw, h * eave, depth), new THREE.MeshStandardMaterial({ map: sidingWithWindow(), color: wallColor(t.image) || wall, roughness: .9 }));
      box.position.set(bx, h * eave / 2, -depth / 2 - .02); box.castShadow = box.receiveShadow = true;
      const rh = h * (1 - eave) / .45 * .75;
      const rf = new THREE.Mesh(roofSlopes(), new THREE.MeshStandardMaterial({ map: rep(roofTex(), Math.max(1, bw / 1.1), Math.max(1, Math.hypot(depth / 2, rh * .45) / .6)), roughness: .9 })); rf.scale.set(bw / 1.1, rh, depth / 1.16 * .98); rf.position.set(bx, h * eave, -depth / 2 - .03); rf.castShadow = true;
      const ge = new THREE.Mesh(gableEnds(), box.material); ge.scale.set(bw, rf.scale.y, depth * .98); ge.position.copy(rf.position); /* gable ends in the wall's siding, not dark slate stubs */
      // the church: its roof runs back along the nave (ridge nave × h over the eaves), its gable end hidden behind the picture's own
      // gable; across the front it stood up behind the picture as one big blank slab (merged gate try 2)
      if (nave) { rf.rotation.y = ge.rotation.y = Math.PI / 2; rf.scale.set(depth / 1.1, nave * h / .45, bw / 1.16 * .98); ge.scale.set(depth * .98, rf.scale.y, bw);
        rf.material.map = rep(roofTex(), Math.max(1, depth / 1.1), Math.max(1, bw / 1.2)); }
      g.add(box, rf, ge, face); g.position.set(x, y, z); g.rotation.y = ry; this.scene.add(g);
    });
    front('img/v02/cafe.webp', { x: 4.3, z: -7.6, w: u(PLAN.cafe.w), wall: 0xb9ad94, eave: .62 });
    front('img/v02/station.webp', { x: this.gA.x, z: this.gA.z + .9, w: 2.4, wall: 0x8c8a84, eave: .5, depth: 1.4 });
    for (const f of FRONTS) front(f.url, f);
    // the old man with the lantern: a cut-out that always turns to face the camera (y-axis only)
    load('img/v02/grandpa.webp', t => {
      const h = .19, w = h * t.image.width / t.image.height;
      const g = this.grandpa = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .9, side: THREE.DoubleSide }));
      g.geometry.translate(0, h / 2, 0); g.position.set(2.5, 0, -1.6); g.castShadow = true; g.visible = (this.aliveN || 0) >= 1; this.scene.add(g);
      const glow = glowSprite(0xffb648, .18, .7); glow.position.set(-w * .26, h * .52, .01); g.add(glow);
      this.tick.push(() => { if (g.visible) g.rotation.y = Math.atan2(this.camera.position.x - g.position.x, this.camera.position.z - g.position.z); });
    });
  }
  // ---- the houses around the square: picture fronts on boxes (1881 technique), instanced: 3 draw calls per picture, not per house ----
  buildRing() {
    const r = rngSeed(11), bag = RING_KINDS.flatMap((k, i) => Array(k.n).fill(i)), Y = new THREE.Vector3(0, 1, 0);
    const houses = [];
    for (const [x, z] of this.ringAt) {
      const ns = Math.abs(z) - 7.5 > Math.abs(x) - 9; // which edge of the square it looks at
      const ry = ns ? (z > 0 ? Math.PI : 0) : (x > 0 ? -Math.PI / 2 : Math.PI / 2);
      const near = houses.filter(h => Math.hypot(h.x - x, h.z - z) < 3.6).map(h => h.kind); // never the same picture next door
      const ok = bag.filter(k => !near.includes(k)), pick = ok.length ? ok : bag;
      const kind = pick[Math.floor(r() * pick.length)]; r(); houses.push({ x, z, ry, kind, w: u(doorW(RING_KINDS[kind].url)) * (.96 + r() * .08), t: r(), flip: r() < .5, d: .95 }); // walk round: the door rule (plan.js doorW), was 1.65-2.15 wide
    }
    // side walls: painted planks, a stone foot and one lit window, tinted per house (no bare colour slabs at the corners)
    const siding = sidingWithWindow(), sidingOld = canvasTex(8, 8, (c, w, h) => {
      c.fillStyle = '#f4f0e8'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(60,40,30,.28)'; for (let x = 0; x < w; x += 11) c.fillRect(x, 0, 2, h);
      c.fillStyle = '#8d8a86'; c.fillRect(0, h * .86, w, h * .14); c.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 4; x < w; x += 18) c.fillRect(x, h * .88, 12, 6);
      c.fillStyle = '#fbfaf6'; c.fillRect(w * .36, h * .3, w * .28, h * .3);
      c.fillStyle = '#e9b866'; c.fillRect(w * .39, h * .33, w * .22, h * .24); c.fillStyle = '#fbfaf6'; c.fillRect(w * .49, h * .33, w * .02, h * .24); c.fillRect(w * .39, h * .44, w * .22, h * .02);
    });
    // merged gate (2026-11-30): at true width (the door rule) the houses round the square left gaps of 11-16 m where they had stood side by
    // side; a narrower house of another picture now fills every such gap in a row (not the streets and lanes, which are wider gaps)
    { const rows = new Map(), along = h => Math.abs(Math.sin(h.ry)) > .5 ? h.z : h.x, key = h => h.ry.toFixed(2) + ':' + (Math.abs(Math.sin(h.ry)) > .5 ? Math.round(h.x * 2) : Math.round(h.z * 2));
      for (const h of houses) (rows.get(key(h)) || rows.set(key(h), []).get(key(h))).push(h);
      const add = [];
      for (const row of rows.values()) { row.sort((p, q) => along(p) - along(q));
        for (let i = 0; i + 1 < row.length; i++) { const p = row[i], q = row[i + 1], gap = (along(q) - q.w / 2) - (along(p) + p.w / 2); if (gap < .45 || gap > 2.0) continue;
          const kinds = RING_KINDS.map((K, k) => ({ k, w: u(doorW(K.url)) })).filter(o => o.k !== p.kind && o.k !== q.kind && !/cafe/.test(RING_KINDS[o.k].url) && o.w + .06 <= gap).sort((o, o2) => o2.w - o.w);
          if (!kinds.length) continue; const K = kinds[0], m = along(p) + p.w / 2 + gap / 2, vert = Math.abs(Math.sin(p.ry)) > .5;
          const nx = vert ? (p.x + q.x) / 2 : m, nz = vert ? m : (p.z + q.z) / 2;
          if (houses.concat(add).some(o => o !== p && o !== q && Math.hypot(o.x - nx, o.z - nz) < .7)) continue;
          add.push({ x: nx, z: nz, ry: p.ry, kind: K.k, w: K.w * .98, t: r(), flip: r() < .5, d: .95 }); } }
      houses.push(...add); this.ringFilled = add.length; }
    this.doorList = () => { const dm = (url, w) => ({ name: url.split('/').pop().replace('.webp', ''), m: w * DOORS[url].asp * DOORS[url].door * 10 });   // walk round: every picture house's door in metres
      return [...houses.map(h => dm(RING_KINDS[h.kind].url, h.w)), ...FRONTS.map(f => dm(f.url, f.w)), dm('img/v02/cafe.webp', u(PLAN.cafe.w))]; };
    this.ringHouses = houses;   // walk round: src/open/places.js stands its boxes on these, qa/walk/measure.mjs reads the doors
    const loader = new THREE.TextureLoader();
    RING_KINDS.forEach((K, ki) => loader.load(K.url, t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const list = houses.filter(h => h.kind === ki); if (!list.length) return;
      const asp = t.image.height / t.image.width, n = list.length, wall = wallColor(t.image) || new THREE.Color(K.wall);
      const faceGeo = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, -.5);
      const fm = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: this.stageLight?.intensity ? 0 : .22, alphaTest: .5, roughness: .85, side: THREE.DoubleSide });
      const faces = new THREE.InstancedMesh(faceGeo, fm, n), boxes = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ map: siding, roughness: .9 }), n), roofs = new THREE.InstancedMesh(roofSlopes(), new THREE.MeshStandardMaterial({ map: roofTex(), roughness: .9 }), n), ends = new THREE.InstancedMesh(gableEnds(), boxes.material, n);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), off = new THREE.Vector3();
      list.forEach((h, i) => {
        const hh = h.w * asp, y = H(h.x, h.z) - .04, tint = K.tints[Math.floor(h.t * K.tints.length)], d = .95, eh = hh * K.eave;
        q.setFromAxisAngle(Y, h.ry);
        m.compose(new THREE.Vector3(h.x, y, h.z), q, new THREE.Vector3(K.mirror && h.flip ? -h.w : h.w, hh, 1)); faces.setMatrixAt(i, m); faces.setColorAt(i, c.setHex(tint));
        off.set(0, 0, -.02).applyQuaternion(q);
        m.compose(new THREE.Vector3(h.x + off.x, y, h.z + off.z), q, new THREE.Vector3(h.w * .96, eh, d)); boxes.setMatrixAt(i, m); boxes.setColorAt(i, c.copy(wall).multiply(new THREE.Color(tint)));
        off.set(0, 0, -d / 2 - .02).applyQuaternion(q);
        m.compose(new THREE.Vector3(h.x + off.x, y + eh, h.z + off.z), q, new THREE.Vector3(h.w * .96 / 1.1, .85, d / 1.16)); roofs.setMatrixAt(i, m);
        m.compose(new THREE.Vector3(h.x + off.x, y + eh, h.z + off.z), q, new THREE.Vector3(h.w * .96, .85, d)); ends.setMatrixAt(i, m); ends.setColorAt(i, c.copy(wall).multiply(new THREE.Color(tint)));
      });
      for (const o of [faces, boxes, roofs, ends]) { o.castShadow = o.receiveShadow = true; this.scene.add(o); }
      fm.userData.glow = .22; (this.frontMats ||= []).push(fm); if (this.stageLight?.intensity) this.setStage(this.stageLight.color);
    }, undefined, () => {}));
  }
  // n = parts finished (0..4). Idempotent: call it any time.
  alive(n) {
    n = Math.max(0, Math.min(4, n | 0)); this.aliveN = n;
    const win = this.townWindows, zero = new THREE.Matrix4().makeScale(0, 0, 0), keep = Math.round(this.winAll.length * (.35 + .16 * n));
    this.winOrder.forEach((idx, k) => win.setMatrixAt(idx, k < keep ? this.winAll[idx] : zero)); win.instanceMatrix.needsUpdate = true;
    this.smokeOn = n >= 1 ? 1 : 0; for (const s of this.smoke) s.visible = n >= 1;
    const folkN = [0, 0, 4, 8, 12][n]; this.folk.forEach(p => { p.visible = p.userData.k < folkN; });
    this.stall.visible = n >= 3; for (const f of this.flagsUp) f.visible = n >= 4;
    if (this.grandpa) this.grandpa.visible = n >= 1; // hidden in part 1, where his lantern would be a seventh light to find
    return n;
  }
  setStage(color) { // null = off
    this.stageLight.intensity = color ? 7 : 0; /* nearer the flag now (was 14 from above the viewer) */ if (color) this.stageLight.color.set(color);
    if (this.stageLens) { this.stageLens.material.color.set(color ?? 0x15171a); this.stageGlow.visible = this.stageBeam.visible = !!color; if (color) { this.stageGlow.material.color.set(color); this.stageBeam.material.color.set(color); } }
    for (const m of this.frontMats || []) { m.userData.glow ??= m.emissiveIntensity || .3; m.emissiveIntensity = color ? 0 : m.userData.glow; m.color.setScalar(color ? .12 : 1); } // part 4: only the stage lamp lights the scene
  }

  // ---- time of day / season ----
  setSun(day, hour) {
    this.day = day; this.hour = hour;
    const a = this.sunA = sunAngles(day, hour), s = this.sunV = sunDir(a);
    this.fitShadow();
    const el = a.el / D2R, day01 = sstep(-4, 12, el);
    this.sun.intensity = (3.4 + 3.4 * (1 - sstep(2, 10, el))) * sstep(-.5, 3, el); // 3D loop: a gentler low-sun boost (sunlit snow clipped to white)
    this.sun.color.setHSL(.055 + .045 * sstep(0, 15, el), 1, .5 + .25 * sstep(0, 20, el)); /* photo targets: a gold low sun on the wall */
    this.skyU.sunDir.value.copy(s);
    this.skyU.top.value.setHSL(.6, .55, .1 + .22 * day01);
    this.skyU.hor.value.setHSL(.6 - .02 * (1 - day01), .35, .32 + .38 * day01);
    this.skyU.warm.value.setHSL(.06, .9, .55 * (1 - .5 * day01));
    this.skyU.night.value = 1 - sstep(-6, 2, el);
    this.hemi.intensity = .25 + .62 * day01; /* 2026-11-03: deeper shade by day, so the ridge shadow on the town reads (was .85) */ this.hemi.color.setHSL(.6, .55, .58 + .2 * day01);
    this.scene.fog.color.copy(this.skyU.hor.value);
    this.sunSprite.position.copy(s).multiplyScalar(1500); this.sunSprite.visible = el > -2;
    this.renderer.toneMappingExposure = (.95 + .35 * (1 - day01)) * this.ad.exp;
    this.sun.intensity *= this.ad.sun; this.hemi.intensity *= this.ad.fill; this.scene.fog.density = .0024 * this.ad.fog; this.day01 = day01;
    if (this.envEl == null || Math.abs(a.el - this.envEl) > .03) { clearTimeout(this.envT); this.envT = setTimeout(() => this.updateEnv(), this.envEl == null ? 0 : 250); }
    for (const M of this.mirrors) this.updateMirror(M);
    for (const f of this.onSun || []) f(day, hour);   // step 1: the event watcher hears the sun move (after the mirrors)
  }
  setMoon(azDeg, elDeg) { const v = sunDir({ el: elDeg * D2R, az: azDeg * D2R }); this.moon.position.copy(v).multiplyScalar(1400); this.moon.lookAt(0, 0, 0); this.moon.visible = true; this.moonV = v; }
  // where the ridge shadow ends on the valley floor along x=0 at noon, in units (z)
  shadowEdgeZ() { for (let z = 26; z > -120; z -= .25) { const p = new THREE.Vector3(0, H(0, z) + .05, z); if (sunlit(p, this.sunV, 1)) return z; } return null; }

  // project a world point to CSS pixels
  toScreen(p) { const v = p.clone().project(this.camera), c = this.renderer.domElement; return { x: (v.x * .5 + .5) * c.clientWidth, y: (-v.y * .5 + .5) * c.clientHeight, behind: v.z > 1 }; }
}
