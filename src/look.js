// QA only: the bare 3D valley with the camera on window.LOOK (tools/views4.mjs takes screenshots of fixed views)
import * as THREE from 'three';
import './look/hfog.js';   // TEST: height fog, only behind ?hfog=1 (2026-12-08)
import { tryInstall } from './look/try/index.js';   // TRY-OUTS behind ?try=... (2026-12-08)
import { World, H } from './world.js';
import { Cam } from './cam.js';
import { bakeAll } from './tex3d.js';
import { cabinQA } from './look/cabin-qa.js'; /* ?cabin=1: the cable-car interior scenario (QA only, 2026-12-01) */
if (location.search.includes('bake')) globalThis.TEX_BAKE = true; // tools/bake-tex.mjs paints the textures again
const world = new World(document.getElementById('gl')); const cam = new Cam(world, document.getElementById('gl'));
tryInstall(world);
world.setMoon(-45, 42); if (location.search.includes('painted')) world.setAD({ look: 1 }); /* ?painted=1: the painted-realism preset (2026-12-01) */ // as main.js does (otherwise the moon disc stands at the origin)
// at([x,y,z],[tx,ty,tz],fov): put the camera somewhere and look at a point (y = metres-in-units above the ground there when g is set)
const at = (p, t, fov = 55) => { cam.stop(); cam.mode = 'free'; const c = world.camera; c.position.set(...p); c.lookAt(new THREE.Vector3(...t)); c.fov = fov; c.updateProjectionMatrix(); };
// ?rough=1 (2026-12-01): every picture texture at 1/6 of its size, blocky, as a stand-in for cheap or flawed assets; which look hides it?
if (location.search.includes('rough')) setTimeout(() => { const seen = new Map(); world.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap']) { const tx = m?.[k]; const im = tx?.image; if (!im || !im.width) continue;
  let nt = seen.get(tx); if (!nt) { const c = document.createElement('canvas'); c.width = Math.max(4, Math.round(im.width / 6)); c.height = Math.max(4, Math.round(im.height / 6)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    nt = new THREE.CanvasTexture(c); nt.colorSpace = tx.colorSpace; nt.wrapS = tx.wrapS; nt.wrapT = tx.wrapT; nt.repeat.copy(tx.repeat); nt.offset.copy(tx.offset); nt.flipY = tx.flipY; nt.magFilter = THREE.NearestFilter; nt.minFilter = THREE.LinearFilter; nt.generateMipmaps = false; seen.set(tx, nt); }
  m[k] = nt; m.needsUpdate = true; } }); console.log('rough textures:', seen.size); }, 3000);
if (location.search.includes('cabin')) cabinQA(world, +(new URLSearchParams(location.search).get('ih')) || .17);
window.LOOK = { world, cam, THREE, H, at, bakeAll };
