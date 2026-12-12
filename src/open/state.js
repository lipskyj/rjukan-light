// The open valley's own save (the linear journey keeps 'rjukan-v1' untouched).
// day = day of the year (the real sun), hour 8..16, at = the place Ingrid stands in ('' = between places),
// ideas / done / measured / guessed / act are for the next slices (encounters, acts, the learner profile); slice 1 only fills
// visited, clockMoves and pos.
export const KEY = 'rjukan-open-v1';
export const fresh = () => ({ day: 335, hour: 12, at: '', ideas: [], done: {}, visited: [], measured: 0, guessed: 0, clockMoves: 0, act: 1, pos: null });
export const S = fresh();
// a damaged or older save never breaks the mode: every field is checked, anything odd falls back to the fresh value
const strings = a => Array.isArray(a) && a.every(x => typeof x === 'string'), num = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && typeof s === 'object' && !Array.isArray(s)) {
    if (num(s.day, 1, 365)) S.day = Math.round(s.day); if (num(s.hour, 8, 16)) S.hour = Math.round(s.hour * 2) / 2;
    if (strings(s.visited)) S.visited = [...new Set(s.visited)]; if (strings(s.ideas)) S.ideas = [...new Set(s.ideas)];
    if (s.done && typeof s.done === 'object' && !Array.isArray(s.done)) S.done = s.done;
    for (const k of ['measured', 'guessed', 'clockMoves']) if (num(s[k], 0, 1e7)) S[k] = Math.floor(s[k]); if (num(s.act, 1, 4)) S.act = Math.floor(s.act);
    if (Array.isArray(s.pos) && s.pos.length >= 2 && s.pos.slice(0, 3).every(v => num(v, -1e4, 1e4))) S.pos = [s.pos[0], s.pos[1], s.pos[2] ?? 0];
  }
} catch {}
let t = 0;
// position changes every frame: save at most twice a second; everything else saves at once
export function save(now = true) {
  if (!now) { if (!t) t = setTimeout(() => { t = 0; save(); }, 500); return; }
  clearTimeout(t); t = 0;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
}
export function reset() { Object.assign(S, fresh()); save(); }
