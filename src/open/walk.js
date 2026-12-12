// Ingrid in the valley: a cut-out that walks on the terrain H(x,z), moved by a joystick (touch) or WASD / arrows (keyboard),
// relative to a third-person camera behind her that a drag turns. A waypoint (radar or a tap on the snow) makes her walk by herself.
import * as THREE from 'three';
import gsap from 'gsap';
import { H, normalAt, rayTerrain } from '../world.js';
import { RM } from '../ui.js';
import { S, save } from './state.js';
import { START, BOUNDS, openness, collide, inside, ground, meshH } from './places.js';
import { route } from './path.js';
import { figGeo, contact, contactOpacity } from './figure.js';

const HEIGHT = .145;                                   // walk round (Jonatan 2026-11-30, one metre scale): 1.45 m, an 11-year-old; the same everywhere
const lerp = (a, b, t) => a + (b - a) * t, clamp = THREE.MathUtils.clamp;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const asset = p => (window.RJ_ASSET ? window.RJ_ASSET(p) : p);

export function makeWalker(G, { stickEl, knobEl, onMove }) {
  const W = G.world, cam = G.cam, el = W.renderer.domElement;
  // ---- the figure (round 5 slice 4, the owner's new Ingrid, public/img/open/ingrid2/): eight standing views chosen by the angle between
  // her heading and the camera, two alternating frames per moving view (back, side, front) until a real walk loop arrives, and a pose
  // while she stands still with something in hand or open. Every picture is scaled by its own figure height (manifest.json there), so
  // her body is always the same height on the screen, and stood on its feet anchor. [width, height, figureHeight, feetX, feetY] in pixels
  const FIG = { 'turn-front': [157, 430, 419, 78, 424], 'turn-front-right': [143, 430, 420, 71, 424], 'turn-right': [109, 430, 419, 54, 424], 'turn-back-right': [139, 430, 420, 69, 424], 'turn-back': [159, 430, 419, 79, 424], 'turn-back-left': [131, 430, 422, 65, 424], 'turn-left': [109, 430, 419, 54, 424], 'turn-front-left': [147, 430, 421, 73, 424],
    'pose-bag': [189, 439, 428, 94, 431], 'pose-mirror-hold': [143, 439, 427, 71, 431], 'pose-mirror-tilt': [143, 439, 429, 71, 431], 'pose-mirror-up': [177, 439, 425, 88, 431], 'pose-journal': [141, 439, 419, 70, 431],
    'move-1-walk': [183, 492, 482, 91, 488], 'move-2-stride': [305, 492, 472, 152, 488], 'move-3-run': [511, 492, 463, 255, 488], 'move-4-run-away': [381, 492, 443, 190, 488],
    // slice 5: the owner's walk loops (one canvas per view, feet on one line, body centre at feetAnchor.x). The figure height used is the
    // sheet's standing body height (457), the same for every frame, so her size never pulses with the stride; torch poses by their own
    // slice 6: sitting on a bench (R25, the picture brings its own bench): the seated picture is about .74 of her standing height
    'sit-side': [697, 776, 1050, 348, 770], 'sit-back': [705, 776, 1050, 352, 770],
    'torch-side': [249, 442, 436, 124, 439], 'torch-back': [189, 442, 437, 94, 439], 'torch-front': [159, 442, 437, 79, 439] };
  for (const [v, w, fx] of [['side', 301, 150], ['back', 181, 90], ['front', 187, 93]]) for (let i = 1; i <= 8; i++) FIG[`walk-${v}-${i}`] = [w, 463, 457, fx, 459];
  const root = new THREE.Group(); root.userData.figure = true; const geo = figGeo(), loader = new THREE.TextureLoader(), mats = {};
  const pic = name => { if (mats[name]) return mats[name]; const [w, hh, fh, fx, fy] = FIG[name], m = new THREE.MeshStandardMaterial({ alphaTest: .5, roughness: .9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .32, transparent: false, color: 0xd9d9d9 });   // round 6 B: a little less of the lamps' colour, a little more of her own (finding 31)
    m.userData = { name, w: w / fh, h: hh / fh, dx: (w / 2 - fx) / fh, dy: -(hh - fy) / fh };   // in body heights: the plane's size and where its feet are
    loader.load(asset(`img/open/ingrid2c/${name}.webp`), t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = m.emissiveMap = t; m.needsUpdate = true; }, undefined, () => {}); return (mats[name] = m); };
  // the eight standing views by sector of (heading - camera yaw): 0 = from behind; positive = she faces the screen's left. The real
  // left-facing pictures are used (the bag stays on its shoulder); only the running side frames are mirrored for the left
  const SECT = ['turn-back', 'turn-back-left', 'turn-left', 'turn-front-left', 'turn-front', 'turn-front-right', 'turn-right', 'turn-back-right'];
  // moving: side = the stride and the run (they face the screen's right), front = walk + standing front, back = run away + standing back
  // slice 5: real loops, driven by the distance walked (one cycle per CYC body heights), so her feet do not slide. The side sheet is a
  // 4-pose cycle drawn twice (frames 1-4 used); back and front are 8-frame loops. The side frames face right: mirrored for the left
  const RUN = { back: [1, 2, 3, 4, 5, 6, 7, 8].map(i => 'walk-back-' + i), side: [1, 2, 3, 4].map(i => 'walk-side-' + i), front: [1, 2, 3, 4, 5, 6, 7, 8].map(i => 'walk-front-' + i) };
  const CYC = .62;                                                                      // body heights covered by one full loop (two steps)
  const TORCH = ['torch-back', 'torch-back', 'torch-side', 'torch-front', 'torch-front', 'torch-front', 'torch-side', 'torch-back'];   // by standing sector
  for (const n of SECT.concat(RUN.side, RUN.front, RUN.back)) pic(n);                   // the standing and moving set loads now; poses on first use
  let gait = 0, still = 1, frame = 0, sect = 0, cur = 'back', flip = 1, poseFn = null;          // poseFn: set by the day, () => a pose name or null
  const pivot = new THREE.Group(); root.add(pivot);                                     // turned to the camera; the picture stands on its feet inside it
  const fig = new THREE.Mesh(geo, pic('turn-back')); fig.castShadow = true; pivot.add(fig);
  // a soft contact shadow under her feet (the valley's shadow map is too coarse for a child)
  // round 6 B (design finding 30): the shared soft oval (figure.js), darker in the shade, the same under every villager and the cat
  const blob = contact(); root.add(blob);
  // out in the valley she is small on the screen: a soft blue glow on the snow shows where she is (the blue of her arrow on the radar;
  // round 6 B: a soft light, no longer a flat ring)
  const hc = document.createElement('canvas'); hc.width = hc.height = 128; { const g = hc.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 63); r.addColorStop(0, 'rgba(120,220,255,.55)'); r.addColorStop(.55, 'rgba(0,174,239,.32)'); r.addColorStop(.8, 'rgba(0,174,239,.12)'); r.addColorStop(1, 'rgba(0,174,239,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -7 }));
  halo.renderOrder = 2; root.add(halo);
  // slice 6: her own shadow where direct light really reaches her (src/open/finds.js reads the light rule and sets shadowDir): her
  // current picture, dark, laid on the snow on the side away from the light, as long as the light is low (height / tan(elevation))
  let shadowDir = null;
  // round 6 B (design finding 30): a soft long oval from her feet away from the light (was her picture laid flat: two thin grey lines)
  const shM = new THREE.MeshBasicMaterial({ map: contact().material.map, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0).rotateX(-Math.PI / 2), shM); shadow.renderOrder = 2; shadow.visible = false; root.add(shadow);
  W.scene.add(root);

  // ---- state ----
  const P = { x: S.pos?.[0] ?? START.x, z: S.pos?.[1] ?? START.z };
  { const c = collide(P.x, P.z); P.x = clamp(c.x, ...BOUNDS.x); P.z = clamp(c.z, ...BOUNDS.z); }
  const st = { heading: S.pos?.[2] ?? START.heading, yaw: S.pos?.[2] ?? START.heading, pitch: .3, walking: false, f: openness(P.x, P.z), stride: 0, pull: 1, face: null, lastDrag: -9, intro: 0, way: null, path: null, dist: 0, hold: false, drop: 0 };
  const stick = { on: false, id: null, x: 0, y: 0 }, keys = new Set();
  let time = 0, lastMs = 0, lastN = [9e9, 9e9];

  // ---- input: joystick ----
  const moveStick = e => { const r = stickEl.getBoundingClientRect(), max = r.width / 2 - 10; let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const L = Math.hypot(dx, dy); if (L > max) { dx *= max / L; dy *= max / L; } stick.x = dx / max; stick.y = dy / max; knobEl.style.transform = `translate(${dx}px, ${dy}px)`; };
  const endStick = e => { if (e.pointerId !== stick.id) return; stick.on = false; stick.id = null; stick.x = stick.y = 0; knobEl.style.transform = ''; stickEl.classList.remove('on'); };
  stickEl.addEventListener('pointerdown', e => { e.preventDefault(); stick.on = true; stick.id = e.pointerId; stickEl.setPointerCapture?.(e.pointerId); stickEl.classList.add('on'); moveStick(e); });
  stickEl.addEventListener('pointermove', e => { if (stick.on && e.pointerId === stick.id) moveStick(e); });
  stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick); stickEl.addEventListener('lostpointercapture', endStick);
  // ---- input: keys (WASD always; arrows unless a slider has the focus) ----
  const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }; // by key position, so a Hebrew keyboard layout works too
  const held = new Set();
  const onKey = (e, down) => {
    const dir = KEY[e.code]; if (!dir) return; const arrow = e.code.startsWith('Arrow');
    if (down && (e.ctrlKey || e.metaKey || e.altKey)) return;                                    // a release always counts, also with Alt or Ctrl held (the keyboard-language switch)
    const inField = e.target?.closest?.('input,textarea,select'); if (down && inField && (arrow || inField.type !== 'range')) return;
    if (down) { held.add(e.code); if (arrow) e.preventDefault(); } else held.delete(e.code);
    keys.clear(); for (const c of held) keys.add(KEY[c]);
  };
  addEventListener('keydown', e => onKey(e, true)); addEventListener('keyup', e => onKey(e, false));
  const letGo = () => { held.clear(); keys.clear(); }; addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo);
  // ---- input: a drag on the valley turns the camera; a tap on the snow sends her there ----
  const pts = new Map();
  el.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  el.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (pts.size !== 1 || st.intro > 0) return;
    const k = 2.6 / el.clientHeight; st.yaw += dx * k; st.pitch = clamp(st.pitch + dy * k * .6, .05, 1.1); st.lastDrag = time; });
  const drop = e => pts.delete(e.pointerId); el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
  const ray = new THREE.Raycaster();
  cam.onTap = (x, y) => {
    if (busy()) return true;
    ray.setFromCamera(new THREE.Vector2(x / el.clientWidth * 2 - 1, -(y / el.clientHeight) * 2 + 1), W.camera);
    const hit = rayTerrain(ray.ray.origin, ray.ray.direction, 600); if (hit) goTo(hit.x, hit.z, { r: .25 });
    return true;
  };
  const busy = () => st.intro > 0 || st.hold || document.body.classList.contains('d-busy') || document.body.classList.contains('d-hold') || document.body.classList.contains('d-room-open') || !!document.querySelector('.modal:not([hidden]), #dock:not([hidden])');   // d-busy: the day's clock is running

  // ---- waypoint ----
  function goTo(x, z, { r = .3, id = '' } = {}) {
    x = clamp(x, ...BOUNDS.x); z = clamp(z, ...BOUNDS.z);
    const path = route(P.x, P.z, x, z), end = path[path.length - 1];
    st.way = { x: end[0], z: end[1], r, id }; st.path = path; onMove?.('way', st.way); return st.way;
  }
  function cancelWay() { if (!st.way) return; st.way = st.path = null; onMove?.('way', null); }

  // ---- every frame ----
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), HIGH = new THREE.Vector3(34, 70, 96);
  let started = false;
  function tick(dt0, t) {
    time = t; const nowMs = performance.now(), dt = Math.min(.1, lastMs ? (nowMs - lastMs) / 1000 : dt0); lastMs = nowMs;   // her own clock: a slow computer drops frames, it does not slow her down
    const f = st.f = lerp(st.f, openness(P.x, P.z), 1 - Math.pow(.02, dt));              // eases between town pace and valley pace
    let ix = 0, iz = 0;
    if (stick.on) { ix = stick.x; iz = -stick.y; }
    if (keys.has('f')) iz += 1; if (keys.has('b')) iz -= 1; if (keys.has('r')) ix += 1; if (keys.has('l')) ix -= 1;
    let mag = Math.hypot(ix, iz), vx = 0, vz = 0; const manual = mag > .15 && !busy();
    if (manual) {
      if (mag > 1) { ix /= mag; iz /= mag; mag = 1; }
      const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw);                                   // forward (sy, cy), right (-cy, sy)
      vx = -cy * ix + sy * iz; vz = sy * ix + cy * iz; cancelWay(); st.face = null;
    } else if (st.way && !busy()) {
      let tgt = st.path[0]; const near0 = Math.max(.12, lerp(1.6, 10, f) * dt * 1.5); while (st.path.length > 1 && Math.hypot(tgt[0] - P.x, tgt[1] - P.z) < near0) { st.path.shift(); tgt = st.path[0]; }   // walk round: tighter (was .35), so she keeps to a 2.4 m bridge
      const dx = tgt[0] - P.x, dz = tgt[1] - P.z, L = Math.hypot(dx, dz);
      if (st.path.length === 1 && L < st.way.r) { const w = st.way; st.way = st.path = null; onMove?.('reached', w); }
      else { vx = dx / (L || 1); vz = dz / (L || 1); mag = 1; }
    }
    st.walking = !!(vx || vz);
    if (st.face != null && !st.walking) { if (t - st.lastDrag < .6) st.face = null; else { const d = wrap(st.face - st.yaw); st.yaw += d * Math.min(1, dt * 2.2); if (Math.abs(d) < .02) st.face = null; } }   // just arrived: the camera turns to what is worth seeing here
    if (st.walking) {
      const far = !manual && st.way && Math.hypot(st.way.x - P.x, st.way.z - P.z) > 15;                // a long way to go by herself: she runs
      const sp = (manual ? lerp(1.6, 10, f) * Math.max(.4, mag) : Math.max(far ? 3 : 0, lerp(1.6, 10, f) * 1.3)) * (st.slow ?? 1) /* sqframe.js: v3's pace near its square */, x0 = P.x, z0 = P.z;
      // walk round: in steps of at most 3 cm, each pushed out of every wall and trunk (a fast frame in the valley jumped a whole tree)
      { const L = sp * dt, n = Math.max(1, Math.ceil(L / .03)); for (let k = 0; k < n; k++) { const c = collide(clamp(P.x + vx * L / n, ...BOUNDS.x), clamp(P.z + vz * L / n, ...BOUNDS.z)); P.x = c.x; P.z = c.z; } }
      const moved = Math.hypot(P.x - x0, P.z - z0); st.dist += moved; gait += moved / (HEIGHT * CYC);
      // never stuck on her own way (a straightened corner can catch a house corner, seen once in 2026-11-23 QA): hardly any
      // progress for a second while she walks by herself, and she hops to the way's next free point (the A* grid's, clear of boxes)
      if (!manual && st.way && st.path?.length) { st.stuckT = moved < sp * dt * .2 ? (st.stuckT || 0) + dt : 0; if (st.stuckT > 1) { st.stuckT = 0; const q = st.path[0], c2 = collide(q[0], q[1]); P.x = c2.x; P.z = c2.z; st.hops = (st.hops || 0) + 1; } }
      st.heading = Math.atan2(vx, vz); st.stride += moved / HEIGHT * 1.15;      // about 3 to 5 steps a second, town to valley
      // the camera swings round behind her: quickly when she walks by herself, gently when the player steers (and not while dragging)
      const rel = wrap(st.heading - st.yaw);
      if (!manual) st.yaw += rel * Math.min(1, dt * 1.6);
      else if (t - st.lastDrag > 1.2 && Math.abs(rel) < 2.2) st.yaw += rel * Math.min(1, dt * .55);
      S.pos = [+P.x.toFixed(2), +P.z.toFixed(2), +st.heading.toFixed(2)]; save(false);
    }
    // the figure
    const y = Math.max(ground(P.x, P.z), Math.hypot(P.x, P.z) < 8 ? meshH(P.x, P.z) + .02 : -1e9), k = HEIGHT,   /* walk round: on the plaza disc (2 cm up) or on a snow pile, whichever is higher; not both added */   /* walk round: no longer 4.4 times bigger out in the valley */ step = st.walking && !RM ? Math.sin(st.stride) : 0;
    root.position.set(P.x, y, P.z);
    const rel = wrap(st.heading - st.yaw), a = Math.abs(rel), v = a < .8 ? 'back' : a > 2.35 ? 'front' : 'side';
    still = st.walking ? 0 : still + dt; frame = RM ? 0 : Math.floor((gait % 1) * RUN[v].length) % RUN[v].length;
    const running = still < .14;                                                                 // a short hold after the last step, so a pause between two taps does not flicker
    // standing: the sector of the eight, with a little hysteresis, so a heading right on a border does not flicker
    { const x = ((rel / (Math.PI / 4)) % 8 + 8) % 8, c = Math.round(x) % 8, d = Math.abs(((x - sect) % 8 + 12) % 8 - 4); if (c !== sect && d > .62) sect = c; }
    let pose = !running && poseFn ? poseFn() : null; if (pose === 'torch') pose = TORCH[sect];
    const name = running ? RUN[v][frame] : pose && FIG[pose] ? pose : SECT[sect];
    flip = (running && v === 'side' && rel > 0) || (name === 'torch-side' && sect === 2) ? -1 : 1; cur = running ? v + '-run' + (frame + 1) : name === pose ? pose : SECT[sect].slice(5);
    const m = pic(name); if (fig.material !== m) fig.material = m;
    m.emissiveIntensity = .32 + .5 * (1 - (W.day01 ?? 1));                                       // at dusk and dawn she glows a little, so she is not dark on dark
    const u = m.userData, bob = running ? 0 : 1; fig.scale.set(k * u.w * flip, k * u.h, 1); fig.position.set(k * u.dx * flip, k * u.dy + Math.abs(step) * k * .035 * bob, 0); fig.rotation.z = step * .015 * bob;   // the loops carry their own bob
    pivot.rotation.y = Math.atan2(W.camera.position.x - P.x, W.camera.position.z - P.z);
    blob.scale.set(k * .64, 1, k * .55); blob.position.y = .012; if (Math.abs(P.x - lastN[0]) + Math.abs(P.z - lastN[1]) > .05) { lastN = [P.x, P.z]; blob.quaternion.setFromUnitVectors(up, normalAt(P.x, P.z)); } blob.material.opacity = contactOpacity(W.day01) * (shadowDir ? .75 : 1);
    if (shadowDir) { const sd = shadowDir; shadow.visible = true; shadow.position.set(0, .015, 0); shadow.rotation.set(0, Math.atan2(-sd.x, -sd.z), 0); shadow.scale.set(k * .34, 1, Math.max(k * .3, k * sd.len * .95)); shM.opacity = (.42 * (W.day01 ?? 1) + .12) * (W.r8?.realShadow?.(P.x, P.z) ? 0 : 1); /* R8a: in a mirrors' pool the spot light draws her real outline (the oval stays 'shown', clear) */ } else shadow.visible = false;
    halo.quaternion.copy(blob.quaternion); halo.position.y = .02; halo.scale.setScalar(lerp(.07, .17, f));   /* walk round: she stays 1.45 m, the glow marks her from afar */ halo.visible = false;   /* merged gate: no cyan disc under her in the valley (at true size the closer camera shows her well) */   /* R8a: no glow in the ending */
    if (st.cam) { st.cam(W.camera, dt); return; }                                              // a scene's own camera that still lets her move (round 4: keep in the light)
    if (st.hold) return;                                                                       // a scene has the camera (the day loop's aiming view)
    // the camera: behind her, riding the ground under itself and looking along the ground ahead of her. On the flat town floor that
    // is a plain view from behind; on the steep valley walls it looks up the slope to the sky (or down it, over the town)
    const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw), pitch = Math.min(1.15, st.pitch + .1 * f), asp = W.camera.aspect, r0 = lerp(.9, 1.7, f) *   /* walk round: closer in the valley (was 6.8: she was drawn 4.4 times bigger) */ (asp < 1 ? clamp(.35 + .65 * asp, .6, 1) : 1);   // an upright phone sees wider, so the camera comes closer
    if (cam.fov < 46) cam.fov = 46; else if (cam.fov > 66) cam.fov = 66;                           // the wheel may zoom a little, never so far that she leaves the picture
    // in the town a house may stand between her and the camera: the camera comes in front of the wall (at once) and eases back out
    let near1 = 1; if (f < .6) for (let i = 1; i <= 12; i++) if (collide(P.x - sy * r0 * Math.cos(pitch) * i / 12, P.z - cy * r0 * Math.cos(pitch) * i / 12, 0, true).n) { near1 = Math.max(.22, (i - 1) / 12 - .05); break; }
    st.pull = near1 < st.pull ? near1 : lerp(st.pull, near1, 1 - Math.pow(.02, dt));
    let r = r0 * st.pull * (st.zoom ?? 1);
    // walk round: where the ground rises behind her (she walks down a slope), the camera would ride high above that ground and she
    // shrank to a few pixels at true size: it comes closer instead, until it stands low enough to see her from behind
    { const pc = Math.cos(pitch), ps = Math.sin(pitch); let s = 1; for (; s > .4; s -= .1) { const qx = P.x - sy * r * s * pc, qz = P.z - cy * r * s * pc; if (Math.max(H(qx, qz), meshH(qx, qz)) < y + (k * .82 + r * s * ps) * .6) break; } r *= s; }
    const ch = r * Math.sin(pitch), cr = r * Math.cos(pitch);
    camPos.set(P.x - sy * cr, 0, P.z - cy * cr); camPos.y = Math.max(H(camPos.x, camPos.z), meshH(camPos.x, camPos.z), y - cr * 1.1) + k * .82 + ch;
    look.set(P.x + sy * r * .6, 0, P.z + cy * r * .6); look.y = Math.min(H(look.x, look.z), y + r * .9) + k * .75 - st.drop;
    const c = W.camera, near = .02 + .03 * f;                                                // walk round: the near plane no longer cuts into the slope behind her (picture 3: the grey void)
    if (Math.abs(c.near - near) > near * .02) { c.near = near; c.updateProjectionMatrix(); }
    if (st.intro > 0) { const e = st.intro * st.intro * (3 - 2 * st.intro); c.position.lerpVectors(camPos, HIGH, e); c.lookAt(look); }
    else if (!started) { c.position.copy(camPos); c.lookAt(look); started = true; }
    else { c.position.lerp(camPos, 1 - Math.pow(.0005, dt)); c.lookAt(look); }
    keepAboveCard(dt, y, k, c);
  }
  // round 6, fix round Y (design finding 13): a talk card at the bottom (Thor at the mirror ledge, a villager) never hides her. While a
  // card is open over her feet the camera looks a little lower (the look point drops), so she stands above the card; it eases back when
  // the card closes. Not while aiming (the aiming card is docked at the side) or in a room
  const fv = new THREE.Vector3(); let cardT = 0, card = null;
  function keepAboveCard(dt, y, k, c) {
    const now = performance.now();
    if (now - cardT > 200) { cardT = now; const d = document.getElementById('dock'), b = d && !d.hidden && !d.querySelector('#yaw') && !document.body.classList.contains('d-room-open') ? d.querySelector('.bub') : null;
      if (b) { const r = b.getBoundingClientRect(), a = d.querySelector('.av')?.getBoundingClientRect(); card = r.height > 20 ? { top: Math.min(r.top, a && a.height > 20 ? a.top + a.height * .35 : 1e9), l: Math.min(r.left, a?.width ? a.left : 1e9) - 24, r: Math.max(r.right, a?.width ? a.right : -1e9) + 24 } : null; } else card = null; }
    let want = 0;
    if (card) { const s = W.toScreen(fv.set(P.x, y, P.z)); if (!s.behind && s.x > card.l && s.x < card.r) { const err = s.y + 14 - card.top; if (err > 0 || st.drop > 0) want = Math.max(0, st.drop + err / (innerHeight * .5) * Math.tan(c.fov * Math.PI / 360) * c.position.distanceTo(look)); } }
    const cap = k * 4; want = Math.min(want, cap);
    st.drop += (want - st.drop) * Math.min(1, dt * (card ? 6 : 3));
    if (st.drop < 1e-4) st.drop = 0;
  }
  cam.stop(); cam.mode = 'free'; cam.fov = 58; cam.walk = null;
  // a short flight down to her the first time (not when coming back, and not with reduced motion)
  function intro(dur = 3.2) { if (RM || !dur) return Promise.resolve(); st.intro = 1; return new Promise(res => gsap.to(st, { intro: 0, duration: dur, ease: 'power2.inOut', onComplete: res })); }
  W.tick.push(tick);
  return {
    P, st, root, goTo, cancelWay, intro,
    face(x, z) { st.face = Math.atan2(x - P.x, z - P.z); },
    teleport(x, z) { const c = collide(x, z); P.x = c.x; P.z = c.z; st.f = openness(P.x, P.z); started = false; cancelWay(); },
    // standing: 'back', 'back-left', 'left', 'front-left', 'front', ...; moving: 'side-run1' etc.; a pose's name while one is shown
    get view() { return cur; }, get pic() { return fig.material.userData.name + (flip < 0 ? ':mirrored' : ''); },
    set pose(f) { poseFn = f; },
    get shadowDir() { return shadowDir; }, set shadowDir(d) { shadowDir = d; }, get shadowShown() { return shadow.visible; },
  };
}
