// A way round the houses for "tap a place and Ingrid walks there": A* on a half-unit grid (5 m cells) over the whole valley,
// then the corners are pulled straight. The grid is made once from the obstacle boxes; free walking does not use it.
import { BOUNDS, collide, solidsVersion, BRIDGES, RZ, BR, RIVER } from './places.js';

const CELL = .5, X0 = BOUNDS.x[0] - 2, Z0 = BOUNDS.z[0] - 2, NX = Math.ceil((BOUNDS.x[1] + 2 - X0) / CELL), NZ = Math.ceil((BOUNDS.z[1] + 2 - Z0) / CELL), N = NX * NZ;
let blocked = null, g = null, from = null, stamp = null, run = 0, built = -1;
const cx = x => Math.min(NX - 1, Math.max(0, Math.floor((x - X0) / CELL))), cz = z => Math.min(NZ - 1, Math.max(0, Math.floor((z - Z0) / CELL)));
const wx = i => X0 + (i + .5) * CELL, wz = j => Z0 + (j + .5) * CELL;
function build() {
  built = solidsVersion;
  blocked = new Uint8Array(N); g = new Float32Array(N); from = new Int32Array(N); stamp = new Uint32Array(N);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (collide(wx(i), wz(j), .07).n) blocked[j * NX + i] = 1;   // walk round: her true size (was .22: a 4.4 m wide girl)
}
function nearestFree(i, j) {
  if (!blocked[j * NX + i]) return [i, j];
  for (let r = 1; r < 24; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const a = i + di, b = j + dj;
    if (a >= 0 && b >= 0 && a < NX && b < NZ && !blocked[b * NX + a]) return [a, b];
  }
  return [i, j];
}
// is the straight line between two points free of houses?
export function clear(x0, z0, x1, z1) {
  if (!blocked || built !== solidsVersion) build();
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / (CELL * .5)));
  for (let k = 0; k <= n; k++) { const t = k / n; if (blocked[cz(z0 + (z1 - z0) * t) * NX + cx(x0 + (x1 - x0) * t)]) return false; }
  return true;
}
// → [[x, z], …] from just after the start to the goal (the goal moves to the nearest free spot if it is inside a house)
// walk round: the river is crossed on a bridge (the grid's half-unit cells are wider than a 2.4 m deck): a way to the near end of the
// bridge that makes the shortest trip, across it, and on from the far end
const side = z => z < RZ - RIVER.half ? -1 : z > RZ + RIVER.half ? 1 : 0;
export function route(x0, z0, x1, z1) {
  const s0 = side(z0), s1 = side(z1);
  if (s0 && s1 && s0 !== s1) {
    const e = BR.len + .15, cost = b => Math.hypot(b - x0, RZ + s0 * e - z0) + Math.hypot(x1 - b, z1 - (RZ + s1 * e)), b = BRIDGES.reduce((a, c) => cost(c) < cost(a) ? c : a);
    return [...route1(x0, z0, b, RZ + s0 * e), [b, RZ + s0 * (BR.len - .3)], [b, RZ + s1 * (BR.len - .3)], [b, RZ + s1 * e], ...route1(b, RZ + s1 * e, x1, z1)];
  }
  return route1(x0, z0, x1, z1);
}
function route1(x0, z0, x1, z1) {
  if (!blocked || built !== solidsVersion) build();
  const [si, sj] = nearestFree(cx(x0), cz(z0)), [gi, gj] = nearestFree(cx(x1), cz(z1)), goalIn = !blocked[cz(z1) * NX + cx(x1)];
  const end = goalIn ? [x1, z1] : [wx(gi), wz(gj)];
  if (clear(x0, z0, end[0], end[1])) return [end];
  const s = sj * NX + si, e = gj * NX + gi; run++;
  const heap = [], hf = [];                                                                // a small binary heap of [f, cell]
  const push = (f, c) => { let k = heap.length; heap.push(c); hf.push(f); while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; heap[k] = heap[p]; hf[k] = hf[p]; k = p; } heap[k] = c; hf[k] = f; };
  const pop = () => { const top = heap[0], c = heap.pop(), f = hf.pop(), n = heap.length; if (n) { let k = 0; for (;;) { let m = 2 * k + 1; if (m >= n) break; if (m + 1 < n && hf[m + 1] < hf[m]) m++; if (hf[m] >= f) break; heap[k] = heap[m]; hf[k] = hf[m]; k = m; } heap[k] = c; hf[k] = f; } return top; };
  const h = c => { const dx = Math.abs(c % NX - gi), dz = Math.abs((c / NX | 0) - gj); return (Math.max(dx, dz) + .4142 * Math.min(dx, dz)) * 1.2; };
  g[s] = 0; from[s] = -1; stamp[s] = run; push(h(s), s);
  let found = false, guard = 0;
  while (heap.length && guard++ < 400000) {
    const c = pop(); if (c === e) { found = true; break; }
    const i = c % NX, j = c / NX | 0, gc = g[c];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue;
      const n = b * NX + a; if (blocked[n]) continue;
      if (di && dj && (blocked[j * NX + a] || blocked[b * NX + i])) continue;              // no squeezing between two house corners
      const ng = gc + (di && dj ? 1.4142 : 1);
      if (stamp[n] === run && g[n] <= ng) continue;
      g[n] = ng; from[n] = c; stamp[n] = run; push(ng + h(n), n);
    }
  }
  if (!found) return [end];
  const cells = []; for (let c = e; c !== -1; c = from[c]) cells.push(c); cells.reverse();
  const pts = cells.map(c => [wx(c % NX), wz(c / NX | 0)]); pts[pts.length - 1] = end;
  // pull the string: from each kept point jump to the farthest point it can see
  const out = []; let ax = x0, az = z0, k = 0;
  while (k < pts.length - 1) { let m = pts.length - 1; while (m > k && !clear(ax, az, pts[m][0], pts[m][1])) m--; if (m <= k) m = k + 1 < pts.length ? k + 1 : k; out.push(pts[m]); [ax, az] = pts[m]; k = m; }
  if (!out.length || out[out.length - 1] !== end) out.push(end);
  return out;
}
