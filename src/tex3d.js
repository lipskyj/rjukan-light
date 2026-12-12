// Painted-in-code textures for the 3D build loop (2026-10-29): no bare code shapes. Every generator is seeded (same look every load)
// and cached. Height lives in the alpha channel where a material wants relief (the terrain shader bumps with it).
import * as THREE from 'three';

const rng = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
function hash(x, y, s) { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); }
function vn(x, y, s, P) { // tileable value noise with period P
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = (a, b) => hash(((a % P) + P) % P, ((b % P) + P) % P, s);
  const a = w(xi, yi), b = w(xi + 1, yi), c = w(xi, yi + 1), d = w(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, P, o = 5) { let t = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { t += a * vn(x * f, y * f, s + i, P * f); a *= .5; f *= 2; } return t; }
const cache = {};
// Painting these takes ~20 s, so they are baked once into public/img/3d/<key>.webp (tools/bake-tex.mjs) and loaded from there.
// window.TEX_BAKE = true (look.html?bake) paints them again for the bake.
const BAKED = new Set(['snow', 'rock', 'roof', 'stone', 'pipe', 'concrete', 'plaza', 'wood', 'awning', 'sidingW', 'houseA', 'vem', 'station', 'ice', 'vemE']);
function baked(key, { repeat = true, srgb = true } = {}) {
  if (globalThis.TEX_BAKE || !BAKED.has(key)) return null; if (cache[key]) return cache[key];
  const t = new THREE.TextureLoader().load('img/3d/' + key + '.webp'); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return (cache[key] = t);
}
export function bakeAll() { globalThis.TEX_BAKE = true; snowTex(); rockTex(); roofTex(); stoneTex(); pipeTex(); concreteTex(); plazaTex(); woodTex(); awningTex(); sidingWithWindow(); houseAtlas(); vemorkFacade(); stationTex(); iceTex(); vemorkGlow(); return Object.fromEntries([...BAKED].map(k => [k, cache[k].image])); }
function make(key, N, fill, { repeat = true, srgb = true } = {}) {
  if (cache[key]) return cache[key]; const b = baked(key, { repeat, srgb }); if (b) return b;
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const im = g.createImageData(N, N), t0 = performance.now(); fill(im.data, N, g); g.putImageData(im, 0, 0); (globalThis.TEXMS ||= {})[key] = Math.round(performance.now() - t0);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return (cache[key] = t);
}
const clamp = v => Math.max(0, Math.min(255, v));

// snow: soft wind ripples and drifts (alpha = height), a faint cold blue in the hollows
export const snowTex = () => make('snow', 512, (d, N) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 8, v = y / N * 8, rip = Math.sin((u * 3.1 + fbm(u * .5, v * .5, 3, 4) * 6) * 2.2) * .5 + .5;
    const h = .55 * fbm(u, v, 1, 8) + .25 * rip + .2 * fbm(u * 4, v * 4, 9, 32), i = (y * N + x) * 4, k = .9 + .1 * h;
    d[i] = clamp(232 * k); d[i + 1] = clamp(238 * k); d[i + 2] = clamp(248 * (.97 + .03 * h)); d[i + 3] = clamp(h * 255);
  }
});
// rock: layered gneiss of the Telemark walls, with cracks and lichen (alpha = height)
export const rockTex = () => make('rock', 1024, (d, N) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 4, v = y / N * 4, warp = fbm(u, v, 21, 4) * 2.2, band = Math.sin((v + warp) * 9) * .5 + .5;
    const crack = Math.abs(fbm(u * 2, v * 2, 33, 8) - .5) < .025 ? 1 : 0, n = fbm(u * 3, v * 3, 41, 12), lich = fbm(u * 1.5, v * 1.5, 55, 6) > .62 ? 1 : 0;
    const h = .6 * n + .15 * band + .25 * fbm(u * 8, v * 8, 61, 32) - .2 * crack, i = (y * N + x) * 4, k = .55 + .45 * h; /* round 3: faint strata (strong bands read as contour lines on a map) */
    let r = 114 * k + 6 * band, g = 110 * k + 4 * band, b = 104 * k + 3 * band;
    if (lich) { r = r * .8 + 18; g = g * .85 + 22; b = b * .75; }
    d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b); d[i + 3] = clamp(h * 255);
  }
});
// painted wooden siding with a stone foot and one lit window (side walls of the picture houses; tinted per house)
export const sidingTex = () => make('siding', 256, (d, N, g) => {
  const R = rng(5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, seam = x % 22 < 2 ? .72 : 1, grain = .94 + .06 * Math.sin(y * .7 + Math.floor(x / 22) * 3.1) + (R() - .5) * .04, k = seam * grain; d[i] = clamp(244 * k); d[i + 1] = clamp(240 * k); d[i + 2] = clamp(232 * k); d[i + 3] = 255; }
  // stone foot
  for (let y = N * .86 | 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, joint = (y % 12 < 2) || ((x + (Math.floor(y / 12) % 2) * 9) % 18 < 2), k = joint ? .55 : .8 + (hash(Math.floor(x / 18), Math.floor(y / 12), 7) - .5) * .25; d[i] = clamp(150 * k); d[i + 1] = clamp(146 * k); d[i + 2] = clamp(140 * k); }
}, { repeat: false });
// the window on the side wall is drawn by the caller's canvas pass (kept simple: a framed lit pane)
export function sidingWithWindow() {
  if (cache.sidingW) return cache.sidingW; const bk = baked('sidingW', { repeat: false }); if (bk) return bk;
  const base = sidingTex(), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.drawImage(base.image, 0, 0);
  g.fillStyle = '#fbfaf6'; g.fillRect(92, 70, 72, 84); g.fillStyle = '#e9b866'; g.fillRect(100, 78, 56, 68);
  const gl = g.createLinearGradient(100, 78, 156, 146); gl.addColorStop(0, 'rgba(255,240,200,.6)'); gl.addColorStop(1, 'rgba(180,110,40,.4)'); g.fillStyle = gl; g.fillRect(100, 78, 56, 68);
  g.fillStyle = '#fbfaf6'; g.fillRect(126, 78, 4, 68); g.fillRect(100, 110, 56, 4); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(88, 150, 80, 6); // sill with snow
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (cache.sidingW = t);
}
// the far town houses: one atlas for every body (planks, two floors of windows, a door). White, tinted per house by instance colour
export const houseTex = () => make('house', 256, (d, N, g) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, seam = x % 16 < 1.5 ? .78 : 1, k = seam * (.95 + .05 * hash(Math.floor(x / 16), y >> 3, 3)); d[i] = clamp(238 * k); d[i + 1] = clamp(234 * k); d[i + 2] = clamp(226 * k); d[i + 3] = 255; }
  for (let y = 236; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = 120; d[i + 1] = 116; d[i + 2] = 112; } // stone foot
}, { repeat: false });
export function houseAtlas() {
  if (cache.houseA) return cache.houseA; const bk = baked('houseA', { repeat: false }); if (bk) return bk;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.drawImage(houseTex().image, 0, 0);
  for (const y of [40, 138]) for (const x of [26, 106, 186]) { // two floors of white-framed windows with dark glass
    g.fillStyle = '#f7f5ef'; g.fillRect(x - 4, y - 4, 52, 68); const gl = g.createLinearGradient(x, y, x + 44, y + 60); gl.addColorStop(0, '#5b7088'); gl.addColorStop(1, '#1f2b3a'); g.fillStyle = gl; g.fillRect(x, y, 44, 60);
    g.fillStyle = '#f7f5ef'; g.fillRect(x + 20, y, 4, 60); g.fillRect(x, y + 26, 44, 4); g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(x - 6, y + 62, 56, 5);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (cache.houseA = t);
}
// snowy roof: a thick soft cover with the slate showing at the eaves (v = 0 at the eave)
export const roofTex = () => make('roof', 256, (d, N) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, edge = y > N * .9 + fbm(x / N * 6, 0, 71, 6) * 18, n = fbm(x / N * 4, y / N * 4, 73, 4);
    if (edge) { const row = (y >> 3) % 2, sl = ((x + row * 8) % 16 < 1) ? .6 : 1; d[i] = clamp(58 * sl); d[i + 1] = clamp(62 * sl); d[i + 2] = clamp(70 * sl); }
    else { const k = .9 + .1 * n; d[i] = clamp(236 * k); d[i + 1] = clamp(241 * k); d[i + 2] = clamp(250 * k); }
    d[i + 3] = 255;
  }
}, { repeat: false });
// rough-cut grey stone of Vemork (1911): rusticated blocks
export const stoneTex = () => make('stone', 512, (d, N) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const row = Math.floor(y / 32), bx = Math.floor((x + (row % 2) * 40) / 80), jy = y % 32 < 3, jx = (x + (row % 2) * 40) % 80 < 3;
    const t = hash(bx, row, 5), n = fbm(x / N * 16, y / N * 16, 81, 16), k = (jx || jy) ? .5 : (.72 + .2 * t + .16 * (n - .5));
    const i = (y * N + x) * 4; d[i] = clamp(150 * k); d[i + 1] = clamp(146 * k); d[i + 2] = clamp(138 * k); d[i + 3] = clamp((jx || jy ? .1 : .6 + .4 * n) * 255);
  }
});
// Vemork's long wall: stone base, a row of tall arched windows, a cornice. Repeats along the hall (4 bays per tile)
export function vemorkFacade() {
  if (cache.vem) return cache.vem; const bk = baked('vem', { repeat: false }); if (bk) { bk.wrapS = THREE.RepeatWrapping; return bk; }
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), st = stoneTex().image;
  for (let x = 0; x < 1024; x += 512) for (let y = 0; y < 512; y += 512) g.drawImage(st, x, y);
  g.fillStyle = 'rgba(205,196,178,.55)'; g.fillRect(0, 0, 1024, 300); // lighter dressed stone above the base
  g.fillStyle = '#8e877b'; g.fillRect(0, 300, 1024, 10); g.fillRect(0, 26, 1024, 18); g.fillStyle = '#5f5a52'; g.fillRect(0, 0, 1024, 26);
  for (let b = 0; b < 4; b++) {
    const x = b * 256 + 64, w = 128, top = 70, bot = 280;
    g.fillStyle = '#d9d2c2'; g.beginPath(); g.moveTo(x - 10, bot + 8); g.lineTo(x - 10, top + w / 2); g.arc(x + w / 2, top + w / 2, w / 2 + 10, Math.PI, 0); g.lineTo(x + w + 10, bot + 8); g.fill();
    const gl = g.createLinearGradient(x, top, x + w, bot); gl.addColorStop(0, '#6e8399'); gl.addColorStop(.5, '#2d3c4c'); gl.addColorStop(1, '#1a232d');
    g.fillStyle = gl; g.beginPath(); g.moveTo(x, bot); g.lineTo(x, top + w / 2); g.arc(x + w / 2, top + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, bot); g.fill();
    g.strokeStyle = '#cfc7b6'; g.lineWidth = 3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * w / 4, top + 10); g.lineTo(x + k * w / 4, bot); g.stroke(); } for (let yy = top + 70; yy < bot; yy += 40) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    g.fillStyle = '#e4ddcd'; g.fillRect(x - 14, bot + 6, w + 28, 10); // sill
    g.fillStyle = '#3b3f45'; g.fillRect(x + 24, 360, 80, 120); g.fillStyle = '#5b6066'; g.fillRect(x + 30, 366, 68, 52); // low windows in the base
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return (cache.vem = t);
}
// steel penstock: riveted rings and rust streaks, a snow line on top is done by the shader-free trick of a lighter v band
export const pipeTex = () => make('pipe', 256, (d, N) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, ring = x % 32 < 3 ? .65 : 1, rust = fbm(x / N * 3, y / N * 12, 91, 3), top = Math.abs(y / N - .25) < .12 ? 1 : 0;
    const k = ring * (.75 + .25 * rust); let r = 74 * k + 30 * rust, gg = 70 * k + 12 * rust, b = 66 * k;
    if (top) { r = 226; gg = 232; b = 242; }
    d[i] = clamp(r); d[i + 1] = clamp(gg); d[i + 2] = clamp(b); d[i + 3] = 255;
  }
});
// concrete (gondola stations, mirror foundations, the ledge)
export const concreteTex = () => make('concrete', 256, (d, N) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, n = fbm(x / N * 6, y / N * 6, 101, 6), form = y % 64 < 2 ? .8 : 1, k = form * (.78 + .22 * n); d[i] = clamp(178 * k); d[i + 1] = clamp(176 * k); d[i + 2] = clamp(170 * k); d[i + 3] = clamp(n * 255); }
});
// the square: snow packed by feet and sleds. Wavy foot paths towards the streets, footprints, a few swept patches of cobbles (alpha fades the rim)
export const plazaTex = () => make('plaza', 1024, (d, N) => {
  const dirs = [.35, 1.62, 2.7, 3.9, 5.1];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x / N * 2 - 1, py = y / N * 2 - 1, r = Math.hypot(px, py), a = Math.atan2(py, px), i = (y * N + x) * 4, n = fbm(x / N * 10, y / N * 10, 111, 10), n2 = fbm(x / N * 40, y / N * 40, 131, 40);
    let path = 0; for (const t of dirs) { let da = Math.abs(((a - t - (fbm(r * 3, t, 141, 4) - .5) * .5) + 9.42478) % 6.28319 - 3.14159) * r; path = Math.max(path, Math.exp(-da * da / .0016) * sstep(.08, .25, r)); }
    path = Math.max(path, .55 * Math.exp(-((r - .18) ** 2) / .004));
    const packed = sstep(.4, .8, n) * .1 + path * .5, print = path > .25 && n2 > .66 ? 1 : 0; /* round 2: paths read from eye height */
    /* 2026-11-03 judge: the blue paths and prints flattened into dark shadow-like smears at eye height, so they are grey and faint now, and the floor a little darker (no sun here) */
    let cr = 228 - 16 * packed + 6 * n2, cg = 231 - 16 * packed + 6 * n2, cb = 238 - 13 * packed + 4 * n2;
    if (print) { cr -= 7; cg -= 7; cb -= 5; }
    const swept = path * sstep(.68, .8, n) * (r > .3 && r < .8 ? 1 : 0);
    if (swept > .4) { const st = (x % 9 < 1 || (y + (Math.floor(x / 9) % 2) * 4) % 9 < 1) ? .55 : .8 + .2 * hash(Math.floor(x / 9), Math.floor(y / 9), 9); cr = 150 * st + 30; cg = 144 * st + 30; cb = 140 * st + 34; }
    d[i] = clamp(cr); d[i + 1] = clamp(cg); d[i + 2] = clamp(cb); d[i + 3] = clamp(255 * (1 - sstep(.84, 1, r)));
  }
}, { repeat: false });
function sstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
// a striped market awning and planed wood
export const awningTex = () => make('awning', 128, (d, N) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, red = (x >> 4) % 2 === 0, k = .9 + .1 * hash(x, y, 13); d[i] = clamp((red ? 196 : 242) * k); d[i + 1] = clamp((red ? 52 : 236) * k); d[i + 2] = clamp((red ? 40 : 222) * k); d[i + 3] = 255; } }, { repeat: false });
export const woodTex = () => make('wood', 256, (d, N) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, gr = Math.sin(y * .5 + fbm(x / N * 2, y / N * 8, 121, 8) * 12) * .5 + .5, plank = y % 32 < 2 ? .6 : 1, k = plank * (.7 + .3 * gr); d[i] = clamp(140 * k); d[i + 1] = clamp(96 * k); d[i + 2] = clamp(62 * k); d[i + 3] = 255; } });
// cable-car station walls: concrete, a light band with the window row, a door
export function stationTex() {
  if (cache.station) return cache.station; const bk = baked('station', { repeat: false }); if (bk) return bk;
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'), w = 256, h = 192; g.drawImage(concreteTex().image, 0, 0, w, h);
  g.fillStyle = '#e8e2d4'; g.fillRect(0, h * .22, w, h * .3); for (let x = 12; x < w; x += 48) { const gl = g.createLinearGradient(x, 0, x + 36, h); gl.addColorStop(0, '#9fb3c6'); gl.addColorStop(1, '#2c3a48'); g.fillStyle = gl; g.fillRect(x, h * .25, 36, h * .24); }
  g.fillStyle = '#4a3a30'; g.fillRect(w * .42, h * .58, w * .16, h * .42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (cache.station = t);
}
// river ice: blue-grey with white cracks and drifted snow in streaks (repeats along the river)
export const iceTex = () => make('ice', 512, (d, N) => {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 4, v = y / N * 4, n = fbm(u, v, 151, 4), crack = Math.abs(fbm(u * 3, v * 3, 161, 12) - .5) < .012 ? 1 : 0, drift = sstep(.55, .75, fbm(u * .8 + v * .3, v * 2.5, 171, 4));
    let r = 168 + 30 * n, g = 190 + 26 * n, b = 208 + 22 * n; if (crack) { r = g = b = 236; }
    r += (238 - r) * drift; g += (242 - g) * drift; b += (250 - b) * drift;
    const i = (y * N + x) * 4; d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b); d[i + 3] = 255;
  }
});
// Vemork's lit windows (photo D): black except the arched panes, warm and brighter low down, for the emissive map
export function vemorkGlow() {
  if (cache.vemE) return cache.vemE; const bk = baked('vemE', { repeat: false }); if (bk) { bk.wrapS = THREE.RepeatWrapping; return bk; }
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512);
  for (let b = 0; b < 4; b++) {
    const x = b * 256 + 64, w = 128, top = 70, bot = 280, gl = g.createLinearGradient(0, top, 0, bot); gl.addColorStop(0, '#7a5a2e'); gl.addColorStop(1, '#ffd9a0');
    g.fillStyle = gl; g.beginPath(); g.moveTo(x, bot); g.lineTo(x, top + w / 2); g.arc(x + w / 2, top + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, bot); g.fill();
    g.strokeStyle = '#000'; g.lineWidth = 4; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * w / 4, top + 10); g.lineTo(x + k * w / 4, bot); g.stroke(); } for (let yy = top + 70; yy < bot; yy += 40) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    g.fillStyle = '#6b5030'; g.fillRect(x + 30, 366, 68, 52);
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.anisotropy = 8; return (cache.vemE = tx);
}
