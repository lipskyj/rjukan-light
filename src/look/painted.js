// Painted-realism look test (2026-12-01, Jonatan: "LOVED The Darkest Files"): cel-shaded 1950s pulp-comic noir, as a second look
// preset next to the photoreal one. Nothing in the scene changes: every material, cutout and GLB stays; this is one full-screen pass
// over the rendered frame that (1) steps the light into four tones of a strict five-colour palette (ink, AMIT navy, slate, paper
// white, lamp gold), (2) draws ink outlines where the depth jumps (silhouettes) and where the tone jumps hard, (3) lays the valley
// haze in three flat bands by distance, and (4) prints halftone dots where one tone turns into the next (the pulp register).
// Off by default (world.ad.look = 0): the photoreal look renders exactly as before. The tuner switches it at runtime.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const hex = h => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255); // display (sRGB) values, no colour management
export const PALETTE = { ink: 0x0a1020, navy: 0x17365e, slate: 0x6f8aa8, paper: 0xe9e6da, gold: 0xe2a93b };
// the painted street's palette (brief 2026-12-02): ochre, Falu red, white, dark green, snow paper, navy shade, ink, lamp gold, and slate for the sky
export const SNAP = [0xc8923a, 0x9a2f23, 0xf1ece2, 0x2f4a3a, 0xe9e6da, 0x17365e, 0x0a1020, 0xe2a93b, 0x6f8aa8];

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const FRAG = /* glsl */`
#include <packing>
uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform vec2 res;
uniform float near, far, exposure, key, ink, tone, fogD, night, mode, snap, sat, shade, lift; /* sat/shade/lift: painted realism's colour (2026-12-02 street build; defaults .68/.28/1 = the look as before) */
uniform vec3 cInk, cNavy, cSlate, cPaper, cGold;
uniform vec3 pal[9]; /* palette snap (2026-12-02, painted street test): Rjukan's colours */
varying vec2 vUv;
float vz(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); } /* units in front of the camera */
vec3 film(vec3 c) { c *= exposure; return c / (1. + c); }                                     /* one soft curve; the bands come after */
float hash12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 rgb2hsv(vec3 c) { vec4 K = vec4(0., -1. / 3., 2. / 3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-10)), d / (q.x + 1e-10), q.x); }
vec3 hsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
float lum(vec3 c) { return pow(max(dot(c, vec3(.299, .587, .114)), 0.), .4545); }           /* perceptual */
vec3 tone4(float L, out float lo, out float hi, out vec3 next) {                              /* the four tones and where this pixel sits in its band */
  if (L < .14 * key) { lo = 0.; hi = .14 * key; next = cNavy; return cInk; }
  if (L < .34 * key) { lo = .14 * key; hi = .34 * key; next = cSlate; return cNavy; }
  if (L < .62 * key) { lo = .34 * key; hi = .62 * key; next = cPaper; return cSlate; }
  lo = .62 * key; hi = 1.; next = cPaper; return cPaper;
}
void main() {
  vec2 px = 1. / res;
  /* 1. the lit colour, smoothed a little so the bands have clean edges instead of texture speckle */
  vec3 cc = vec3(0.); for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) cc += film(texture2D(tDiffuse, vUv + vec2(i, j) * px * 1.2).rgb); cc /= 25.;
  vec3 c0 = film(texture2D(tDiffuse, vUv).rgb); float L = lum(cc);
  /* 2. ink: silhouettes where the depth jumps (relative to the distance, so far slopes do not crawl with lines) and hard tone jumps */
  float z = vz(vUv), w = 1. + .6 * ink;
  float zl = vz(vUv - vec2(px.x * w, 0.)), zr = vz(vUv + vec2(px.x * w, 0.)), zd = vz(vUv - vec2(0., px.y * w)), zu = vz(vUv + vec2(0., px.y * w));
  float dz = max(abs(zl - zr), abs(zd - zu)) / min(z, min(min(zl, zr), min(zd, zu)));
  float edge = smoothstep(.03, .07, dz);
  float Ll = lum(film(texture2D(tDiffuse, vUv - vec2(px.x * w, 0.)).rgb)), Lr = lum(film(texture2D(tDiffuse, vUv + vec2(px.x * w, 0.)).rgb));
  float Ld = lum(film(texture2D(tDiffuse, vUv - vec2(0., px.y * w)).rgb)), Lu = lum(film(texture2D(tDiffuse, vUv + vec2(0., px.y * w)).rgb));
  edge = max(edge, .55 * smoothstep(.28, .5, max(abs(Ll - Lr), abs(Ld - Lu))) * step(z, 600.));
  if (mode > .5) { /* the three readable grades (Jonatan, 2026-12-01: "need clarity, as hyperrealistic, without the cost of realistic images where every mistake is easy to perceive") */
    float edgeD = smoothstep(.03, .07, dz); vec3 col;
    if (mode < 1.5) { /* 1. ink over real: the full render, shadows tinted navy, a little more contrast, ink on the silhouettes only; the outlines bind cutouts and models into one drawing */
      col = c0; float L0 = lum(col); col = mix(col, mix(cNavy * 1.3, col, smoothstep(0., .5, L0)), .3); col = (col - .5) * 1.1 + .5 + .02;
      col = mix(col, cInk, clamp(edgeD * ink * .9, 0., 1.));
    } else if (mode < 2.5) { /* 2. painted realism: an edge-keeping smoothing (brush strokes, no texture noise), colours pulled toward two hues (navy shade, paper light), a light outline, grain */
      vec3 acc = vec3(0.); float ws = 0.;
      for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec3 c = film(texture2D(tDiffuse, vUv + vec2(i, j) * px * 2.2).rgb); float wgt = exp(-dot(c - c0, c - c0) * 22.); acc += c * wgt; ws += wgt; }
      col = acc / ws * lift; float L0 = lum(col); col = mix(vec3(L0), col, sat); col = mix(col, cNavy, shade * (1. - smoothstep(0., .45, L0))); col = mix(col, cPaper, .14 * smoothstep(.55, .95, L0));
      if (snap > 0.) { /* palette snap: a coloured pixel takes the hue of the nearest palette colour and that colour's saturation, at its own brightness (the light is not stepped); greys and snow stay as the grade made them */
        vec3 hsv = rgb2hsv(col); float bd = 9., bh = hsv.x, bs = hsv.y;
        for (int k = 0; k < 9; k++) { vec3 pk = rgb2hsv(pal[k]); if (k == 6 || k == 8) continue; if (pk.y < .3) continue; float d = abs(hsv.x - pk.x); d = min(d, 1. - d); if (d < bd) { bd = d; bh = pk.x; bs = pk.y; } }
        float w = snap * smoothstep(.06, .2, hsv.y);
        col = mix(col, hsv2rgb(vec3(bh, mix(hsv.y, max(hsv.y, bs * .9), .7), hsv.z)), w);
      }
      col = (col - .5) * 1.08 + .5; col = mix(col, cInk * .7, clamp(edgeD * ink * .6, 0., 1.)); col += (hash12(gl_FragCoord.xy) - .5) * .035;
    } else { /* 3. stepped colour: the light in six steps but every surface keeps its own hue, so a red house stays red and the town stays a town */
      col = cc; float L0 = lum(col); float q = floor(L0 * 6.) / 6. + 1. / 12.; col *= q / max(L0, 1e-3); col = mix(col, cNavy, .2 * (1. - smoothstep(0., .4, L0)));
      col = mix(col, cInk, clamp(edge * ink * .8, 0., 1.));
    }
    gl_FragColor = vec4(clamp(col, 0., 1.), 1.); return;
  }
  /* 3. stepped light: four tones */
  float lo, hi; vec3 next; vec3 col = tone4(L, lo, hi, next);
  /* lamps, lit windows and the gold sun on the wall keep their warmth: the fifth colour */
  float warm = clamp((c0.r - c0.b) * 4., 0., 1.) * smoothstep(.22, .4, lum(c0));
  col = mix(col, cGold, step(.5, warm)); next = mix(next, cGold, step(.5, warm));
  /* 4. halftone dots in the top of each band, growing toward the next tone (the pulp print) */
  float within = (L - lo) / max(hi - lo, 1e-4); vec2 g = fract(gl_FragCoord.xy / 4.) - .5;
  float r = clamp((within - .6) / .4, 0., 1.) * .42 * tone; if (length(g) < r) col = next;
  /* 5. haze in three flat bands by distance; the far end and the sky sit in the night's own colour */
  vec3 cFog = mix(cSlate, cNavy, night); float f = floor(clamp(1. - exp(-z * fogD), 0., 1.) * 3.) / 3.;
  col = mix(col, cFog, f * .8);
  col = mix(col, cInk, clamp(edge * ink, 0., 1.));
  gl_FragColor = vec4(col, 1.);
}`;

export class PaintPass extends Pass {
  constructor(world) {
    super(); this.world = world; this.needsSwap = true;
    const u = this.uniforms = {
      tDiffuse: { value: null }, tDepth: { value: null }, res: { value: new THREE.Vector2(1, 1) },
      near: { value: .03 }, far: { value: 4000 }, exposure: { value: 1 }, key: { value: 1 }, ink: { value: 1 }, tone: { value: 1 }, fogD: { value: .0012 }, night: { value: 0 }, mode: { value: 0 }, snap: { value: 0 }, sat: { value: .68 }, shade: { value: .28 }, lift: { value: 1 }, pal: { value: SNAP.map(hex) },
      cInk: { value: hex(PALETTE.ink) }, cNavy: { value: hex(PALETTE.navy) }, cSlate: { value: hex(PALETTE.slate) }, cPaper: { value: hex(PALETTE.paper) }, cGold: { value: hex(PALETTE.gold) },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false });
    this.quad = new FullScreenQuad(this.material);
  }
  apply(ad) { /* the tuner's values: look (0 photoreal, 1 painted), key (which brightness counts as paper white), ink (outline strength), tone (halftone) */
    this.enabled = ad.look > 0; const u = this.uniforms; u.mode.value = Math.max(0, (ad.look | 0) - 1); /* look 1 pulp, 2 ink over real, 3 painted realism, 4 stepped colour */ u.key.value = ad.key ?? 1; u.ink.value = ad.ink ?? 1; u.tone.value = ad.tone ?? 1; u.snap.value = ad.snap ?? 0; u.sat.value = ad.sat ?? .68; u.shade.value = ad.shade ?? .28; u.lift.value = ad.lift ?? 1; /* palette snap, painted realism only (0 off) */
  }
  render(renderer, writeBuffer, readBuffer) {
    const w = this.world, u = this.uniforms, c = w.camera;
    u.tDiffuse.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture; u.res.value.set(readBuffer.width, readBuffer.height);
    u.near.value = c.near; u.far.value = c.far; u.exposure.value = renderer.toneMappingExposure; u.night.value = 1 - (w.day01 ?? 1);
    u.fogD.value = w.scene.fog ? w.scene.fog.density * .5 : .0012;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); if (this.clear) renderer.clear(); this.quad.render(renderer);
  }
  dispose() { this.material.dispose(); this.quad.dispose(); }
}
