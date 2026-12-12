// v3's square + the open world outside it, as one game (rjukan-v3-3d docs/square-world-build_2026-12-10.md, loop 2): only with
// ?v3=1&sq=1, inside v3's page. v3's page is the shell: it keeps its top bar, task line and map on screen and shows this world as a
// second view under them. So here the world's own bar, map, mute button and how-to lines are hidden. Both games share one scale and one
// origin (1 unit = 10 m, the square at 0,0). The hand-over (v3 flow/sw.js calls enter / glide / sleep directly: one origin):
//   out: enter() puts her at her very spot in the square, same facing, same keys held; the camera stands on the square's own camera
//        point (parent.__swPose) while v3 cross-fades to this view; then glide() lets it go behind her (.6 s).
//   in:  she walks back onto the square's ground (parent.__swInside; round 11: also from the street's mouth when the camera looks west, v3 flow/sw.js SW_BACK): the camera glides to the square's camera point (.5 s), then
//        parent.__swIn hands her over and v3 cross-fades back; sleep() stops the frames here.
// Near the square she walks at v3's pace (4.2 m/s); the valley's pace comes in over the first 90 m.
import * as THREE from 'three';
import { V3W } from './v3flag.js';
import { PLACES, ORDER, BOUNDS, buildObstacles, addBox, collide } from './places.js';
import { U } from '../content.js';
import { H as W3H, rayTerrain } from '../world.js';
import gsap from 'gsap';
import { RM } from '../ui.js';
import { sunAngles, sunDir } from './light-core.js';
import { LIFE as LD } from '../life/lifedata.js';

export const SQ = V3W && new URLSearchParams(location.search).get('sq') === '1' && parent !== window;
const SLOW = .2625;   // v3's square pace over this world's town pace (0.42 / 1.6 units a second)

// v3's town from above, in metres (x east, z south; measured on rjukan-v3-3d qa-fixes/sw/town/grid-c-m.jpg and grid-e-m.jpg): where its
// houses stand, as [x0, x1, z0, z1] boxes and one [x, z, r] round over the plaza (the plaza itself is v3's side). She walks round them,
// and so does the way-finder. The street out is the gap left open: from the plaza's south-east corner eastwards, between the red house
// and the blue one.
// the street's valley end (metres): from here the road's mouth is one straight walk. The way-finder's cells (5 m) are wider than the street,
// so a way back into the town goes by its own way to here, and the last stretch is walked straight (api.goTo below)
const STREET = [25, 15];
const HOUSES = [[9, 21.2, -31, 12.9], [-36, 9, -33, -16], [-48, -15, -18, 12], [-36, -9, 11, 20], [-36, 23.6, 19.6, 36], [23.6, 34, 17.4, 36], [-4, 2, 20.5]];
// Round 5, the camera near the town (Jonatan's finding "proportions not the same"; measured in round 4: the sizes agree, the cameras do not:
// the square looks with a 26-39 degree lens from 13-20 m, the valley with 58 degrees from close behind her). Once the camera is behind her,
// near the town it stands further back with a narrower lens, so she stays the same size on screen and the town behind her looks as big as
// it does in the square; it eases to the valley's own camera between NEAR and FAR metres from the town (TOWN_BOX, as in sqshell.js).
// It never enters a house (collide): where a wall is in the way it stops short and the lens opens to keep her size.
const LENS = { fov: 34, near: 25, far: 110 };   // degrees at the town; metres from the town's edge where the easing starts and ends
const TOWN_BOX = [-49, 35, -34, 37];             // metres, x0 x1 z0 z1 (sqshell.js TOWN_BOX)
export function makeSqFrame({ W, G, walker, goPlace }) {
  const P = walker.P, st = walker.st, c = W.camera, up = parent, post = m => parent.postMessage(m, location.origin);
  document.body.classList.add('sqw');
  // Round 4 (one place from both sides): the valley takes the square's own day, hour, exposure and moon (v3 src/main3d.js: 1 December,
  // 10:12, exposure .82, the moon in the east-north-east), so the sky, the sun's side and the lit ridge are the same in both views.
  // This world's own clock and missions are off in this mode (V3W), so nothing here counts the hours.
  // The sky's own colours, the haze colour and the exposure are the square's, as measured there (qa-fixes/sw/match/before/info.json in
  // rjukan-v3-3d): this world's look layer made the same hour's sky lighter and bluer. Its fill light on its own houses stays.
  const sqSky = () => { const u = W.skyU; u.top.value.set(0x5b7ea2); u.hor.value.set(0xa8c1db); u.warm.value.set(0xde9237);
    // with the very same numbers the square's sky still shows darker and greyer (slate): its picture carries a thin layer of the scan's own sky. Measured on 6 headings (match/after): green and blue down to meet it
    for (const c of [u.top.value, u.hor.value]) { c.r *= 1.05; c.g *= .82; c.b *= .72; } W.scene.fog.color.copy(u.hor.value); W.renderer.toneMappingExposure = .892; };
  W.tick.push(() => { if (W.renderer.toneMappingExposure !== .892) sqSky(); });
  // Round 8 slice 2: two suns. The RULE's sun (W.sunV / sunA: the light rule, the big mirrors' lit state and patches, the meter, the tools, the
  // event watcher's EVT_SUN_MOVED) follows the story clock (LF.m, once per story minute: day.storyTime calls setSun when the minute changes). The
  // DRAWN picture stays the square's 10:12 (everything the chain below draws), and only the directional light's direction (so the ridge's
  // shadow on the snow) eases by her distance from 0,0 from 10:12 (within sunRule.nearM) to the clock's hour (beyond sunRule.farM): the street at
  // the line is drawn exactly as before. Numbers: src/data/life.json sq.sunRule.
  let LF = null;   // round 7's story clock (life() below); the sun below reads it
  { const ss = W.setSun.bind(W), SR = LD.sq.sunRule, noop = () => null, v0 = new THREE.Vector3(), vd = new THREE.Vector3(); W.ad.exp = .82;
    W.setSun = () => {
      const um = W.updateMirror, os = W.onSun; W.updateMirror = noop; W.onSun = [];   // the picture only: the rule is redone below, once
      try { ss(335, 10.2); } finally { W.updateMirror = um; W.onSun = os; }
      sqSky(); v0.copy(W.sunV);
      const hr = LF ? Math.floor(LF.m) / 60 : 10.2, a = sunAngles(335, hr); W.hour = hr; W.sunA = a; W.sunV = sunDir(a); W.sqSun0 = v0;
      for (const M of W.mirrors) W.updateMirror(M);
      for (const f of W.onSun || []) f(335, hr);   // the event watcher hears the rule's sun move (after the mirrors)
      if (W.envEl != null) clearTimeout(W.envT);   // the sky's reflections stay the square's 10:12 (a rebuild is a hitch the clock would cause every few minutes)
    };
    W.tick.push(() => { const d = Math.hypot(walker.P.x, walker.P.z) * 10, e = THREE.MathUtils.smoothstep(d, SR.nearM, SR.farM); vd.copy(v0).lerp(W.sunV, e).normalize(); W.sun.position.copy(W.sun.target.position).addScaledVector(vd, 600); W.sqSunE = e; });
    W.setMoon(228, 34); if (W.moon) Object.defineProperty(W.moon, 'visible', { get: () => true, set() {}, configurable: true }); W.setSun(); }
  for (const b of HOUSES) (b.length === 3 ? addBox(b[0] / 10, b[1] / 10, 0, 0, 0, 1, b[2] / 10) : addBox((b[0] + b[1]) / 20, (b[2] + b[3]) / 20, (b[1] - b[0]) / 20, (b[3] - b[2]) / 20, 0, 1)).town = true;
  window.__sqW = W; window.__sqWalker = walker; window.__sqT = THREE;   // round 6 (A4): a probe's init script in this frame reads the camera and her figure
  window.__sqCollide = collide; window.__sqLens = LENS;   // LENS: a probe may set fov 58 to see the camera without the long lens   // for the probes (rjukan-v3-3d qa-fixes/sw/match-probe.mjs: a look back whose line passes a house is moved)
  // v3's own town stands in this world (src/open/sqtown.js): loaded apart, so the plain open world never carries it
  const town = { h: null, ready: import('./sqtown.js').then(async m => { town.h = m.buildTown(W, { url: new URLSearchParams(location.search).get('town') || '../v3/atlas/square.spz', keep: [walker.root] }); window.__town = town.h; await town.h.ready; return town.h.state; }).catch(e => { console.warn('town', e); return 'fail'; }) };
  // round 5: the town's outer sides from the valley (sqshell.js), shown only while the camera is outside the town
  town.ready.then(() => import('./sqshell.js')).then(m => town.h && m.buildShell(W, town.h)).catch(e => console.warn('shell', e));
  { const css = document.createElement('style'); css.textContent = 'body.sqw .o-top,body.sqw #oMute,body.sqw #oRadar,body.sqw .o-rlab,body.sqw #oHint,body.sqw .o-lane,body.sqw #fiction,body.sqw #oStick,body.sqw #oClock,body.sqw #dWho .c{display:none!important}'; document.head.append(css); }
  let warm = false, born = performance.now(); const WARM = { pos: [-.05, 0, 1.75] };   // the rehearsal (below) uses the square's camera point as baked (v3 public/atlas/pano/square/meta.json)
  const warmPose = (x, z) => { const dx = x - WARM.pos[0], dz = z - WARM.pos[2], d = Math.hypot(dx, dz); return { pos: [WARM.pos[0], W3H(WARM.pos[0], WARM.pos[2]) + .17, WARM.pos[2]], yaw: Math.atan2(dx, dz), pitch: -.02, fov: Math.min(62, Math.max(18, 2 * Math.atan(.45 / d) * 180 / Math.PI)) }; };
  let released = false, pin = true, out = false, n = 0, mix = 0, mixTo = 0, mixDur = .9, saved = false, drawn = 0, leaving = false, handed = false, tLeave = 0;
  const showP = new THREE.Vector3(), showQ = new THREE.Quaternion(), tgt = new THREE.Vector3(), chaseP = new THREE.Vector3(), chaseQ = new THREE.Quaternion(), pinP = new THREE.Vector3(), pinQ = new THREE.Quaternion(), v = new THREE.Vector3();
  const lineFree = (x0, z0, x1, z1) => { for (let k = 0; k <= 30; k++) { const t = k / 30; if (collide(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, .03).n) return false; } return true; };
  // the long lens near the town (LENS above): moves the camera back along its own line of sight through her head, returns the lens used
  const head = new THREE.Vector3(), tPt = new THREE.Vector3(); let lensW = 0;
  const lens = () => {
    const fb = G.cam?.fov ?? 58, x = P.x * 10, z = P.z * 10, B = TOWN_BOX, d = Math.hypot(Math.max(B[0] - x, 0, x - B[1]), Math.max(B[2] - z, 0, z - B[3]));
    const t = Math.min(1, Math.max(0, (d - LENS.near) / (LENS.far - LENS.near))); lensW = 1 - t * t * (3 - 2 * t);
    if (lensW < .002) { if (c.fov !== fb) { c.fov = fb; c.updateProjectionMatrix(); } return fb; }
    const want = fb + (LENS.fov - fb) * lensW, tb = Math.tan(fb * Math.PI / 360);
    c.getWorldDirection(v); head.set(P.x, W3H(P.x, P.z) + .14, P.z);
    const d0 = Math.max(.05, tPt.copy(head).sub(c.position).dot(v)); tPt.copy(c.position).addScaledVector(v, d0);   // her head's point on the line of sight
    let d1 = d0 * tb / Math.tan(want * Math.PI / 360); const hz = Math.hypot(v.x, v.z) || 1;
    for (let s = d0 + .04; s <= d1; s += .04) if (collide(tPt.x - v.x * s, tPt.z - v.z * s, .03).n) { d1 = Math.max(d0, s - .08); break; }
    const fov = 2 * Math.atan(tb * d0 / d1) * 180 / Math.PI;
    c.position.copy(tPt).addScaledVector(v, -d1); c.position.y = Math.max(c.position.y, W3H(c.position.x, c.position.z) + .05);
    c.fov = fov; c.updateProjectionMatrix(); showP.copy(c.position); return fov; };
  const straight = (x, z, r) => { walker.goTo(x, z, { r }); if (st.way) { st.way.x = x; st.way.z = z; st.path = [[x, z]]; } };
  let ret = null;   // a way back into the town, in legs: { x, z, r, vx, vz, leg }
  const stop = () => W.renderer.setAnimationLoop(null), run = () => W.renderer.setAnimationLoop(() => W.frame());
  const key = (down, code) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code }));
  function enter(d) {
    dispatchEvent(new Event('blur'));                                    // no key left over from the last visit
    warm = !!d.warm; walker.teleport(d.x, d.z); st.heading = d.heading; st.yaw = d.yaw; st.face = null; st.lastDrag = -9; st.slow = SLOW;
    for (const k of d.keys || []) key(true, k);                          // the keys she holds go on
    if (!d.warm) LF?.enter(d);                                           // round 7: the story's window and the clock (life below)
    out = true; leaving = handed = false; released = false; pin = true; n++; mix = mixTo = 1; saved = false; drawn = 0; run();
    if (d.go && PLACES[d.go] && d.go !== 'square') setTimeout(() => out && !leaving && goPlace(d.go), 900);   // a far place tapped on the map: she goes on walking there
  }
  // the walker's own camera carries on from where it stood (its easing never sees the blend below)
  W.tick.unshift(() => { if (out && saved) c.position.copy(chaseP); });
  W.tick.push(dt => {
    if (!out) return;
    // the house that closes the street's far end stands while she is in the street's first metres, and thins out as she walks on east
    if (town.h?.far) { const x = P.x * 10, z = P.z * 10, t = Math.min(1, Math.max(0, (x - 24) / 8)); town.h.far(z > 9 && z < 21 ? 1 - t * t * (3 - 2 * t) : 0, dt || .016); }
    if (ret) { const near = Math.hypot(P.x - ret.vx, P.z - ret.vz);
      if (near < .13) { if (lineFree(P.x, P.z, ret.x, ret.z)) { const t = ret; ret = null; straight(t.x, t.z, t.r); } else if (ret.leg === 0 && lineFree(P.x, P.z, STREET[0] / 10, STREET[1] / 10)) { ret.leg = 1; ret.vx = STREET[0] / 10; ret.vz = STREET[1] / 10; straight(ret.vx, ret.vz, .05); } else ret = null; }
      else if (!st.way) ret = null; }   // she took the keys herself
    { const d = Math.hypot(P.x, P.z), t = Math.min(1, Math.max(0, (d - 2.6) / 6.5)); st.slow = SLOW + (1 - SLOW) * t * t * (3 - 2 * t); }
    chaseP.copy(c.position); chaseQ.copy(c.quaternion); saved = true;
    // in the town's narrow street the camera keeps 2.2 m off the scan's walls (the street's middle) (it stood against the red house), still aimed where it was
    showP.copy(chaseP); showQ.copy(chaseQ);
    if (Math.hypot(chaseP.x, chaseP.z) < 5.6) { const q = collide(chaseP.x, chaseP.z, .22); if (q.n) { c.getWorldDirection(v); const d = Math.hypot(P.x - chaseP.x, P.z - chaseP.z) / Math.max(.3, Math.hypot(v.x, v.z)); tgt.copy(chaseP).addScaledVector(v, d);
      showP.set(q.x, chaseP.y, q.z); c.position.copy(showP); c.lookAt(tgt); showQ.copy(c.quaternion); } }
    const lf = lens();
    if (mix !== mixTo) { const s = Math.min(.05, dt || .016) / mixDur; mix = mixTo > mix ? Math.min(mixTo, mix + s) : Math.max(mixTo, mix - s); }
    const e = mix * mix * (3 - 2 * mix);
    if (e > 0) { const p = warm ? warmPose(P.x, P.z) : up.__swPose(P.x, P.z), cp = Math.cos(p.pitch), f0 = lf; pinP.set(p.pos[0], p.pos[1], p.pos[2]);
      c.position.copy(pinP); c.lookAt(v.set(pinP.x + Math.sin(p.yaw) * cp, pinP.y + Math.sin(p.pitch), pinP.z + Math.cos(p.yaw) * cp)); pinQ.copy(c.quaternion);
      c.position.lerpVectors(showP, pinP, e); c.quaternion.slerpQuaternions(showQ, pinQ, e); c.fov = f0 + (p.fov - f0) * e; c.updateProjectionMatrix(); }
    { const sk = town.h?.shell?.at(c.position.x, c.position.z, dt || .016);   // round 5: the town's outer walls stand only while the camera is outside the town
      // round 11: and the street's own scan (smeared from outside) is thinned away while the camera is outside the town and near the street's east end; it comes back as the camera goes in (life.json sq.mouth)
      if (sk != null && town.h?.mouth) { const M = LD.sq.mouth, d = Math.hypot(c.position.x * 10 - M.at[0], c.position.z * 10 - M.at[1]); town.h.mouth(Math.max(sk, THREE.MathUtils.smoothstep(d, M.near, M.near + M.ease))); } }
    ++drawn; if (warm) { if (drawn === 14) { mixTo = 0; mixDur = .3; } if (drawn === 50) { api.sleep(); town.ready.then(hello); } return; }   // the rehearsal: both camera views drawn once, unseen, so the first real way out has nothing left to build
    // In the town's street the camera stays on the square's own camera point (the scan's walls are sharp from there, and smeared from
    // 2 m away): it goes behind her when she is past the red house's end, and comes back to the point as she walks in again.
    // The same holds for the camera itself: when she walks towards it, it backs into the street ahead of her.
    { const x = P.x * 10, z = P.z * 10, cx = chaseP.x * 10, cz = chaseP.z * 10, band = z > 11.5 && z < 19.8 && x > 12, cband = cz > 10.5 && cz < 20.5 && cx > 10;
      if (pin && (!band || (x > 24.5 && !(cband && cx < 23.5)))) pin = false; else if (!pin && band && (x < 22 || (cband && cx < 22))) pin = true;
      if (!leaving) { const want = released && !pin ? 0 : 1; if (want !== mixTo) { mixTo = want; mixDur = want ? .9 : 1.1; } } }
    if (drawn === 3) up.__swShown?.(n);                                // two frames are on the glass: v3 may fade over to this view
    // back on the square's ground: the camera glides to the square's camera point, then v3 takes her over. Round 11: from the street's mouth (v3 answers 2) the camera is far east of the square's camera point and turned the other way; its
    // glide would swing through the south row's wall (dark frames), so there v3 takes her over at once and the two pictures dissolve (the valley's own view stays clean there: the street's scan is thinned, see life.json sq.mouth)
    if (!leaving && drawn > 3) { const r = up.__swInside(P.x, P.z, st.yaw, st.heading);
      if (r === 2 && mix < .9) { leaving = handed = true; tLeave = performance.now(); up.__swIn({ x: P.x, z: P.z, heading: st.heading, yaw: st.yaw, glideMs: 0 }); }
      else if (r) { leaving = true; mixTo = 1; mixDur = .5; tLeave = performance.now(); } }
    if (leaving && mix === 1 && !handed) { handed = true; up.__swIn({ x: P.x, z: P.z, heading: st.heading, yaw: st.yaw, glideMs: Math.round(performance.now() - tLeave) }); }
  });
  // her own keys, when this view has the keyboard, are told to v3 (one keyboard for both views)
  for (const t of ['keydown', 'keyup']) addEventListener(t, e => { if (e.isTrusted) up.__swKey?.(t === 'keydown', e.code, true); }, true);
  // ready: the map's own data goes to v3 (its map shows this valley too): the places, their names, the houses. Then the world stands
  // still until she comes out
  const hello = () => post({ rj: 'sw-ready', bounds: BOUNDS, order: ORDER,
    places: Object.fromEntries(ORDER.map(id => [id, { x: PLACES[id].x, z: PLACES[id].z, name: U('open.place.' + id) }])),
    boxes: buildObstacles(W).filter(b => !b.town).map(b => [b.x, b.z, b.c, b.s, b.hw, b.hd].map(v => +v.toFixed(3))) });
  setTimeout(() => enter({ x: 1.9, z: 1.5, heading: Math.PI / 2, yaw: Math.PI / 2, warm: true }), 2500);
  // late pictures and models keep arriving for a while: a frame twice a second, unseen, takes them in one by one (not all at her first step out)
  setInterval(() => { if (!out && performance.now() - born < 45000) { try { W.frame(); } catch {} } }, 500);
  // ---- round 7: the valley answers her (rjukan-v3-3d docs/square-world-build_2026-12-10.md, ROUND 7). Only in this mode (SQ), called once from index.js.
  //  clock: a valley minute in this file's memory, one per real second while she is out, inside a window her progress sets (v3 tells it on every enter())
  //  people: they walk between spots; the spot "square" (v3's plaza, not drawn here) is the town's edge at the street's valley end
  //  greeting: a person she comes within 8 m of turns, hops and says their own line, once a visit
  //  meter: with v3's meter in hand a tap on the ground reads the light rule there (number at the spot); moon and gold peaks answer a tap with part 1's words
  function life({ day, pick }) {
    try { if (new URLSearchParams(parent.location.search).has('nolife')) return; } catch {}   // test only (round 7 fps check): the valley as it was before round 7
    const ppl = day.people, pl0 = ppl.place, last = {}, hideT = {}, greeted = new Set(), tags = [], all = ppl.all;
    for (const id in all) last[id] = all[id].at;
    const lim = () => (LF.p1 ? [690, 765] : [612, 699]);
    LF = { m: 0, p1: false, p2: false, p3: false, p4: false, finds: 0, shown: -1, alive: false, onEnter: null,
      enter(d) { greeted.clear(); once.clear(); this.finds = d.story?.finds || 0; this.p1 = !!d.story?.p1; this.p2 = !!d.story?.p2; this.p3 = !!d.story?.p3; this.p4 = !!d.story?.p4; this.onEnter?.(d); const [lo, hi] = lim(); this.m = Math.min(hi, Math.max(lo, Math.max(this.m, lo))); this.apply(); },
      apply() { const k = Math.floor(this.m); if (k !== this.shown) { this.shown = k; day.storyTime(k); } } };
    W.tick.push(dt => { if (!api.out) return; const [, hi] = lim(); LF.m = Math.min(hi, LF.m + Math.min(dt || .016, .25)); LF.apply(); });
    // round 10 (item 6): a click walk (the map or the snow: a way with no place of its own) is not stopped by a place's ring on the way (the school's ring, 8 m round (72, 23), stopped her at about 79.8, 22.4 m on a
    // click from further east, in round 7 as well: the valley's arrival rule, day.js arrive, cancels any way). Here there is no arrival card, so the walk goes on; a way to a place (goPlace) still arrives as before
    { const arr = day.arrive; day.arrive = id => { const w = walker.st.way; if (w && !w.id) return; return arr(id); }; }
    // --- people walk
    const EDGE = [5.3, 1.5], OFF = { baker: [.45, -.4], kids: [.4, .45], plumber: [.75, .05], ...(LD.sq.roadOff || {}) };   // on the road east, just outside the scan's 50 m crop: inside it the town's veil (sqtown.js) takes this world's things out of sight and out of the mouse's reach
    const edge = id => { const o = OFF[id] || [.4, .1]; return [EDGE[0] + o[0], EDGE[1] + o[1]]; };
    let seq = 0;
    // round 8 slice 2: after part 4 the valley's own "the square is lit" state holds (more.js onTime: the baker, the children and the chairs come out at S.x.alive). Its
    // put() calls come once a story minute with no key; here each one counts once a visit, so it does not pull people back from where their own minds walk them
    const putO = ppl.put, once = new Set();
    ppl.put = (id, x, z, dur, key) => { if (key === undefined && LF.alive) { if (once.has(id)) return; once.add(id); if (OFF[id]) last[id] = 'square'; } return putO(id, x, z, dur, key); };
    const walkTo = (id, x, z) => { const o = all[id], p = o.mesh.position, dur = Math.min(40, Math.max(2, Math.hypot(x - p.x, z - p.z) * 10 / 1.4)); gsap.killTweensOf(p); ppl.put(id, x, z, dur, 'lf' + ++seq); return dur; };
    ppl.place = (id, at) => {
      if (id === 'neighbour' && !at && OFF.neighbour) at = 'square';   // round 10: more.js keeps her hidden unless a careless beam sent her out (put, not place); here she has her place on the road east, like the baker and the children
      const o = all[id]; if (!o || at === last[id]) return; last[id] = at; hideT[id]?.kill(); hideT[id] = null;
      const was = o.mesh.visible, old = o.mesh.position.clone();
      if (!at) {
        if (!was) { pl0(id, null); return; }
        const [x, z] = edge(id), dur = walkTo(id, x, z); o.at = null;
        hideT[id] = gsap.delayedCall(RM ? 0 : dur, () => { if (last[id] === null) { gsap.killTweensOf(o.mesh.position); o.mesh.visible = false; } }); return; }
      if (at === 'square') {
        const [x, z] = edge(id); if (!was) ppl.put(id, EDGE[0], EDGE[1], 0, 'lf0:' + id);   // appears at the street's end and walks out to its spot
        walkTo(id, x, z); o.at = at; return; }
      pl0(id, at); if (!was) return;
      const t = o.mesh.position.clone(); o.mesh.position.copy(old); walkTo(id, t.x, t.z); o.at = at;
    };
    // --- greet on approach (one at a time: a bubble is one line)
    const GREET = ['plumber', 'operator', 'baker', 'kids', 'grandfather', 'engineer', 'cafe'];
    setInterval(() => {
      if (!api.out || day.busy || pick.bubble) return; const P = walker.P; let best = null, bd = 8;
      for (const id of GREET) { const o = all[id]; if (!o?.mesh.visible || !(o.mesh.layers.mask & 1) || greeted.has(id)) continue;   /* not one the town's veil hides */ const q = o.mesh.position, d = Math.hypot(P.x - q.x, P.z - q.z) * 10; if (d < bd) { bd = d; best = id; } }
      if (!best) return; const o = all[best], q = o.mesh.position; greeted.add(best);
      pick.say(best, LF.talk?.(best, 'greet')?.text ?? U('open.day.r6b.hi.' + best));   // round 9: the same picker as the click (src/open/sqlife.js talk); its own line when the picker is not there
      if (!RM) gsap.fromTo(o, { hop: 1 }, { hop: 0, duration: .45, ease: 'power2.out' });
      if (o.mats?.side) { o.faceKeep ??= o.face; o.face = Math.atan2(P.x - q.x, P.z - q.z); clearTimeout(o.faceT); o.faceT = setTimeout(() => { o.face = o.faceKeep; o.faceKeep = undefined; }, 6000); }
    }, 300);
    // --- the meter, the moon and the gold peaks: a tap in the valley
    { const css = document.createElement('style'); css.textContent = '.sqLux{position:fixed;left:0;top:0;z-index:30;background:rgba(11,26,46,.85);color:#fff;font:700 14px/1.2 Ploni,Arial,sans-serif;padding:3px 8px;border-radius:8px;border:1.5px solid #00aeef;direction:ltr;white-space:nowrap;pointer-events:none}'; document.head.append(css); }
    const fmtLux = v => v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? String(Math.round(v)) : v >= 1 ? v.toFixed(1) : v.toFixed(2);
    W.tick.push(() => { for (const t of tags) { const sc = W.toScreen(t.p); t.el.hidden = sc.behind; if (!sc.behind) t.el.style.transform = `translate(${Math.round(sc.x)}px,${Math.round(sc.y)}px) translate(-50%,-125%)`; } });
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), el = W.renderer.domElement, mp = new THREE.Vector3();
    const prevTap = G.cam.onTap;
    G.cam.onTap = (x, y) => {
      // round 9 slice 2: a click on a valley person, or on a big mirror, is theirs: not a meter reading, not the moon or the peaks (pick.js answers it through the picker; a mirror's own spot on the screen lies over the ridge, which read as the peaks)
      if (api.out && !['person', 'mirror'].includes(pick.at(x + el.getBoundingClientRect().left, y + el.getBoundingClientRect().top)?.kind)) {
        const r = el.getBoundingClientRect(); ndc.set(x / r.width * 2 - 1, -(y / r.height) * 2 + 1); ray.setFromCamera(ndc, W.camera);
        const hit = rayTerrain(ray.ray.origin, ray.ray.direction, 900, .5);
        if (hit && parent.__swMeter?.()) {
          const k = day.light.reading(mp.set(hit.x, hit.y + .12, hit.z)), lux = k === 'sun' || k === 'mirror' ? 20000 : k === 'shade' ? .4 : 5;
          const e = document.createElement('div'); e.className = 'sqLux'; e.textContent = fmtLux(lux) + ' lx'; document.body.append(e); tags.push({ p: new THREE.Vector3(hit.x, hit.y + .15, hit.z), el: e }); while (tags.length > 5) tags.shift().el.remove();
          parent.__swRead?.(lux); return true; }
        if (parent.__swLook) {
          if (W.moon) { const sc = W.toScreen(W.moon.position); if (!sc.behind && Math.hypot(sc.x - x, sc.y - y) < 30) { parent.__swLook('moon'); return true; } }
          if (hit && hit.y * 10 > 500 && day.light.reading(mp.set(hit.x, hit.y + .12, hit.z)) === 'sun') { parent.__swLook('peaks'); return true; } } }
      return prevTap ? prevTap(x, y) : false;
    };
    Object.assign(LF, { walkTo, edge, last, ppl, EDGE });   // round 8 slice 1 (sqlife.js): the one owner of where people walk, the road spot, who is on the road
    Object.defineProperty(LF, 'out', { get: () => api.out });
    return LF;
  }
  const api = { get out() { return out && !warm; }, get mix() { return mix; }, enter, life, get clock() { return LF ? { m: LF.m, p1: LF.p1, p2: LF.p2, p3: LF.p3, p4: LF.p4, finds: LF.finds } : null; },
    glide() { released = true; },   // v3's picture has faded out: from now on the camera may go behind her (see the street rule in the tick)
    sleep() { out = false; saved = false; walker.cancelWay(); dispatchEvent(new Event('blur')); stop(); },
    view() { c.getWorldDirection(v); return { x: P.x, z: P.z, heading: st.heading, yaw: Math.atan2(v.x, v.z), path: st.path }; },
    go(id) { ret = null; if (PLACES[id]) goPlace(id); },
    goTo(x, z, r = .25) { ret = null; if (Math.hypot(x, z) > 5.6) return void walker.goTo(x, z, { r }); if (lineFree(P.x, P.z, x, z)) return straight(x, z, r);
      const w = walker.goTo(STREET[0] / 10, STREET[1] / 10, { r: .05 }); ret = { x, z, r, vx: w.x, vz: w.z, leg: 0 }; } };
  return api;
}
