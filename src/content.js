// The game's texts and simple logic live in content/rjukan.content.json, one step per id (p1.welcome, p1.lamp-predict…).
// D(id) reads a step. S(id) reads it at the moment it is shown, which is also where "?from=<id>" stops fast-forwarding.
// ?draft=1 (from the storyboard's "▶ נגן מכאן"): texts and answers come from the board saved in this browser.
// ?v=N (a team version, listed on /Rjukan/versions/): the same, from team version N saved on the server.
// Either way only the fields the team changed are taken, on top of the official game as it is now; new, moved or deleted
// steps wait for Claude.
import gsap from 'gsap';
import DATA from '../content/rjukan.content.json';
import { changedKeys, OWN } from './follow.js';

export const BOARD_KEY = 'rjukan-board-v1';
const q = new URLSearchParams(location.search);
export const VERSION = +q.get('v') || 0;
let board = null, versionMeta = null;
// the downloaded one-file game (tools/offline.mjs): the board it was downloaded with travels inside the file
if (window.RJ_OFFLINE?.board) { board = window.RJ_OFFLINE.board; versionMeta = window.RJ_OFFLINE.meta || null; }
else if (q.get('draft') === '1') { try { board = JSON.parse(localStorage.getItem(BOARD_KEY) || 'null'); } catch {} }
else if (VERSION) {
  try { const r = await fetch(`/api/board?op=version&n=${VERSION}`); if (r.ok) { versionMeta = await r.json(); board = versionMeta.board; } } catch {}
  if (!board) console.warn('team version ' + VERSION + ' not found: playing the official game');
}
export const DRAFT = !!board;
// the label in the corner while a draft or a team version plays (src/main.js shows it)
export const DRAFT_LABEL = versionMeta ? `גרסת צוות v${versionMeta.n} · ${versionMeta.name}` : DRAFT ? 'טיוטה מהלוח · עוד לא אצל התלמידים' : '';

export const CONTENT = DATA;
const IDX = new Map(), META = DATA.parts.map(p => ({ ...p }));
for (const part of DATA.parts) for (const s of part.steps) IDX.set(s.id, Object.assign({ part: part.n }, s));
// a board with board.from gives only the fields the team changed; the rest come from the game as it is now (see follow.js)
const was = board?.from;
// a team-changed map of things (p1.find.items: lamp, candle…) follows the official list: only the official keys stay (an item the game
// replaced drops out, a new one comes in), and inside each the team's fields win, so their wording stays and new fields come from the game
// (Nitzan's v3 kept the torch and had no 'clue' after the cat's eyes replaced it, 2026-11-02)
const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).length > 0 && Object.values(v).every(x => !!x && typeof x === 'object' && !Array.isArray(x));
const mergeMap = (off, team) => Object.fromEntries(Object.entries(off).map(([k, v]) => [k, Object.assign({}, v, team[k] || {})]));
const mine = (o, base, w, keys) => (w ? changedKeys(o, base, w, keys) : keys || Object.keys(o).filter(k => !OWN.has(k)));
if (board?.parts) for (const bp of board.parts) {
  const m = META[bp.n - 1]; if (!m) continue;
  for (const k of mine(bp, m, was?.parts?.[bp.n - 1], ['title', 'hook', 'help'])) if (typeof bp[k] === 'string') m[k] = bp[k];
  if (bp.labels && m.labels && mine(bp, m, was?.parts?.[bp.n - 1], ['labels']).length) m.labels = Object.assign({}, m.labels, bp.labels);
  for (const s of bp.steps || []) {
    const o = IDX.get(s.id); if (!o || s.isNew) continue;
    const w = was?.steps?.[s.id]; if (was && !w) continue;
    const n = Object.assign({}, o);
    for (const k of mine(s, o, w)) { if (k === 'part') continue; if (s[k] !== undefined) n[k] = isMap(s[k]) && isMap(o[k]) ? mergeMap(o[k], s[k]) : s[k]; else delete n[k]; }
    if (n.type === o.type) IDX.set(s.id, n);
  }
}
// blocks the team ADDED, MOVED or DELETED play that way in the draft and in team versions (Jonatan, 2026-10-29: "I don't see the
// new added question in the game", then "moves + deletes"). src/parts.js asks added(id, ±1) around every step it shows, and skip(id)
// before showing it. A free-standing block (a line, a story card, an "aha", a film) plays wherever the team put it; a question,
// a "why", a stamp or a "how was it" can be deleted. 3D activities, instructions and the sort / angle / challenge cards stay where
// the code runs them (a move or delete of those waits for Claude), and ideas and requests to Claude never play.
const PLAYS = new Set(['say', 'ask', 'task', 'sheet', 'idea']);                        // added blocks of these kinds play
const free = s => (s.type === 'say' && !s.after) || ['sheet', 'idea', 'film'].includes(s.type);   // can play anywhere
const dropOK = s => free(s) || ['say', 'ask', 'because', 'stamp', 'feel'].includes(s.type);    // can be left out
export const autoMove = free, autoDrop = dropOK;
const ORDER = new Map(), SKIP = new Set();
if (board?.parts) for (const bp of board.parts) {
  const base = DATA.parts[bp.n - 1]?.steps.map(x => x.id) || [], steps = bp.steps || [];
  // moved = the step before it is not the one before it in the game (the storyboard marks moves the same way)
  const live = steps.filter(x => !x.isNew && !x.deleted).map(x => x.id), keep = base.filter(id => live.includes(id));
  const moved = new Set(live.filter((id, i) => live[i - 1] !== keep[keep.indexOf(id) - 1]));
  const L = [];
  for (const x of steps) {
    if (x.isNew) { if (x.deleted || !PLAYS.has(x.type)) continue; IDX.set(x.id, Object.assign({ part: bp.n }, x)); L.push({ id: x.id, float: true }); continue; }
    const g = IDX.get(x.id); if (!g) continue;
    if (x.deleted) { if (dropOK(g)) SKIP.add(x.id); L.push({ id: x.id }); continue; }
    const fl = moved.has(x.id) && free(g); if (fl) SKIP.add(x.id);
    L.push({ id: x.id, float: fl });
  }
  L.forEach((x, i) => ORDER.set(x.id, { L, i }));
}
let shown = new Set();
export const resetAdded = () => { shown = new Set(); };
// the added or moved blocks right before (dir -1) or right after (dir +1) step id, in board order, each once per run of a part
export function added(id, dir) {
  const o = ORDER.get(id), out = []; if (!o) return out;
  for (let i = o.i + dir; o.L[i]?.float; i += dir) out.push(o.L[i].id);
  if (dir < 0) out.reverse();
  return out.filter(x => !shown.has(x) && shown.add(x));
}
// a deleted step, or a moved one (it plays where the team put it): the game doesn't show it here
export const skip = id => SKIP.has(id);
// a team version plays its own rebuilt films once tools/film-worker.mjs has made them (the film editor's changes); else the game's
export const filmSrc = src => { const f = String(src).match(/films\/([\w-]+)\.mp4$/)?.[1], st = f && versionMeta?.films?.[f];
  return st?.state === 'ready' ? `/api/board?op=filmfile&n=${versionMeta.n}&f=${f}&h=${st.h}` : src; };
export const partMeta = n => META[n - 1];
// the frame's texts (cover, intro, buttons, names, instruments): content.ui, with the board's draft on top
const UI = Object.assign({}, DATA.ui);
if (DRAFT && board?.ui) for (const k of mine(board.ui, DATA.ui || {}, was?.ui)) if (board.ui[k] !== undefined) UI[k] = board.ui[k];
export function U(k, v) { const t = UI[k]; if (t == null) { console.warn('ui: no text ' + k); return k; } return typeof t === 'string' ? fill(t, v) : t; }
export function D(id) { const s = IDX.get(id); if (!s) throw new Error('content: no step ' + id); return s; }
// fills {name} from vars; unknown names stay as written
export const fill = (t, v = {}) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
// a result line that depends on a prediction: { right:{text,pose}, wrong:{text,pose} }
export const verdict = (id, ok, v) => { const s = S(id), r = ok ? s.right : s.wrong; return { text: fill(r.text, v), pose: r.pose, tag: s.tag || '' }; };

// ---- ?from=<id>: play the part that holds the step, and run quickly through everything before it ----
export const ff = { on: false, target: null };
export function startFF(id) { if (!IDX.has(id)) return 0; ff.on = true; ff.target = id; gsap.globalTimeline.timeScale(40); return IDX.get(id).part; }
export function stopFF() { ff.on = false; ff.target = null; gsap.globalTimeline.timeScale(1); }
// the step on screen now (the storyboard's screenshot tool and QA read window.RJ.step)
export const now = { step: '' };
export function S(id) { const s = D(id); if (ff.on && ff.target === id) stopFF(); now.step = id; return s; }
