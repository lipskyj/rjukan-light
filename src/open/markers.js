// Place markers (round 6, round B; design finding 4). The flat yellow rings and the see-through columns are gone. A place is marked by
// something that belongs to the valley: a weathered wooden signpost (the owner's GPT cut-out, R39), turned to the camera like the
// villagers. The suggested next place gets the signpost with a small lit lantern, a soft warm light round the lantern and a warm pool
// of lantern light on the snow; out in the valley that lantern light is what she sees from afar (it grows with the distance, so it
// stays a small warm star, and it is hidden by the trees and slopes in front of it: depth tested). The other places she has not seen
// show a plain signpost only when she is near; the places she has seen show nothing (their names stay on the radar and the tags).
// Nothing shows in a cinematic moment (the time-lapse, the cable ride, the aiming view, the ending, a room): body.d-busy / d-ending /
// d-room-open, or a scene holding the camera (walker.st.hold).
// The suggestion: where she is walking to (a radar or name pick), else the place a "show me" points to, else the nearest place not
// seen yet. `next` says which, for the checks. all[id].g stays the group (the shot tools hide it), labelY and dist stay for the name tags.
import * as THREE from 'three';
import gsap from 'gsap';
import { RM } from '../ui.js';
import { PLACES, ORDER, openness, collide, ground } from './places.js';

const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);
export const COL = { open: 0xffc94a, seen: 0x9fdcf7, here: 0xb0bc22, way: 0x00aeef };
// the pictures [file, width, height, lantern x, lantern y (from the top)], in props3/manifest.json
const PIC = { plain: ['signpost-front', 208, 384], lamp: ['signpost-lantern', 231, 448, .704, .397] };
const POST_H = .22;   // walk round: 2.2 m, true size everywhere (was 2.7 m, and 4.4 times that in the valley)
//                                                  // 2.7 m: a signpost a little taller than a grown-up, as the villagers are drawn

export function makeMarkers(W, S, walker) {
  const loader = new THREE.TextureLoader(), cv = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tex = {}; for (const k in PIC) { tex[k] = loader.load(asset(`img/open/props3/${PIC[k][0]}.webp`)); tex[k].colorSpace = THREE.SRGBColorSpace; tex[k].anisotropy = 4; }
  const glowT = cv(128, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,246,214,1)'); r.addColorStop(.12, 'rgba(255,214,140,.85)'); r.addColorStop(.4, 'rgba(255,170,80,.28)'); r.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
  const poolT = cv(128, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,200,120,.55)'); r.addColorStop(.5, 'rgba(255,180,100,.22)'); r.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
  const geo = {}; for (const k in PIC) { const [, w, h] = PIC[k]; geo[k] = new THREE.PlaneGeometry(w / h, 1).translate(0, .5, 0); }
  const mat = k => new THREE.MeshStandardMaterial({ map: tex[k], emissiveMap: tex[k], emissive: 0xffffff, emissiveIntensity: .25, alphaTest: .5, roughness: .9, side: THREE.DoubleSide, transparent: true, opacity: 1 });
  const all = {};
  for (const id of ORDER) {
    const p = PLACES[id], g = new THREE.Group(); g.position.set(p.x, p.y, p.z); W.scene.add(g);
    // the post stands a step beside the spot (not where she stops), out of every house box
    const c = collide(p.x + (p.far ? .9 : .38), p.z + (p.far ? .5 : .22), .1), off = new THREE.Vector3(c.x - p.x, ground(c.x, c.z) - p.y, c.z - p.z);
    const post = new THREE.Group(); post.position.copy(off); g.add(post);
    const plain = new THREE.Mesh(geo.plain, mat('plain')), lamp = new THREE.Mesh(geo.lamp, mat('lamp')); plain.castShadow = lamp.castShadow = true; post.add(plain, lamp);
    plain.userData.pick = lamp.userData.pick = { kind: 'place', id };   // hover and click (src/open/pick.js)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 })); glow.renderOrder = 6; g.add(glow);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6 }));
    pool.position.set(off.x, off.y + (Math.hypot(c.x, c.z) < 8.2 ? .032 : .012), off.z); /* over the square's plaza disc */ pool.renderOrder = 2; g.add(pool);
    plain.visible = lamp.visible = false;
    all[id] = { p, g, post, plain, lamp, glow, pool, off, a: 0, lit: 0, k: 1, dist: 99, labelY: p.y + 1 };
  }
  // the waypoint (a tap on the snow): a small soft warm glow on the snow where she is going, not a ring
  const way = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolT, color: 0xbfe6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .9, polygonOffset: true, polygonOffsetFactor: -6 }));
  way.visible = false; way.renderOrder = 2; W.scene.add(way);
  function setWay(w, y) { way.visible = !!w && !w.id; if (way.visible) way.position.set(w.x, y + .012, w.z); }
  // arriving: the lantern light swells once
  function burst(id) { const m = all[id]; if (!m || RM) return; m.flash = 1; gsap.fromTo(m, { flash: 1 }, { flash: 0, duration: 1.1, ease: 'power2.out' }); }
  let next = null, hover = null;
  const cinematic = () => { const b = document.body.classList; return !!(walker?.st.hold || walker?.st.intro > 0 || b.contains('d-busy') || b.contains('d-ending') || b.contains('d-room-open')); };
  function pickNext() {
    const st = walker?.st; if (st?.way?.id && st.way.id !== S.at) return st.way.id;
    const gd = S.guide?.pl; if (gd && PLACES[gd] && gd !== S.at) return gd;
    if (!walker) return null; const P = walker.P; let best = null, bd = 1e9;
    for (const id of ORDER) { if (S.visited.includes(id) || id === S.at) continue; const p = PLACES[id], d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; best = id; } }
    return best;
  }
  const cam = new THREE.Vector3();
  W.tick.push((dt, t) => {
    cam.copy(W.camera.position); next = pickNext(); const hide = cinematic(), e = 1 - Math.pow(.004, Math.min(dt, .1));
    for (const id of ORDER) {
      const m = all[id], p = m.p, d = Math.hypot(cam.x - p.x, cam.y - p.y, cam.z - p.z); m.dist = d;
      const sug = id === next, seen = S.visited.includes(id), here = S.at === id;
      const k = THREE.MathUtils.clamp(d / (p.far ? 30 : 16), 1, p.far ? 6 : 3.2);
      m.labelY = p.y + (p.far ? 2.6 : .78) * k;                                                   // where the place's name floats (index.js draws it)
      // how strongly the post shows: the suggestion always (near or far), a place not seen only near, a seen place never; none in a scene
      const want = hide ? 0 : sug ? 1 : (!seen && !here && d < 14) ? .85 * THREE.MathUtils.clamp((14 - d) / 4, 0, 1) : 0;
      m.a += (want - m.a) * e; m.lit += ((hide || !sug || here ? 0 : 1) - m.lit) * e;
      const s = POST_H * (sug ? THREE.MathUtils.clamp(d / 10, 1, 1.8) : 1);   // the suggested post reads from across the square
      const lampOn = m.lit > .5 || (m.flash || 0) > .05, show = m.a > .02;
      m.lamp.visible = show && lampOn; m.plain.visible = show && !lampOn;
      const mesh = lampOn ? m.lamp : m.plain, mt = mesh.material, hv = hover === id ? 1 : 0;
      if (show) { m.post.scale.set(s * (1 + (m.press || 0) * .05), s * (1 - (m.press || 0) * .08), s); m.post.rotation.y = Math.atan2(cam.x - p.x - m.off.x, cam.z - p.z - m.off.z); mt.opacity = Math.min(1, m.a * 1.2); mt.alphaTest = mt.opacity < .99 ? .02 : .5; mt.emissiveIntensity = .25 + .5 * (1 - (W.day01 ?? 1)) + hv * .45; }
      // the lantern light: at the lantern near by; far off a small warm star that keeps its size on the screen
      const L = Math.max(m.lit, m.flash || 0), breathe = RM ? 0 : Math.sin(t * 2.4 + p.x) * .08;
      m.glow.visible = L > .02;
      if (m.glow.visible) { const [, w, h, lx, ly] = PIC.lamp, gs = s * (.8 + .6 * (m.flash || 0)) * Math.max(1, d / (p.far ? 30 : 25)) * (1 + breathe);
        m.glow.position.set(m.off.x + Math.cos(m.post.rotation.y) * (lx - .5) * (w / h) * s, m.off.y + (1 - ly) * s, m.off.z - Math.sin(m.post.rotation.y) * (lx - .5) * (w / h) * s);
        m.glow.scale.setScalar(gs); m.glow.material.opacity = L * (.85 + hv * .15); }
      m.pool.visible = L > .02 && d < 40; if (m.pool.visible) { m.pool.scale.setScalar(s * .95); m.pool.material.opacity = L * .8; }
    }
    if (way.visible) way.scale.setScalar(.16 * (1 + (RM ? 0 : Math.sin(t * 5) * .1)) * THREE.MathUtils.clamp(cam.distanceTo(way.position) / 6, 1, 8));
  });
  return { all, setWay, burst, get next() { return next; }, set hover(id) { hover = id; }, get hover() { return hover; } };
}
