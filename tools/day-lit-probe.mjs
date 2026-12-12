// Day loop probe: which open-valley places stand in the real sun through a late-January day (the world's own isLit).
//   node tools/day-lit-probe.mjs [day of year]      one character per 10 minutes from 9:00 to 15:00, L = in the sun
import * as THREE from 'three';
globalThis.window ??= globalThis; globalThis.matchMedia ??= () => ({ matches: false });
const { H, sunAngles, sunDir, isLit } = await import('../src/world.js');
const day = +(process.argv[2] || 25);
const pts = { mirror2: [0, -77.6, 1.1], square: [0, 0, .05], cable: [40, -97.4, .12], ridge: [-42, 129, .12], home: [-20, 12, .12] };
console.log('day', day, '        9    10    11    12    13    14    15');
for (const [k, [x, z, dy]] of Object.entries(pts)) {
  const p = new THREE.Vector3(x, H(x, z) + dy, z); let s = '';
  for (let i = 0; i <= 36; i++) s += isLit(p, sunDir(sunAngles(day, 9 + i / 6)), 1) ? 'L' : '-';
  console.log(k.padEnd(14), s);
}
