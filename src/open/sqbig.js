// Round 8, slice 2 (v3's square + world mode only, ?v3=1&sq=1; called once from index.js): the three big mirrors on the ledge obey the light rule.
// No text anywhere in this file; every number is in src/data/life.json (sq.aims, sq.aimEnd, sq.mirrorClick, sq.turn, sq.alive).
//   1. They are always "on": the sun (the rule's sun follows the story clock, src/open/sqframe.js) decides whether each one is lit, and where its
//      light lands. Before the sun reaches the ledge there is no patch; the world draws the beam and the patch as always (world.js drawMirror).
//   2. Aim: once per visit (and again when part 1 changes the story window), each mirror is aimed so that at the window's last minute (699 before
//      part 1, 765 after) its patch lies on open snow east of the town at the data's spot. The aim is then left fixed: as the clock moves, the patch drifts.
//   3. A real click on a big mirror (pick.js kind 'mirror') draws its beam and patch brighter for a few seconds (in shade, its own glint answers). The
//      camera does not move; no card.
//   4. After part 4 (v3 tells it on enter): the big mirrors are hers. A drag on a clicked mirror turns / tilts it, within limits around its aim, and the
//      patch follows live. Round 9 slice 2: a press on the SELECTED mirror's light patch starts that drag too (the patch follows the pointer on the screen: which pointer
//      axis drives which mirror axis, and its sign, is measured at the press), the turn is finer (sq.turn), and the patches read at a glance from the road (sq.patch,
//      section 3b). The valley's own "the square is lit" state holds too (the baker, the children and the chairs come out, more.js onTime reads
//      S.x.alive), at the road spot; it is kept out of the valley's save (a non-enumerable field).
import * as THREE from 'three';
import { ground } from './places.js';
import { normalAt } from '../world.js';
import { sunAngles, sunDir } from './light-core.js';
import { LIFE as L } from '../life/lifedata.js';

export function makeSqBig({ W, G, walker, day, pick, LF }) {
  const Q = L.sq, C = Q.mirrorClick, T = Q.turn, M3 = W.mirrors, V = new THREE.Vector3(), clamp = THREE.MathUtils.clamp, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ================================================================ 1. always on: the sun decides
  for (const M of M3) Object.defineProperty(M, 'on', { get: () => true, set() {}, configurable: true });

  // ================================================================ 2. the aim
  const base = [], turned = [false, false, false]; let aimedEnd = 0;
  function aim() {
    // a heliostat follows the sun: until aimLead minutes before the window's end the aim is renewed every story minute for the minute aimLead
    // ahead (the patch rests a little west of its spot, never over the town); from then on it is left fixed and the patch drifts onto its spot
    const end = Math.min(Q.aimEnd[LF.p1 ? 1 : 0], Math.max(Q.ledgeFrom[0], Math.floor(LF.m) + Q.aimLead)); if (end === aimedEnd) return; aimedEnd = end;
    const keep = W.sunV; W.sunV = sunDir(sunAngles(335, end / 60));   // the rule's sun at that minute, for the aim only
    try { M3.forEach((M, i) => { if (turned[i]) return; const [x, z] = Q.aims[i]; W.aimAt(M, V.set(x / 10, ground(x / 10, z / 10) + .05, z / 10)); base[i] = { tilt: M.tilt, turn: M.turn }; }); }
    finally { W.sunV = keep; }
    for (const M of M3) W.updateMirror(M);
  }
  aim(); W.tick.push(() => { if (LF.out !== false) aim(); });

  // ================================================================ 3. a click on a big mirror
  const F = {}, secs = C.secs * 1000, nowMs = () => performance.now(), was = new Map();
  // round 9 slice 2: the town's veil (sqtown.js) once put the beams on the hidden layer (their bounding sphere sat at the world's origin before they were first drawn) and leaves them
  // there, so a click's beam was never drawn: for the flash the beams are on the drawn layer, and go back to what they were after it
  function veil(M, on) { if (!on) M.beamOut.material.depthTest = true; for (const b of [M.beamOut, M.beamIn]) { if (on) { if (!was.has(b)) was.set(b, b.layers.mask); b.layers.set(0); } else if (was.has(b)) { b.layers.mask = was.get(b); was.delete(b); } } }
  pick.onMirror = i => { F[i] = nowMs() + secs; if (LF.p4) sel = i; return true; };
  W.tick.push(() => {
    const now = nowMs();
    for (const i in F) {
      const M = M3[i], left = F[i] - now;
      if (left <= 0) { delete F[i]; veil(M, false); W.updateMirror(M); continue; }
      veil(M, true);
      const k = clamp(Math.min((secs - left) / 250, left / 500), 0, 1);
      if (M.hit) {   // lit and landing: the world's own beam and patch, brighter and wider
        // round 9 slice 2: seen from far (the road: the mirror is far above the screen) the haze cone is a faint wash, so far away the flash's beam is narrower and stronger (C.farFrom..farTo: the camera's distance to the patch, world units)
        const fk = sstep(C.farFrom, C.farTo, W.camera.position.distanceTo(M.hit)), bo = (.3 + (C.beamOp - .3) * k) * (1 + (C.farOp - 1) * fk), bi = .22 + (C.inOp - .22) * k;
        M.beamOut.material.depthTest = fk < .5;   // from far the beam is drawn over the houses and the ridge in front of it, so it runs unbroken from the patch to the top of the screen
        M.beamOut.visible = true; M.beamOut.userData.op = bo; M.beamOut.material.opacity = bo; M.beamOut.scale.x = M.beamOut.scale.z = 1.2 * (1 + (C.wide - 1) * k) * (1 + (C.farWide - 1) * fk);
        if (M.beamIn.visible) { M.beamIn.userData.op = bi; M.beamIn.material.opacity = bi; }
        M.decal.material.opacity += (C.decalOp - M.decal.material.opacity) * k;   // the look layer (r8) sets the patch's own opacity each frame; this lifts it
      } else M.glint.material.opacity = Math.max(M.glint.material.opacity, C.glintShade * k);   // in shade: only its own glint answers
    }
  });

  // ================================================================ 3b. round 9 slice 2: the patches read at a glance from the road (look only; numbers: sq.patch)
  // r8 draws the patch as a faint additive disc and keeps its standing glow for a look from above; r9's far pool (warm, ordinary blending, "never white: white is lost on the
  // snow") shows only from above too. From the road (a low, grazing look) the patch was a pale strip. Here, after those frames (this tick runs later), the same two far-pool
  // discs are shown over each landing from a low look as well, sized to the rule's circle, and r8's standing glow stays low and soft (short: from the square a tall one stood against the forest as a column).
  const PQ = Q.patch, cam = W.camera, Zv = new THREE.Vector3(0, 0, 1), Kb = [0, 0, 0]; let tb = performance.now();
  W.tick.push(() => {
    const now = performance.now(), dt = Math.min(.1, (now - tb) / 1000); tb = now;
    M3.forEach((M, i) => {
      const hs = W.r9?.halos?.[i], dm = W.r8?.domes?.[i], live = !!(PQ.on && LF.out && M.hit && (M.decal.layers.mask & 1) && M.spot.intensity > 0);
      if (!live) { Kb[i] = 0; return; }
      Kb[i] = Math.min(1, Kb[i] + dt / 1.2);
      const d = cam.position.distanceTo(M.hit), f = sstep(PQ.far0, PQ.far1, d) * Kb[i], R = M.decal.scale.x;
      if (hs) { const n = normalAt(M.hit.x, M.hit.z);
        [[hs[0], R * PQ.glowK, PQ.glowOp], [hs[1], R * PQ.coreK, PQ.coreOp]].forEach(([disc, r, op]) => { if (f < .01) { return; } disc.visible = true; disc.position.copy(M.hit).addScaledVector(n, .08); disc.quaternion.setFromUnitVectors(Zv, n); disc.scale.set(r, r, 1); disc.material.opacity = op * f; }); }
      if (dm && f >= .01) { dm.visible = true; dm.scale.set(R * PQ.domeW, R * PQ.domeH, 1); dm.material.opacity = Math.max(dm.material.opacity, PQ.domeOp * f); }
    });
  });

  // ================================================================ 4. after part 4: the mirrors are hers
  let sel = -1, drag = null;
  const under = (x, y) => { const p = pick.at(x, y); return p && p.kind === 'mirror' ? p.id : -1; };
  const dbg = { downs: 0, hit: 0, moves: 0 };
  // round 10: is the mirror's patch (its light's landing) on the screen, at least sq.turn.keepPx px from every edge (no patch: nothing to keep)
  const KEEP = T.keepPx ?? 0, cvs = W.renderer.domElement;
  const over = M => { if (!KEEP || !M.hit) return 0; const q = W.toScreen(V.copy(M.hit)); return q.behind ? 1e6 : Math.max(0, KEEP - q.x, q.x - (cvs.clientWidth - KEEP), KEEP - q.y, q.y - (cvs.clientHeight - KEEP)); };   // px the patch lies beyond the kept band
  // a drag that starts on the patch must move the patch the way the pointer moves on the screen. Which mirror axis (turn / tilt) the pointer's x and y drive, and with
  // which sign, is measured at the press: the patch's screen move for a small nudge of each axis (from the road the turn moves the patch away from her, the tilt
  // sideways). A drag that starts on the mirror itself keeps x = turn, y = tilt.
  function mapAxes(M) {
    const h = .3, t0 = M.turn, k0 = M.tilt, at = () => { const q = W.toScreen(V.copy(M.hit)); return [q.x, q.y]; };
    try {
      if (!M.hit) return null; const a = at(); M.turn = t0 + h; W.updateMirror(M); if (!M.hit) return null; const b = at(); M.turn = t0; M.tilt = k0 + h; W.updateMirror(M); if (!M.hit) return null; const c = at();
      const jt = [(b[0] - a[0]) / h, (b[1] - a[1]) / h], jk = [(c[0] - a[0]) / h, (c[1] - a[1]) / h], swap = Math.abs(jk[0] * jt[1]) > Math.abs(jt[0] * jk[1]);
      return swap ? { x: 'tilt', y: 'turn', xs: Math.sign(jk[0]) || 1, ys: Math.sign(jt[1]) || 1 } : { x: 'turn', y: 'tilt', xs: Math.sign(jt[0]) || 1, ys: Math.sign(jk[1]) || 1 };
    } finally { M.turn = t0; M.tilt = k0; W.updateMirror(M); }
  }
  addEventListener('pointerdown', e => {
    dbg.downs++; dbg.last = [e.clientX, e.clientY, e.button, e.pointerType, LF.p4, LF.out, sel];
    if (!LF.p4 || !LF.out || sel < 0 || e.button !== 0 || e.pointerType === 'touch') return;
    const onM = under(e.clientX, e.clientY) === sel, onP = !onM && pick.patchAt?.(e.clientX, e.clientY) === sel; if (!onM && !onP) return; dbg.hit++;
    const M = M3[sel]; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, turn: M.turn, tilt: M.tilt, onP, moved: 0, map: onP ? mapAxes(M) : null }; dbg.map = drag.map; e.stopImmediatePropagation(); e.preventDefault();   // the drag is the mirror's, not the camera's
  }, true);
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; dbg.moves++; const M = M3[sel], b = base[sel]; if (!M || !b) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy)); if (drag.moved <= T.dragPx) return; let dT = dx * T.perPx, dK = dy * T.perPxTilt;
    if (drag.map) { const m = drag.map, pv = { x: dx * m.xs, y: dy * m.ys }, per = { turn: T.perPx, tilt: T.perPxTilt }; dT = (m.x === 'turn' ? pv.x : m.y === 'turn' ? pv.y : 0) * per.turn; dK = (m.x === 'tilt' ? pv.x : m.y === 'tilt' ? pv.y : 0) * per.tilt; }
    const t0 = M.turn, k0 = M.tilt, t1 = clamp(drag.turn + dT, b.turn - T.lim, b.turn + T.lim), k1 = clamp(drag.tilt + dK, b.tilt - T.tilt, b.tilt + T.tilt), was = over(M);
    const set = f => { M.turn = t0 + (t1 - t0) * f; M.tilt = k0 + (k1 - k0) * f; W.updateMirror(M); };
    set(1);
    // round 10: the patch stays on the screen: a step that would carry its screen point within sq.turn.keepPx of an edge is cut short where it still fits (the patch stops at the edge)
    if (over(M) > was + .5) { let lo = 0, hi = 1; for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; set(mid); if (over(M) <= was + .5) lo = mid; else hi = mid; } set(lo); }   // (a patch already past the band may only come back, never go further out)
    turned[sel] = true;
  }, true);
  // a press on the patch that never became a drag is a plain click on the ground there (the flash, and she walks): handed to the tap the camera would have given
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (drag && e.pointerId === drag.id) { const d = drag; drag = null; e.stopImmediatePropagation();
    if (t === 'pointerup' && d.onP && d.moved <= T.dragPx) { const r = W.renderer.domElement.getBoundingClientRect(); G.cam.onTap?.(e.clientX - r.left, e.clientY - r.top); } } }, true);
  function p4() {
    if (!LF.p4 || LF.alive || !day.S.x) return;
    const a = Q.alive; Object.defineProperty(day.S.x, 'alive', { value: { x: a[0] / 10, z: a[1] / 10 }, writable: true, enumerable: false, configurable: true });   // the valley's own "the square is lit": in memory only
    LF.alive = true; day.more?.onTime(day.S.t);
  }
  LF.onEnter = () => { aim(); p4(); };

  // for the probes (qa-fixes/sw/round8/slice2)
  window.__sqBig = {
    dbg, cfg: { patch: PQ, turn: T, click: C },   // the live numbers (a probe may try others before they go into life.json)
    get state() { return M3.map((M, i) => ({ i, on: M.on, lit: M.beamIn.visible, hit: M.hit ? [+(M.hit.x * 10).toFixed(1), +(M.hit.z * 10).toFixed(1)] : null, tilt: +M.tilt.toFixed(2), turn: +M.turn.toFixed(2), base: base[i] && { tilt: +base[i].tilt.toFixed(2), turn: +base[i].turn.toFixed(2) },
      flash: i in F, decal: +M.decal.material.opacity.toFixed(2), beam: M.beamOut.visible ? +M.beamOut.material.opacity.toFixed(2) : 0, drawn: (M.decal.layers.mask & 1) !== 0 && M.decal.material.opacity > 0, decalAt: [+(M.decal.position.x * 10).toFixed(1), +(M.decal.position.z * 10).toFixed(1)] })); },
    get sel() { return sel; }, get aimedEnd() { return aimedEnd; }, p4: () => LF.p4, alive: () => LF.alive,
    screen(i) { const M = M3[i]; M.pivot.getWorldPosition(V); const s = W.toScreen(V); return { x: Math.round(s.x), y: Math.round(s.y), behind: s.behind }; },
    patchScreen(i) { const M = M3[i]; if (!M.hit) return null; const s = W.toScreen(V.copy(M.hit)); return { x: Math.round(s.x), y: Math.round(s.y), behind: s.behind }; },
  };
}
