// The radar: a round map centred on Ingrid that turns with the camera (up = where the camera looks). Places are blips
// (gold = not visited, white = visited, green = here); a far place sticks to the rim. A tap on a blip sends her there; a tap
// anywhere else sends her to that spot. The map is painted once from the heightmap H(x,z).
import { H } from '../world.js';
import { PLACES, ORDER, BOUNDS, buildObstacles } from './places.js';
import { U } from '../content.js';
// Round 5, slice 7 (2026-11-24): the names and minutes are page text over the map (14 px), placed so no two ever sit on one another;
// the three nearest places always show their names, every place shows its name on hover and on keyboard focus (Tab, then Enter).

const PPU = 2, X0 = BOUNDS.x[0] - 2, Z0 = BOUNDS.z[0] - 2, MW = Math.ceil((BOUNDS.x[1] + 2 - X0) * PPU), MH = Math.ceil((BOUNDS.z[1] + 2 - Z0) * PPU);
function paintBase() {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d'), img = g.createImageData(MW, MH), d = img.data;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const x = X0 + (i + .5) / PPU, z = Z0 + (j + .5) / PPU, y = H(x, z), sh = (H(x + 1.5, z + 1.5) - H(x - 1.5, z - 1.5)) * .5;   // light from the north-west
    const t = Math.min(1, Math.max(0, y / 80)), l = Math.max(-1, Math.min(1, -sh / 3.2)), k = (j * MW + i) * 4;
    d[k] = 208 - 120 * t + 34 * l; d[k + 1] = 224 - 108 * t + 30 * l; d[k + 2] = 240 - 84 * t + 24 * l; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const px = x => (x - X0) * PPU, pz = z => (z - Z0) * PPU;
  g.strokeStyle = 'rgba(86,150,205,.8)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, pz(16)); g.lineTo(MW, pz(16)); g.stroke();          // the river Måna
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.6; for (const z of [-9.5, 9.5]) { g.beginPath(); g.moveTo(px(-170), pz(z)); g.lineTo(px(120), pz(z)); g.stroke(); }  // the two streets
  g.fillStyle = 'rgba(255,214,128,.9)'; g.beginPath(); g.arc(px(0), pz(0), 8 * PPU, 0, 7); g.fill();                                    // the square
  return c;
}

// one small line picture per place (drawn in a box of about 10 x 10 around 0,0)
const ICON = {
  home: g => { g.moveTo(-4.5, 0); g.lineTo(0, -4.5); g.lineTo(4.5, 0); g.moveTo(-3, -.5); g.lineTo(-3, 4); g.lineTo(3, 4); g.lineTo(3, -.5); g.stroke(); },                      // a house
  square: g => { g.arc(0, 0, 3.6, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 1.2, 0, 7); g.fill(); },                                                                    // the round square
  school: g => { g.moveTo(-3, 4.5); g.lineTo(-3, -4.5); g.lineTo(3.5, -2.2); g.lineTo(-3, .2); g.stroke(); },                                                             // a flag on a pole
  ridge: g => { g.moveTo(-5, 3.5); g.lineTo(-1.5, -3.5); g.lineTo(.8, .5); g.lineTo(2.4, -1.6); g.lineTo(5, 3.5); g.stroke(); },                                         // two peaks
  vemork: g => { g.moveTo(1.2, -4.8); g.lineTo(-2.6, .6); g.lineTo(.4, .6); g.lineTo(-1.2, 4.8); g.lineTo(2.8, -1); g.lineTo(-.2, -1); g.closePath(); g.fill(); },        // power: a bolt
  mirror: g => { g.moveTo(-4, 3); g.lineTo(1, -4); g.lineTo(3.4, -2.3); g.lineTo(-1.6, 4.7); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(2.6, 1.4); g.lineTo(5, 3.6); g.stroke(); },   // a tilted mirror and its ray
  cable: g => { g.moveTo(-5, 1.5); g.lineTo(5, -4); g.moveTo(0, -1.2); g.lineTo(0, .6); g.stroke(); g.fillRect(-2.6, .6, 5.2, 3.6); },                                    // a cabin on its cable
};

export function makeRadar(el, { W, S, walker, onPick, north, note }) {
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), boxes = buildObstacles(W);
  let base = null, size = 0, dpr = 1, range = 16, blips = [], view = { th: 0, s: 1 }, n = 0;
  const fit = () => { size = el.clientWidth || 150; dpr = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = Math.round(size * dpr); };
  fit(); addEventListener('resize', fit);
  // world → radar pixels (CSS px from the centre)
  const map = (x, z) => { const dx = (x - walker.P.x) * view.s, dz = (z - walker.P.z) * view.s, c = Math.cos(view.th), s = Math.sin(view.th); return [dx * c - dz * s, dx * s + dz * c]; };
  const unmap = (u, v) => { const c = Math.cos(-view.th), s = Math.sin(-view.th); return [walker.P.x + (u * c - v * s) / view.s, walker.P.z + (u * s + v * c) / view.s]; };
  function draw() {
    if (!base) base = paintBase();
    if (!size) fit(); if (!size) return;
    const R = size / 2, st = walker.st, want = 15 + 60 * st.f; range += (want - range) * .08;
    view = { th: st.yaw - Math.PI, s: (R - 6) / range };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size);
    g.save(); g.fillStyle = '#17365e'; g.fillRect(0, 0, size, size);                                          // the round shape is the element's own (CSS), no clip needed here
    g.translate(R, R); g.save(); g.rotate(view.th); g.scale(view.s, view.s); g.translate(-walker.P.x, -walker.P.z);
    g.imageSmoothingEnabled = true; g.drawImage(base, X0, Z0, MW / PPU, MH / PPU);
    if (range < 45) {                                                                                         // houses, when the map is close enough to read them
      g.fillStyle = 'rgba(23,54,94,.78)'; const far = range * 1.5;
      for (const b of boxes) { if (Math.abs(b.x - walker.P.x) > far || Math.abs(b.z - walker.P.z) > far) continue; g.save(); g.translate(b.x, b.z); g.transform(b.c, -b.s, b.s, b.c, 0, 0); g.fillRect(-b.hw, -b.hd, b.hw * 2, b.hd * 2); g.restore(); }
    }
    if (st.path) { g.strokeStyle = '#00aeef'; g.lineWidth = 2.4 / view.s; g.lineJoin = 'round'; g.setLineDash([5 / view.s, 4 / view.s]); g.beginPath(); g.moveTo(walker.P.x, walker.P.z); for (const p of st.path) g.lineTo(p[0], p[1]); g.stroke(); g.setLineDash([]); }
    g.restore();
    // blips: each place has its own small picture; far places stick to the rim, pushed apart so they never sit on one another
    blips = ORDER.map(id => { const p = PLACES[id]; let [u, v] = map(p.x, p.z); const L = Math.hypot(u, v), rim = L > R - 13; return { id, u, v, rim, a: Math.atan2(v, u) }; });
    const onRim = blips.filter(b => b.rim).sort((x, y) => x.a - y.a), gap = 17 / (R - 11);
    for (let pass = 0; pass < 4; pass++) for (let i = 0; i < onRim.length; i++) { const x = onRim[i], y = onRim[(i + 1) % onRim.length]; if (x === y) break; let d = y.a - x.a; if (i === onRim.length - 1) d += Math.PI * 2; if (d < gap) { x.a -= (gap - d) / 2; y.a += (gap - d) / 2; } }
    for (const bl of onRim) { bl.u = Math.cos(bl.a) * (R - 11); bl.v = Math.sin(bl.a) * (R - 11); }
    for (const bl of blips) {
      const { id, u, v } = bl, here = S.at === id, seen = S.visited.includes(id), r = bl.rim ? 7.5 : 8.5;
      g.beginPath(); g.arc(u, v, r, 0, 7); g.fillStyle = here ? '#b0bc22' : seen ? '#ffffff' : '#ffc94a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#17365e'; g.stroke();
      g.save(); g.translate(u, v); g.scale(r / 8.5, r / 8.5); g.strokeStyle = g.fillStyle = '#17365e'; g.lineWidth = 1.5; g.lineJoin = g.lineCap = 'round'; g.beginPath(); ICON[id](g); g.restore();
      if (st.way?.id === id) { g.beginPath(); g.arc(u, v, r + 3.5, 0, 7); g.strokeStyle = '#00aeef'; g.lineWidth = 2.2; g.stroke(); }
    }
    if (st.way && !st.way.id) { const [u, v] = map(st.way.x, st.way.z); if (Math.hypot(u, v) < R - 6) { g.beginPath(); g.arc(u, v, 5, 0, 7); g.strokeStyle = '#00aeef'; g.lineWidth = 2.4; g.stroke(); } }
    // north
    { const u = 0, v = 0, a = view.th - Math.PI / 2; g.font = '800 14px Assistant, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.92)'; g.strokeStyle = '#17365e'; g.lineWidth = 3; const nx = Math.cos(a) * (R - 9) + u, ny = Math.sin(a) * (R - 9) + v; g.strokeText(north, nx, ny); g.fillText(north, nx, ny); }
    // Ingrid: an arrow that points the way she faces
    const hx = Math.sin(st.heading), hz = Math.cos(st.heading), c = Math.cos(view.th), s = Math.sin(view.th), ax = hx * c - hz * s, ay = hx * s + hz * c;
    g.rotate(Math.atan2(ax, -ay)); g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath(); g.fillStyle = '#00aeef'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.stroke();
    g.restore();
    labels(R);
  }
  // ---- slice 7: the names and minutes over the map, and a keyboard way to every place ----
  const lay = document.createElement('div'); lay.className = 'o-rlab'; lay.setAttribute('role', 'group'); lay.setAttribute('aria-label', U('open.radar.aria')); el.after(lay);
  const tags = {}; let hover = '', focus = '';
  for (const id of ORDER) {
    const b = document.createElement('span'); b.className = 'o-rb'; b.tabIndex = 0; b.setAttribute('role', 'button'); b.dataset.p = id;
    const t = document.createElement('span'); t.className = 'o-rn'; t.dataset.p = id; t.setAttribute('aria-hidden', 'true'); t.innerHTML = '<b></b><small></small>';
    b.addEventListener('focus', () => { focus = id; draw(); }); b.addEventListener('blur', () => { if (focus === id) focus = ''; draw(); });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onPick({ id }); } });
    lay.append(b, t); tags[id] = { b, t, w: 0, h: 0, key: '' };
  }
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(), u = e.clientX - (r.left + r.width / 2), v = e.clientY - (r.top + r.height / 2); let best = '', bd = 18; for (const b of blips) { const d = Math.hypot(b.u - u, b.v - v); if (d < bd) { bd = d; best = b.id; } } if (best !== hover) { hover = best; draw(); } });
  el.addEventListener('pointerleave', () => { if (hover) { hover = ''; draw(); } });
  const over = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  // round 6, C (design audit 16): a name never lies on the day strip, the place card, a card, the notices or a prompt (a name with no
  // free spot is not shown; it still shows on hover or focus when there is room)
  const OBST = ['#oClock', '#dPanel', '#dock .bub', '#dock .av', '.o-lane > *', '.d-near', '.o-where', '#oMute', '.d-skip'];
  function obstacles() {
    const out = [];
    for (const s of OBST) for (const e of document.querySelectorAll(s)) {
      if (e.hidden || e.closest('[hidden]')) continue; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; out.push({ l: r.left - 4, r: r.right + 4, t: r.top - 4, b: r.bottom + 4, id: '#' });
    }
    return out;
  }
  function labels(R) {
    const er = el.getBoundingClientRect(), cx = er.left + er.width / 2, cy = er.top + er.height / 2;
    const near = ORDER.filter(id => id !== S.at).map(id => [id, Math.hypot(PLACES[id].x - walker.P.x, PLACES[id].z - walker.P.z)]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(a => a[0]);
    const want = id => id === hover || id === focus ? 3 : near.includes(id) ? 2 : 1;   // 3: asked for, 2: one of the three nearest, 1: minutes only
    const taken = blips.map(b => ({ l: cx + b.u - 9, r: cx + b.u + 9, t: cy + b.v - 9, b: cy + b.v + 9, id: b.id })).concat(obstacles());
    for (const bl of [...blips].sort((a, b) => want(b.id) - want(a.id))) {
      const T = tags[bl.id], lvl = want(bl.id), nm = U('open.place.' + bl.id), mins = note?.(bl.id) || '', key = (lvl > 1 ? nm : '') + '|' + mins;
      T.b.style.transform = `translate(${(R + bl.u - 11).toFixed(1)}px, ${(R + bl.v - 11).toFixed(1)}px)`; T.b.setAttribute('aria-label', mins ? `${nm}, ${mins}` : nm);
      if (lvl === 1 && !mins) { T.t.classList.remove('on'); continue; }
      if (T.key !== key) { T.key = key; T.t.firstChild.textContent = lvl > 1 ? nm : ''; T.t.lastChild.textContent = mins; T.t.classList.add('on'); T.w = T.t.offsetWidth; T.h = T.t.offsetHeight; }
      const w = T.w, h = T.h, bx = cx + bl.u, by = cy + bl.v, L = Math.hypot(bl.u, bl.v), out = L > 1 ? [bl.u / L, bl.v / L] : [0, 1];
      // places to try: outward from the map's centre first (a rim place's name sits outside the map), then below, above, beside
      const cand = [[bx + out[0] * (12 + w / 2) - w / 2, by + out[1] * (12 + h / 2) - h / 2], [bx - w / 2, by + 11], [bx - w / 2, by - 11 - h], [bx - 12 - w, by - h / 2], [bx + 12, by - h / 2], [er.left - w - 8, by - h / 2], [er.left - w - 8, by - h * 1.6], [er.left - w - 8, by + h * .6], [bx - w / 2, er.top - h - 6]];   // last: beside the map, at the place's height
      let at = null; for (const [l, t] of cand) { const q = { l, t, r: l + w, b: t + h }; if (l < 4 || t < 4 || q.r > innerWidth - 4 || q.b > innerHeight - 4) continue; if (taken.some(o => o.id !== bl.id && over(o, q))) continue; at = q; break; }
      if (!at) { T.t.classList.remove('on'); continue; }
      taken.push(at); T.t.classList.add('on'); T.t.classList.toggle('ask', lvl === 3); T.t.style.transform = `translate(${(at.l - er.left).toFixed(1)}px, ${(at.t - er.top).toFixed(1)}px)`;
    }
  }
  W.tick.push((dt, t) => { if (t - n > .075) { n = t; draw(); } });                                         // about 13 times a second is plenty for a map
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); const r = el.getBoundingClientRect(), u = e.clientX - (r.left + r.width / 2), v = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(u, v) > r.width / 2) return;
    let best = null, bd = 22; for (const b of blips) { const d = Math.hypot(b.u - u, b.v - v); if (d < bd) { bd = d; best = b; } }
    if (best) onPick({ id: best.id }); else { const [x, z] = unmap(u, v); onPick({ x, z }); }
  });
  return { draw, get blips() { const r = el.getBoundingClientRect(); return blips.map(b => ({ id: b.id, x: r.left + r.width / 2 + b.u, y: r.top + r.height / 2 + b.v, rim: b.rim })); }, get range() { return range; } };
}
