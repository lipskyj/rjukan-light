// How far the mirror's spot drifts on the valley floor while the minutes of one aim pass (5 with the wrench, 20 without).
import * as THREE from 'three';
globalThis.window ??= globalThis; globalThis.matchMedia ??= () => ({ matches: false });
const { H, sunAngles, sunDir, rayTerrain } = await import('../src/world.js');
const D2R = Math.PI / 180, pos = new THREE.Vector3(0, H(0, -77.6) + 1.1, -77.6), SQ = new THREE.Vector3(0, H(0, 0) + .05, 0);
const nAt = (n, t) => { const s = sunDir(sunAngles(20, t / 60)), d = s.clone().negate(), r = d.sub(n.clone().multiplyScalar(2 * d.dot(n))).normalize(); const h = rayTerrain(pos.clone().addScaledVector(r, 1), r, 1200); return h ? Math.hypot(h.x, h.z) : Infinity; };
const ideal = t => sunDir(sunAngles(20, t / 60)).add(SQ.clone().sub(pos).normalize()).normalize();
for (const t of [690, 720, 780, 840]) { const n = ideal(t); console.log(`${t / 60}h: +5 min ${(nAt(n, t + 5) * 10).toFixed(0)} m, +20 min ${(nAt(n, t + 20) * 10).toFixed(0)} m`);
  const turn = Math.atan2(n.x, n.z), tilt = Math.asin(-n.y); for (const dd of [.5, 1]) { const u = turn + dd * D2R, m = new THREE.Vector3(Math.sin(u) * Math.cos(tilt), -Math.sin(tilt), Math.cos(u) * Math.cos(tilt)); console.log(`   turn +${dd} deg: ${(nAt(m, t) * 10).toFixed(0)} m`); } }
