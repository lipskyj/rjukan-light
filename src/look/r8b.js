// Round 8, builder B (2026-11-30): the valley seen from where a child stands. Look only: nothing here changes a height, the sun, a mirror,
// a collision, a place, a check or where light lands. Called from the owned functions in r8.js (each line there marked R8b).
// VITE_R8B_OFF=1,...,5 (build time) switches the items off for the paired A/B and fps runs:
// 1 sunlit snow near (ledge, top station), 2 the north wall's sunlit band (trees, relief), 3 the top station's rock,
// 4 the first view's foreground, 5 the town from above.
import * as THREE from 'three';
import { H, normalAt } from '../world.js';
import { spruceCardGeo } from './r7.js';

export const OFFB = new Set(String(import.meta.env?.VITE_R8B_OFF || '').split(',').filter(Boolean));
export const onB = k => !OFFB.has(String(k));
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// chain one more patch onto a material's onBeforeCompile (the terrain is patched by r7, r7b, r7c, r8 before this)
function chain(m, tag, fn) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); fn(sh, r); };
  m.customProgramCacheKey = () => (key ? key() : '') + tag; m.needsUpdate = true;
}
const rep = (sh, a, b, what) => { if (sh.fragmentShader.includes(a)) { sh.fragmentShader = sh.fragmentShader.replace(a, b); return true; } console.warn('look r8b: patch skipped', what); return false; };

// ---- 1 + 2. the sunlit north wall, near and far, one model (critic: "sunlit snow on the ledge and at the top station reads as
// stretched pink marble"; "the north wall's gold band is flat, no trees").
// Causes. Near (within about 30 units) the snow in the sun was the owner's alpenglow slope photo (one tile about 80 m) and the upper
// wall's rock photo (one tile 200 m) magnified a hundred times under a pink-orange glow: smeared veins on pink. Far, round 6X's gold band
// replaced the light on the whole sunlit wall by a set gold brightness that ignored what lies there: the forest, rock and snow under it
// vanished into one flat colour, and the terrain mesh (a vertex every 27 m) has no relief of its own at that scale.
// Now, wherever the sun reaches (the real shadow map: the terminator stays the south ridge's), the light is the real direct light that
// reached the point, in a white-gold sun colour (gold-er far away), on what lies there:
//  - snow: white, its grain from the fine snow picture laid three ways by the slope's own facing (no stretch on steep ground), and
//    near, small wind drifts (a smooth height field) that turn toward or away from the low sun; the shade keeps the soft blue sky light;
//  - rock: cool grey, near from the rock photo at a walking scale (one tile 17 m), far from the wall's own rock photo (its snow ledges);
//  - trees: the forest climbs into the sunlit band and thins out above a ragged tree line (higher on the ribs, lower in the gullies,
//    clumps above it; none on the mirror ledge, the cable line or cliffs), drawn far from the owner's snowy forest photo; near, the
//    same mask stands upright spruce cut-outs (uprightTrees below), so the painted forest and the trees agree;
//  - relief: gullies and ribs running down the face and rock steps across it (a smooth height field: its slope turns the surface to or
//    from the sun, the gullies a little darker, snow filling them).
// Nothing changes where light lands: the light term is the renderer's own, only the surface it falls on is drawn differently.
const TREE_GLSL = `float r8bTM(vec3 p, float g) {   /* the forest's share at p in the north wall's band (the same function in JS: treeMask) */
    float tl = 72. + 8. * (r7n(vec2(p.x * .025, p.z * .03) + 7.1) - .5) * 2. + 7. * (g - .5) * 2.;
    float dens = 1. - smoothstep(tl - 3., tl + 10., p.y), cl = r7n(p.xz * .3 + 1.3);
    float t = smoothstep(.15, .5, dens - (1. - cl) * .55);
    float le = length(vec2(max(abs(p.x) - 2., 0.) / 3.4, (p.z + 77.2) / 2.8)) + .9 * (.6 * r7n(p.xz * .3 + 4.1) + .4 * r7n(p.xz * .9 + 1.7) - .5);
    t *= smoothstep(.6, 1.2, le);                                                           /* the mirror ledge stays clear */
    t *= 1. - (1. - smoothstep(1.2, 2.6, abs(p.x - 40.))) * step(p.z, -18.) * step(-106., p.z); /* and the cable line */
    return t * smoothstep(-24., -36., p.z) * smoothstep(3., 8., p.y); }
  float r8bG(vec3 p, float wp) { return r7n(vec2(p.x * .085 + wp, p.y * .03 + p.z * .012)) + .3 * r7n(vec2(p.x * .2 + wp, p.y * .07) + 1.1); }
  float r8bL(vec3 p) { return .22 * r7n(vec2(p.x * .04, p.y * .22) + 5.5); }
  vec3 r8bNd(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);   /* r7n and its gradient */
    float a = r7h(i), b = r7h(i + vec2(1., 0.)), c = r7h(i + vec2(0., 1.)), d = r7h(i + vec2(1., 1.)), k = a - b - c + d;
    return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du.x * (b - a + k * u.y), du.y * (c - a + k * u.x)); }`;
export function sunSnow(world) {
  const m = world.terrain?.material; if (!m || !onB(1)) return;
  const U = world.r8b = world.r8b || {}; U.dbg = { value: 0 }; U.k = { value: 1.9 }; U.kf = { value: 2.0 }; U.sun = { value: new THREE.Vector3(0, 1, 0) }; U.st = { value: new THREE.Vector3(40, 72, -99.5) };
  if (world.gB) U.st.value.set(world.gB.x, world.gB.y, world.gB.z + .5);
  world.tick.push(() => { if (world.sunV) U.sun.value.copy(world.sunV); });
  chain(m, '-r8b1', sh => {
    sh.uniforms.uR8bK = U.k; sh.uniforms.uR8bDbg = U.dbg; sh.uniforms.uR8bKf = U.kf; sh.uniforms.uR8bSun = U.sun; sh.uniforms.uR8bSt = U.st;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uR8bK, uR8bKf, uR8bDbg; uniform vec3 uR8bSun, uR8bSt;');
    rep(sh, 'float r7f(vec2 p){', TREE_GLSL + '\nfloat r7f(vec2 p){', 'tree functions');
    /* the sun's own share of the direct light (directional lights only): the mirrors' spot light and the lamps keep their own drawing */
    { const L0 = THREE.ShaderChunk.lights_fragment_begin, a = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', i = L0.indexOf(a), j = L0.indexOf('#if', L0.indexOf('#pragma unroll_loop_end', i));
      if (sh.fragmentShader.includes('#include <lights_fragment_begin>') && i > 0 && j > i) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>',
        L0.slice(0, i) + 'vec3 r8bS0 = reflectedLight.directDiffuse;\n' + L0.slice(i, j) + 'vec3 r8bS1 = reflectedLight.directDiffuse; /* R8b */\n' + L0.slice(j));
      else { console.warn('look r8b: sun share not split'); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nvec3 r8bS0 = vec3(0.), r8bS1 = reflectedLight.directDiffuse;'); } }
    rep(sh, 'float vR7Y = vWP.y;', 'float vR7Y = vWP.y; vec3 r8bDD = reflectedLight.directDiffuse, r8bAlb = diffuseColor.rgb; /* R8b: the light and colour before the glow and the photo */', 'capture');
    rep(sh, 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', `{ float bd = length(vViewPosition), nr8 = 1. - smoothstep(18., 40., bd); vec3 r8bWx = dFdx(vWP), r8bWy = dFdy(vWP);
        float nwB = ${onB(2) ? 'smoothstep(-20., -34., vWP.z) * smoothstep(4., 10., vWP.y)' : '0.'};
        float bk = max((1. - smoothstep(30., 70., bd)) * smoothstep(5., 12., vWP.y), nwB);
        if (bk > .001) {
          vec3 E = (r8bS1 - r8bS0) / max(r8bAlb, vec3(.03)), oth = (r8bDD - (r8bS1 - r8bS0)) * mix(1., .08, nwB * smoothstep(40., 80., bd));   /* the sun that reached here (its colour kept); the other lights as they were */
          float sl = dot(r8bAlb, vec3(.2126, .7152, .0722)), flat8 = smoothstep(.55, .85, wn.y) * (1. - smoothstep(30., 60., bd));
          /* relief: gullies and ribs down the face, rock steps across it */
          float wp = 0., g = 0., dgx = 0., dgy = 0.;
          if (nwB > .001) { wp = 1.6 * r7n(vWP.xy * .02 + 3.3);   /* three noises with their own gradients (no extra reads for the slope) */
            vec3 n1 = r8bNd(vec2(vWP.x * .085 + wp, vWP.y * .03 + vWP.z * .012)), n2 = r8bNd(vec2(vWP.x * .2 + wp, vWP.y * .07) + 1.1), n3 = r8bNd(vec2(vWP.x * .04, vWP.y * .22) + 5.5);
            g = smoothstep(.35, 1.05, n1.x + .3 * n2.x); dgx = .085 * n1.y + .06 * n2.y + .0088 * n3.y; dgy = .03 * n1.z + .021 * n2.z + .0484 * n3.z; }
          float sn8 = max(smoothstep(.38, .66, sl), flat8 * smoothstep(.03, .12, sl));      /* snow (bright) or rock (dark); near, on the gentle ledge, snow covers the thin rock */
          sn8 = max(sn8, nwB * (1. - g) * .7 * smoothstep(.5, .7, wn.y + .1));               /* snow fills the gullies */
          sn8 *= 1. - nwB * (1. - nr8) * smoothstep(.62, .92, g) * smoothstep(.86, .66, wn.y) * .75;   /* and the ribs' rock shows through */
          sn8 = smoothstep(.2, .8, sn8);   /* snow or rock, not a grey mix of the two */
          ${onB(3) ? `/* 3. the top station's knoll: the rock under the station runs on into the slope as outcrops and steps (so it belongs to the
             slope), and snow lies on every facet of it that faces up, drifted against its foot */
          { vec2 dq = (vWP.xz - uR8bSt.xz) / vec2(7., 4.5); float dS = length(dq);
            if (dS < 1.6) { float on = 1. - smoothstep(.7, 1.5, dS + .25 * (r7n(vWP.xz * 1.3) - .5));
              float rb = smoothstep(.44, .6, .7 * r7n(vec2(vWP.x * .7, vWP.y * 1.4) + 3.7) + .3 * r7n(vWP.xz * 2.3 + 1.1)) * smoothstep(.86, .62, wn.y) * on;
              float up = smoothstep(.26, .5, wn.y + .2 * (r7n(vWP.xz * 3.1) - .5) + .15 * (r7n(vWP.xy * 2.3) - .5));          /* facets facing up hold snow */
              float o2 = on * step(vWP.y, uR8bSt.y + .5); sn8 = max(min(sn8, 1. - rb * o2), up * o2 * .9); } }` : ''}
          vec3 b3 = pow(abs(wn), vec3(4.)); b3 /= b3.x + b3.y + b3.z;
          float gr = 1.;
          if (nr8 > .001) { float wz8 = b3.z + b3.x; vec3 g1 = (textureGrad(snowMap, vec2(vWP.x + vWP.z, vWP.y) * 4.3 + .11, vec2(r8bWx.x + r8bWx.z, r8bWx.y) * 4.3, vec2(r8bWy.x + r8bWy.z, r8bWy.y) * 4.3).rgb * wz8 + textureGrad(snowMap, vWP.xz * 4.3 + .37, r8bWx.xz * 4.3, r8bWy.xz * 4.3).rgb * b3.y) / (wz8 + b3.y);   /* two planes, as the rock */   /* one tile 2.3 m: the picture is a close-up of snow */
            gr = mix(1., dot(g1 / vec3(.476, .592, .79), vec3(.333)), .45 * nr8); }
          /* rock: near the rock photo at a walking scale (one tile 17 m, two planes by the slope's facing), far the wall's own rock, cool grey */
          vec3 rN = r8bAlb * vec3(.85, .88, .95); rN = mix(vec3(dot(rN, vec3(.3333))), rN, .12) * vec3(.9, .93, 1.);
          if (sn8 < .98 && nr8 > .001) { float wz = b3.z + b3.x; vec3 rT = (textureGrad(rockMap, vec2(vWP.x + vWP.z, vWP.y) * .6, vec2(r8bWx.x + r8bWx.z, r8bWx.y) * .6, vec2(r8bWy.x + r8bWy.z, r8bWy.y) * .6) * wz + textureGrad(rockMap, vWP.xz * .6, r8bWx.xz * .6, r8bWy.xz * .6) * b3.y).rgb / (wz + b3.y);
            rN = mix(rN, mix(vec3(.42), mix(vec3(dot(rT, vec3(.333))), rT, .25), .65) * vec3(.86, .88, .93), nr8); }   /* granite grey, the photo's contrast softened */
          vec3 alb = mix(rN, vec3(.9) * gr, sn8);
          /* trees in the band: far the owner's forest photo, near the upright cut-outs (uprightTrees) */
          float F = fw; if (nwB > .001 && vWP.y < 96. && bd > 25.) F = max(fw, r8bTM(vWP, g) * smoothstep(25., 55., bd) * smoothstep(.45, .62, wn.y + .1 * g) * nwB);   /* the old forest and the band's, one surface */
          if (F > .002) { vec3 fT = mix(textureGrad(forestMap, uA, gA, gB).rgb, textureGrad(forestMap, uB, gA * .4265, gB * .4265).rgb, sw); alb = mix(alb, pow(fT, vec3(1.45)) * mix(vec3(1.12, 1.16, 1.22), vec3(1.1, 1.12, .92), nwB), F); }
          /* the surface's tilt from the relief and (near) the snow's wind drifts; the gullies a little darker */
          vec3 X = normalize(vec3(1., 0., 0.) - wn * wn.x), T = normalize(vec3(0., 1., 0.) - wn * wn.y);
          vec3 wn2 = wn - 3.2 * nwB * (dgx * X + dgy * T);
          if (nr8 > .001) { vec3 d1 = r8bNd(vWP.xz * .33), d2 = r8bNd(vWP.xz * 1.1 + 4.2); vec2 dd = .33 * d1.yz + .385 * d2.yz;
            wn2 -= vec3(dd.x, 0., dd.y) * .55 * sn8 * nr8; }
          wn2 = normalize(wn2);
          float rl = clamp(max(dot(wn2, uR8bSun), 0.) / max(dot(wn, uR8bSun), .04), .2, 1.8), ao = mix(1., mix(.6, 1.05, g), nwB * (1. - nr8));
          float ins = smoothstep(.0, .06, dot(E, vec3(.2126, .7152, .0722)));             /* in the sun */
          float eL = dot(E, vec3(.2126, .7152, .0722)); vec3 sunC = mix(vec3(1.08, 1., .84), vec3(1.14, .95, .7), smoothstep(25., 140., bd));   /* white-gold, gold-er far away; not pink */
          E = eL * mix(E / max(eL, 1e-4), sunC, .75); sunC = vec3(1.);                   /* the sun's own colour (orange in linear light) mostly replaced: white-gold */
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, E * alb * sunC * mix(uR8bK, uR8bKf, smoothstep(25., 100., bd)) * rl * ao * (1. + .5 * F * nwB) + oth, bk * ins);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, reflectedLight.indirectDiffuse / max(r8bAlb, vec3(.03)) * alb * vec3(.9, .96, 1.06) * ao * (1. - .35 * F * ins * nwB), bk);
          if (uR8bDbg > .5) { reflectedLight.directDiffuse = uR8bDbg > 3.5 ? vec3(dot(oth, vec3(.333)) * 4., dot(r8bS1 - r8bS0, vec3(.333)), 0.) : uR8bDbg > 2.5 ? vec3(step(.9, fract(vWP.y / 10.)), vWP.y / 120., ins) : uR8bDbg > 1.5 ? vec3(dot(E, vec3(.2126, .7152, .0722)) * .5, sn8, fw) : vec3(F, g, ins); reflectedLight.indirectDiffuse = vec3(0.); }
        }
        ${onB(4) ? `/* 4. the town floor near the camera (the first view): wind drifts in the snow, long and low, their crests catching the sky light and
           their hollows a little darker (sky light only: the mirrors' pools and the lamps are not touched) */
        float fl8 = (1. - smoothstep(10., 30., bd)) * (1. - smoothstep(2.5, 5., vWP.y));
        if (fl8 > .001) { vec2 q = vWP.xz; mat2 R8 = mat2(.92, .38, -.38, .92);
          vec3 f1 = r8bNd(R8 * q * vec2(1.1, 3.2)), f2 = r8bNd(q * .5 + 2.); float h0 = .65 * f1.x + .35 * f2.x;
          vec2 gq = .65 * ((f1.yz * vec2(1.1, 3.2)) * R8) + .175 * f2.yz;
          vec3 n3 = normalize(wn - vec3(gq.x, 0., gq.y) * .09), sk3 = normalize(vec3(-.25, 1., .5));
          float shd = clamp(dot(n3, sk3) / max(dot(wn, sk3), .3), .6, 1.35) * (.9 + .2 * smoothstep(.25, .75, h0));
          reflectedLight.indirectDiffuse *= mix(1., shd, fl8); }` : ''}
      }
      vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;`, 'near snow');
  });
}

// the same as r8bTM / r7n / r7h in the shader (r8.js slopeSeams' exact integer hash), for the upright trees
const r7h = (x, y) => { const qx = (Math.floor(x + .5) + 65536) >>> 0, qy = (Math.floor(y + .5) + 65536) >>> 0;
  let h = (Math.imul(qx, 0x27d4eb2d) ^ Math.imul((qy + 0x9e3779b9) >>> 0, 0x165667b1)) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h = (h ^ (h >>> 12)) >>> 0; h = Math.imul(h, 0x297a2d39) >>> 0; h = (h ^ (h >>> 15)) >>> 0;
  return (h >>> 8) / 16777216; };
const mixf = (a, b, t) => a + (b - a) * t;
export const r7n = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mixf(mixf(r7h(ix, iy), r7h(ix + 1, iy), fx), mixf(r7h(ix, iy + 1), r7h(ix + 1, iy + 1), fx), fy); };
export function gully(x, y, z) { const wp = 1.6 * r7n(x * .02 + 3.3, y * .02 + 3.3);
  return sstep(.35, 1.05, r7n(x * .085 + wp, y * .03 + z * .012) + .3 * r7n(x * .2 + wp + 1.1, y * .07 + 1.1)); }
export function treeMask(x, y, z) {
  const g = gully(x, y, z), tl = 72 + 8 * (r7n(x * .025 + 7.1, z * .03 + 7.1) - .5) * 2 + 7 * (g - .5) * 2;
  const dens = 1 - sstep(tl - 3, tl + 10, y), cl = r7n(x * .3 + 1.3, z * .3 + 1.3);
  let t = sstep(.15, .5, dens - (1 - cl) * .55);
  const le = Math.hypot(Math.max(Math.abs(x) - 2, 0) / 3.4, (z + 77.2) / 2.8) + .9 * (.6 * r7n(x * .3 + 4.1, z * .3 + 4.1) + .4 * r7n(x * .9 + 1.7, z * .9 + 1.7) - .5);
  t *= sstep(.6, 1.2, le);
  if (z < -18 && z > -106) t *= sstep(1.2, 2.6, Math.abs(x - 40));
  return t * sstep(-24, -36, z) * sstep(3, 8, y);
}

// ---- 4. the first view (open mode, before any move: Ingrid at her door, the camera behind her): the lower half of the screen was one
// grey snowfield. The snow there now has wind drifts (in the terrain block above), and on it the morning's life: a sled's two runners
// from her steps toward the square with the boots of whoever pulled it, a child's looping trail, old filled-in prints, and the warm
// light of her ground-floor windows lying on the snow (it fades by day, as the windows do). Flat on the snow: nothing to walk into,
// no collision, nothing in the light rule.
export function firstView(world) {
  if (!onB(4)) return;
  const X0 = -6.8, Z0 = -6.7, S = 6.2, N = 1024, k = N / S, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), P = (x, z) => [(x - X0) * k, (z - Z0) * k];
  const curve = (pts, n = 200) => { const out = []; for (let i = 0; i < n; i++) { const t = i / (n - 1) * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(t)), f = t - j;
    const p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(pts.length - 1, j + 2)], cr = (a, b, c2, d) => .5 * (2 * b + (-a + c2) * f + (2 * a - 5 * b + 4 * c2 - d) * f * f + (-a + 3 * b - 3 * c2 + d) * f * f * f);
    out.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]); } return out; };
  const along = (pts, off) => pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], r = pts[Math.max(0, i - 1)], dx = q[0] - r[0], dz = q[1] - r[1], L = Math.hypot(dx, dz) || 1; return [p[0] - dz / L * off, p[1] + dx / L * off]; });
  const groove = (pts, w, a) => { for (const [col, lw, dy] of [[`rgba(255,255,255,${a * .5})`, w * 1.9, -w * .6], [`rgba(52,70,108,${a})`, w, 0]]) { g.strokeStyle = col; g.lineWidth = lw * k; g.lineCap = 'round'; g.beginPath();
    pts.forEach(([x, z], i) => { const [u, v] = P(x, z + dy); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke(); } };
  const prints = (pts, step, side, a, len = .028, wid = .012) => { let acc = 0, s = 1; for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], d = Math.hypot(x1 - x0, z1 - z0); acc += d; if (acc < step) continue; acc = 0; s = -s;
    const ang = Math.atan2(z1 - z0, x1 - x0), ox = -Math.sin(ang) * side * s, oz = Math.cos(ang) * side * s, [u, v] = P(x1 + ox, z1 + oz);
    g.save(); g.translate(u, v); g.rotate(ang); g.fillStyle = `rgba(255,255,255,${a * .45})`; g.beginPath(); g.ellipse(-.004 * k, -.004 * k, len * k * .62, wid * k * .7, 0, 0, 7); g.fill();
    g.fillStyle = `rgba(48,64,100,${a})`; g.beginPath(); g.ellipse(0, 0, len * k * .5, wid * k * .5, 0, 0, 7); g.fill(); g.restore(); } };
  // the sled from her steps to the square, and its puller's boots
  const sled = curve([[-4.75, -6.3], [-4.55, -5.4], [-3.9, -4.4], [-2.9, -3.3], [-1.7, -2.1], [-.7, -1.2]], 260);
  groove(along(sled, .022), .007, .26); groove(along(sled, -.022), .007, .26);
  prints(along(sled, .075), .055, .018, .5);
  // a child's trail: out of the door, a loop to the snow bank and back toward the square
  const kid = curve([[-4.95, -6.25], [-5.5, -5.3], [-6.2, -4.3], [-5.9, -3.2], [-4.9, -2.6], [-4.1, -1.6], [-3.6, -.6]], 260);
  prints(kid, .042, .012, .42, .022, .01);
  // older prints, half filled by the night's snow
  const old = curve([[-6.6, -1.3], [-5.2, -1.9], [-3.6, -2.4], [-2.4, -3.9], [-2.1, -5.6]], 200);
  prints(old, .06, .016, .18, .03, .014);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(S, S, 40, 40).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + X0 + S / 2, z = p.getZ(i) + Z0 + S / 2; p.setY(i, H(x, z) + .012); }
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.position.set(X0 + S / 2, 0, Z0 + S / 2); m.receiveShadow = true; m.renderOrder = 1; m.name = 'r8b-first-tracks'; world.scene.add(m);
  // the windows' warm light on the snow in front of her house (its front at z = -6.6, ground-floor windows either side of the door)
  const gc = document.createElement('canvas'); gc.width = 64; gc.height = 128; const gg = gc.getContext('2d'), rg = gg.createRadialGradient(32, 20, 2, 32, 40, 64);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.45, 'rgba(255,255,255,.4)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 128);
  const gt = new THREE.CanvasTexture(gc), wm = new THREE.MeshBasicMaterial({ map: gt, color: 0xffa95c, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  for (const x of [-5.42, -4.18]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(.42, .62).rotateX(-Math.PI / 2), wm); q.position.set(x, H(x, -6.3) + .02, -6.27); q.renderOrder = 2; world.scene.add(q); }
  const set = world.setSun.bind(world);
  world.setSun = (...a) => { const out = set(...a); wm.opacity = .55 * (1 - .75 * sstep(.25, .8, world.day01 ?? 1)); return out; };
  world.setSun(world.day ?? 335, world.hour ?? 14.5);
}

// ---- 5. the town seen from the mirror ledge and in the aiming view (critic: "rows of small identical blocks"). From above, every
// house showed the same white snow cap on the same roof, the walls in three colours. Not moved: the houses' boxes, places and turns
// (places.js and the name tags use them). Changed on top of them: the roofs' pitch (steeper and flatter), the roofing's colour where it
// shows (slate, tarred black, old red, green), the snow on the roofs (full, slid off the eaves, thin, a few bare steep roofs), the walls'
// colours (white, yellow, pale blue, green, grey besides the red and ochre), chimney smoke over about a third of the chimneys, and more
// yard spruces between the houses (look only: no collision; not on streets, lanes, the river or the square).
const rng = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export function townLook(world) {
  if (!onB(5)) return;
  world.r8b ||= {};
  const N = world.houseAt?.length; if (!N) return;
  let bodies = null, roofs = null, ends = null, caps = null, chim = null;
  world.scene.traverse(o => { if (!o.isInstancedMesh) return;
    if (Array.isArray(o.material) && o.material.length === 6 && o.count === N) bodies = o;
    else if (o.count === N && o.material?.emissive?.getHex?.() === 0x8fa6c4) caps = o;
    else if (o.count === N && o.instanceColor && o.geometry.attributes.position.count === 6) ends = o;
    else if (o.count === N && o.geometry.attributes.position.count === 12 && !o.instanceColor) roofs = o;
    else if (!chim && o.geometry.type === 'BoxGeometry' && Math.abs((o.geometry.parameters?.height || 0) - .55) < 1e-6) chim = o; });
  if (!bodies || !roofs || !caps) { console.warn('look r8b: town parts not found', !!bodies, !!roofs, !!caps); return; }
  const R = rng(20261130), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color(), c2 = new THREE.Color();
  const tk = bodies.geometry.attributes.tk?.array, WALL = [0x8e2a22, 0xc99a3e, 0xe6e6e2];
  const TINT = [[0xffffff, 0xf2d6cc, 0xd9b0a4, 0xffffff], [0xffffff, 0xffe0a8, 0xf3c98e, 0xe9d2a6], [0xffffff, 0xfff0c2, 0xd6e2ef, 0xd8e8d2, 0xd4d4d0, 0xf6ead8, 0xc9d9e9]];
  const ROOF = [0x5b6168, 0x3b3d40, 0x7a3b2e, 0x4f5f4f, 0x6c6f73, 0x2f3033];
  for (let i = 0; i < N; i++) {
    const [x, z] = world.houseAt[i], far = Math.abs(x) > 9 || Math.abs(z) > 9;   // the square's own ring keeps its look
    // walls: a wider palette, the gable ends with them
    if (tk && far) { const k = tk[i] | 0, T = TINT[k], h = T[Math.floor(R() * T.length)]; c.setHex(h).multiplyScalar(.9 + .1 * R()); bodies.setColorAt(i, c);
      if (ends) ends.setColorAt(i, c2.copy(c).multiply(new THREE.Color(WALL[k]))); }
    // the roof's pitch, steeper or flatter (the roof, its ends and its snow share the matrix)
    roofs.getMatrixAt(i, M); M.decompose(p, q, s); const f = .72 + .62 * R(); s.y *= f; M.compose(p, q, s); roofs.setMatrixAt(i, M); if (ends) ends.setMatrixAt(i, M);
    roofs.setColorAt(i, c.setHex(ROOF[Math.floor(R() * ROOF.length)]).lerp(new THREE.Color(0xffffff), .25 * R()));
    // the snow on it: full (55%), slid off the eaves (25%), thin (12%), none on a few steep roofs (8%)
    caps.getMatrixAt(i, M); M.decompose(p, q, s); s.y *= f; const r = R();
    if (r < .55) { /* full */ } else if (r < .8) { s.z *= .84; s.x *= .97; p.y += .02 * s.y; } else if (r < .92) { s.y *= .9; s.z *= .95; } else if (f > .9) s.set(0, 0, 0); else s.z *= .8;
    M.compose(p, q, s); caps.setMatrixAt(i, M); caps.setColorAt(i, c.setHSL(.6, .1 + .12 * R(), .9 + .08 * R()));
  }
  for (const o of [bodies, roofs, caps, ends]) if (o) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  roofs.material.needsUpdate = true; caps.material = caps.material.clone(); caps.material.needsUpdate = true;   // (the chimney caps keep the shared one)
  // chimney smoke: about a third of the chimneys, a slow column of soft puffs drifting with the valley's air (one draw call)
  if (chim) {
    const pts = []; for (let i = 0; i < chim.count; i++) { if (R() > .22) continue; chim.getMatrixAt(i, M); p.setFromMatrixPosition(M); if (Math.abs(p.x) < 9 && Math.abs(p.z) < 9) continue; pts.push([p.x, p.y + .6, p.z, R()]); }
    const K = 4, pos = new Float32Array(pts.length * K * 3), ph = new Float32Array(pts.length * K);
    pts.forEach(([x, y, z, r0], i) => { for (let j = 0; j < K; j++) { pos.set([x, y, z], (i * K + j) * 3); ph[i * K + j] = (j / K + r0) % 1; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const U = { uT: { value: 0 }, uH: { value: 768 }, uCol: { value: new THREE.Color(0xb9c3d0) }, uOp: { value: .62 } };
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
      vertexShader: 'attribute float ph; uniform float uT, uH; varying float vA;\n void main(){ float t = fract(ph + uT * .05); vec3 P = position + vec3(.55 * t * t + .05 * sin(uT * .7 + ph * 9.), 1.25 * t, .25 * t * t);\n vec4 mv = modelViewMatrix * vec4(P, 1.); gl_Position = projectionMatrix * mv; float sz = .16 + .7 * t;\n gl_PointSize = clamp(sz * uH * .9 / -mv.z, 1.5, 44.); vA = smoothstep(0., .12, t) * (1. - t) * clamp(gl_PointSize / 3., .3, 1.); }',
      fragmentShader: 'uniform vec3 uCol; uniform float uOp; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 1.6) * vA * uOp; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }' });
    const sm = new THREE.Points(g, m); sm.frustumCulled = false; sm.renderOrder = 3; sm.name = 'r8b-smoke'; world.scene.add(sm);
    let T = 0; world.tick.push(dt => { T += Math.min(dt || .016, .1); U.uT.value = T; U.uH.value = world.renderer.domElement.height; });
    world.r8b.smoke = pts.length;
  }
  // more yard trees between the houses: spruces (the forest's cut-out cards) beside the houses, off the streets and the square
  const mat = world.r7Spruce?.mat; if (mat) {
    const SZ = [-9.5, 9.5], spots = [];
    for (let i = 0; i < N && spots.length < 240; i++) { const [x, z, w, , ry, d = 1] = world.houseAt[i]; if ((Math.abs(x) < 12 && Math.abs(z) < 10) || R() > .55) continue;
      const side = R() < .5 ? -1 : 1, a = ry + (R() < .6 ? 0 : Math.PI / 2), off = (R() < .6 ? w / 2 : d / 2) + .3 + .25 * R();
      const tx = x + Math.cos(a) * off * side + (R() - .5) * .3, tz = z - Math.sin(a) * off * side + (R() - .5) * .3;
      if (SZ.some(sz => Math.abs(tz - sz) < 1.15) || Math.abs(tx % 26) < 2.3 || Math.abs(tz - 16) < 2.2) continue;   // streets, cross lanes, river
      if (world.houseAt.some(([hx, hz, hw, , , hd = 1]) => Math.abs(tx - hx) < hw / 2 + .12 && Math.abs(tz - hz) < hd / 2 + .12)) continue;
      spots.push([tx, tz, .2 + .2 * R()]); }
    const geo = spruceCardGeo(), n = spots.length, tv = new Float32Array(n), tf = new Float32Array(n);
    for (let i = 0; i < n; i++) { const r = R(); tv[i] = r < .5 ? 0 : r < .85 ? 1 : 2; tf[i] = R() < .5 ? 1 : -1; }
    geo.setAttribute('tv', new THREE.InstancedBufferAttribute(tv, 1)); geo.setAttribute('tf', new THREE.InstancedBufferAttribute(tf, 1));
    const im = new THREE.InstancedMesh(geo, mat, n);
    spots.forEach(([x, z, sc], i) => im.setMatrixAt(i, M.compose(p.set(x, H(x, z) - .03, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28), s.set(sc, sc * (.95 + .3 * R()), sc))));
    im.castShadow = false; im.receiveShadow = true; im.name = 'r8b-yard-trees'; world.scene.add(im); world.r8b.yard = n;
  }
}
