// cut-sheet.mjs - cut character sheets (grid of figures on a transparent background) and
// single-figure portraits (transparent, or on a plain light studio background) into separate
// cut-out WebP files with clean edges, a manifest per group, and light/dark proof sheets.
//
// Usage (headless Chromium via Playwright, no sound, no network; Node on PATH):
//   node tools/cut-sheet.mjs                  -> both groups
//   node tools/cut-sheet.mjs --group ingrid2  -> turnaround, poses, movement, snow sheets (4x2 grids)
//   node tools/cut-sheet.mjs --group people2  -> ten single-figure portraits
//   options: --thr 20 (alpha threshold)  --tol 14 (studio background tolerance)
//
// Per figure: grid cell (or whole picture) -> [studio background flood-fill from the borders ->
// eroded + feathered alpha] -> alpha threshold -> drop specks -> erode alpha 1 px ->
// replace the colour of semi-transparent edge pixels by the nearest opaque neighbour ->
// neutralise the colour of the free-standing ground shadow (sheets only) -> bbox crop.
// Sheets: one canvas height per sheet, same feet line on every picture, feet anchor x at the
// centre of the figure's lowest opaque pixels. Portraits: cropped to the figure + 4 px.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const ROOT = 'C:/Dev/rjukan-light';
const SHEETS = path.join(ROOT, 'assets-in/handoff-2026-11-24/sheets');
const QA = path.join(ROOT, 'qa/r6');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const THR = +opt('thr', 20);
const TOL = +opt('tol', 14);

const TURN = ['turn-front', 'turn-front-right', 'turn-right', 'turn-back-right',
  'turn-back', 'turn-back-left', 'turn-left', 'turn-front-left'];
const POSE = ['pose-bag', 'pose-mirror-hold', 'pose-mirror-tilt', 'pose-mirror-up',
  'pose-lantern', 'pose-journal', 'pose-instrument', 'pose-model-table'];
const MOVE = ['move-1-walk', 'move-2-stride', 'move-3-run', 'move-4-run-away', 'move-5-crouch',
  'move-6-jump', 'move-7-land-crouch', 'move-8-step-up'];
const SNOW = ['snow-1-wave', 'snow-2-stand', 'snow-3-point-side', 'snow-4-think', 'snow-5-point-up',
  'snow-6-look-far', 'snow-7-crouch-snowball', 'snow-8-cheer'];
// [file name start, output name, kind] kind: alpha = already transparent, studio = remove plain light background
const PEOPLE = [
  ['Norwegian Grandfather with Antique Lantern', 'grandfather', 'alpha'],
  ['Norwegian Winter Woman in Wool', 'cafe-owner', 'alpha'],
  ['Rjukan Winter Maintenance Worker', 'engineer', 'alpha'],
  ['Ingrid', 'ingrid-portrait', 'alpha', /Winter Rjukan Character Portrait/],
  ['Rear-view girl character reference', 'ingrid-rear', 'alpha'],
  ['Elderly Lantern Keeper in Winter Attire', 'lantern-keeper', 'studio'],
  ['Vintage Workwear Portrait', 'workshop-man', 'studio'],
  ['Winter Mother and Child Portrait', 'mother-child', 'studio'],
  ['Winter Siblings with Wooden Sled', 'siblings-sled', 'studio'],
  ['Cozy Winter Girl Studio Portrait', 'friend', 'studio'],
];
const list = fs.readdirSync(SHEETS);
const find = re => path.join(SHEETS, list.find(f => re.test(f)));
const GROUPS = {
  ingrid2: {
    out: path.join(ROOT, 'public/img/open/ingrid2'), proof: 'ingrid2-proof', pre: 0.8,
    jobs: [
      { key: 'turnaround', file: find(/Turnaround/), names: TURN, cols: 4, rows: 2 },
      { key: 'poses', file: find(/Field Experiment/), names: POSE, cols: 4, rows: 2 },
      { key: 'movement', file: find(/Movement Sheet/), names: MOVE, cols: 4, rows: 2, alignBbox: true },
      { key: 'snow', file: find(/snow adventure/), names: SNOW, cols: 4, rows: 2, alignBbox: true },
    ],
  },
  people2: {
    out: path.join(ROOT, 'public/img/open/people2'), proof: 'people2-proof', pre: 0.36,
    jobs: PEOPLE.map(([f, n, kind, re]) => ({
      key: n, file: re ? find(re) : find(new RegExp('^' + f.replace(/[^A-Za-z0-9 -]/g, '.'))),
      names: [n], cols: 1, rows: 1, crop: true, studio: kind === 'studio',
    })),
  },
};

// ---------- runs inside the page ----------
async function processSheet(dataUrl, cfg) {
  const { cols, rows, thr, names, crop, studio, tol, alignBbox, walk, union, maxSide, fitHeight, noShadow, padB, inset = 0 } = cfg;
  // dataUrl may be an array of equal-size pictures: they are stitched side by side (cols = count)
  const urls = Array.isArray(dataUrl) ? dataUrl : [dataUrl];
  const imgs0 = []; for (const u of urls) { const im = new Image(); im.src = u; await im.decode(); imgs0.push(im); }
  const W = imgs0[0].width * imgs0.length, H = imgs0[0].height;
  const sc = document.createElement('canvas'); sc.width = W; sc.height = H;
  const sx = sc.getContext('2d', { willReadFrequently: true });
  imgs0.forEach((im, k) => sx.drawImage(im, k * imgs0[0].width, 0));
  const cwF = Math.floor(W / cols), chF = Math.floor(H / rows), cw = cwF - 2 * inset, ch = chF - 2 * inset;
  const figs = [];

  // studio background -> alpha (flood-fill from the borders against a per-row reference colour)
  function studioAlpha(d, cw, ch) {
    const N = cw * ch;
    const ref = new Float32Array(ch * 3);
    for (let y = 0; y < ch; y++) for (let c = 0; c < 3; c++) {
      const v = [];
      for (let x = 0; x < 6; x++) { v.push(d[(y * cw + x) * 4 + c]); v.push(d[(y * cw + cw - 1 - x) * 4 + c]); }
      v.sort((a, b) => a - b); ref[y * 3 + c] = (v[5] + v[6]) / 2;
    }
    const near = (p, t, shadowOK) => {
      const y = (p / cw) | 0, i = p * 4;
      const dr = d[i] - ref[y * 3], dg = d[i + 1] - ref[y * 3 + 1], db = d[i + 2] - ref[y * 3 + 2];
      if (Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db)) <= t) return true;
      if (shadowOK && y > ch * 0.6) { // floor shadow: darker, still neutral grey
        const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
        const refSat = Math.max(ref[y * 3], ref[y * 3 + 1], ref[y * 3 + 2]) - Math.min(ref[y * 3], ref[y * 3 + 1], ref[y * 3 + 2]);
        if (mx - mn <= refSat + 9 && dr <= 6 && dr >= -75 && dg <= 6 && db <= 9) return true;
      }
      return false;
    };
    const bg = new Uint8Array(N); const st = [];
    const push = p => { if (!bg[p] && near(p, tol, true)) { bg[p] = 1; st.push(p); } };
    for (let x = 0; x < cw; x++) { push(x); push((ch - 1) * cw + x); }
    for (let y = 0; y < ch; y++) { push(y * cw); push(y * cw + cw - 1); }
    // growth: a neighbour joins when it is close to the reference, or when it is a smooth, neutral
    // continuation of the background pixel next to it (lighting halo, floor shadow) - stops at real edges
    const STEP = 7, ABS = 60, SAT = 18;
    const grow = (p, q) => {
      if (bg[q]) return;
      if (near(q, tol, true)) { bg[q] = 1; st.push(q); return; }
      const i = p * 4, j = q * 4, y = (q / cw) | 0;
      if (Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2])) > STEP) return;
      const mx = Math.max(d[j], d[j + 1], d[j + 2]), mn = Math.min(d[j], d[j + 1], d[j + 2]);
      if (mx - mn > SAT) return;
      if (Math.max(Math.abs(d[j] - ref[y * 3]), Math.abs(d[j + 1] - ref[y * 3 + 1]), Math.abs(d[j + 2] - ref[y * 3 + 2])) > ABS) return;
      bg[q] = 1; st.push(q);
    };
    while (st.length) {
      const p = st.pop(), x = p % cw, y = (p / cw) | 0;
      if (x > 0) grow(p, p - 1); if (x < cw - 1) grow(p, p + 1); if (y > 0) grow(p, p - cw); if (y < ch - 1) grow(p, p + cw);
    }
    // enclosed pieces of background (between arms and a sled, etc.): smooth, neutral, big
    const smooth = (p, q) => {
      const i = p * 4, j = q * 4;
      return Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2])) <= STEP;
    };
    const neutralOK = q => {
      const j = q * 4, y = (q / cw) | 0;
      const mx = Math.max(d[j], d[j + 1], d[j + 2]), mn = Math.min(d[j], d[j + 1], d[j + 2]);
      return mx - mn <= SAT && Math.max(Math.abs(d[j] - ref[y * 3]), Math.abs(d[j + 1] - ref[y * 3 + 1]), Math.abs(d[j + 2] - ref[y * 3 + 2])) <= ABS;
    };
    const seen = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0++) {
      if (bg[s0] || seen[s0] || !neutralOK(s0)) continue;
      const comp = [s0]; seen[s0] = 1;
      for (let k = 0; k < comp.length; k++) {
        const p = comp[k], x = p % cw, y = (p / cw) | 0;
        for (const q of [x > 0 ? p - 1 : -1, x < cw - 1 ? p + 1 : -1, y > 0 ? p - cw : -1, y < ch - 1 ? p + cw : -1]) {
          if (q >= 0 && !bg[q] && !seen[q] && neutralOK(q) && smooth(p, q)) { seen[q] = 1; comp.push(q); }
        }
      }
      if (comp.length >= 300) for (const p of comp) bg[p] = 1;
    }
    // foreground mask -> erode 1 px -> feather with a 3x3 box blur
    const M = new Uint8Array(N); for (let i = 0; i < N; i++) M[i] = bg[i] ? 0 : 1;
    const Er = new Uint8Array(N);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const p = y * cw + x; let m = M[p];
      if (m) {
        if (x > 0) m &= M[p - 1]; if (x < cw - 1) m &= M[p + 1]; if (y > 0) m &= M[p - cw]; if (y < ch - 1) m &= M[p + cw];
        if (x === 0 || y === 0 || x === cw - 1 || y === ch - 1) m = 0;
      }
      Er[p] = m;
    }
    const A = new Uint8Array(N);
    for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) {
      let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += Er[(y + dy) * cw + x + dx];
      A[y * cw + x] = Math.round(s * 255 / 9);
    }
    return A;
  }

  for (let n = 0; n < names.length; n++) {
    const c = n % cols, r = Math.floor(n / cols);
    const id = sx.getImageData(c * cwF + inset, r * chF + inset, cw, ch);
    const d = id.data;
    const N = cw * ch;
    let A;
    if (studio) A = studioAlpha(d, cw, ch);
    else { A = new Uint8Array(N); for (let i = 0; i < N; i++) A[i] = d[i * 4 + 3]; }
    for (let i = 0; i < N; i++) if (A[i] < thr) A[i] = 0;
    // drop specks: connected components (8-conn) smaller than 150 px
    const lab = new Int32Array(N); const stack = [];
    for (let i = 0; i < N; i++) {
      if (!A[i] || lab[i]) continue;
      const comp = []; stack.push(i); lab[i] = 1;
      while (stack.length) {
        const p = stack.pop(); comp.push(p);
        const px = p % cw, py = (p / cw) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const qx = px + dx, qy = py + dy;
          if (qx < 0 || qy < 0 || qx >= cw || qy >= ch) continue;
          const q = qy * cw + qx;
          if (A[q] && !lab[q]) { lab[q] = 1; stack.push(q); }
        }
      }
      if (comp.length < 150) for (const p of comp) A[p] = 0;
    }
    // erode alpha by one pixel (min over 4-neighbours)
    const E = new Uint8Array(N);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const p = y * cw + x; let m = A[p];
      if (m) {
        if (x > 0) m = Math.min(m, A[p - 1]); if (x < cw - 1) m = Math.min(m, A[p + 1]);
        if (y > 0) m = Math.min(m, A[p - cw]); if (y < ch - 1) m = Math.min(m, A[p + cw]);
      }
      E[p] = m;
    }
    for (let i = 0; i < N; i++) if (E[i] < thr) E[i] = 0;
    const OPQ = 200;
    let feetRow = 0; for (let i = N - 1; i >= 0; i--) if (E[i] >= OPQ) { feetRow = (i / cw) | 0; break; }
    // colour defringe
    const R = new Uint8Array(N), G = new Uint8Array(N), B = new Uint8Array(N);
    const done = new Uint8Array(N); // 1 = trusted colour, 2 = ground shadow grey
    for (let i = 0; i < N; i++) {
      R[i] = d[i * 4]; G[i] = d[i * 4 + 1]; B[i] = d[i * 4 + 2];
      if (E[i] >= OPQ) done[i] = 1;
      else if (!studio && !noShadow && E[i] && ((i / cw) | 0) >= feetRow - 14 &&Math.max(R[i], G[i], B[i]) - Math.min(R[i], G[i], B[i]) < 32) {
        // ground shadow (low, soft, grey): neutral grey-blue, never propagated from boots or legs
        const g = Math.round((R[i] + G[i] + B[i]) / 3); R[i] = g - 2; G[i] = g; B[i] = g + 6; done[i] = 2;
      }
    }
    // for studio pictures also re-colour a 2 px band inside the opaque edge (light background bleed)
    if (studio) {
      for (let band = 0; band < 2; band++) {
        const un = [];
        for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) {
          const p = y * cw + x; if (done[p] !== 1) continue;
          if (done[p - 1] !== 1 || done[p + 1] !== 1 || done[p - cw] !== 1 || done[p + cw] !== 1) un.push(p);
        }
        for (const p of un) done[p] = 3; // 3 = to be re-coloured, later overwritten by propagation
      }
    }
    for (let ring = 0; ring < 6; ring++) {
      const upd = [];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const p = y * cw + x;
        if ((done[p] === 1 || done[p] === 2) || !E[p]) continue;
        let sr = 0, sg = 0, sb = 0, k = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const qx = x + dx, qy = y + dy;
          if (qx < 0 || qy < 0 || qx >= cw || qy >= ch) continue;
          const q = qy * cw + qx;
          if (done[q] === 1) { sr += R[q]; sg += G[q]; sb += B[q]; k++; }
        }
        if (k) upd.push([p, sr / k, sg / k, sb / k]);
      }
      for (const [p, r2, g2, b2] of upd) { R[p] = r2; G[p] = g2; B[p] = b2; done[p] = 1; }
    }
    // free-standing soft pixels far from the body (ground shadow): neutral grey-blue
    for (let i = 0; i < N; i++) {
      if (walk && E[i] && !done[i]) { E[i] = 0; continue; } // walk loops: no ground shadow, drop floating soft pixels
      if (E[i] && !done[i]) {
        const g = Math.round((R[i] + G[i] + B[i]) / 3);
        R[i] = g - 2; G[i] = g; B[i] = g + 6;
      }
    }
    // bounding boxes
    let x0 = cw, y0 = ch, x1 = -1, y1 = -1, ox0 = cw, ox1 = -1, oy1 = -1;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const a = E[y * cw + x]; if (!a) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (a >= OPQ && y > oy1) oy1 = y;
    }
    for (let y = Math.max(0, oy1 - 9); y <= oy1; y++) for (let x = 0; x < cw; x++) {
      if (E[y * cw + x] >= OPQ) { if (x < ox0) ox0 = x; if (x > ox1) ox1 = x; }
    }
    let oy0 = ch;
    for (let y = 0; y < ch && oy0 === ch; y++) for (let x = 0; x < cw; x++) if (E[y * cw + x] >= OPQ) { oy0 = y; break; }
    const out = new Uint8ClampedArray(N * 4);
    for (let i = 0; i < N; i++) { out[i * 4] = R[i]; out[i * 4 + 1] = G[i]; out[i * 4 + 2] = B[i]; out[i * 4 + 3] = E[i]; }
    let anchorX = (ox0 + ox1) / 2;
    if (walk) {
      // body centre = middle of the head-and-torso columns (top 45% of the figure, columns that are
      // at least 60% as full as the fullest one), so swinging arms and legs do not move her
      const top = Math.min(y0, oy0), hh = oy1 - top + 1;
      const colCount = new Int32Array(cw);
      for (let y = top; y < top + Math.round(hh * 0.45); y++) for (let x = 0; x < cw; x++) if (E[y * cw + x] >= OPQ) colCount[x]++;
      const mxc = Math.max(...colCount); let a = -1, b = -1;
      for (let x = 0; x < cw; x++) if (colCount[x] >= mxc * 0.6) { if (a < 0) a = x; b = x; }
      anchorX = (a + b) / 2;
    }
    figs.push({
      name: names[n], cw, ch, out,
      x0, y0, x1, y1, feetY: oy1, topY: Math.min(y0, oy0), anchorX,
    });
  }
  const res = [];
  let commonHeight = 0;
  if (crop) {
    // single portraits: figure + 4 px around (2 px under the feet)
    // union: every picture of the set gets the same crop box (same canvas size, same alignment)
    const ux0 = Math.min(...figs.map(f => f.x0)), ux1 = Math.max(...figs.map(f => f.x1));
    const uy0 = Math.min(...figs.map(f => f.y0)), uy1 = Math.max(...figs.map(f => f.y1));
    for (const f of figs) {
      const PL = 4, PT = 4, PB = padB === undefined ? 4 : padB;
      const bx0 = union ? ux0 : f.x0, bx1 = union ? ux1 : f.x1, by0 = union ? uy0 : f.y0, by1 = union ? uy1 : f.y1;
      const bw = bx1 - bx0 + 1 + PL * 2, bh = by1 - by0 + 1 + PT + PB;
      const figH = f.feetY - f.topY + 1;
      let s = 1;
      if (fitHeight) s = fitHeight / figH;
      else if (maxSide) s = Math.min(1, maxSide / Math.max(bw, bh));
      const CW = Math.round(bw * s), CH = Math.round(bh * s);
      const oc = document.createElement('canvas'); oc.width = CW; oc.height = CH;
      const src = document.createElement('canvas'); src.width = f.cw; src.height = f.ch;
      src.getContext('2d').putImageData(new ImageData(f.out, f.cw, f.ch), 0, 0);
      const ox = oc.getContext('2d'); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
      if (s === 1) ox.drawImage(src, PL - bx0, PT - by0);
      else ox.drawImage(src, 0, 0, f.cw, f.ch, (PL - bx0) * s, (PT - by0) * s, f.cw * s, f.ch * s);
      res.push({
        name: f.name, width: CW, height: CH, figureHeight: Math.round(figH * s), shadowBelowFeet: Math.round((f.y1 - f.feetY) * s), scale: +s.toFixed(4),
        anchor: { x: Math.round((f.anchorX - bx0 + PL) * s), y: Math.round((f.feetY - by0 + PT) * s) }, touchesEdge: 0,
        webp: oc.toDataURL('image/webp', 0.9),
      });
    }
  } else {
    // ground line: lowest opaque pixel, or (alignBbox: figures that leave the ground, e.g. a jump)
    // the bottom of the soft ground shadow
    const gy = f => alignBbox ? f.y1 - 2 : f.feetY;
    const maxShadow = Math.max(...figs.map(f => f.y1 - gy(f)));
    const maxUp = Math.max(...figs.map(f => gy(f) - f.topY + 1));
    const CH = maxUp + maxShadow + 4;           // tallest figure (incl. shadow) + 4 px
    const feetLine = CH - 2 - maxShadow;        // same feet line on every picture
    commonHeight = CH;
    const halfAll = Math.max(...figs.map(f => Math.ceil(Math.max(f.anchorX - f.x0, f.x1 - f.anchorX)) + 3));
    for (const f of figs) {
      // walk: one common width for the whole loop, body centre on the same x in every frame
      const half = walk ? halfAll : Math.ceil(Math.max(f.anchorX - f.x0, f.x1 - f.anchorX)) + 3;
      const CW = half * 2 + 1;
      const dx = Math.round(half - f.anchorX), dy = feetLine - gy(f);
      const oc = document.createElement('canvas'); oc.width = CW; oc.height = CH;
      const ox = oc.getContext('2d');
      const src = document.createElement('canvas'); src.width = f.cw; src.height = f.ch;
      src.getContext('2d').putImageData(new ImageData(f.out, f.cw, f.ch), 0, 0);
      ox.drawImage(src, dx, dy);
      const chk = ox.getImageData(0, 0, CW, CH).data; let edge = 0;
      for (let x = 0; x < CW; x++) { if (chk[x * 4 + 3] > 0) edge++; if (chk[((CH - 1) * CW + x) * 4 + 3] > 0) edge++; }
      for (let y = 0; y < CH; y++) { if (chk[y * CW * 4 + 3] > 0) edge++; if (chk[(y * CW + CW - 1) * 4 + 3] > 0) edge++; }
      res.push({
        name: f.name, width: CW, height: CH, figureHeight: f.feetY - f.topY + 1, shadowBelowFeet: f.y1 - f.feetY,
        anchor: { x: half, y: feetLine }, touchesEdge: edge, webp: oc.toDataURL('image/webp', 0.9),
      });
    }
  }
  return { sheetW: W, sheetH: H, commonHeight, items: res };
}

async function makeProof(items, bg, maxW, pre) {
  const imgs = [];
  for (const it of items) { const i = new Image(); i.src = it.url; await i.decode(); imgs.push(i); }
  const pad = 14, labelH = 22;
  let s = pre, layout;
  for (;;) {
    let x = pad, y = pad, rowH = 0; layout = [];
    for (let k = 0; k < imgs.length; k++) {
      const w = imgs[k].width * s, h = imgs[k].height * s;
      if (x + w + pad > maxW && x > pad) { x = pad; y += rowH + labelH + pad; rowH = 0; }
      layout.push({ k, x, y, w, h }); x += w + pad; rowH = Math.max(rowH, h);
    }
    if (Math.max(...layout.map(l => l.x + l.w)) + pad <= maxW) break;
    s *= 0.95;
  }
  const totalH = Math.max(...layout.map(l => l.y + l.h)) + labelH + pad;
  const cv = document.createElement('canvas'); cv.width = maxW; cv.height = totalH;
  const x = cv.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height);
  x.imageSmoothingQuality = 'high';
  const dark = bg === '#1b2a3a';
  for (const l of layout) {
    x.drawImage(imgs[l.k], l.x, l.y, l.w, l.h);
    x.fillStyle = dark ? '#dfe8f0' : '#1b2a3a'; x.font = '14px sans-serif';
    x.fillText(items[l.k].name, l.x, l.y + l.h + 16);
  }
  return { url: cv.toDataURL('image/png'), scale: s, w: cv.width, h: totalH };
}

// ---------- node side ----------
const which = opt('group', 'all');
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.evaluate(`window.__processSheet = ${processSheet.toString()}; window.__makeProof = ${makeProof.toString()};`);

for (const [gname, g] of Object.entries(GROUPS)) {
  if (which !== 'all' && which !== gname) continue;
  fs.mkdirSync(g.out, { recursive: true });
  const manifest = { group: gname, sheets: {} };
  const items = [];
  for (const job of g.jobs) {
    const dataUrl = 'data:image/png;base64,' + fs.readFileSync(job.file).toString('base64');
    const r = await page.evaluate(([u, cfg]) => window.__processSheet(u, cfg),
      [dataUrl, { cols: job.cols, rows: job.rows, thr: THR, tol: TOL, names: job.names, crop: !!job.crop, studio: !!job.studio, alignBbox: !!job.alignBbox }]);
    const figures = [];
    for (const it of r.items) {
      fs.writeFileSync(path.join(g.out, it.name + '.webp'), Buffer.from(it.webp.split(',')[1], 'base64'));
      figures.push({ name: it.name, file: it.name + '.webp', width: it.width, height: it.height,
        figureHeight: it.figureHeight, shadowBelowFeet: it.shadowBelowFeet, feetAnchor: it.anchor });
      if (it.touchesEdge) console.log('WARNING', it.name, 'has', it.touchesEdge, 'non-empty edge pixels');
      items.push({ name: it.name, url: 'data:image/webp;base64,' + fs.readFileSync(path.join(g.out, it.name + '.webp')).toString('base64') });
    }
    manifest.sheets[job.key] = job.crop ? { figures } : { commonHeight: r.commonHeight, figures };
    console.log(gname, job.key, path.basename(job.file), r.commonHeight ? 'common height ' + r.commonHeight : r.items.map(i => i.width + 'x' + i.height).join(' '));
  }
  if (gname === 'people2') {
    manifest.figures = Object.values(manifest.sheets).flatMap(s => s.figures); delete manifest.sheets;
  }
  fs.writeFileSync(path.join(g.out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.mkdirSync(QA, { recursive: true });
  for (const [tag, bg] of [['light', '#dfe8f0'], ['dark', '#1b2a3a']]) {
    const p = await page.evaluate(([it, b, w, pre]) => window.__makeProof(it, b, w, pre), [items, bg, 1600, g.pre]);
    fs.writeFileSync(path.join(QA, `${g.proof}-${tag}.png`), Buffer.from(p.url.split(',')[1], 'base64'));
    console.log('proof', g.proof, tag, p.w + 'x' + p.h, 'scale', p.scale.toFixed(2));
  }
}

// ---------- round 6b groups (run explicitly: --group walk | torch | props2 | people2b | faces2) ----------
// Never touches files that already exist in props2 / people2; manifests are extended, not rewritten.
const GEN = path.join(ROOT, 'assets-in/handoff-2026-11-24/generated');
const OPEN = path.join(ROOT, 'public/img/open');
const png = n => 'data:image/png;base64,' + fs.readFileSync(path.join(GEN, n + '.png')).toString('base64');
const readJson = (p, d) => fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d;
const base = { thr: THR, tol: TOL };
const cut = (urls, cfg) => page.evaluate(([u, c]) => window.__processSheet(u, c), [urls, { ...base, ...cfg }]);
const save = (dir, it) => { fs.writeFileSync(path.join(dir, it.name + '.webp'), Buffer.from(it.webp.split(',')[1], 'base64')); };
const B64 = (dir, name) => 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, name + '.webp')).toString('base64');

if (which === 'walk') {
  const dir = path.join(OPEN, 'ingrid2'); const mf = readJson(path.join(dir, 'manifest.json'), { group: 'ingrid2', sheets: {} });
  const proofRows = [];
  for (const view of ['side', 'back', 'front']) {
    const names = [1, 2, 3, 4, 5, 6, 7, 8].map(i => 'walk-' + view + '-' + i);
    const r = await cut(png('R08_ingrid_walk_' + view), { cols: 4, rows: 2, names, walk: true });
    const figs = r.items.map(it => { save(dir, it);
      return { name: it.name, file: it.name + '.webp', width: it.width, height: it.height, figureHeight: it.figureHeight,
        shadowBelowFeet: it.shadowBelowFeet, feetAnchor: it.anchor, touchesEdge: it.touchesEdge }; });
    const hs = figs.map(x => x.figureHeight);
    mf.sheets['walk-' + view] = { commonHeight: r.commonHeight, canvas: { width: figs[0].width, height: figs[0].height },
      standingBodyHeight: Math.max(...hs), figureHeights: hs, bodyCentre: 'x = feetAnchor.x on every frame; feet line y = feetAnchor.y on every frame',
      note: 'one canvas size, no rescaling, same feet line, same body-centre x for all 8 frames. Match her size to turnaround: scale = turn-front figureHeight / standingBodyHeight',
      figures: figs };
    console.log('walk', view, 'canvas', figs[0].width + 'x' + figs[0].height, 'figureHeights', hs.join(','), 'anchor', JSON.stringify(figs[0].feetAnchor), 'edge', figs.map(x => x.touchesEdge).join(','));
    proofRows.push({ view, frames: figs.map(x => ({ name: x.name, url: B64(dir, x.name), ax: x.feetAnchor.x, ay: x.feetAnchor.y, fh: x.figureHeight, w: x.width, h: x.height })) });
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(mf, null, 2));
  fs.mkdirSync(QA, { recursive: true });
  const p = await page.evaluate(async rows => {
    const S = 0.62, pad = 10, lab = 20; let maxW = 0, totalH = pad;
    const loaded = [];
    for (const row of rows) { const ims = []; for (const f of row.frames) { const i = new Image(); i.src = f.url; await i.decode(); ims.push(i); } loaded.push(ims);
      const f0 = row.frames[0]; maxW = Math.max(maxW, pad + 8 * (f0.w * S + pad)); totalH += f0.h * S + lab + pad; }
    const cv = document.createElement('canvas'); cv.width = Math.ceil(maxW); cv.height = Math.ceil(totalH);
    const x = cv.getContext('2d'); x.fillStyle = '#1b2a3a'; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = 'high';
    let y = pad; const diffs = {};
    rows.forEach((row, ri) => {
      let px = pad;
      row.frames.forEach((f, k) => {
        x.drawImage(loaded[ri][k], px, y, f.w * S, f.h * S);
        x.lineWidth = 1; x.strokeStyle = 'rgba(255,220,80,0.9)'; x.beginPath(); x.moveTo(px, y + f.ay * S); x.lineTo(px + f.w * S, y + f.ay * S); x.stroke();
        x.strokeStyle = 'rgba(0,174,239,0.9)'; x.beginPath(); x.moveTo(px + f.ax * S, y); x.lineTo(px + f.ax * S, y + f.h * S); x.stroke();
        x.fillStyle = '#dfe8f0'; x.font = '13px sans-serif'; x.fillText(row.view + ' ' + (k + 1) + '  h=' + f.fh, px, y + f.h * S + 15);
        px += f.w * S + pad;
      });
      y += row.frames[0].h * S + lab + pad;
      const W = row.frames[0].w, H = row.frames[0].h, masks = [];
      for (const im of loaded[ri]) { const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'); cx.drawImage(im, 0, 0); const d = cx.getImageData(0, 0, W, H).data; const m = new Uint8Array(W * H); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0; masks.push(m); }
      const mat = [];
      for (let a = 0; a < 8; a++) { const rr = []; for (let b = 0; b < 8; b++) { let dd = 0, un = 0; for (let i = 0; i < masks[a].length; i++) { const u = masks[a][i] | masks[b][i]; if (u) { un++; if (masks[a][i] !== masks[b][i]) dd++; } } rr.push(+(dd / un).toFixed(3)); } mat.push(rr); }
      diffs[row.view] = mat;
    });
    return { url: cv.toDataURL('image/png'), w: cv.width, h: cv.height, diffs };
  }, proofRows);
  fs.writeFileSync(path.join(QA, 'walk-proof.png'), Buffer.from(p.url.split(',')[1], 'base64'));
  console.log('walk-proof', p.w + 'x' + p.h);
  for (const v of Object.keys(p.diffs)) { console.log('mask difference ' + v); p.diffs[v].forEach((r, i) => console.log('  ' + (i + 1) + ': ' + r.join(' '))); }
}

if (which === 'torch') {
  const dir = path.join(OPEN, 'ingrid2'); const mf = readJson(path.join(dir, 'manifest.json'), { group: 'ingrid2', sheets: {} });
  const r = await cut(png('R09_ingrid_torch'), { cols: 3, rows: 1, names: ['torch-side', 'torch-back', 'torch-front'] });
  const figs = r.items.map(it => { save(dir, it);
    return { name: it.name, file: it.name + '.webp', width: it.width, height: it.height, figureHeight: it.figureHeight, shadowBelowFeet: it.shadowBelowFeet, feetAnchor: it.anchor, touchesEdge: it.touchesEdge }; });
  mf.sheets['torch'] = { commonHeight: r.commonHeight, note: 'standing figures holding a flashlight (the torch), same canvas height, same feet line', figures: figs };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(mf, null, 2));
  console.log('torch', figs.map(x => x.name + ' ' + x.width + 'x' + x.height + ' fh ' + x.figureHeight + ' edge ' + x.touchesEdge).join(' | '));
}

if (which === 'props2') {
  const dir = path.join(OPEN, 'props2'); const mf = readJson(path.join(dir, 'manifest.json'), { files: {} });
  const JOBS = [['R10_cart_side', 'cart-side'], ['R10_cart_front', 'cart-front'], ['R10_cart_back', 'cart-back'], ['R10_cart_angled', 'cart-angled'],
    ['R11_sled_side', 'sled-side'], ['R11_sled_angled', 'sled-angled'], ['R12_cabin_side', 'cabin-side'], ['R12_cabin_angled', 'cabin-angled'],
    ['R04_handmirror_front', 'handmirror-front'], ['R04_handmirror_angled', 'handmirror-angled'], ['R04_handmirror_back', 'handmirror-back'],
    ['R05_screen_front', 'screen-front'], ['R05_screen_angled', 'screen-angled']];
  for (const [src, name] of JOBS) {
    if (fs.existsSync(path.join(dir, name + '.webp'))) { console.log('props2 skip (exists)', name); continue; }
    const r = await cut(png(src), { cols: 1, rows: 1, names: [name], crop: true, maxSide: 1024 });
    const it = r.items[0]; save(dir, it);
    const kb = Math.round(fs.statSync(path.join(dir, name + '.webp')).size / 1024);
    mf.files[name] = { w: it.width, h: it.height, kb };
    console.log('props2', name, it.width + 'x' + it.height, kb + 'kb');
  }
  if (!/round 6b/.test(mf.source || '')) mf.source = (mf.source || '') + ' | round 6b: cart, sled, cabin, screen trimmed to the figure + 4 px, max 1024 px';
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(mf, null, 2));
}

if (which === 'people2b') {
  const dir = path.join(OPEN, 'people2'); const mf = readJson(path.join(dir, 'manifest.json'), { group: 'people2', figures: [] });
  const front = n => mf.figures.find(x => x.name === n);
  const JOBS = [['R13_grandfather_side', 'grandfather-side', 'grandfather'], ['R13_grandfather_back', 'grandfather-back', 'grandfather'],
    ['R13_woman_side', 'cafe-owner-side', 'cafe-owner'], ['R13_woman_back', 'cafe-owner-back', 'cafe-owner'],
    ['R13_worker_side', 'engineer-side', 'engineer'], ['R13_worker_back', 'engineer-back', 'engineer']];
  for (const [src, name, fr] of JOBS) {
    if (fs.existsSync(path.join(dir, name + '.webp'))) { console.log('people2b skip (exists)', name); continue; }
    const fh = front(fr).figureHeight;
    const r = await cut(png(src), { cols: 1, rows: 1, names: [name], crop: true, fitHeight: fh, padB: 2 });
    const it = r.items[0]; save(dir, it);
    mf.figures.push({ name, file: name + '.webp', width: it.width, height: it.height, figureHeight: it.figureHeight, shadowBelowFeet: it.shadowBelowFeet,
      feetAnchor: it.anchor, matchesFront: fr, scaleFromSource: it.scale });
    console.log('people2b', name, it.width + 'x' + it.height, 'fh', it.figureHeight, '(front ' + fh + ')', 'scale', it.scale);
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(mf, null, 2));
}

if (which === 'faces2') {
  const dir = path.join(OPEN, 'faces2'); fs.mkdirSync(dir, { recursive: true });
  const mf = { group: 'faces2', note: 'same canvas size for the four moods of one person (union crop box, then scaled to max 512 px)', people: {} };
  for (const [who, out] of [['grandfather', 'grandfather'], ['ingrid', 'ingrid'], ['woman', 'cafe-owner'], ['worker', 'engineer']]) {
    const moods = ['neutral', 'curious', 'pleased', 'worried'];
    const r = await cut(moods.map(m => png('R14_' + who + '_' + m)), { cols: 4, rows: 1, names: moods.map(m => out + '-' + m), crop: true, union: true, maxSide: 512, noShadow: true });
    mf.people[out] = r.items.map(it => { save(dir, it); return { name: it.name, file: it.name + '.webp', width: it.width, height: it.height, scale: it.scale }; });
    console.log('faces2', out, r.items.map(i => i.width + 'x' + i.height).join(' '));
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(mf, null, 2));
}

if (which === 'proof6b') {
  const mk = (dir, names) => names.map(n => ({ name: n, url: B64(path.join(OPEN, dir), n) }));
  const props = ['cart-side', 'cart-front', 'cart-back', 'cart-angled', 'sled-side', 'sled-angled', 'cabin-side', 'cabin-angled', 'handmirror-front', 'handmirror-angled', 'handmirror-back', 'screen-front', 'screen-angled'];
  const people = ['grandfather', 'grandfather-side', 'grandfather-back', 'cafe-owner', 'cafe-owner-side', 'cafe-owner-back', 'engineer', 'engineer-side', 'engineer-back'];
  const faces = []; for (const w of ['grandfather', 'ingrid', 'cafe-owner', 'engineer']) for (const m of ['neutral', 'curious', 'pleased', 'worried']) faces.push(w + '-' + m);
  const SETS = [['props2-proof', mk('props2', props), 0.45], ['props2-proof-people', [...mk('people2', people), ...mk('ingrid2', ['torch-side', 'torch-back', 'torch-front'])], 0.3], ['props2-proof-faces', mk('faces2', faces), 0.5]];
  fs.mkdirSync(QA, { recursive: true });
  for (const [fn, items, pre] of SETS) for (const [tag, bg] of [['light', '#dfe8f0'], ['dark', '#1b2a3a']]) {
    const p = await page.evaluate(([it, b, w, pr]) => window.__makeProof(it, b, w, pr), [items, bg, 1600, pre]);
    fs.writeFileSync(path.join(QA, fn + '-' + tag + '.png'), Buffer.from(p.url.split(',')[1], 'base64'));
    console.log('proof', fn, tag, p.w + 'x' + p.h, 'scale', p.scale.toFixed(2));
  }
}
await browser.close();
