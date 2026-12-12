// Step 1 (new round, 2026-11-30): the physics of the ONE light rule, apart from anything drawn. The sun for Rjukan (59.88 N) on the
// game's day (20 January, src/data/light.json), the line-to-the-sun test over the terrain, the one reflection formula, a mirror's
// normal from its tilt and turn, the normal that aims a mirror at a point, and the big mirrors' long throw. Nothing else in the game
// computes the sun or a bounce: src/world.js (the drawing), src/open/light.js (the scene rule: houses, people, tools, rooms, the bench
// model) and every check read these. The numbers are the ones the game used before step 1, now in src/data/light.json.
// The terrain itself (H, rayTerrain) stays in world.js: it is the ground, not the light.
import * as THREE from 'three';
import { H, rayTerrain } from '../world.js';
import { DATA } from './lightdata.js';

const L = DATA.light, D2R = Math.PI / 180;
export const DOY = L.day.doy, LAT = L.place.latDeg;

// ---- the sun
export function decl(day) { return -23.44 * Math.cos(2 * Math.PI / 365 * (day + 10)); }
export function sunAngles(day, hour) {
  const d = decl(day) * D2R, h = 15 * (hour - 12) * D2R, p = LAT * D2R;
  const se = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h);
  const el = Math.asin(se);
  const az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(p) - Math.tan(d) * Math.cos(p)); // 0 = south, + = west
  return { el, az };
}
export function sunDir({ el, az }) { return new THREE.Vector3(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize(); }
// the sun's direction at an hour of the game's day, computed once per hour value and kept (a copy is returned: callers may change it).
// Another day of the year only through the season dial and the linear game's own scenes (they pass doy).
const memo = new Map();
export function sunAt(hour, doy = DOY) {
  if (doy !== DOY) return sunDir(sunAngles(doy, hour));
  let v = memo.get(hour); if (!v) { if (memo.size > 5000) memo.clear(); v = sunDir(sunAngles(DOY, hour)); memo.set(hour, v); }
  return v.clone();
}

// ---- direct sun: the straight line from p toward the sun never dips under the terrain (was world.js isLit)
const SL = L.sunlit;
export function sunlit(p, dir, step = SL.defaultStep) {
  if (dir.y <= 0) return false;
  for (let s = 1; s < SL.maxDist; s += step) { const x = p.x + dir.x * s, y = p.y + dir.y * s, z = p.z + dir.z * s; if (y < H(x, z)) return false; if (y > SL.skyY) return true; }
  return true;
}

// ---- mirrors
export const bounce = (d, n) => d.clone().addScaledVector(n, -2 * d.dot(n)).normalize();   // the one reflection formula: r = d - 2(d.n)n
// a mirror's normal from tilt (down/up) and turn (left/right), in degrees; tilt 0 / turn 0 = facing due south, upright
export function mirrorNormal(tiltDeg, turnDeg) { const t = tiltDeg * D2R, u = turnDeg * D2R; return new THREE.Vector3(Math.sin(u) * Math.cos(t), -Math.sin(t), Math.cos(u) * Math.cos(t)).normalize(); }
// the normal that sends the sun's light from a mirror at `from` to `to`: halfway between the sun and the aim
export function aimNormal(sun, from, to) { return sun.clone().add(to.clone().sub(from).normalize()).normalize(); }
// the big mirrors' long throw: is the mirror in the sun, does the sun reach its face, where does the reflected ray land on the terrain.
// (Over kilometres only the terrain counts: a house in a beam tens of metres wide would be false physics.)
const LT = L.longThrow;
export function longThrow(pos, n, s) {
  const lit = sunlit(pos, s, LT.litStep), facing = s.dot(n) > 0;
  if (!lit || !facing) return { lit, facing, r: null, hit: null, o: null };
  const r = bounce(s.clone().negate(), n), o = pos.clone().addScaledVector(r, LT.start);
  return { lit, facing, r, o, hit: rayTerrain(o, r, LT.max, LT.step) };
}
export const NUM = L;   // the light rule's numbers, for light.js
// the straight line from p toward the sun, to where it first meets the terrain (the linear game draws the sun's ray over the ridge)
export function sunToTerrain(p, s, max = 900) { return rayTerrain(p, s, max, LT.step); }
