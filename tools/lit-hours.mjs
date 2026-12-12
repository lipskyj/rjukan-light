import * as THREE from 'three';
import { H, sunAngles, sunDir, isLit } from '../src/world.js';
const p = new THREE.Vector3(0, H(0, -77.6) + 1.1, -77.6);
let s = '';
for (let h = 9; h <= 15.5; h += 0.25) s += `${h.toFixed(2)}:${isLit(p, sunDir(sunAngles(335, h)), 1) ? 'L' : '-'} `;
console.log(s);
