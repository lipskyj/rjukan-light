// Camera: "look" (stand somewhere, drag to look around, tap the snow to walk) and "orbit" (a framed view you can turn a little).
// Taps that are not drags are reported to onTap(x, y). Mouse, touch and keyboard (arrows) all work.
import * as THREE from 'three';
import gsap from 'gsap';
import { H } from './world.js';

export class Cam {
  constructor(world, el) {
    this.w = world; this.el = el; this.cam = world.camera;
    this.mode = 'look'; this.pos = new THREE.Vector3(0, .17, 5); this.yaw = Math.PI; this.pitch = .1; this.fov = 60;
    this.target = new THREE.Vector3(); this.r = 40; this.oyaw = 0; this.opitch = .3; this.lim = { yaw: [-1, 1], pitch: [.05, 1.2] }; this.base = { yaw: 0, pitch: .3 };
    this.walk = null; this.onTap = null; this.locked = false;
    const pts = new Map(); let down = null, moved = 0, pinch0 = 0, fov0 = 60;
    el.addEventListener('pointerdown', e => { el.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { down = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); fov0 = this.fov; } });
    el.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) this.setFov(fov0 * pinch0 / d); moved = 99; return; }
      moved += Math.abs(dx) + Math.abs(dy); if (this.locked) return;
      const k = 2.6 / el.clientHeight * (this.fov / 60);
      if (this.mode === 'look') { this.yaw += dx * k; this.pitch = THREE.MathUtils.clamp(this.pitch + dy * k, -.6, 1.25); }
      else { this.oyaw = THREE.MathUtils.clamp(this.oyaw - dx * k * .6, this.lim.yaw[0], this.lim.yaw[1]); this.opitch = THREE.MathUtils.clamp(this.opitch + dy * k * .4, this.lim.pitch[0], this.lim.pitch[1]); }
    });
    const up = e => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; if (was && pts.size === 0 && down && moved < 10 && performance.now() - down.t < 600) this.tap(e.clientX, e.clientY); if (!pts.size) down = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { pts.delete(e.pointerId); down = null; });
    el.addEventListener('wheel', e => { e.preventDefault(); this.setFov(this.fov * (1 + Math.sign(e.deltaY) * .08)); }, { passive: false });
    addEventListener('keydown', e => {
      if (this.locked || e.target.closest?.('input,textarea')) return;
      const k = { ArrowLeft: [.08, 0], ArrowRight: [-.08, 0], ArrowUp: [0, .06], ArrowDown: [0, -.06] }[e.key]; if (!k) return;
      if (document.querySelector('.modal:not([hidden])')) return;
      if (this.mode === 'look') { this.yaw += k[0]; this.pitch = THREE.MathUtils.clamp(this.pitch + k[1], -.6, 1.25); } else { this.oyaw = THREE.MathUtils.clamp(this.oyaw - k[0], ...this.lim.yaw); this.opitch = THREE.MathUtils.clamp(this.opitch + k[1], ...this.lim.pitch); }
    });
    world.tick.push(() => this.apply());
  }
  setFov(f) { this.fov = THREE.MathUtils.clamp(f, 22, 72); }
  tap(x, y) {
    const r = this.el.getBoundingClientRect();
    if (this.onTap && this.onTap(x - r.left, y - r.top)) return;
    if (this.walk && this.mode === 'look') { // walk on the snow inside the allowed box
      const ndc = new THREE.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.cam);
      const hit = rc.intersectObject(this.w.terrain)[0] || rc.intersectObject(this.w.sq.children[0])[0];
      if (!hit) return; const b = this.walk; const p = hit.point; if (p.distanceTo(this.pos) > 14) return;
      const tx = THREE.MathUtils.clamp(p.x, b[0], b[1]), tz = THREE.MathUtils.clamp(p.z, b[2], b[3]);
      gsap.to(this.pos, { x: tx, z: tz, duration: Math.min(2.2, .4 + this.pos.distanceTo(p) * .35), ease: 'power2.inOut', onUpdate: () => { this.pos.y = H(this.pos.x, this.pos.z) + .17; } });
      this.onWalk?.(tx, tz);
    }
  }
  apply() {
    const c = this.cam;
    const want = c.aspect < 1 ? Math.min(88, this.fov * (1 + .55 * (1 - c.aspect))) : this.fov; // portrait phones: keep the scene's width
    if (Math.abs(c.fov - want) > .01) { c.fov += (want - c.fov) * .2; c.updateProjectionMatrix(); }
    if (this.mode === 'look') { c.position.copy(this.pos); const d = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); c.lookAt(this.pos.clone().add(d)); }
    else if (this.mode === 'orbit') { const y = this.base.yaw + this.oyaw, p = this.base.pitch + this.opitch; c.position.set(this.target.x + Math.sin(y) * Math.cos(p) * this.r, this.target.y + Math.sin(p) * this.r, this.target.z + Math.cos(y) * Math.cos(p) * this.r); c.lookAt(this.target); }
    // 'free': someone else drives the camera (gondola ride, fly-overs)
  }
  // stand at (x,z) looking toward yaw/pitch
  stop() { (this.tws || []).forEach(t => t.kill()); this.tws = []; }
  look(x, z, yaw, pitch, { dur = 1.6, fov = 60, walk = null } = {}) {
    return new Promise(res => {
      if (!dur) this.stop();
      const to = new THREE.Vector3(x, H(x, z) + .17, z);
      this.walk = walk; this.fov = fov;
      if (this.mode !== 'look' || !dur) { this.mode = 'look'; this.pos.copy(to); this.yaw = yaw; this.pitch = pitch; return res(); }
      this.stop();
      this.tws = [gsap.to(this.pos, { x: to.x, y: to.y, z: to.z, duration: dur, ease: 'power2.inOut' })];
      const dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
      this.tws.push(gsap.to(this, { yaw: this.yaw + dy, pitch, duration: dur, ease: 'power2.inOut', onComplete: res }));
    });
  }
  // framed view: target point, distance, base yaw/pitch (radians), drag limits
  orbit(target, r, yaw, pitch, { dur = 2, fov = 50, lim = { yaw: [-.35, .35], pitch: [-.12, .25] } } = {}) {
    return new Promise(res => {
      const c = this.cam, from = c.position.clone(), q0 = c.quaternion.clone();
      this.target.copy(target); this.r = r; this.base = { yaw, pitch }; this.oyaw = 0; this.opitch = 0; this.lim = lim; this.fov = fov; this.walk = null;
      const endPos = new THREE.Vector3(target.x + Math.sin(yaw) * Math.cos(pitch) * r, target.y + Math.sin(pitch) * r, target.z + Math.cos(yaw) * Math.cos(pitch) * r);
      const m = new THREE.Matrix4().lookAt(endPos, target, new THREE.Vector3(0, 1, 0)), q1 = new THREE.Quaternion().setFromRotationMatrix(m);
      this.stop();
      if (!dur) { this.mode = 'orbit'; return res(); }
      this.mode = 'free'; const o = { t: 0 };
      // arc over the valley instead of cutting through the mountain
      const mid = from.clone().lerp(endPos, .5); mid.y = Math.max(from.y, endPos.y) + from.distanceTo(endPos) * .25;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, endPos);
      this.tws = [gsap.to(o, { t: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => { c.position.copy(curve.getPoint(o.t)); c.quaternion.copy(q0).slerp(q1, o.t); }, onComplete: () => { this.mode = 'orbit'; res(); } })];
    });
  }
}
