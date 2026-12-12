// Playable test scenario (2026-12-02, Jonatan: "build the full immersive scenario of Ingrid running from the square to the funicular, playable").
// Not merged into the game: run.html is its own page. It reuses the game's world, the open valley's walker (keys, stick, collisions,
// her run loops, the camera behind her), the cable car and the QA cabin interior, in the painted-realism look (P toggles photoreal).
// Flow: start card → run from the square to the lower station before the last cabin leaves (a clock, an edge-of-screen cue with the
// distance, the GTA borrow) → board (E, the button, or arrival on autopilot) → the ride up inside the cabin, drag to look around → the top.
// ?auto=1 runs it by itself (QA and the recording); ?ride=20 shortens the ride; ?look=0 starts photoreal.
import * as THREE from 'three';
import gsap from 'gsap';
import { World, H } from '../world.js';
import { Cam } from '../cam.js';
import { makeWalker } from '../open/walk.js';
import { buildObstacles, addSolids } from '../open/places.js';
import { walkFix } from '../open/walkfix.js';
import { S, reset } from '../open/state.js';
import { cabinQA } from './cabin-qa.js';
import { audioStart } from '../audio.js';

const q = new URLSearchParams(location.search), AUTO = q.get('auto') === '1', RIDE = +(q.get('ride') || 45), LIMIT = +(q.get('limit') || 90);
const $ = s => document.querySelector(s), el = $('#gl');
const world = new World(el); const cam = new Cam(world, el); world.setMoon(-45, 42);
world.alive(4); world.showMirrors(true); for (const M of world.mirrors) { M.on = false; world.updateMirror(M); } world.setSun(335, 14);
world.setAD({ look: q.get('look') != null ? +q.get('look') : 3 });
buildObstacles(world); walkFix(world); world.solidsN = addSolids(world); for (const ms of [3000, 9000]) setTimeout(() => { world.solidsN += addSolids(world); }, ms);
cabinQA(world, .28); world.setCabin(0);
// the lower station: the cabin hangs at gA; the door side (+x) is where she boards
const DOOR = { x: world.gA.x + .55, z: world.gA.z + .1 }, BOARD_R = 1.1;
reset(); S.pos = [0, 1.5, Math.atan2(DOOR.x, DOOR.z - 1.5)];   // on the square, facing the station
let phase = 'start', t0 = 0, steps = 0, ac = null, hum = null;
const walker = makeWalker({ world, cam }, { stickEl: $('#stick'), knobEl: $('#knob'), onMove: (kind, w) => { if (kind === 'reached' && w?.id === 'door' && phase === 'run') board(); } });
world.walkerP = walker.P;

// ---- look toggle ----
const lookBtn = $('#lookBtn'); const showLook = () => { lookBtn.textContent = world.ad.look ? 'מראה: מצויר · P' : 'מראה: פוטוריאלי · P'; };
const toggleLook = () => { world.setAD({ look: world.ad.look ? 0 : 3 }); showLook(); };
lookBtn.onclick = toggleLook; addEventListener('keydown', e => { if (e.code === 'KeyP') toggleLook(); if ((e.code === 'KeyE' || e.code === 'Enter') && phase === 'run' && near()) board(); }); showLook();

// ---- sound: the game's wind, plus snow crunch under her feet and the cabin's hum (small synths, no files) ----
function soundOn() { audioStart(); try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
function crunch() { if (!ac) return; const n = ac.sampleRate * .09, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 900 + Math.random() * 500; g.gain.value = .22; s.connect(f); f.connect(g); g.connect(ac.destination); s.start(); }
function humOn() { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 52; g.gain.value = 0; o.connect(g); g.connect(ac.destination); o.start(); gsap.to(g.gain, { value: .035, duration: 2 }); hum = { o, g }; }
function humOff() { if (!hum) return; const h = hum; hum = null; gsap.to(h.g.gain, { value: 0, duration: 1.5, onComplete: () => h.o.stop() }); }

// ---- HUD: the clock and the cue to the station ----
const clock = $('#clock'), cue = $('#cue'), cueT = $('#cueT'), ar = cue.querySelector('.ar'), boardBtn = $('#board'), v3 = new THREE.Vector3();
const near = () => Math.hypot(walker.P.x - DOOR.x, walker.P.z - DOOR.z) < BOARD_R;
world.tick.push((dt, t) => {
  if (phase !== 'run') return;
  const left = Math.max(0, LIMIT - (t - t0)); clock.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; clock.classList.toggle('late', left < 20);
  if (left <= 0) return missed();
  const dist = Math.hypot(walker.P.x - DOOR.x, walker.P.z - DOOR.z);
  // the cue: on the station when it is on screen, else pinned to the edge, pointing at it (GTA 6: the direction lives at the screen's edge)
  const s = world.toScreen(v3.set(DOOR.x, H(DOOR.x, DOOR.z) + .9, DOOR.z)), W = innerWidth, Hh = innerHeight, m = 70;
  let x = s.x, y = s.y, edge = s.behind || x < m || x > W - m || y < m || y > Hh - m;
  if (edge) { const cx = W / 2, cy = Hh / 2; let dx = (s.behind ? -s.x + cx : s.x) - cx, dy = (s.behind ? -s.y + cy : s.y) - cy; if (s.behind) dy = Math.abs(dy) + 1; const k = Math.min((cx - m) / Math.abs(dx || 1e-3), (cy - m) / Math.abs(dy || 1e-3)); x = cx + dx * k; y = cy + dy * k; ar.style.transform = `rotate(${Math.atan2(dy, dx) * 180 / Math.PI + 90}deg)`; }
  else ar.style.transform = 'rotate(180deg)';
  cue.style.display = 'flex'; cue.style.left = x + 'px'; cue.style.top = y + 'px'; cueT.textContent = `הרכבל · ${Math.round(dist * 10)} מ'`;
  boardBtn.style.display = dist < BOARD_R ? 'block' : 'none';
  const st = Math.floor(walker.st.stride); if (st !== steps) { steps = st; if (walker.st.walking) crunch(); }
});
boardBtn.onclick = () => { if (phase === 'run' && near()) board(); };

// ---- the ride ----
let yaw = 0, pitch = -.12, drag = null;
el.addEventListener('pointerdown', e => { if (phase === 'ride') drag = { x: e.clientX, y: e.clientY }; });
el.addEventListener('pointermove', e => { if (!drag || phase !== 'ride') return; yaw -= (e.clientX - drag.x) * .004; pitch = THREE.MathUtils.clamp(pitch - (e.clientY - drag.y) * .004, -.9, .6); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => drag = null);
async function board() {
  phase = 'board'; walker.cancelWay(); walker.st.hold = true; cue.style.display = 'none'; boardBtn.style.display = 'none'; $('#tip').textContent = 'גרירה: להביט סביב מהקרון';
  $('#task').innerHTML = 'עלית לקרון<small>הקרוסובאנן, 1928: הרכבל הראשון בצפון אירופה, נבנה כדי שאנשי ריוקן יראו את השמש בחורף</small>';
  const fade = $('#fade'); fade.style.opacity = 1; await new Promise(r => setTimeout(r, 700));
  walker.root.visible = false; world.cabin.traverse(o => { if (o.isMesh) o.castShadow = false; }); const cable = world.scene.children.find(o => o.geometry?.type === 'TubeGeometry'); if (cable) cable.visible = false; /* 30 cm thick for the far views; from inside it was a black wedge through the back window */
  phase = 'ride'; yaw = 0; pitch = -.12; humOn(); world.camera.near = .02; world.camera.updateProjectionMatrix();
  const ride = { t: 0 }, eye = new THREE.Vector3(); world.tick.push(() => { if (phase !== 'ride' && phase !== 'top') return; /* the eye in the cabin's own frame (the group is scaled): 1.5 m above the floor, a little toward the town-side window */ world.cabin.localToWorld(eye.set(0, -.58, .05)); world.camera.position.copy(eye);
    world.camera.lookAt(eye.x + Math.sin(yaw) * Math.cos(pitch), eye.y + Math.sin(pitch), eye.z + Math.cos(yaw) * Math.cos(pitch)); world.camera.fov = 62; world.camera.updateProjectionMatrix(); });
  fade.style.opacity = 0;
  gsap.to(ride, { t: 1, duration: RIDE, ease: 'power1.inOut', onUpdate: () => { world.setCabin(ride.t); clock.textContent = `${Math.round(ride.t * 100)}%`; }, onComplete: top });
}
function top() { phase = 'top'; humOff(); $('#task').innerHTML = 'התחנה העליונה<small>886 מטר מעל הים. מכאן, גם ב־1 בדצמבר, רואים את השמש</small>'; setTimeout(() => { $('#end').hidden = false; if (AUTO) document.body.dataset.done = '1'; }, 1500); }
function missed() { phase = 'missed'; cue.style.display = 'none'; $('#endT').textContent = 'הקרון יצא בלעדייך'; $('#endP').textContent = 'אינגריד נשארת בצל הערב. עוד פעם, ובלי עצירות.'; $('#end').hidden = false; if (AUTO) document.body.dataset.done = 'missed'; }
$('#again').onclick = () => location.reload();

// ---- start ----
$('#go').onclick = async () => { soundOn(); $('#start').hidden = true; await walker.intro(2.6); phase = 'run'; t0 = world.timer.getElapsed(); if (AUTO) walker.goTo(DOOR.x, DOOR.z, { r: .5, id: 'door' }); };
if (AUTO) setTimeout(() => $('#go').click(), 1500);
window.RUN = { world, cam, walker, THREE, H, DOOR, board, get phase() { return phase; } };
