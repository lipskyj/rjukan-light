// TRY-OUT ?try=sky : a richer code-made sky dome. Same uniform objects as world.skyU, so setSun keeps driving it.
// Params: skyclouds (cirrus amount, default .6), skyglow (sun glow/halo, default 1), skyalpen (alpenglow, default 1), skyspeed (drift, default 1)
export function install(world, THREE, q) {
  const num = (k, d) => { const v = parseFloat(q.get(k)); return isFinite(v) ? v : d; };
  const old = world.sky.material;
  const u = Object.assign({}, world.skyU, {
    time: { value: 0 }, cirrus: { value: num('skyclouds', .6) }, glow: { value: num('skyglow', 1) }, alpen: { value: num('skyalpen', 1) },
  });
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vdI; void main(){ vdI = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 sunDir, top, hor, warm; uniform float night, time, cirrus, glow, alpen; varying vec3 vdI;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      // 4 octaves, stretched along u (cirrus is streaky): p.x is compressed, p.y expanded by the caller
      float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(.8, -.6, .6, .8) * p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
      void main(){ vec3 vd = normalize(vdI);
        float y = max(vd.y, 0.);
        float s = max(dot(vd, sunDir), 0.);
        float day = 1. - night;
        // gradient: a pale low band, a deeper blue up high, and a subtle luminous haze right at the horizon
        vec3 c = mix(hor, top, pow(y, .5));
        float hz = exp(-y * 9.);
        c = mix(c, hor * 1.12 + vec3(.04, .035, .02) * day, hz * .5);
        // faint darker blue toward the zenith, away from the sun (clear polar air scatters less there)
        c *= 1. - .1 * (1. - s) * smoothstep(.45, 1., y) * day;
        // alpenglow: a warm band low on the sun's side, thin in height and wide around the sun's azimuth
        vec2 sh = normalize(sunDir.xz + 1e-4), vh = normalize(vd.xz + 1e-4);
        float az = max(dot(sh, vh), 0.);
        float band = exp(-y * 14.) * pow(az, 3.) * smoothstep(-.05, .02, vd.y);
        float low = 1. - smoothstep(.0, .5, sunDir.y);          // strongest when the sun is low (January)
        c += warm * band * (.55 + .5 * low) * alpen * day;
        c += mix(vec3(1., .45, .35), warm, .5) * exp(-y * 40.) * pow(az, 6.) * .25 * alpen * low * day;
        // sun: halo (wide soft), glow (medium) and a hard disc
        float halo = pow(s, 18.) * .55 + pow(s, 5.) * .3;
        c += (warm * .9 + vec3(.25, .2, .1)) * halo * glow * day;
        c += vec3(1., .92, .75) * (pow(s, 120.) * .9 + pow(s, 900.) * 3.) * glow;
        // a faint 22-degree halo ring (ice crystals), cos 22 = .927
        c += vec3(.9, .95, 1.) * exp(-pow((s - .927) * 90., 2.)) * .05 * glow * day * smoothstep(.0, .2, sunDir.y);
        // cirrus: two thin drifting layers, projected onto a plane high above, streaky along the wind
        vec2 p1 = vd.xz / (vd.y + .4) * 2.4;
        vec2 p2 = vd.xz / (vd.y + .5) * 3.6;
        float t = time * .004;
        float c1 = fb(vec2(p1.x * .45 + t * 1.0, p1.y * 1.7) + vec2(3.1, 7.7));
        float c2 = fb(vec2(p2.x * .6 - t * 1.6, p2.y * 2.2) + vec2(11.3, 2.9));
        float l1 = smoothstep(.42, .85, c1), l2 = smoothstep(.45, .88, c2) * .8;
        float fadeH = smoothstep(.1, .42, vd.y);
        float cl = clamp((l1 * .75 + l2 * .55) * cirrus * fadeH * day, 0., 1.);
        // cirrus colour: white lit from the sun's side, tinted by alpenglow warm near the sun, blue-grey away
        vec3 cc = mix(hor * 1.15 + vec3(.05), vec3(1., .97, .93), .55 + .3 * s);
        cc += warm * pow(s, 3.) * .55 + warm * band * .8 * alpen;
        c = mix(c, cc, cl * .75);
        // stars at night
        vec2 g = floor(vd.xz / (vd.y + .3) * 260.); float st = step(.9965, h(g)) * smoothstep(.15, .5, vd.y) * night; c += st;
        gl_FragColor = vec4(c, 1.); }` });
  world.sky.material = m;
  world.tryHooks.push((dt, t) => { u.time.value = t * num('skyspeed', 1) * 12; });
  world._trySkyOld = old;
}
