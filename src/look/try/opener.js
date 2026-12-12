// TRY-OUT ?try=opener (2026-12-08): a code-made opener backdrop. A separate full-screen <canvas> over the game with its own small WebGL
// context; one full-screen-quad fragment shader, rendered at half resolution and scaled up by CSS. A ray-marched, stylised Rjukan valley
// (a simple heightfield, at most 64 primary steps + 18 shadow steps): steep snowy walls, sunlit peaks and upper slopes, the valley floor in
// blue shade with tiny warm window lights, three mirror glints high on the north slope and a faint shaft from each down to the square,
// a clear winter sky, a slow camera drift. On top, HTML: the title and a start button that fades the overlay out and stops the loop.
// Params: or = render scale (0.5), od = time of day 0..1 (default: slowly 0.25 -> 0.9 over a minute), oc = camera drift speed (1), oa=1 stops at no button (autostart off).
export function install(world, THREE, q) {
  const num = (k, d) => (q.has(k) && isFinite(+q.get(k))) ? +q.get(k) : d;
  const SCALE = num('or', .5), TOD = q.has('od') ? num('od', .5) : -1, DRIFT = num('oc', 1);

  const root = document.createElement('div'); root.id = 'try-opener';
  root.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#17365e;opacity:1;transition:opacity 1.2s ease;overflow:hidden';
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  root.appendChild(cv);
  const ui = document.createElement('div'); ui.dir = 'rtl'; ui.lang = 'he';
  ui.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:9vh;gap:5.5vh;font-family:Anomalia,Ploni,Heebo,"Segoe UI",Arial,sans-serif;text-align:center';
  ui.innerHTML = `<h1 style="margin:0;font-weight:800;font-size:clamp(44px,7.4vw,104px);line-height:1.05;color:#fff;letter-spacing:.01em;text-shadow:0 2px 0 #17365e,0 6px 28px rgba(23,54,94,.75),0 0 60px rgba(0,174,239,.35)">השמש של ריוקן</h1>
    <button id="try-opener-go" type="button" style="font:inherit;font-weight:700;font-size:clamp(22px,2.4vw,34px);color:#fff;background:#17365e;border:3px solid #00aeef;border-radius:999px;padding:.38em 1.7em;cursor:pointer;box-shadow:0 8px 30px rgba(23,54,94,.6),0 0 0 0 rgba(0,174,239,.55);animation:tryopen-pulse 2.6s ease-out infinite">התחלה</button>
    <style>@keyframes tryopen-pulse{0%{box-shadow:0 8px 30px rgba(23,54,94,.6),0 0 0 0 rgba(0,174,239,.55)}70%,100%{box-shadow:0 8px 30px rgba(23,54,94,.6),0 0 0 22px rgba(0,174,239,0)}}
    #try-opener-go:hover{background:#00aeef;color:#17365e}#try-opener-go:focus-visible{outline:4px solid #b0bc22;outline-offset:4px}</style>`;
  root.appendChild(ui); document.body.appendChild(root);

  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  const S = globalThis.TRY_OPENER = { running: false, frames: 0, error: null };
  if (!gl) { S.error = 'no webgl2'; console.error('opener: no webgl2'); return; }

  const VS = `#version 300 es
    void main(){ vec2 p = vec2((gl_VertexID & 1) << 2, (gl_VertexID & 2) << 1) - 1.; gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
    precision highp float;
    uniform vec2 uRes; uniform float uTime, uTod, uDrift; out vec4 fragColor;
    float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
    // the valley: a flat floor along x, walls rising to both sides (the north wall, z < 0, the taller and steeper), ridged rock on top
    float terr(vec2 p, int oct){
      float a = abs(p.y), s = p.y < 0. ? .75 : .52;
      float w = s * pow(max(a - 1.1, 0.), 1.25) + smoothstep(9., 20., p.x) * 2.4 * (.5 + vnoise(p * .7));
      float n = 0., amp = .5, fr = 1.1; vec2 q = p;
      for (int i = 0; i < 5; i++){ if (i >= oct) break; float v = vnoise(q * fr); n += amp * (i < 1 ? 1. - abs(2. * v - 1.) : v); amp *= .5; fr *= 2.07; q += 7.3; }
      return w + (n - .45) * .85 * smoothstep(.0, 1.1, w) + (vnoise(p * 3.1) - .5) * .02 * smoothstep(.0, .3, w);
    }
    float hm(vec2 p){ return terr(p, 3); }
    float hd(vec2 p){ return terr(p, 5); }
    vec3 SUN;
    float shadow(vec3 p){ float res = 1., t = .03;
      for (int i = 0; i < 18; i++){ vec3 q = p + SUN * t; float d = q.y - hm(q.xz); res = min(res, 7. * d / t); t += clamp(d * .8, .05, .5); if (res < .02 || t > 7.) break; }
      return clamp(res, 0., 1.); }
    vec3 sky(vec3 rd){ float h = clamp(rd.y, 0., 1.);
      vec3 c = mix(vec3(.70, .83, .96), vec3(.10, .30, .72), pow(h, .55));
      float s = max(dot(rd, SUN), 0.);
      c += vec3(1., .72, .42) * (pow(s, 6.) * .22 + pow(s, 120.) * .8 + pow(s, 1200.) * 3.) * (.4 + .6 * smoothstep(.0, .3, SUN.y * 3.));
      return c; }
    vec2 segRay(vec3 ro, vec3 rd, vec3 A, vec3 B){  // closest approach of the ray and the segment A..B: returns (distance, u along the segment); the ray distance in .z via global
      vec3 d2 = B - A, w = ro - A; float a = dot(rd, rd), b = dot(rd, d2), c = dot(d2, d2), d = dot(rd, w), e = dot(d2, w), den = a * c - b * b;
      float u = clamp((a * e - b * d) / max(den, 1e-5), 0., 1.), s = max((b * u - d) / a, 0.);
      return vec2(length(ro + rd * s - (A + d2 * u)), u); }
    float rayS(vec3 ro, vec3 rd, vec3 A, vec3 B){ vec3 d2 = B - A, w = ro - A; float a = dot(rd, rd), b = dot(rd, d2), c = dot(d2, d2), d = dot(rd, w), e = dot(d2, w), den = a * c - b * b;
      float u = clamp((a * e - b * d) / max(den, 1e-5), 0., 1.); return max((b * u - d) / a, 0.); }
    void main(){
      vec2 uv = (2. * gl_FragCoord.xy - uRes) / uRes.y;
      float T = uTime;
      float tod = uTod >= 0. ? uTod : mix(.25, .9, smoothstep(0., 1., min(T / 70., 1.)));   // dawn -> noon
      SUN = normalize(vec3(mix(.95, .10, tod), mix(.06, .32, tod), mix(.35, 1., tod)));
      float k = T * .045 * uDrift;
      vec3 ro = vec3(-3.5 + .6 * sin(k) + k * .1, 1.05 + .08 * sin(k * 1.7) + .02 * k, .35 + .15 * sin(k * 1.3));
      vec3 tg = vec3(6.5, .85 + .05 * sin(k * 1.1), -.35 + .12 * sin(k * .8));
      vec3 fw = normalize(tg - ro), rt = normalize(cross(fw, vec3(0, 1, 0))), up = cross(rt, fw);
      float fl = 1.9;
      vec3 rd = normalize(uv.x * rt + uv.y * up + fl * fw);
      // march the heightfield: at most 64 steps
      float t = .05, hit = -1.; vec3 pos = ro;
      for (int i = 0; i < 64; i++){ pos = ro + rd * t; float d = pos.y - hm(pos.xz); if (d < .0015 * t){ hit = t; break; } t += max(d * .5, .012 * t); if (t > 38.) break; }
      vec3 col;
      vec3 amb = vec3(.30, .42, .78);
      if (hit > 0.){
        vec2 e = vec2(.004 + .0015 * hit, 0.);
        float hc = hd(pos.xz);
        vec3 n = normalize(vec3(hd(pos.xz - e.xy) - hd(pos.xz + e.xy), 2. * e.x, hd(pos.xz - e.yx) - hd(pos.xz + e.yx)));
        float steep = 1. - smoothstep(.45, .8, n.y);
        float nz = vnoise(pos.xz * 9.) * .5 + vnoise(pos.xz * 26.) * .5;
        vec3 snow = vec3(.93, .95, 1.), rock = vec3(.30, .28, .30), tree = vec3(.07, .15, .13);
        float forest = smoothstep(.75, .15, pos.y) * smoothstep(.0, .35, n.y) * (.4 + .6 * step(.42, nz)) * smoothstep(.9, 1.2, abs(pos.z));
        vec3 alb = mix(snow, rock, steep * smoothstep(.55, 1.05, nz + .1) * smoothstep(.5, 1.2, pos.y + .2));
        alb = mix(alb, tree, forest * .85);
        // the town on the floor: little dark roofs and warm windows
        float onFloor = 1. - smoothstep(.01, .05, pos.y), town = onFloor * smoothstep(.8, .55, abs(pos.z)) * step(3.2, pos.x) * step(pos.x, 7.2);
        vec2 cell = floor(pos.xz * 30.), cf = fract(pos.xz * 30.) - .5; float hh = hash(cell), houses = step(.45, hh) * town * step(max(abs(cf.x), abs(cf.y)), .36);
        float lit = houses * step(.6, hash(cell + 3.7)) * smoothstep(.20, .07, length(cf - vec2(.0, .06))) * exp(-hit * .05);
        alb = mix(alb, vec3(.34, .22, .20), houses * .55);
        float sh = shadow(pos + n * .01);
        float dif = clamp(dot(n, SUN), 0., 1.);
        vec3 sunC = vec3(1.0, .80, .58) * 1.9;
        col = alb * (sunC * dif * sh + amb * (.45 + .55 * n.y) * (.55 + .45 * smoothstep(.3, 1.6, hc + .5)));
        col += vec3(1., .66, .30) * lit * 2.6;                                                // the windows
        float pool = exp(-dot(pos.xz - vec2(4.6, .02), pos.xz - vec2(4.6, .02)) * 14.) * onFloor;       // the square under the mirrors' light
        col += vec3(1., .78, .45) * pool * .9;
        float fog = 1. - exp(-hit * .035);
        col = mix(col, mix(vec3(.58, .72, .92), vec3(.95, .85, .78), pow(max(dot(rd, SUN), 0.), 4.)), fog * .5);
      } else { col = sky(rd); hit = 60.; }
      // three mirror glints on the north slope, and a faint shaft from each down to the square
      vec3 M0 = vec3(3.9, 0., -2.0), M1 = vec3(4.45, 0., -2.05), M2 = vec3(5.0, 0., -2.0); M0.y = hm(M0.xz) + .02; M1.y = hm(M1.xz) + .02; M2.y = hm(M2.xz) + .02;
      vec3 Ms[3] = vec3[3](M0, M1, M2); vec3 Q = vec3(4.6, .0, .02);
      vec3 glow = vec3(0.);
      for (int i = 0; i < 3; i++){
        vec3 A = Ms[i], B = Q + vec3((float(i) - 1.) * .18, 0., .0);
        vec2 sd = segRay(ro, rd, A, B); float s = rayS(ro, rd, A, B);
        float w = .012 + .05 * sd.y;
        float vis = step(s, hit + .05);
        glow += vec3(1., .82, .55) * exp(-sd.x * sd.x / (w * w)) * (.07 + .22 * sd.y * sd.y) * vis * (.8 + .2 * sin(T * .7 + float(i)));
        vec3 v = A - ro; float z = dot(v, fw);
        if (z > .1){ vec2 sp = vec2(dot(v, rt), dot(v, up)) / z * fl; vec2 dd = uv - sp; float r2 = dot(dd, dd);
          float pul = .75 + .25 * sin(T * 1.3 + float(i) * 2.1);
          glow += vec3(1., .93, .75) * (exp(-r2 / .00006) * 1.6 + exp(-r2 / .0008) * .5 + (exp(-abs(dd.x) * 90.) * exp(-abs(dd.y) * 900.) + exp(-abs(dd.y) * 90.) * exp(-abs(dd.x) * 900.)) * .5) * pul * smoothstep(0., 1., 4. / z) * step(z, hit + .3); }
      }
      col += glow;
      // grade: a touch of cold shadows and warm highlights, filmic curve, vignette
      col = 1. - exp(-col * 1.15);
      col = pow(col, vec3(.4545));
      col *= 1. - .22 * dot(uv * .55, uv * .55);
      fragColor = vec4(col, 1.);
    }`;
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { S.error = gl.getShaderInfoLog(s); console.error('opener shader:', S.error); } return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { S.error = S.error || gl.getProgramInfoLog(prog); console.error('opener link:', S.error); return; }
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  const uRes = gl.getUniformLocation(prog, 'uRes'), uTime = gl.getUniformLocation(prog, 'uTime'), uTod = gl.getUniformLocation(prog, 'uTod'), uDrift = gl.getUniformLocation(prog, 'uDrift');

  const resize = () => { const w = Math.max(2, Math.round(innerWidth * SCALE)), h = Math.max(2, Math.round(innerHeight * SCALE)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } };
  addEventListener('resize', resize); resize();
  let raf = 0; const t0 = performance.now(); S.running = true;
  const draw = now => {
    if (!S.running) return;
    resize(); gl.uniform2f(uRes, cv.width, cv.height); gl.uniform1f(uTime, (now - t0) / 1000); gl.uniform1f(uTod, TOD); gl.uniform1f(uDrift, DRIFT);
    gl.drawArrays(gl.TRIANGLES, 0, 3); S.frames++; raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);

  const stop = () => { S.running = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); gl.getExtension('WEBGL_lose_context')?.loseContext(); root.remove(); S.gone = true; };
  document.getElementById('try-opener-go').addEventListener('click', () => {
    root.style.pointerEvents = 'none'; root.style.opacity = '0'; let done = false;
    const fin = () => { if (done) return; done = true; stop(); };
    root.addEventListener('transitionend', fin); setTimeout(fin, 1500);
  });
  S.stop = stop;
}
