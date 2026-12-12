import * as THREE from 'three';
import { H, sunAngles, sunDir, isLit, rayTerrain } from '../src/world.js';
const doy = (m, d) => [0,31,59,90,120,151,181,212,243,273,304,334][m-1] + d;
const months = [[9,1],[9,15],[10,1],[10,15],[11,1],[11,15],[12,1],[12,15],[1,1],[1,15],[2,1],[2,15],[3,1],[3,15],[4,1]];
const sq = new THREE.Vector3(0, H(0,0)+.05, 0);
for (const [m,d] of months) { const a = sunAngles(doy(m,d), 12), s = sunDir(a); console.log(m,d,'el',(a.el*180/Math.PI).toFixed(1),'sq lit',isLit(sq,s,.5), 'shadowLen km',(650/Math.tan(a.el)/1000).toFixed(1)); }
const mz=-77.6; for (const x of [-3.2,0,3.2]) for (const [day,h] of [[doy(12,1),12],[doy(12,1),12.5],[doy(12,1),13],[doy(12,15),12],[doy(12,1),11.5]]) { const p=new THREE.Vector3(x,H(x,mz)+1.1,mz); const a=sunAngles(day,h); console.log('mirror',x,day,h,'el',(a.el*180/Math.PI).toFixed(1),'az',(a.az*180/Math.PI).toFixed(1),isLit(p,sunDir(a),1)); }
console.log('H(0,-77.6)',H(0,-77.6).toFixed(1),'crest',H(0,125).toFixed(1), 'gausta', H(120,205).toFixed(1));
// gondola
const a=new THREE.Vector3(40,H(40,-24)+1.2,-24), b=new THREE.Vector3(40,H(40,-100)+2.2,-100); const s=sunDir(sunAngles(doy(12,1),12));
let first=null; for(let t=0;t<=1;t+=.01){const p=a.clone().lerp(b,t); p.y-=Math.sin(Math.PI*t)*2.4; p.y-=.55; const l=isLit(p,s,1); if(l&&first===null) first=t;} console.log('gondola first lit t',first, 'A',a.y.toFixed(1),'B',b.y.toFixed(1));
// part1 sun
const a1=sunAngles(335,14.5); console.log('p1 el',(a1.el*180/Math.PI).toFixed(2),'az',(a1.az*180/Math.PI).toFixed(1));
const s1=sunDir(a1); for (const z of [-30,-50,-70,-90,-110]) console.log(' north slope z',z,'y',H(0,z).toFixed(0),'lit',isLit(new THREE.Vector3(0,H(0,z)+.2,z),s1,1));
console.log(' gausta lit', isLit(new THREE.Vector3(120,H(120,205)+.3,205),s1,1));
