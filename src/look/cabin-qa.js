// QA scenario (2026-12-01, Jonatan: "the inside of the telepheric: Ingrid walks into the cabin, how does it look inside, to the window?").
// Not game content: look.html?cabin=1 adds a minimal interior to the existing Krossobanen cabin (inner walls with the window band open,
// a plank floor, benches, handrails, a ceiling lamp) and Ingrid's existing cutouts, so the painted-realism look can be judged on an
// interior with a view out. The cabin's outside, the cable and the stations are the game's own.
import * as THREE from 'three';
import { woodTex } from '../tex3d.js';
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export function cabinQA(world, IH = .17) {
  const cab = world.cabin, g = new THREE.Group(); g.position.y = -.6; cab.add(g); /* the body's centre */
  const W = .54, Hh = .56, D = .80;
  const wall = tex(512, 384, (c, w, h) => {
    c.fillStyle = '#e9e2d2'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8362a'; c.fillRect(0, h * .74, w, h * .26); c.fillStyle = '#d9d0bc'; c.fillRect(0, h * .72, w, 6);
    c.clearRect(20, h * .16, w - 40, h * .38); c.fillStyle = '#e9e2d2'; for (let i = 1; i < 4; i++) c.fillRect(20 + i * (w - 40) / 4 - 5, h * .16, 10, h * .38); c.fillRect(20, h * .33, w - 40, 6);
  });
  const wm = new THREE.MeshStandardMaterial({ map: wall, alphaTest: .5, side: THREE.BackSide, roughness: .8 });
  const wood = tex(256, 256, (c, w, h) => { c.fillStyle = '#7a5a3c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { c.fillStyle = y % 64 ? '#86654a' : '#6e4f33'; c.fillRect(0, y, w, 30); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, y + 30, w, 2); } }); wood.repeat.set(3, 5); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; /* painted planks: the baked wood texture loads later than this clone */
  const floorM = new THREE.MeshStandardMaterial({ map: wood, roughness: .85, side: THREE.BackSide }), ceilM = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: .9, side: THREE.BackSide });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(W, Hh, D), [wm, wm, ceilM, floorM, wm, wm]));
  const benchM = new THREE.MeshStandardMaterial({ map: woodTex(), color: 0xa88a66, roughness: .8 }), steel = new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: .6, roughness: .4 });
  for (const sx of [-1, 1]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, .62), benchM); seat.position.set(sx * (W / 2 - .07), -Hh / 2 + .12, 0); g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(.02, .12, .62), benchM); back.position.set(sx * (W / 2 - .02), -Hh / 2 + .19, 0); g.add(back);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .7, 8), steel); rail.rotation.x = Math.PI / 2; rail.position.set(sx * (W / 2 - .04), Hh / 2 - .08, 0); g.add(rail);
  }
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.02, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); bulb.position.y = Hh / 2 - .04; g.add(bulb);
  const lamp = new THREE.PointLight(0xffd7a0, 1.4, 1.6, 1.3); lamp.position.y = Hh / 2 - .06; g.add(lamp);
  // Ingrid: the game's own cutouts (back view walking, side view at the door)
  const figs = {}; const loader = new THREE.TextureLoader();
  for (const k of ['back', 'side']) loader.load('img/open/ingrid-' + k + '.webp', t => {
    t.colorSpace = THREE.SRGBColorSpace; const a = t.image.width / t.image.height;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(IH * a, IH), new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 })); m.visible = false; world.scene.add(m); figs[k] = m;
  });
  world.qaIngrid = (k, x, y, z, yaw = 0) => { for (const f of Object.values(figs)) f.visible = false; const f = figs[k]; if (!f) return; f.visible = true; f.position.set(x, y + IH / 2, z); f.rotation.y = yaw; };
  world.qaCabinFloorY = () => world.cabin.localToWorld(new THREE.Vector3(0, -.6 - Hh / 2 + .01, 0)).y; /* the cabin group is scaled: ask it for the floor */
}
