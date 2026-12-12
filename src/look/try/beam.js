// TRY-OUT ?try=beam (2026-12-08): a richer light shaft for the big mirrors' beams (beamIn and beamOut of every world.mirrors entry).
// Only the LOOK: the same geometry, the same setBeam placement, the same 'op' / 'col' uniforms. r8's hazeBeam material keeps running as the
// "driver" (its onBeforeRender fades the beam near the camera and sets op); this material copies op and col from it each frame, so
// every existing opacity rule (setBeam, the near-camera fade, the bloom) still works.
// Adds: view-based soft edge (fresnel), slow streaks along the shaft, drifting dust motes and shimmer (3D noise from world position + time),
// and a brighter, wider glow where the shaft meets the ground. No ray-march: one fragment shader pass, a few noise taps.
// Params: bm = motes amount (1), bs = drift speed (1), bg = ground glow (1), bf = soft-edge power (1.5), bx = streaks (1), btest=1 shows a debug marker count.
export function install(world, THREE, q) {
  const num = (k, d) => (q.has(k) && isFinite(+q.get(k))) ? +q.get(k) : d;
  const P = { motes: num('bm', 1), speed: num('bs', 1), ground: num('bg', 1), edge: num('bf', 1.5), streak: num('bx', 1) };
  const T = { value: 0 };
  const done = new Set();
  const prof = {
    in: 'smoothstep(.75, 1., vY) * .7',
    out: '(.85 * exp(-vY * 6.) + .5 * smoothstep(.72, 1., vY) + .3)'
  };
  const make = (kind, old) => { const wide = !!old.userData.r9, U = wide ? { uFat: old.uniforms.uFat, uD0: old.uniforms.uD0, uMax: old.uniforms.uMax, uF0: old.uniforms.uF0, uF1: old.uniforms.uF1, uFG: old.uniforms.uFG } : {};
    return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { op: { value: 0 }, col: { value: new THREE.Color(0xffd59a) }, time: T, P: { value: new THREE.Vector4(P.motes, P.speed, P.ground, P.streak) }, edge: { value: P.edge }, ...U },
    // r9's wideHaze already patched the old material's vertex shader (the shaft widens with distance): reuse it, add the world position and angle
    vertexShader: old.vertexShader.replace('varying float vY;', 'varying float vU; varying vec3 vWP; varying float vY;').replace('vY = uv.y;', 'vY = uv.y; vU = uv.x; vWP = (modelMatrix * vec4(position, 1.)).xyz;'),
    fragmentShader: `${wide ? 'uniform float uF0, uF1, uFG; varying float vD;' : ''} uniform float op, time, edge; uniform vec3 col; uniform vec4 P; varying float vY; varying float vU; varying vec3 vN, vV, vWP;
      float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float t = time * P.y;
        float ndv = abs(dot(normalize(vN), normalize(vV)));
        // ground end: the edge softens less and the shaft opens up into a glow
        float gnd = ${kind === 'out' ? 'smoothstep(.78, 1., vY) * P.z' : '0.'};
        float e = pow(ndv, mix(edge, edge * .45, clamp(gnd, 0., 1.)));
        // slow streaks along the shaft (angle x distance along it)
        float st = mix(1., .55 + .9 * vn(vec3(vU * 18., vY * 4. - t * .12, t * .07)), clamp(P.w, 0., 1.5) * .6);
        // shimmer: a slow drifting density in world space
        float sh = .8 + .4 * vn(vWP * 1.3 + vec3(0., -t * .22, t * .05));
        // dust motes: small bright blobs of 3D noise drifting up and sideways, twinkling
        vec3 mp = vWP * 6. + vec3(t * .15, t * .35, -t * .1);
        float n = vn(mp), tw = .6 + .4 * sin(time * 2.3 + h31(floor(mp)) * 40.);
        float mote = smoothstep(.76, .93, n) * tw * P.x * (.5 + .9 * e + gnd);
        float base = ${prof[kind]};
        float v = base * e * st * sh + mote * (${kind === 'out' ? '.8' : '.4'}) * (.35 + base) + gnd * .22 * pow(ndv, .6) * sh;
        ${wide ? 'v *= 1. + uFG * smoothstep(uF0, uF1, vD);' : ''}
        gl_FragColor = vec4(col * op * v, 1.);
      }`
  }); };
  const grab = () => {
    for (const M of world.mirrors || []) for (const [key, kind] of [['beamOut', 'out'], ['beamIn', 'in']]) {
      const b = M[key]; if (!b || done.has(b)) continue;
      const old = b.material;
      if (!old.uniforms || !old.uniforms.op) continue;   // r8's haze material is not on yet (the next frame tries again)
      const nm = make(kind, old); nm.opacity = old.opacity; b.material = nm;
      const orig = b.onBeforeRender;
      b.onBeforeRender = function (...a) { old.opacity = nm.opacity; orig.apply(this, a); nm.uniforms.op.value = old.uniforms.op.value; nm.uniforms.col.value.copy(old.uniforms.col.value); };
      done.add(b);
    }
  };
  grab();
  world.tryHooks.push((dt, t) => { T.value = t; if (done.size < (world.mirrors?.length || 0) * 2) grab(); });
  globalThis.TRY_BEAM = { P, done };
}
