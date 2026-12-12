// The villagers who keep hours in "one day in Rjukan": the plumber (the grocery cellar until 11:30, the square until 13:00, then
// home) and the cable-car operator (at the top station until 13:00). Round 4 adds the baker (in the square from 11:00), the school
// children (shadow tag at break time), the café's table and chairs (out when the square is lit) and a neighbour (comes out when
// a careless beam lands on her house). ChatGPT cut-outs (no code figures), standing where the hour puts them and turned to the
// camera. Drawn as big as Ingrid is drawn at that spot.
import * as THREE from 'three';
import gsap from 'gsap';
import { PLACES, openness, collide, ground } from './places.js';
import { RM } from '../ui.js';
import { figGeo, contact, contactOpacity } from './figure.js';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
const lerp = (a, b, t) => a + (b - a) * t;
// where each one stands at a place: a step beside the marker, out of every house box
const SPOT = { plumber: { school: [.1, -.8], square: [1.7, -1.3] }, operator: { cable: [1.1, .5] }, kids: { square: [-2.2, 1.6], cable: [-1.3, 1.1] }, baker: { square: [2.6, -5.4] } };
export const WHO_IMG = { plumber: 'img/v02/worker.webp', operator: 'img/v02/grandpa.webp', baker: 'img/open/baker.webp', kids: 'img/open/kids.webp', neighbour: 'img/v02/mother.webp', chairs: 'img/open/cafe-set.webp', grandfather: 'img/open/people2/grandfather.webp',
  engineer: 'img/open/people2/engineer.webp', cafe: 'img/open/people2/cafe-owner.webp' };   // slice 5: the workshop's engineer and the café owner (rooms.js)
// slice 5: villagers with side and back pictures (people2/<file>-side|back.webp; the side pictures face the screen's right). The view that
// fits where the camera stands is shown: front, side (mirrored when they face the screen's left) or back. o.face = the way they face (radians)
const VIEWS = { grandfather: 'grandfather', engineer: 'engineer', cafe: 'cafe-owner' };
// slice 5: talk-panel faces (faces2/<who>-<neutral|curious|worried|pleased>.webp), a square portrait for a line with a matching mood
export const FACE = (id, mood = 'neutral') => `<img class="d-pv d-face" alt="" src="${asset(`img/open/faces2/${VIEWS[id] || id}-${mood}.webp`)}">`;   // grandfather: round 5 slice 4 (town.js)
const TALL = { kids: .8, chairs: .5, grandfather: 1 };   // walk round: true size (a grown-up 1.75 m; was Grandfather 2.15 m)  // against a grown-up (1.7 m): two children, a café table with chairs; slice 7: Grandfather a little bigger, so he reads at about 90 px from the start (1366x768)

export function makePeople(W) {
  const loader = new THREE.TextureLoader(), all = {};
  for (const id of Object.keys(WHO_IMG)) {
    const m = new THREE.MeshStandardMaterial({ alphaTest: .5, roughness: .9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .3 }); m.userData.asp = .4;
    loader.load(asset(WHO_IMG[id]), t => { t.colorSpace = THREE.SRGBColorSpace; m.map = m.emissiveMap = t; m.userData.asp = t.image.width / t.image.height; m.needsUpdate = true; }, undefined, () => {});
    const mesh = new THREE.Mesh(figGeo(), m); mesh.castShadow = true; mesh.visible = false; W.scene.add(mesh);   // round 6 B: up normals (lit the same from every side)
    mesh.userData.pick = { kind: 'person', id };                                                  // round 6 B: hover and click (src/open/pick.js)
    const blob = contact(); blob.visible = false; W.scene.add(blob);                              // round 6 B (design finding 30): a soft contact shadow
    all[id] = { mesh, blob, at: null, tall: TALL[id] || 1, face: null, mats: { front: m }, view: 'front' };
    if (VIEWS[id]) for (const v of ['side', 'back']) { const mv = m.clone(); mv.userData = { asp: .3 }; all[id].mats[v] = mv;
      loader.load(asset(`img/open/people2/${VIEWS[id]}-${v}.webp`), t => { t.colorSpace = THREE.SRGBColorSpace; mv.map = mv.emissiveMap = t; mv.userData.asp = t.image.width / t.image.height; mv.needsUpdate = true; }, undefined, () => {}); }
  }
  const R = new THREE.Vector3();
  // which picture fits the camera: the angle between the way they face and the way to the camera
  function view(o, cp) {
    if (o.face == null || !o.mats.side) return 1;
    const p = o.mesh.position, tx = cp.x - p.x, tz = cp.z - p.z, fx = Math.sin(o.face), fz = Math.cos(o.face), L = Math.hypot(tx, tz) || 1;
    const c = (fx * tx + fz * tz) / L, v = c > .5 ? 'front' : c < -.5 ? 'back' : 'side';
    if (v !== o.view) { o.view = v; o.mesh.material = o.mats[v]; }
    if (v !== 'side') return 1;
    R.setFromMatrixColumn(W.camera.matrixWorld, 0); return R.x * fx + R.z * fz >= 0 ? 1 : -1;     // facing the screen's right: as drawn
  }
  const size = (o, x, z) => { o.k = .175 * o.tall; };   // walk round (Jonatan: one metre scale): 1.75 m everywhere, no longer drawn 4.4 times bigger out in the valley
  // at = place id or null (gone)
  function place(id, at) {
    const o = all[id]; if (o.at === at) return; o.at = at; gsap.killTweensOf(o.mesh.position); o.mesh.visible = !!at; if (!at) return;
    const p = PLACES[at], [dx, dz] = SPOT[id]?.[at] || [1, 1], c = collide(p.x + dx, p.z + dz, .04);
    o.mesh.position.set(c.x, ground(c.x, c.z), c.z); size(o, c.x, c.z);
  }
  // anywhere (x, z), or walking there over `dur` seconds from where they stand
  function put(id, x, z, dur = 0, key = 'xz:' + x.toFixed(1) + ',' + z.toFixed(1)) {
    const o = all[id]; if (o.at === key && o.mesh.visible) return; const c = collide(x, z, .04);
    if (!dur || RM || !o.mesh.visible) { gsap.killTweensOf(o.mesh.position); o.mesh.position.set(c.x, ground(c.x, c.z), c.z); }
    else { const pp = o.mesh.position; gsap.to(pp, { x: c.x, z: c.z, duration: dur, ease: 'power1.inOut', onUpdate: () => { pp.y = ground(pp.x, pp.z); } }); }
    o.at = key; o.mesh.visible = true; size(o, c.x, c.z);
  }
  W.tick.push(() => { const cp = W.camera.position; for (const id in all) { const o = all[id]; if (!o.mesh.visible) continue; const fl = view(o, cp), m = o.mesh.material; const pr = o.press || 0, hp = Math.sin((o.hop || 0) * Math.PI) * .07; o.mesh.scale.set(o.k * m.userData.asp * fl * (1 + pr * .04), o.k * (1 - pr * .07 + hp), 1); /* round 6 B: a press squash, a little hop when clicked */ o.mesh.rotation.y = Math.atan2(cp.x - o.mesh.position.x, cp.z - o.mesh.position.z); m.side = THREE.DoubleSide; m.emissiveIntensity = .3 + .45 * (1 - (W.day01 ?? 1)) + (o.hi || 0);
    const wide = Math.max(.64, Math.min(1.2, m.userData.asp * 1.3)), pp = o.mesh.position; o.blob.position.set(pp.x, pp.y + (Math.hypot(pp.x, pp.z) < 8.2 ? .032 : .012), pp.z); /* over the square's plaza disc (y .02) */ o.blob.scale.set(o.k * wide, 1, o.k * .6); o.blob.rotation.y = o.mesh.rotation.y; o.blob.material.opacity = contactOpacity(W.day01); }
    for (const id in all) { const o = all[id]; o.blob.visible = o.mesh.visible; } });
  // slice 6: a pose picture for the front view (Grandfather holding out his hand for the glove: people2/grandfather-hand, R24); null = back to the usual
  const altT = {};
  function alt(id, file) { const o = all[id], m = o.mats.front; if (!m.userData.base && m.map) m.userData.base = [m.map, m.userData.asp]; if (!file) { if (m.userData.base && m.map !== m.userData.base[0]) { [m.map, m.userData.asp] = m.userData.base; m.emissiveMap = m.map; m.needsUpdate = true; } o.alt = null; return; }
    if (o.alt === file) return; o.alt = file; const use = t => { if (o.alt !== file) return; m.map = m.emissiveMap = t; m.userData.asp = t.image.width / t.image.height; m.needsUpdate = true; };
    if (altT[file]) use(altT[file]); else loader.load(asset(file), t => { t.colorSpace = THREE.SRGBColorSpace; altT[file] = t; use(t); }, undefined, () => {}); }
  return { place, put, all, alt, face(id, a) { all[id].face = a; }, view: id => all[id].view, img: id => WHO_IMG[id] };
}
