// TRY-OUT ?try=snow : GPU snow in a box that follows the camera.
// ?snowkind=fall (default) gentle falling snow, ~8k flakes | dust = "diamond dust", fewer, tiny, twinkling ice crystals, brighter toward the sun
// Params: snown (count), snowsize (point size scale), snowfall (fall speed, units/s), snowalpha (opacity scale)
export function install(world, THREE, q) {
  const num = (k, d) => { const v = parseFloat(q.get(k)); return isFinite(v) ? v : d; };
  const dust = q.get('snowkind') === 'dust';
  const N = Math.round(num('snown', dust ? 3500 : 8000));
  const BOX = new THREE.Vector3(40, 20, 40);
  const pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = Math.random() * BOX.x; pos[i * 3 + 1] = Math.random() * BOX.y; pos[i * 3 + 2] = Math.random() * BOX.z;
    rnd[i * 4] = Math.random(); rnd[i * 4 + 1] = Math.random(); rnd[i * 4 + 2] = Math.random(); rnd[i * 4 + 3] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('rnd', new THREE.BufferAttribute(rnd, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);   // never frustum-culled: the box moves with the camera
  const u = {
    time: { value: 0 }, box: { value: BOX }, cam: { value: new THREE.Vector3() }, sunDir: world.skyU.sunDir,
    fall: { value: num('snowfall', dust ? .12 : 1.1) }, size: { value: num('snowsize', 1) }, alpha: { value: num('snowalpha', 1) },
    scale: { value: 700 }, camDir: { value: new THREE.Vector3(0, 0, -1) },
  };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: false,
    blending: THREE.NormalBlending,
    vertexShader: `uniform float time, fall, size, scale; uniform vec3 box, cam, sunDir, camDir; attribute vec4 rnd;
      varying float vA; varying float vTw; varying float vSun;
      void main(){
        vec3 p = position;
        float sp = ${dust ? '.3' : '.7'} + rnd.w * ${dust ? '.4' : '.6'};
        p.y -= time * fall * sp;
        ${dust
          ? 'p.x += sin(time * .15 + rnd.x * 40.) * 1.2; p.z += cos(time * .12 + rnd.y * 40.) * 1.2; p.y += sin(time * .2 + rnd.z * 30.) * .4;'
          : 'p.x += sin(time * .5 + rnd.x * 40.) * .9 + time * .25 * sp; p.z += cos(time * .4 + rnd.y * 40.) * .9;'}
        // wrap into a box centred on the camera
        vec3 w = mod(p - cam + box * .5, box) - box * .5;
        vec4 mv = viewMatrix * vec4(cam + w, 1.);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        float fadeEdge = smoothstep(box.x * .5, box.x * .35, length(w.xz)) * smoothstep(box.y * .5, box.y * .35, abs(w.y));
        float nearFade = smoothstep(.4, 2., d);
        float sz = ${dust ? '(.012 + rnd.z * .018)' : '(.035 + rnd.z * .05)'} * size;
        gl_PointSize = clamp(sz * scale / max(d, .1), ${dust ? '2.' : '1.8'}, ${dust ? '4.' : '14.'});
        vec3 dirV = normalize(cam + w - cam);
        vSun = max(dot(normalize(w + 1e-4), sunDir), 0.);
        vTw = rnd.x * 6.283;
        vA = fadeEdge * nearFade * (.55 + .45 * rnd.y);
        vA *= ${dust ? 'smoothstep(.0, .35, 1. - rnd.w * .6)' : '1.'};
        gl_PointSize *= 1.;
        // dust twinkles per crystal: a sharp flicker driven by hash and time
        ${dust ? 'vA *= pow(max(sin(time * (1.5 + rnd.z * 4.) + rnd.x * 60.), 0.), 6.);' : ''}
      }`,
    fragmentShader: `uniform float alpha; uniform float time; varying float vA, vTw, vSun;
      void main(){
        vec2 c = gl_PointCoord - .5; float r = length(c) * 2.;
        if (r > 1.) discard;
        float a = smoothstep(1., .25, r);
        ${dust
          ? 'a = pow(a, 1.6); float star = pow(max(0., 1. - min(abs(c.x), abs(c.y)) * 8.), 3.) * .5; a = max(a, star * (1. - r)); vec3 col = mix(vec3(.85, .93, 1.), vec3(1., .95, .8), vSun); a *= (.7 + 3. * pow(vSun, 3.));'
          : 'vec3 col = mix(vec3(.9, .94, 1.), vec3(1., .96, .88), vSun * .6); a *= .9;'}
        gl_FragColor = vec4(col, a * vA * alpha);
      }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 50;
  world.scene.add(pts);
  const tmp = new THREE.Vector3();
  world.tryHooks.push((dt, t) => {
    u.time.value = t; world.camera.getWorldPosition(u.cam.value);
    const h = world.renderer.domElement.height / (world.renderer.getPixelRatio() ? 1 : 1);
    u.scale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(world.camera.fov) / 2));
  });
}
