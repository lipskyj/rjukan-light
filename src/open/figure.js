// Round 6, round B: what every cut-out figure (Ingrid, the villagers, the cat) shares.
//  - figGeo(): the standing picture plane with its normals pointing up. A billboard turned to the camera had its normal along the
//    view, so the moon and the sky lit her coat differently from every side (design finding 31: crimson from the side, orange from
//    the front). With an up normal a figure is lit like the snow she stands on, the same from every side.
//  - contact(): a soft dark oval on the snow under the feet (design finding 30: nobody touched the ground), the same in every figure:
//    darker and tighter in the middle, soft at the rim, a little darker in the shade than in the light.
import * as THREE from 'three';

export function figGeo() {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  n.needsUpdate = true; return g;
}
let blobT = null;
function blobTex() {
  if (blobT) return blobT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 2, 64, 64, 63); r.addColorStop(0, 'rgba(2,6,16,.8)'); r.addColorStop(.3, 'rgba(2,6,16,.58)'); r.addColorStop(.62, 'rgba(2,6,16,.22)'); r.addColorStop(1, 'rgba(2,6,16,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); blobT = new THREE.CanvasTexture(c);
  blobT.colorSpace = THREE.SRGBColorSpace;   // without it the dark navy was read as linear and came out the snow's own grey-blue: no shadow at all (the old one too)
  return blobT;
}
// a contact shadow: a flat soft oval, w wide and d deep (world units), laid on the ground by the caller
export function contact(w = 1, d = .6) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, fog: true }));
  m.scale.set(w, 1, d); m.renderOrder = 2; m.userData.base = [w, d]; return m;
}
// how dark a contact shadow is: full in the shade and at dusk, lighter in a bright day light (day01: 1 = full day)
export const contactOpacity = day01 => .62 + .3 * (1 - (day01 ?? 1));

// Round 6, fix round Y: a soft cyan glow marking a point on the ground (was a hard flat ring: the shadow-edge flag, her aiming mark, the
// last landing). Radius 1, a pale middle and a soft brighter band near the rim, fading out (the hand mirror's aim glow's look).
// onSlope: lie on the ground's slope (depth tested, pulled a little off the snow); otherwise level and drawn over everything (aim view).
const glowT = {};
function glowTex(kind) {
  if (glowT[kind]) return glowT[kind];
  // 'band': a pale middle and a soft brighter band near the rim (added light, for the dark town seen from the aiming view);
  // 'spot': a soft cyan light, densest in the middle, no band (for bright snow in the sun, where added light turns white)
  const stops = kind === 'spot' ? [[0, .62], [.3, .5], [.6, .24], [.82, .08], [1, 0]] : [[0, .26], [.4, .24], [.6, .46], [.72, .58], [.83, .32], [.93, .08], [1, 0]];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of stops) r.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (glowT[kind] = t);
}
const ZUP = new THREE.Vector3(0, 0, 1), NRM = new THREE.Vector3();
export function groundGlow({ color = 0x2cc4ff, opacity = .9, onSlope = false } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: glowTex(onSlope ? 'spot' : 'band'), color: onSlope ? 0x00a6e6 : color, transparent: true, opacity, depthWrite: false, depthTest: onSlope, fog: false,
    blending: onSlope ? THREE.NormalBlending : THREE.AdditiveBlending, polygonOffset: onSlope, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  if (!onSlope) m.quaternion.setFromUnitVectors(ZUP, NRM.set(0, 1, 0));
  m.userData.glow = true; return m;
}
// lay a ground glow at (x, z) on the height field Hf, along its slope, lifted `lift` off the snow along the slope's normal
export function layGlow(m, Hf, x, z, lift = .06) {
  const e = .25, y = Hf(x, z); NRM.set(-(Hf(x + e, z) - Hf(x - e, z)) / (2 * e), 1, -(Hf(x, z + e) - Hf(x, z - e)) / (2 * e)).normalize();
  m.quaternion.setFromUnitVectors(ZUP, NRM); m.position.set(x, y, z).addScaledVector(NRM, lift);
}
