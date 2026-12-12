// The storyboard editor for "השמש של ריוקן" (/Rjukan/storyboard/). Two views of ONE board: cards (מסכים) and script (תסריט).
// The board starts as a copy of content/rjukan.content.json. Every change is saved in this browser at once, and to the team
// store (/api/board) when the link carries the team code (#t=…). "▶ נגן מכאן" opens the game at that step with ?draft=1:
// changed texts, answers, and added, moved and deleted blocks play right away (2026-10-29; see MOVE_OK / DROP_OK); the rest waits until a team version becomes official (Claude builds it).
// The start page (בית) lists the official game and the team versions (Jonatan, 2026-10-28: "editor homepage has links to teams versions").
import gsap from 'gsap';
import BASE from '../../content/rjukan.content.json';
import { fromOf, changedKeys, OWN, PART_KEYS } from '../follow.js';
import { TYPES, kindOf, WHO, POSES, ICONS, ACTIVITIES, LABEL, LABEL_IN, HIDDEN, PALETTE, PAL_KIND, MAXLEN } from './schema.js';
import { cutPlan } from '../filmcut.js';
import './style.css';

// a screen type the editor doesn't list yet (another chat may add one) shows as a plain card instead of breaking the board
const TY = new Proxy(TYPES, { get: (t, k) => t[k] || { he: 'מסך חדש במשחק', c: '#5b6878', where: 'סוג מסך שנוסף למשחק. אפשר לערוך את המילים שלו ולהזיז אותו.' } });

const KEY = 'rjukan-board-v1', TKEY = 'rjukan-team';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const plain = s => String(s ?? '').replace(/<[^>]+>/g, '');
// bold in the content is <b>…</b>; editors see and type **…**
const toEdit = s => String(s ?? '').replace(/<b(?: class="num")?>(.*?)<\/b>/g, '**$1**');
const fromEdit = (orig, v) => { const cls = /<b class="num">/.test(orig || '') ? ' class="num"' : ''; return v.replace(/\*\*(.+?)\*\*/g, `<b${cls}>$1</b>`); };
const BASEIDX = new Map(BASE.parts.flatMap(p => p.steps.map(s => [s.id, s])));
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// ---------- state ----------
let team = ''; { const m = location.hash.match(/t=([\w-]+)/); if (m) store.set(TKEY, m[1]); team = store.get(TKEY) || ''; }
// the game's content changes after a board was saved (e.g. the films added to each part, a reworded step): steps the
// board has never seen join it in their place, and every field the team never changed takes the game's current value
// (board.from remembers what each field was copied from), so no one edits an old copy of the game
function syncBase(b) {
  const was = b.from;
  for (const bp of BASE.parts) {
    const P = b.parts[bp.n - 1]; if (!P) { b.parts.push(clone(bp)); continue; }
    bp.steps.forEach((s, i) => {
      if (P.steps.some(x => x.id === s.id)) return;
      const prev = bp.steps.slice(0, i).reverse().find(x => P.steps.some(y => y.id === x.id));
      P.steps.splice(prev ? P.steps.findIndex(y => y.id === prev.id) + 1 : 0, 0, clone(s));
    });
    if (!was) continue;
    const take = (o, base, w, keys) => { if (!w) return; const mine = new Set(changedKeys(o, base, w, keys));
      for (const k of keys || new Set([...Object.keys(o), ...Object.keys(base)])) { if (OWN.has(k) || mine.has(k)) continue; if (base[k] !== undefined) o[k] = clone(base[k]); else delete o[k]; } };
    take(P, bp, was.parts?.[bp.n - 1], PART_KEYS);
    for (const s of P.steps) { const base = BASEIDX.get(s.id); if (base && !s.isNew) take(s, base, was.steps?.[s.id]); }
  }
  if (was?.ui) { const mine = new Set(changedKeys(b.ui || {}, BASE.ui || {}, was.ui)); const ui = clone(BASE.ui || {}); for (const k of mine) if (b.ui?.[k] !== undefined) ui[k] = b.ui[k]; b.ui = ui; }
  else b.ui = Object.assign(clone(BASE.ui || {}), b.ui || {});   // a board saved before board.from: keep all its texts
  b.from = fromOf(BASE);
  return b;
}
let board = syncBase((() => { try { const b = JSON.parse(store.get(KEY) || 'null'); return b?.parts ? b : null; } catch { return null; } })() || Object.assign(clone(BASE), { savedAt: '' }));
let partN = 1, view = ['cards', 'script', 'frame', 'comments'].includes(new URLSearchParams(location.search).get('view')) ? new URLSearchParams(location.search).get('view') : new URLSearchParams(location.search).get('load') ? 'cards' : 'home', openId = null, shots = new Set(), undo = [], focusSnap = false;
fetch('shots/index.json').then(r => (r.ok ? r.json() : [])).then(a => { shots = new Set(a); render(); }).catch(() => {});
const part = () => board.parts[partN - 1];
const allSteps = () => board.parts.flatMap(p => p.steps.map(s => [p, s]));
const find = id => { for (const [p, s] of allSteps()) if (s.id === id) return { p, s }; return null; };

// ---------- saving ----------
let pushT = 0;
function snapshot() { undo.push(JSON.stringify(board)); if (undo.length > 60) undo.shift(); $('#undo').disabled = false; }
function save() {
  board.savedAt = new Date().toISOString(); store.set(KEY, JSON.stringify(board));
  status('נשמר בדפדפן');
  if (!team) return;
  clearTimeout(pushT); pushT = setTimeout(async () => {
    try { const r = await fetch('/api/board', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-team': team }, body: JSON.stringify({ board }) }); status(r.ok ? 'נשמר לצוות ✓' : 'לא נשמר לצוות (קוד צוות?)', !r.ok); }
    catch { status('אין חיבור. נשמר רק בדפדפן', true); }
  }, 700);
}
function status(t, bad) { const e = $('#save'); e.textContent = t; e.classList.toggle('bad', !!bad); }
function change(fn, keepOpen = true) { snapshot(); fn(); save(); render(keepOpen); }
$('#undo').onclick = () => { const s = undo.pop(); if (!s) return; board = JSON.parse(s); save(); render(); $('#undo').disabled = !undo.length; toast('בוטל השינוי האחרון'); };

// load the team board when it is newer than this browser's copy
(async () => {
  if (!team) { status('הלוח נשמר בדפדפן הזה'); return; }
  try { const r = await fetch('/api/board', { headers: { 'x-team': team } }); if (r.status === 401) return status('קוד הצוות לא נכון. נשמר רק בדפדפן', true);
    if (r.ok) { const { board: b } = await r.json(); if (b?.parts && (!board.savedAt || b.savedAt > board.savedAt)) { board = syncBase(b); store.set(KEY, JSON.stringify(board)); render(); } status('מחובר ללוח הצוות ✓'); }
    else status('מחובר ללוח הצוות ✓');
  } catch { status('אין חיבור. נשמר רק בדפדפן', true); }
})();

// ---------- what changed (compared with the game's content) ----------
const strip = s => { const o = clone(s); delete o.isNew; delete o.deleted; delete o.cut; return JSON.stringify(o); };
// added blocks of these kinds already play in the draft and in team versions (the game's src/content.js added());
// ideas and requests to Claude never play, and moves, deletions and film changes wait for the official version
const PLAYS_NEW = new Set(['say', 'ask', 'task', 'sheet', 'idea']);
// moves and deletions that already play (the same rules as the game's src/content.js): a free-standing block (a line, a story
// card, an "aha", a film) plays wherever it is moved; a question, a "why", a stamp or a "how was it" can also be deleted.
// 3D activities, instructions and the sort / angle / challenge cards stay where the code runs them until Claude rebuilds.
const MOVE_OK = s => (s.type === 'say' && !s.after) || ['sheet', 'idea', 'film'].includes(s.type);
const DROP_OK = s => MOVE_OK(s) || ['say', 'ask', 'because', 'stamp', 'feel'].includes(s.type);
// film edits (Jonatan, 2026-10-29: "film changes" automatic): words, deleted shots and a new order are rebuilt by the film worker
// on Jonatan's PC a few minutes after the version is saved; notes and new shots wait for Claude (src/filmcut.js decides)
function filmMark(s) {
  const p = cutPlan(s.cut, FILMS[s.src]);
  return p.auto ? (p.manual.length ? 'הסרט ייבנה לבד אחרי השמירה · ההערות: כשהגרסה תהיה רשמית' : 'הסרט ייבנה לבד אחרי השמירה כגרסה') : 'הסרט ישתנה · כשהגרסה תהיה רשמית';
}
function marks(P) {
  const baseP = BASE.parts[P.n - 1].steps.map(s => s.id), live = P.steps.filter(s => !s.isNew && !s.deleted).map(s => s.id);
  const keep = baseP.filter(id => live.includes(id)), out = {};
  for (const s of P.steps) {
    if (s.isNew) { out[s.id] = ['new', s.type === 'note' ? 'רעיון של הצוות' : PLAYS_NEW.has(s.type) ? 'חדש · כבר בטיוטה' : 'חדש · כשהגרסה תהיה רשמית']; continue; }
    if (s.deleted) { out[s.id] = ['del', DROP_OK(s) ? 'יימחק · כבר בטיוטה' : 'יימחק · כשהגרסה תהיה רשמית']; continue; }
    const i = live.indexOf(s.id), j = keep.indexOf(s.id);
    if (live[i - 1] !== keep[j - 1]) { out[s.id] = ['moved', MOVE_OK(s) ? 'הוזז · כבר בטיוטה' : 'הוזז · כשהגרסה תהיה רשמית']; continue; }
    const b = BASEIDX.get(s.id); if (b && strip(b) !== strip(s)) out[s.id] = ['changed', 'שונה · כבר בטיוטה'];
    else if (s.type === 'film' && cutChanged(s)) out[s.id] = ['film', filmMark(s)];
  }
  return out;
}

// ---------- checks ----------
function checks() {
  const out = [];
  for (const P of board.parts) P.steps.forEach((s, i) => {
    if (s.deleted) return;
    const k = kindOf(s), at = { id: s.id, n: P.n }, add = (lvl, t) => out.push({ ...at, lvl, t });
    const main = k === 'result' ? [s.right?.text, s.wrong?.text] : k === 'sheet' ? [s.title ?? s.titleAll] : k === 'feel' ? [] : [s.text];
    if (k !== 'request' && main.some(t => t !== undefined && !String(t).trim())) add('err', 'יש טקסט ריק');
    if (k === 'request') add('info', 'בקשה ל־Claude: תיבנה כשהגרסה תהיה רשמית');
    if (k === 'ask') {
      if (!(Number.isInteger(s.right) && s.right >= 0 && s.right < s.options.length)) add('err', 'לא סומנה תשובה נכונה');
      if (s.options.some(o => !o.trim())) add('err', 'יש תשובה ריקה');
      s.options.forEach((o, j) => { if (plain(o).length > MAXLEN.option) add('warn', `תשובה ${'אבגד'[j]} ארוכה לטלפון`); });
    }
    if (k === 'result') {
      const idx = P.steps.findIndex(x => x.id === s.after);
      if (idx < 0) add('err', '"מה ראינו" לא מחובר לשאלה'); else if (idx > i) add('err', 'השאלה של "מה ראינו" צריכה לבוא לפניו'); else if (P.steps[idx].deleted) add('err', 'השאלה של "מה ראינו" נמחקה');
    }
    const len = k === 'result' ? Math.max(plain(s.right?.text).length, plain(s.wrong?.text).length) : plain(s.text).length, max = MAXLEN[k];
    if (max && len > max) add('warn', `טקסט ארוך (${len} תווים). כדאי לפצל לשני כרטיסים`);
    if (k === 'activity' && marks(P)[s.id]?.[0] === 'moved') add('warn', 'פעילות הוזזה: Claude יבדוק שהעולם מוכן לה');
  });
  return out;
}
function renderChecks() {
  const c = checks(), e = c.filter(x => x.lvl === 'err').length, w = c.filter(x => x.lvl === 'warn').length, b = $('#checks');
  b.className = 'chk ' + (e ? 'err' : w ? 'warn' : 'ok'); b.textContent = e ? `${e} לתקן` : w ? `${w} הערות` : '✓ תקין';
  return c;
}
$('#checks').onclick = () => {
  const c = renderChecks();
  sheet(`<h2>בדיקות</h2>${c.length ? `<ul class="issues">${c.map(x => `<li class="${x.lvl}"><span>${x.lvl === 'err' ? 'לתקן' : x.lvl === 'warn' ? 'הערה' : 'מידע'}</span><p>${esc(x.t)}<small>חלק ${x.n} · ${esc(label(find(x.id)?.s))}</small></p><button class="btn ghost sm" data-go="${x.id}">פתח</button></li>`).join('')}</ul>` : '<p>הכול תקין. לכל שאלה יש תשובה נכונה, ושום טקסט לא ריק.</p>'}<div class="acts"><button class="btn" data-close>סגירה</button></div>`);
};

// ---------- cards view ----------
const label = s => !s ? '' : `${TY[kindOf(s)].he}: ${plain(summary(s)).slice(0, 28)}`;
function summary(s) {
  const k = kindOf(s);
  if (k === 'say') return `<b>${esc(WHO[s.who] || s.who)}:</b> ${esc(plain(s.text))}`;
  if (k === 'result') return `<span class="ok">✓ ${esc(plain(s.right.text))}</span><span class="no">✗ ${esc(plain(s.wrong.text))}</span>`;
  if (k === 'ask') return `${esc(plain(s.text))}<span class="opts">${s.options.map((o, i) => `<i class="${i === s.right ? 'right' : ''}">${i === s.right ? '✓ ' : ''}${esc(o)}</i>`).join('')}</span>`;
  if (k === 'sheet') return `<b>${esc(s.title ?? s.titleAll)}</b>${s.body ? ' ' + esc(plain(s.body[0] || '')).slice(0, 70) + '…' : ''}`;
  if (k === 'feel') return `איך היה לכם בחלק ${partN}?`;
  if (k === 'activity') return `${esc(plain(s.text).replace(/\{\w+\}/g, '…'))}<span class="act">${esc(ACTIVITIES[s.activity] || s.activity)}</span>`;
  if (k === 'request') return esc(s.text || 'מה צריך לבנות?');
  if (k === 'experiment') return `<b>${esc(s.label || '')}</b>${s.place ? ` · ${esc(s.place)}` : ''}<span class="opts">${esc(plain(s.guess?.text || ''))}</span>`;
  if (k === 'group') return `${esc(plain(s.text || s.title || ''))}<span class="act">${(s.items || []).length} התנסויות, בכל סדר</span>`;
  if (k === 'meter-intro') return esc(plain(s.give || s.explain || ''));
  const t = plain(s.text || s.title || '');   // films, stamps and the like have only a title; a film with no title shows its file
  return esc(t || (s.src ? `${TY[k].he}: ${String(s.src).split('/').pop()}` : TY[k].he));
}
const thumb = s => { const k = kindOf(s), T = TY[k]; return shots.has(s.id) && !s.isNew ? `<img src="shots/${s.id}.jpg" alt="" loading="lazy" width="168" height="94">` : `<span class="ph" style="--c:${T.c}">${T.he}</span>`; };   // computer-screen pictures, 16:9
const addHere = i => `<li class="add"><button data-add="${i}" aria-label="הוספת בלוק כאן">＋ בלוק</button></li>`;
function render(keepOpen = true) {
  if (!keepOpen) openId = null;
  const P = part(), M = marks(P);
  $('#parts').innerHTML = board.parts.map(p => `<button role="tab" data-part="${p.n}" aria-selected="${p.n === partN}"><b>${p.n}</b><span>${esc(p.title)}</span></button>`).join('');
  $('#intro').innerHTML = `<b>${esc(P.title)}</b> · ${esc(P.hook)} <button class="lnk" id="editPart">✎ כותרת החלק</button>`;
  if (view === 'cards') {
    $('#cards').innerHTML = addHere(0) + P.steps.map((s, i) => card(s, i, M) + addHere(i + 1)).join('');
  } else if (view === 'script') renderScript(M); else if (view === 'frame') renderFrame(); else if (view === 'comments') renderComments(); else renderHome();
  $('#cards').hidden = view !== 'cards'; $('#script').hidden = view !== 'script'; $('#frame').hidden = view !== 'frame'; $('#home').hidden = view !== 'home'; $('#comments').hidden = view !== 'comments';
  $('#parts').hidden = $('#intro').hidden = view === 'frame' || view === 'home' || view === 'comments';
  renderChecks(); renderEdition();
}
function card(s, i, M) {
  const k = kindOf(s), T = TY[k], mk = M[s.id], n = part().steps.length;
  return `<li class="card ${s.deleted ? 'del' : ''} ${openId === s.id ? 'open' : ''}" data-id="${s.id}" style="--c:${T.c}">
    <div class="th">${thumb(s)}</div>
    <button class="body" data-open="${s.id}" aria-expanded="${openId === s.id}">
      <span class="type">${T.he}</span><span class="sum">${summary(s)}</span>
      ${mk ? `<span class="mark ${mk[0]}">${mk[1]}</span>` : ''}<span class="id">${s.id}</span>
    </button>
    <div class="side"><button class="ic" data-up="${i}" aria-label="להזיז למעלה" ${i ? '' : 'disabled'}>▲</button><button class="ic" data-down="${i}" aria-label="להזיז למטה" ${i < n - 1 ? '' : 'disabled'}>▼</button>${s.isNew ? '' : bubble(s.id)}</div>
    ${openId === s.id ? editor(s) : ''}</li>`;
}

// ---------- the editor inside a card: every text field of the step ----------
function editor(s) {
  const k = kindOf(s);
  let h = `<div class="edit"><p class="where">${esc(TY[k].where)}</p>`;
  if (k === 'activity') h += `<p class="note">הפעולה עצמה (${esc(ACTIVITIES[s.activity] || s.activity)}) בנויה בקוד. כאן משנים את המילים שלה.</p>`;
  if (k === 'feel') h += `<p class="note">אין כאן טקסט לערוך. אפשר להזיז או למחוק.</p>`;
  for (const [key, v] of Object.entries(s)) { if (HIDDEN.has(key) || (key === 'right' && Array.isArray(s.options))) continue; h += field(s, [key], v); }
  if (s.type === 'film') h += filmEditor(s);
  h += `<div class="acts"><button class="btn sm" data-play="${s.id}">▶ נגן מכאן</button><button class="btn ghost sm" data-dup="${s.id}">שכפול</button>${s.deleted ? `<button class="btn ghost sm" data-restore="${s.id}">להחזיר</button>` : `<button class="btn ghost sm warn" data-del="${s.id}">מחיקה</button>`}</div></div>`;
  return h;
}
const P_ = p => esc(JSON.stringify(p));
function field(s, path, v) {
  const key = path[path.length - 1], parent = path.length > 1 ? path[path.length - 2] : null;
  const lab = LABEL_IN[parent]?.[key] ?? LABEL[key] ?? (typeof key === 'number' ? '' : key), id = s.id + ':' + path.join('.');
  const fid = 'f-' + id.replace(/[^\w-]/g, '_');
  if (key === 'who') return sel(fid, lab, s.id, path, v, WHO);
  if (key === 'pose') return sel(fid, lab, s.id, path, v, POSES);
  if (key === 'icon') return v in ICONS || v === '' ? sel(fid, lab, s.id, path, v, ICONS) : `<p class="ro"><span>${esc(lab)}:</span> ${esc(v)}</p>`;
  // v2 objects inside a step (guess, action, lux, result, why): their own fields, in a box
  if (path.length > 1 && key === 'options' && Array.isArray(v)) {
    const base = path.slice(0, -1), owner = getAt(s, base) || {};
    if (parent === 'guess') { const m = new Set(owner.match || []); return `<fieldset class="grp"><legend>${esc(lab)}</legend>${v.map((o, i) => `<div class="opt"><input type="text" id="${fid}-${i}" data-id="${s.id}" data-path="${P_([...path, i])}" value="${esc(o)}"><label class="cb"><input type="checkbox" id="${fid}-m${i}" data-mid="${s.id}" data-mpath="${P_([...base, 'match'])}" data-i="${i}" ${m.has(i) ? 'checked' : ''}> מתאימה לתוצאה</label></div>`).join('')}</fieldset>`; }
    return `<fieldset class="grp"><legend>${esc(LABEL.options)}</legend>${v.map((o, i) => `<div class="opt"><input type="radio" name="r-${fid}" id="${fid}-r${i}" data-right="${s.id}" data-rpath="${P_([...base, 'right'])}" value="${i}" ${i === owner.right ? 'checked' : ''} aria-label="זו התשובה הנכונה"><input type="text" id="${fid}-${i}" data-id="${s.id}" data-path="${P_([...path, i])}" value="${esc(o)}"></div>`).join('')}</fieldset>`;
  }
  if (v && typeof v === 'object' && !Array.isArray(v) && !['right', 'wrong', 'items'].includes(key)) {
    const inner = Object.entries(v).filter(([k]) => !HIDDEN.has(k) && !(k === 'right' && Array.isArray(v.options)) && !(k === 'match' && Array.isArray(v.options))).map(([k, vv]) => field(s, [...path, k], vv)).join('');
    return inner ? `<fieldset class="grp"><legend>${esc(lab)}</legend>${inner}</fieldset>` : '';
  }
  if (key === 'after' && path.length === 1) { const P = part(), i = P.steps.findIndex(x => x.id === s.id); const opts = Object.fromEntries(P.steps.slice(0, i).filter(x => x.type === 'ask' || x.type === 'angle').map(x => [x.id, label(x)])); return sel(fid, lab, s.id, path, v, Object.keys(opts).length ? opts : { '': '(אין שאלה לפני הכרטיס הזה)' }); }
  if (key === 'right' && s.type === 'angle' && path.length === 1) return sel(fid, lab, s.id, path, v, { 0: 'א', 1: 'ב', 2: 'ג' }, true);
  if (key === 'options') return `<fieldset class="grp"><legend>${lab}</legend>${v.map((o, i) => `<div class="opt"><input type="radio" name="r-${s.id}" id="${fid}-r${i}" data-right="${s.id}" value="${i}" ${i === s.right ? 'checked' : ''} aria-label="זו התשובה הנכונה"><input type="text" id="${fid}-${i}" data-id="${s.id}" data-path="${P_([...path, i])}" value="${esc(o)}" placeholder="תשובה ${'אבגד'[i]}">${v.length > 2 ? `<button class="ic sm" data-optdel="${s.id}" data-i="${i}" aria-label="להסיר תשובה">✕</button>` : ''}</div>`).join('')}${v.length < 4 ? `<button class="lnk" data-optadd="${s.id}">＋ תשובה</button>` : ''}</fieldset>`;
  if (key === 'body' && Array.isArray(v)) return `<fieldset class="grp"><legend>${lab}</legend>${v.map((t, i) => area(`${fid}-${i}`, '', s.id, [...path, i], t) + (v.length > 1 ? `<button class="lnk" data-pdel="${s.id}" data-i="${i}">להסיר פסקה</button>` : '')).join('')}<button class="lnk" data-padd="${s.id}">＋ פסקה</button></fieldset>`;
  if ((key === 'right' || key === 'wrong') && v && typeof v === 'object') return `<fieldset class="grp ${key}"><legend>${key === 'right' ? '✓ כשצדקו בניבוי' : '✗ כשטעו בניבוי'}</legend>${area(fid + 't', 'מה נאמר', s.id, [...path, 'text'], v.text)}${sel(fid + 'p', 'תנוחה', s.id, [...path, 'pose'], v.pose, POSES)}</fieldset>`;
  if (key === 'items' && v && typeof v === 'object') return `<fieldset class="grp"><legend>${lab}</legend>${Object.entries(v).map(([ik, it]) => `<div class="sub"><b>${esc(it.label)}</b>${inp(`${fid}-${ik}l`, 'שם', s.id, [...path, ik, 'label'], it.label)}${area(`${fid}-${ik}s`, LABEL.say, s.id, [...path, ik, 'say'], it.say)}${it.clue !== undefined ? area(`${fid}-${ik}h`, LABEL.clue, s.id, [...path, ik, 'clue'], it.clue) : ''}<label class="cb"><input type="checkbox" id="${fid}-${ik}c" data-id="${s.id}" data-path="${P_([...path, ik, 'src'])}" ${it.src ? 'checked' : ''}> מפיק אור בעצמו (התשובה במיון)</label></div>`).join('')}</fieldset>`;
  if (Array.isArray(v) && v.length && typeof v[0] === 'object') return `<fieldset class="grp"><legend>${lab}</legend>${v.map((o, i) => `<div class="sub">${Object.entries(o).map(([ok, ov]) => typeof ov === 'string' && !['item', 'source', 'object'].includes(ok) ? area(`${fid}-${i}${ok}`, LABEL[ok] || ok, s.id, [...path, i, ok], ov) : `<p class="ro"><span>${esc(LABEL[ok] || ok)}:</span> ${esc(Array.isArray(ov) ? ov.join(', ') : ov)}</p>`).join('')}</div>`).join('')}</fieldset>`;
  if (Array.isArray(v)) return `<p class="ro"><span>${esc(lab)}:</span> ${esc(v.join(', '))}</p>`;
  if (typeof v === 'number') return `<label class="fld" for="${fid}"><span>${esc(lab)}</span><input type="number" id="${fid}" data-id="${s.id}" data-path="${P_(path)}" data-num="1" value="${v}"></label>`;
  if (typeof v === 'boolean') return `<label class="cb"><input type="checkbox" id="${fid}" data-id="${s.id}" data-path="${P_(path)}" ${v ? 'checked' : ''}> ${esc(lab)}</label>`;
  if (typeof v === 'string') return v.length < 36 && !/text|hint|say|line|body|nudge|toast|msg/i.test(key) ? inp(fid, lab, s.id, path, v) : area(fid, lab, s.id, path, v);
  return '';
}
const braces = v => /\{\w+\}/.test(v) ? `<small class="tip">מה שבתוך {…} המשחק ממלא בעצמו. השאירו אותו כמו שהוא.</small>` : '';
const area = (fid, lab, id, path, v) => `<label class="fld" for="${fid}">${lab ? `<span>${esc(lab)}</span>` : ''}<textarea id="${fid}" data-id="${id}" data-path="${P_(path)}" rows="${Math.min(6, Math.max(2, Math.ceil(String(v).length / 38)))}">${esc(toEdit(v))}</textarea>${braces(v)}</label>`;
const inp = (fid, lab, id, path, v) => `<label class="fld" for="${fid}"><span>${esc(lab)}</span><input type="text" id="${fid}" data-id="${id}" data-path="${P_(path)}" value="${esc(toEdit(v))}"></label>`;
const sel = (fid, lab, id, path, v, opts, num) => `<label class="fld" for="${fid}"><span>${esc(lab)}</span><select id="${fid}" data-id="${id}" data-path="${P_(path)}" ${num ? 'data-num="1"' : ''}>${Object.entries(opts).map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

// write one field (from a card or the script)
const getAt = (o, path) => path.reduce((a, k) => a?.[k], o);
function setAt(o, path, val) { const last = path[path.length - 1], parent = getAt(o, path.slice(0, -1)); parent[last] = val; }
function writeField(el) {
  if (el.dataset.id === '__ui') return writeUI(el);
  const f = find(el.dataset.id); if (!f) return;
  const path = JSON.parse(el.dataset.path), orig = getAt(f.s, path);
  let val = el.type === 'checkbox' ? el.checked : el.isContentEditable ? el.textContent : el.value;
  if (el.dataset.num) val = Number(val);
  else if (typeof val === 'string') val = fromEdit(orig, val);
  if (!focusSnap) { snapshot(); focusSnap = true; }
  setAt(f.s, path, val); save();
  const c = document.querySelector(`.card[data-id="${CSS.escape(f.s.id)}"]`);
  if (c) { c.querySelector('.sum').innerHTML = summary(f.s); const M = marks(f.p)[f.s.id], m = c.querySelector('.mark'); if (M) { if (m) { m.className = 'mark ' + M[0]; m.textContent = M[1]; } else c.querySelector('.id').insertAdjacentHTML('beforebegin', `<span class="mark ${M[0]}">${M[1]}</span>`); } else m?.remove(); }
  renderChecks();
}
document.addEventListener('focusin', () => { focusSnap = false; });
document.addEventListener('input', e => { if (e.target.dataset?.path) writeField(e.target); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset?.right) { const f = find(t.dataset.right); change(() => { if (t.dataset.rpath) setAt(f.s, JSON.parse(t.dataset.rpath), +t.value); else f.s.right = +t.value; }); return; }
  // v2: which guesses fit the result (guess.match, a list of option numbers)
  if (t.dataset?.mpath) { const f = find(t.dataset.mid), mp = JSON.parse(t.dataset.mpath), i = +t.dataset.i; change(() => { const m = new Set(getAt(f.s, mp) || []); t.checked ? m.add(i) : m.delete(i); setAt(f.s, mp, [...m].sort((a, b) => a - b)); }); return; }
  if (t.dataset?.path && (t.tagName === 'SELECT' || t.type === 'checkbox')) { writeField(t); if (t.tagName === 'SELECT') render(); }
});

// ---------- clicks ----------
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (filmClick(b)) return;
  if (commentClick(b)) return;
  if (b.id === 'playAll') return playAll();
  if (d.part) { partN = +d.part; openId = null; render(); scrollTo({ top: 0 }); return; }
  if (d.open) { openId = openId === d.open ? null : d.open; render(); const ed = document.querySelector(`.card[data-id="${CSS.escape(d.open)}"] .edit`); if (ed && !RM) gsap.from(ed, { height: 0, opacity: 0, duration: .3, ease: 'power2.out', clearProps: 'all' }); return; }
  if (d.up !== undefined || d.down !== undefined) { const i = +(d.up ?? d.down), j = d.up !== undefined ? i - 1 : i + 1; flip(() => change(() => { const L = part().steps; [L[i], L[j]] = [L[j], L[i]]; })); return; }
  if (d.add !== undefined) return palette(+d.add);
  if (d.pick) return insert(+d.at, d.pick);
  if (d.play) return play(d.play);
  if (d.dup) { const f = find(d.dup); return change(() => { const L = f.p.steps, i = L.indexOf(f.s), c = Object.assign(clone(f.s), { id: newId(), isNew: true }); delete c.deleted; L.splice(i + 1, 0, c); openId = c.id; }); }
  if (d.del) { const f = find(d.del); return change(() => { if (f.s.isNew) f.p.steps.splice(f.p.steps.indexOf(f.s), 1); else f.s.deleted = true; }); }
  if (d.restore) { const f = find(d.restore); return change(() => { delete f.s.deleted; }); }
  if (d.optadd) { const f = find(d.optadd); return change(() => f.s.options.push('')); }
  if (d.optdel) { const f = find(d.optdel), i = +d.i; return change(() => { f.s.options.splice(i, 1); if (f.s.right === i) f.s.right = -1; else if (f.s.right > i) f.s.right--; }); }
  if (d.padd) { const f = find(d.padd); return change(() => f.s.body.push('')); }
  if (d.pdel) { const f = find(d.pdel); return change(() => f.s.body.splice(+d.i, 1)); }
  if (d.go) { const f = find(d.go); closeSheet(); partN = f.p.n; view = 'cards'; setView(); openId = d.go; render(); document.querySelector(`.card[data-id="${CSS.escape(d.go)}"]`)?.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); return; }
  if (d.dot) { const f = find(d.dot); return change(() => { f.s.right = +d.i; }); }
  if (d.close !== undefined) return closeSheet();
  if (b.id === 'editPart') return editPart();
  if (b.id === 'saveVersion') return saveVersion();
  if (b.id === 'loadVersion') return loadVersion();
  if (d.loadv) return askLoad(+d.loadv);
  if (d.renv !== undefined) return askRename(+d.renv);
  if (b.id === 'renameSave') return renameSave();
  if (d.newv !== undefined) return askNew(d.newv);
  if (b.id === 'newStart') return newStart();
  if (d.copy !== undefined) return copyLink(d.copy);
  if (d.home !== undefined) { closeSheet(); view = 'home'; setView(); render(); scrollTo({ top: 0 }); return; }
  if (d.view) { view = d.view; setView(); render(); scrollTo({ top: 0 }); return; }
  if (b.id === 'homeSave') return $('#apply').click();
  if (b.id === 'download') return download();
  if (b.id === 'dlGame') return downloadGame(board, null, board.draftName || 'טיוטה', b);
  if (d.dlv) return downloadVersion(+d.dlv, b);
});
function flip(fn) {
  const first = new Map([...document.querySelectorAll('.card')].map(el => [el.dataset.id, el.getBoundingClientRect().top]));
  fn(); if (RM) return;
  document.querySelectorAll('.card').forEach(el => { const dy = first.get(el.dataset.id) - el.getBoundingClientRect().top; if (dy) gsap.from(el, { y: dy, duration: .35, ease: 'power2.out', clearProps: 'transform' }); });
}
const newId = () => `p${partN}.new-${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 4)}`;

// ---------- adding a block from the list ----------
function palette(at) {
  sheet(`<h2>הוספת בלוק</h2><p class="lead">כל הבלוקים כאן הם סוגי מסכים שהמשחק כבר יודע להראות. בלוק חדש מתנגן מיד בטיוטה ובגרסת הצוות, במקום ששמתם אותו (חוץ מבקשה ל־Claude). "רעיון של הצוות" הוא מקום ריק לכתוב בו כל רעיון לרגע הזה.</p>
    <ul class="pal">${PALETTE.map(x => { const T = TY[PAL_KIND[x.k]]; return `<li><button data-pick="${x.k}" data-at="${at}" style="--c:${T.c}"><b>${esc(x.he)}</b><small>${esc(T.where)}</small></button></li>`; }).join('')}</ul>
    <details class="acts-list"><summary>פעילויות בעולם התלת־ממדי (רק דרך Claude)</summary><p>אלה בנויות בקוד, ולכן אי אפשר להוסיף אותן מכאן. אפשר להזיז ולערוך את המילים שלהן. לפעילות חדשה בחרו "בקשה ל־Claude".</p><ul>${Object.values(ACTIVITIES).map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>
    <div class="acts"><button class="btn ghost" data-close>ביטול</button></div>`);
}
function insert(at, k) {
  closeSheet();
  const P = part(), prevAsk = [...P.steps.slice(0, at)].reverse().find(x => x.type === 'ask' && !x.deleted)?.id;
  const s = Object.assign({ id: newId(), isNew: true }, PALETTE.find(x => x.k === k).make(prevAsk));
  change(() => { P.steps.splice(at, 0, s); openId = s.id; });
  const el = document.querySelector(`.card[data-id="${CSS.escape(s.id)}"]`);
  el?.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
  if (el && !RM) gsap.from(el, { scale: .92, opacity: 0, duration: .35, ease: 'back.out(1.6)', clearProps: 'all' });
  setTimeout(() => el?.querySelector('textarea, input[type=text]')?.focus({ preventScroll: true }), 380);
}

// ---------- ▶ play from here ----------
function play(id) {
  store.set(KEY, JSON.stringify(board));
  const f = find(id); let target = id, note = '';
  if (f && ((f.s.isNew && !PLAYS_NEW.has(f.s.type)) || f.s.deleted || f.s.type === 'request')) {
    const L = f.p.steps, i = L.indexOf(f.s); const prev = [...L.slice(0, i)].reverse().find(x => !x.isNew && !x.deleted && x.type !== 'request') || L.find(x => !x.isNew && !x.deleted);
    target = prev?.id || ''; note = 'הבלוק הזה יופיע במשחק כשהגרסה תהיה רשמית. מנגן מהמסך שלפניו.';
  }
  if (note) toast(note);
  const url = `../?from=${encodeURIComponent(target)}&draft=1`;
  setTimeout(() => { const w = window.open(url, '_blank'); if (!w) location.href = url; }, note ? 900 : 0);
}
function playAll() { store.set(KEY, JSON.stringify(board)); const w = window.open('../?draft=1', '_blank'); if (!w) location.href = '../?draft=1'; }
$('#playPart').onclick = () => { const s = part().steps.find(x => !x.isNew && !x.deleted && x.type !== 'request'); if (s) play(s.id); };

// ---------- script view ----------
function setView() { $('#vComments').setAttribute('aria-selected', view === 'comments'); $('#vHome').setAttribute('aria-selected', view === 'home'); $('#vCards').setAttribute('aria-selected', view === 'cards'); $('#vScript').setAttribute('aria-selected', view === 'script'); $('#vFrame').setAttribute('aria-selected', view === 'frame'); }
$('#vFrame').onclick = () => { view = 'frame'; setView(); render(); scrollTo({ top: 0 }); };
$('#vCards').onclick = () => { view = 'cards'; setView(); render(); };
$('#vComments').onclick = () => { view = 'comments'; setView(); render(); scrollTo({ top: 0 }); loadComments(true); };
$('#vHome').onclick = () => { view = 'home'; setView(); render(); scrollTo({ top: 0 }); };
setView();   // the tab of the view the editor opened on (בית, or ?view=…)
$('#vScript').onclick = () => { view = 'script'; setView(); render(); };
const ce = (id, path, v, cls = '') => /<(?!b[ >]|\/b>)/.test(v || '') ? `<span class="${cls} ro">${esc(plain(v))}</span>` : `<span class="ed ${cls}" contenteditable="true" spellcheck="false" data-id="${id}" data-path="${P_(path)}">${esc(toEdit(v))}</span>`;
function renderScript(M) {
  const P = part();
  const lines = P.steps.map(s => {
    const k = kindOf(s), mk = M[s.id], T = TY[k];
    const who = k === 'say' ? (WHO[s.who] || s.who) + ':' : k === 'result' ? 'מה ראינו:' : `[${T.he}]`;
    let body = '';
    if (k === 'say' || k === 'task' || k === 'activity' || k === 'idea' || k === 'sort' || k === 'angle' || k === 'request') body = ce(s.id, ['text'], s.text);
    if ((k === 'task' || k === 'activity') && typeof s.hint === 'string') body += `<span class="sub"><i>רמז:</i> ${ce(s.id, ['hint'], s.hint)}</span>`;
    if (k === 'activity') body += `<span class="sub act">${esc(ACTIVITIES[s.activity] || '')} · עוד מילים בכרטיס</span>`;
    if (k === 'result') body = `<span class="sub ok"><i>אם צדקו:</i> ${ce(s.id, ['right', 'text'], s.right.text)}</span><span class="sub no"><i>אם טעו:</i> ${ce(s.id, ['wrong', 'text'], s.wrong.text)}</span>`;
    if (k === 'ask') body = ce(s.id, ['text'], s.text, 'q') + `<span class="sopts">${s.options.map((o, i) => `<span class="sopt"><button class="dot ${i === s.right ? 'right' : ''}" data-dot="${s.id}" data-i="${i}" aria-label="לסמן כתשובה הנכונה" aria-pressed="${i === s.right}">${i === s.right ? '✓' : 'אבגד'[i]}</button>${ce(s.id, ['options', i], o)}</span>`).join('')}</span>`;
    if (k === 'sheet') body = (typeof s.title === 'string' ? ce(s.id, ['title'], s.title, 'b') : `<span class="ro">${esc(s.titleAll)}</span>`) + (s.body || []).map((t, i) => `<span class="sub">${ce(s.id, ['body', i], t)}</span>`).join('');
    if (k === 'feel') body = `<span class="ro">איך היה לכם בחלק ${P.n}? (שלושה פרצופים)</span>`;
    return `<div class="sl ${s.deleted ? 'del' : ''}" data-sid="${s.id}" style="--c:${T.c}"><span class="k">${esc(who)}</span><div class="sb">${body}${mk ? `<span class="mark ${mk[0]}">${mk[1]}</span>` : ''}</div></div>`;
  }).join('');
  $('#script').innerHTML = `<div class="prev" id="prev"><span class="ph">גע בשורה כדי לראות את המסך שלה</span></div><h2>${esc(P.title)}</h2>${lines}<p class="tip">לשינוי סדר, הוספה ומחיקה: "מסכים".</p>`;
}
$('#script').addEventListener('focusin', e => { const l = e.target.closest('.sl'); if (l) showPrev(l.dataset.sid); });
$('#script').addEventListener('click', e => { const l = e.target.closest('.sl'); if (l && !e.target.closest('button')) showPrev(l.dataset.sid); });
function showPrev(id) {
  const f = find(id); if (!f) return;
  document.querySelectorAll('.sl').forEach(x => x.classList.toggle('on', x.dataset.sid === id));
  $('#prev').innerHTML = `${thumb(f.s)}<div><b>${esc(TY[kindOf(f.s)].he)}</b><small>${esc(id)}</small><button class="btn sm" data-play="${id}">▶ נגן מכאן</button></div>`;
}

// ---------- frame view (מסגרת): the words around the steps — cover, intro, buttons, names, instruments ----------
const UI_GROUPS = [
  ['game', 'שם המשחק'], ['cover', 'שער המשחק'], ['intro', 'ההקדמה (לפני שיוצאים)'], ['bar', 'הפס למעלה'], ['ho', 'בין החלקים'],
  ['journal', 'יומן האור'], ['end', 'הסיום'], ['cert', 'התעודה'], ['teacher', 'מסך למורה'], ['who', 'הדמויות'],
  ['common', 'כפתורים'], ['ask', 'שאלת ניבוי'], ['why', 'שאלת "למה"'], ['sheet', 'כרטיס סיפור'], ['film', 'סרט'], ['idea', 'רגע הבנה'], ['feel', 'איך היה לכם'],
  ['p2', 'כלים בחלק 2'], ['p3', 'כלים בחלק 3'], ['p4', 'כלים בחלק 4'], ['a11y', 'לקוראי מסך (לא נראה על המסך)'],
];
const UI_LABEL = { 'bar.partOf': 'מעל השם: "חלק X מתוך 4"', 'bar.partAria': 'לקוראי מסך: כפתור חלק', 'ho.partOf': 'בכרטיס "יוצאים"', 'cert.file': 'שם הקובץ כששומרים את התעודה',
  'teacher.try': 'שם כל ניסיון חוזר', 'feel.faces': 'שלושת הפרצופים', 'p2.months': 'שמות החודשים בסרגל', 'p2.ticks': 'הסימונים מתחת לסרגל', 'p4.lights': 'צבעי הפנס', 'p4.objects': 'החלקים שמאירים',
  'p4.seen': 'איך החלק נראה (לפי הצבעים שמגיעים)', 'end.real': 'קרדיטים: אמיתי', 'end.made': 'קרדיטים: בדוי', 'end.photos': 'קרדיטים: תמונות' };
const uiChanged = () => Object.keys(board.ui || {}).filter(k => JSON.stringify(board.ui[k]) !== JSON.stringify((BASE.ui || {})[k]));
function renderFrame() {
  const U = board.ui || {}, changed = new Set(uiChanged()), keys = Object.keys(U);
  const fld = (k, path, v, lab) => { const fid = 'u-' + path.join('-').replace(/[^\w-]/g, '_'); return String(v).length < 40 ? inp(fid, lab, '__ui', path, v) : area(fid, lab, '__ui', path, v); };
  const one = k => { const v = U[k], lab = UI_LABEL[k] || '', mark = changed.has(k) ? '<span class="mark changed">שונה · כבר בטיוטה</span>' : '';
    if (Array.isArray(v)) return `<fieldset class="grp" data-k="${k}"><legend>${esc(lab)}</legend>${v.map((t, i) => fld(k, [k, i], t, '')).join('')}${mark}</fieldset>`;
    if (v && typeof v === 'object') return `<fieldset class="grp" data-k="${k}"><legend>${esc(lab)}</legend>${Object.entries(v).map(([s, t]) => fld(k, [k, s], t, s.length > 3 && !/^\d+$/.test(s) ? '' : '')).join('')}${mark}</fieldset>`;
    return `<div class="uf" data-k="${k}">${fld(k, [k], v, lab)}${mark}</div>`; };
  $('#frame').innerHTML = `<p class="intro">המילים מסביב למסכים: השער, ההקדמה, הכפתורים, שמות הדמויות והכלים. שינוי כאן מתנגן בטיוטה מיד. <button class="btn sm" id="playFrame">▶ לראות בטיוטה</button></p>`
    + UI_GROUPS.map(([g, he]) => { const ks = keys.filter(k => k.split('.')[0] === g); return ks.length ? `<details class="fg" ${g === 'cover' ? 'open' : ''}><summary>${esc(he)} <small>${ks.length}</small>${ks.some(k => changed.has(k)) ? '<i class="dot-c" aria-label="יש שינוי"></i>' : ''}</summary>${ks.map(one).join('')}</details>` : ''; }).join('');
}
function writeUI(el) {
  const path = JSON.parse(el.dataset.path), orig = getAt(board.ui, path);
  if (!focusSnap) { snapshot(); focusSnap = true; }
  setAt(board.ui, path, fromEdit(orig, el.value)); save(); renderChecks();
  const box = el.closest('[data-k]'), k = path[0], on = JSON.stringify(board.ui[k]) !== JSON.stringify((BASE.ui || {})[k]), m = box?.querySelector('.mark');
  if (on && !m) box.insertAdjacentHTML('beforeend', '<span class="mark changed">שונה · כבר בטיוטה</span>'); else if (!on) m?.remove();
}
document.addEventListener('click', e => { if (e.target.closest('#playFrame')) { store.set(KEY, JSON.stringify(board)); const url = '../?draft=1', w = window.open(url, '_blank'); if (!w) location.href = url; } });

// ---------- part title, hook, help ----------
function editPart() {
  const P = part();
  sheet(`<h2>חלק ${P.n}</h2>${['title', 'hook', 'help'].map(k => `<label class="fld" for="pt-${k}"><span>${{ title: 'שם החלק', hook: 'השאלה בכרטיס "יוצאים"', help: 'מה עושים כאן (כפתור ?)' }[k]}</span><textarea id="pt-${k}" data-part-field="${k}" rows="2">${esc(P[k])}</textarea></label>`).join('')}<div class="acts"><button class="btn" data-close>סיום</button></div>`);
  $('#sheet').querySelectorAll('[data-part-field]').forEach(t => t.oninput = () => { if (!focusSnap) { snapshot(); focusSnap = true; } P[t.dataset.partField] = t.value; save(); $('#intro').querySelector('b').textContent = P.title; });
}

// ---------- team versions (Jonatan, 2026-10-28): saving never overwrites the official game ----------
// "שמירה כגרסה חדשה" stores the board as team version N on the server. It plays at once at /Rjukan/?v=N (the texts the team
// changed, on top of the official game), and is listed on /Rjukan/versions/ next to the official one. "עריכה מגרסה" there
// opens it here as the board, so the team continues from it. The official game changes only when Jonatan says so.
function changes() {
  const c = { changed: 0, new: 0, moved: 0, del: 0, req: 0, film: 0, wait: 0 };   // wait = what does not play until Claude builds it
  for (const P of board.parts) for (const [id, [m, t]] of Object.entries(marks(P))) { c[m]++; if (find(id)?.s.type === 'request') c.req++; else if (/כשהגרסה תהיה רשמית/.test(t)) c.wait++; }
  BASE.parts.forEach((bp, i) => { if (['title', 'hook', 'help'].some(k => bp[k] !== board.parts[i][k])) c.changed++; });
  c.changed += uiChanged().length;
  return c;
}
$('#apply').onclick = () => {
  const c = changes(), errs = checks().filter(x => x.lvl === 'err').length, from = board.basedOn ? `מבוססת על גרסה v${board.basedOn}` : 'מבוססת על המשחק הרשמי';
  sheet(`<h2>שמירה כגרסה חדשה</h2>
    <ul class="sum4"><li><b>${c.changed}</b>שונו</li><li><b>${c.new}</b>חדשים</li><li><b>${c.moved}</b>הוזזו</li><li><b>${c.del}</b>יימחקו</li></ul>
    <p>הלוח יישמר כ<b>גרסת צוות חדשה</b> (${from}), שאפשר לשחק בה מיד. המשחק הרשמי של התלמידים לא משתנה. גרסה הופכת לרשמית רק כשיונתן מחליט.${c.new + c.moved + c.del ? ' מסכים שהוספתם, הזזתם או מחקתם כבר מתנגנים כך בגרסה, כשהם מסומנים "כבר בטיוטה".' : ''}${c.film ? ' סרטים שערכתם ייבנו מחדש לבד כמה דקות אחרי השמירה (המחשב של יונתן צריך להיות דלוק).' : ''}${c.wait + c.req ? ` ${c.wait + c.req === 1 ? 'שינוי אחד' : (c.wait + c.req) + ' שינויים'} (מסומנים "כשהגרסה תהיה רשמית") עוד לא מתנגנים: Claude יבנה אותם כשהגרסה תהפוך לרשמית.` : ''}</p>
    ${errs ? `<p class="warnbox">יש ${errs} דברים לתקן בבדיקות. אפשר לשמור בכל זאת.</p>` : ''}
    ${team ? `<label class="lab" for="vName">שם הגרסה</label><input id="vName" type="text" maxlength="60" value="${esc(board.draftName || '')}" placeholder="למשל: שאלות קצרות יותר בחלק 1">
    <label class="lab" for="vNote">מה שינינו (לא חובה)</label><textarea id="vNote" rows="3" maxlength="400"></textarea>`
    : '<p class="warnbox">הקישור הזה בלי קוד צוות, ולכן אי אפשר לשמור גרסה. בקשו מיונתן את קישור הצוות, או הורידו את הלוח.</p>'}
    <div class="acts">${team ? '<button class="btn" id="saveVersion">שמירה כגרסה חדשה</button>' : ''}<button class="btn ghost" data-home>כל הגרסאות</button><button class="btn ghost" id="download">הורדת הלוח (קובץ)</button><button class="btn ghost" data-close>ביטול</button></div>`);
};
async function saveVersion() {
  const b = $('#saveVersion'); b.disabled = true; b.textContent = 'שומר…';
  try {
    await fetch('/api/board', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-team': team }, body: JSON.stringify({ board }) });
    const r = await fetch('/api/board?op=version', { method: 'POST', headers: { 'content-type': 'application/json', 'x-team': team },
      body: JSON.stringify({ board, name: $('#vName').value, note: $('#vNote').value, basedOn: board.basedOn || 0, changes: changes() }) });
    if (!r.ok) throw 0;
    const { n } = await r.json();
    board.basedOn = n; save(); versionsAt = 0;   // what the team edits next continues from this version; the start page lists it at once
    sheet(`<h2>✓ נשמרה גרסה v${n}</h2><p>אפשר לשחק בה עכשיו, ולשלוח את הקישור לצוות. המשחק הרשמי לא השתנה.</p>
      <div class="acts"><a class="btn" href="../?v=${n}" target="_blank" rel="noopener">▶ לשחק בגרסה v${n}</a><button class="btn ghost" data-home>כל הגרסאות</button><button class="btn ghost" data-close>להמשיך לערוך</button></div>`);
  } catch { b.disabled = false; b.textContent = 'שמירה כגרסה חדשה'; toast('השמירה לא הצליחה. הלוח שמור בדפדפן. נסו שוב.', 5000); }
}
// "עריכה מהגרסה" on the start page (or a /Rjukan/storyboard/?load=N link): open team version N as the board
let loading = null;
async function askLoad(n) {
  if (!n) { n = +new URLSearchParams(location.search).get('load'); if (!n) return; history.replaceState(null, '', location.pathname + location.hash); }
  try { const r = await fetch(`/api/board?op=version&n=${n}`); if (!r.ok) throw 0; loading = await r.json(); } catch { return toast(`גרסה v${n} לא נמצאה`, 5000); }
  sheet(`<h2>לערוך מגרסה v${loading.n}?</h2><p><b>${esc(loading.name)}</b>${loading.note ? ' · ' + esc(loading.note) : ''}</p>
    <p>הלוח יתחיל מהגרסה הזאת. הלוח של עכשיו נשמר בהיסטוריה, ושמירה הבאה תיצור גרסה חדשה (מבוססת על v${loading.n}).</p>
    <div class="acts"><button class="btn" id="loadVersion">לערוך מ־v${loading.n}</button><button class="btn ghost" data-close>ביטול</button></div>`);
}
function loadVersion() {
  if (!loading) return;
  snapshot(); board = syncBase(clone(loading.board)); board.basedOn = loading.n; board.draftName = ''; save(); view = 'cards'; setView(); closeSheet(); toast(`הלוח נפתח מגרסה v${loading.n}`, 4000); loading = null;
}
askLoad();

// "✎ שינוי שם" (Jonatan, 2026-10-28: "let user rename the editable edition"): n = 0 names the board you are editing (it becomes
// the name of the next saved version), n > 0 renames team version n on the server. The board inside a version never changes.
let renaming = 0;
function askRename(n) {
  renaming = n; const v = n ? versions?.find(x => x.n === n) : null;
  if (n && !v) return toast('הגרסה לא נמצאה', 4000);
  sheet(`<h2>${n ? `שינוי שם לגרסה <bdi>v${n}</bdi>` : 'שם ללוח שאתם עורכים'}</h2>
    <p>${n ? 'רק השם וההסבר משתנים. מה שיש בגרסה, והקישור שלה, נשארים כמו שהם.' : 'השם יופיע בדף הבית, ויהיה השם של הגרסה הבאה שתשמרו.'}</p>
    <label class="lab" for="rnName">שם</label><input id="rnName" type="text" maxlength="60" value="${esc(n ? v.name : board.draftName || '')}" placeholder="למשל: שאלות קצרות יותר בחלק 1">
    ${n ? `<label class="lab" for="rnNote">מה שינינו (לא חובה)</label><textarea id="rnNote" rows="3" maxlength="400">${esc(v.note || '')}</textarea>` : ''}
    <div class="acts"><button class="btn" id="renameSave">שמירת השם</button><button class="btn ghost" data-close>ביטול</button></div>`);
  setTimeout(() => { const i = $('#rnName'); i?.focus(); i?.select(); }, 50);
  $('#rnName').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); renameSave(); } };
}
async function renameSave() {
  const name = $('#rnName').value.trim().slice(0, 60);
  if (!renaming) { board.draftName = name; save(); closeSheet(); renderHome(); return toast(name ? 'השם נשמר' : 'השם נמחק'); }
  const b = $('#renameSave'); b.disabled = true; b.textContent = 'שומר…';
  try {
    const r = await fetch('/api/board?op=rename', { method: 'POST', headers: { 'content-type': 'application/json', 'x-team': team }, body: JSON.stringify({ n: renaming, name, note: $('#rnNote').value }) });
    if (!r.ok) throw 0;
    const m = await r.json(); versions = versions.map(v => (v.n === m.n ? { ...v, name: m.name, note: m.note } : v));
    closeSheet(); renderHome(); toast(`השם של v${m.n} נשמר`);
  } catch { b.disabled = false; b.textContent = 'שמירת השם'; toast('שינוי השם לא הצליח. נסו שוב.', 5000); }
}

// "＋ גרסה חדשה" (Jonatan, 2026-10-28: "need option to start editing a new version, not just the old"): a fresh board, from the
// official game or from any team version, with its own name. The board you had goes to undo and to the server's history.
function askNew(from) {
  const c = changes(), any = c.changed + c.new + c.moved + c.del;
  const opts = [`<option value="0">המשחק הרשמי (בלי שינויים)</option>`, ...(versions || []).map(v => `<option value="${v.n}">v${v.n} · ${esc(v.name)}</option>`)];
  sheet(`<h2>＋ גרסה חדשה</h2>
    <p>מתחילים לוח חדש. הגרסאות השמורות והמשחק הרשמי לא משתנים. כשתסיימו, "שמירה כגרסה חדשה" תשמור אותו כגרסה עם מספר חדש.</p>
    <label class="lab" for="nvName">שם לגרסה החדשה</label><input id="nvName" type="text" maxlength="60" placeholder="למשל: שאלות קצרות יותר בחלק 1">
    <label class="lab" for="nvFrom">להתחיל מ־</label><select id="nvFrom">${opts.join('')}</select>
    ${any ? `<p class="warnbox">בלוח של עכשיו יש שינויים שעוד לא נשמרו כגרסה (${changeLine(c)}). כדאי קודם "שמירה כגרסה חדשה". אם תמשיכו, הם יישמרו רק בהיסטוריה.</p>` : ''}
    <div class="acts"><button class="btn" id="newStart">להתחיל לערוך</button><button class="btn ghost" data-close>ביטול</button></div>`);
  $('#nvFrom').value = String(+from || 0);
  setTimeout(() => $('#nvName')?.focus(), 50);
}
async function newStart() {
  const name = $('#nvName').value.trim().slice(0, 60), n = +$('#nvFrom').value;
  let src = clone(BASE);
  if (n) { try { const r = await fetch(`/api/board?op=version&n=${n}`); if (!r.ok) throw 0; src = (await r.json()).board; } catch { return toast(`גרסה v${n} לא נמצאה`, 5000); } }
  snapshot(); board = syncBase(clone(src)); board.basedOn = n; board.draftName = name; save();
  view = 'cards'; setView(); closeSheet(); render(); scrollTo({ top: 0 });
  toast(n ? `לוח חדש מגרסה v${n}${name ? ': ' + name : ''}` : `לוח חדש מהמשחק הרשמי${name ? ': ' + name : ''}`, 4000);
}

// ---------- the start page: your board, the official game, the team versions ----------
let versions = null, versionsAt = 0;
const when = iso => new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const changeLine = c => [[c?.changed, 'שינוי אחד', 'שינויים'], [c?.new, 'מסך חדש אחד', 'מסכים חדשים'], [c?.moved, 'הזזה אחת', 'הזזות'], [c?.del, 'מחיקה אחת', 'מחיקות'], [c?.film, 'סרט אחד ישתנה', 'סרטים ישתנו']].filter(([n]) => n).map(([n, one, many]) => (n === 1 ? one : `${n} ${many}`)).join(' · ');
async function copyLink(rel) { const url = new URL(rel, location.href).href; try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); } catch { toast(url, 6000); } }
// how a version's rebuilt films stand (the film worker writes it): building, ready, waiting for Claude, or failed
const FILM_STATE = { building: 'נבנה עכשיו…', ready: 'מוכן ✓ (מתנגן בגרסה)', manual: 'מחכה ל־Claude', error: 'לא הצליח, Claude יבדוק' };
const filmTitle = f => { const st = BASE.parts.flatMap(p => p.steps).find(x => x.src === `films/${f}.mp4`); return st ? st.title : f; };
function filmStates(v) {
  const F = Object.entries(v.films || {}); if (!F.length) return '';
  return `<p class="fstate">🎬 ${F.map(([f, st]) => `${esc(filmTitle(f))}: <b>${FILM_STATE[st.state] || esc(st.state)}</b>${st.msg ? ` <small>(${esc(st.msg)})</small>` : ''}`).join(' · ')}</p>`;
}
function renderHome() {
  const c = changes(), any = c.changed + c.new + c.moved + c.del + c.film, h = $('#home');
  const verList = !versions ? '<li class="empty">טוען את הגרסאות…</li>' : !versions.length ? '<li class="empty">עוד אין גרסאות צוות. "שמירה כגרסה חדשה" יוצרת את הראשונה.</li>'
    : versions.map(v => { const ch = changeLine(v.changes), waits = v.changes?.wait !== undefined ? v.changes.wait + (v.changes.req || 0) : (v.changes?.moved || 0) + (v.changes?.del || 0) + (v.changes?.film || 0) + (v.changes?.req || 0);
      return `<li class="ver" id="ver${v.n}"><div class="num" aria-hidden="true"><bdi>v${v.n}</bdi></div>
        <div class="vb"><h3>${esc(v.name)}</h3><p class="meta">${when(v.at)} · ${v.basedOn ? `מבוססת על <bdi>v${v.basedOn}</bdi>` : 'מבוססת על המשחק הרשמי'}${ch ? ' · ' + ch : ''}</p>
        ${v.note ? `<p class="vnote">${esc(v.note)}</p>` : ''}${filmStates(v)}${waits ? '<p class="wait">חלק מהשינויים (מסומנים "כשהגרסה תהיה רשמית" בלוח) עוד לא מתנגנים בגרסה: Claude יבנה אותם כשהיא תהיה רשמית.</p>' : ''}</div>
        <div class="acts"><a class="btn" href="../?v=${v.n}" target="_blank" rel="noopener">▶ לשחק</a><button class="btn ghost" data-loadv="${v.n}">✎ עריכה מהגרסה</button>${team ? `<button class="btn ghost" data-renv="${v.n}">✎ שינוי שם</button>` : ''}<button class="btn ghost" data-copy="../?v=${v.n}">העתקת קישור</button><button class="btn ghost" data-dlv="${v.n}" title="קובץ אחד שמשחקים בו בלי אינטרנט">⬇ להוריד</button></div></li>`; }).join('');
  h.innerHTML = `<section class="hcard mine"><div><span class="tag">הלוח שלכם</span><h2 class="dname">${board.draftName ? esc(board.draftName) : board.basedOn ? `ממשיכים מגרסה <bdi>v${board.basedOn}</bdi>` : 'ממשיכים מהמשחק הרשמי'} <button class="lnk" data-renv="0">✎ ${board.draftName ? 'שינוי שם' : 'לתת שם'}</button></h2>
      ${board.draftName ? `<p class="from">${board.basedOn ? `ממשיכים מגרסה <bdi>v${board.basedOn}</bdi>` : 'ממשיכים מהמשחק הרשמי'}</p>` : ''}
      <p>${any ? `עוד לא נשמרו כגרסה: ${changeLine(c)}.` : 'אין שינויים שלא נשמרו כגרסה.'} ${board.savedAt ? 'נשמר לאחרונה ' + when(board.savedAt) + '.' : ''}</p></div>
      <div class="acts"><button class="btn" data-view="cards">✎ להמשיך לערוך</button><a class="btn ghost" href="../?draft=1" target="_blank" rel="noopener">▶ לשחק בטיוטה</a><button class="btn ghost" data-newv="0">＋ להתחיל גרסה חדשה</button>${team ? `<button class="btn ghost" id="homeSave" ${any ? '' : 'disabled'}>שמירה כגרסה חדשה</button>` : ''}</div></section>
    <section class="hcard official"><div><span class="tag">רשמי</span><h2>המשחק הרשמי</h2><p>מה שהתלמידים משחקים בקישור הקבוע. משתנה רק כשיונתן מחליט שגרסת צוות הופכת לרשמית.</p></div>
      <div class="acts"><a class="btn" href="../" target="_blank" rel="noopener">▶ לשחק</a><button class="btn ghost" data-newv="0">＋ גרסה חדשה מכאן</button><a class="btn ghost" href="${OFF_URL}" download="${gameName('')}" title="קובץ אחד שמשחקים בו בלי אינטרנט">⬇ להוריד את המשחק</a><button class="btn ghost" data-copy="../">העתקת קישור</button></div></section>
    <h2 class="listT">גרסאות הצוות ${versions?.length ? `<small>(${versions.length})</small>` : ''}</h2>
    <ol class="vlist">${verList}</ol>
    <p class="how">איך גרסה הופכת לרשמית? יונתן כותב ל־Claude "הפוך את גרסה v… לרשמית", ו־Claude מחיל, בודק ומעלה אותה.</p>`;
  if (Date.now() - versionsAt > 20000) { versionsAt = Date.now(); fetch('/api/board?op=versions', { cache: 'no-store' }).then(r => (r.ok ? r.json() : [])).catch(() => []).then(a => { versions = a; if (view === 'home') renderHome(); }); }
}
// the board as a file (the save sheet's "הורדת הלוח (קובץ)")
const fileName = t => `rjukan-${String(t).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').slice(0, 50)}-${new Date().toISOString().slice(0, 10)}.json`;
function saveJSON(obj, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }));
  a.download = fileName(name); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function download() { saveJSON(board, board.draftName || (board.basedOn ? 'טיוטה-מגרסה-v' + board.basedOn : 'טיוטה')); }
// "⬇ להוריד את המשחק" (Jonatan, 2026-10-29: "downloadable … the game itself", "one file, opens offline"): the game as ONE .html
// file that plays with no internet (tools/offline.mjs packs the code, pictures, lamp, films and fonts into ../offline/rjukan-offline.html).
// The official game downloads as it is; for the board you edit or a team version, the board goes into the file's slot first.
const OFF_URL = '../offline/rjukan-offline.html', SLOT = '<script id="rj-board" type="application/json">null</script>';
let offHtml = null;
const gameName = t => `השמש-של-ריוקן${t ? '-' + String(t).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').slice(0, 40) : ''}.html`;
async function downloadGame(b, meta, name, btn) {
  const was = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = 'מכין את הקובץ…'; }
  try {
    if (!offHtml) { const r = await fetch(OFF_URL); if (!r.ok) throw 0; offHtml = await r.text(); if (!offHtml.includes(SLOT)) { offHtml = null; throw 0; } }
    const data = JSON.stringify({ board: b, meta }).replace(/</g, '\\u003c');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([offHtml.replace(SLOT, () => SLOT.replace('>null<', '>' + data + '<'))], { type: 'text/html' }));
    a.download = gameName(name); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast('המשחק ירד: ' + a.download + '. פותחים אותו בלחיצה כפולה, גם בלי אינטרנט.', 7000);
  } catch { toast('ההורדה לא הצליחה. נסו שוב.', 5000); }
  if (btn) { btn.disabled = false; btn.textContent = was; }
}
async function downloadVersion(n, btn) {
  try { const r = await fetch(`/api/board?op=version&n=${n}`); if (!r.ok) throw 0; const v = await r.json(); await downloadGame(v.board, { n: v.n, name: v.name }, `v${n}-${v.name}`, btn); }
  catch { toast(`גרסה v${n} לא ירדה. נסו שוב.`, 5000); }
}

// ---------- the film editor (Jonatan, 2026-10-29: "missing the video editor when entering a video frame") ----------
// A film card shows the film itself, a timeline of its shots, and per shot: the words on screen, a "what to change" box,
// move / remove, and "＋ שוט חדש". The film is a Motion composition rendered to MP4, so these changes don't play in the
// draft: they are kept on the step as s.cut and Claude rebuilds the film when the version becomes official.
// films.json (shots, times, lines, stills) is made by tools/films-data.mjs from the films' Motion source.
let FILMS = {};
fetch('films.json').then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(f => { FILMS = f; if (openId && find(openId)?.s.type === 'film') render(); });
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const baseCut = s => (FILMS[s.src]?.shots || []).map(x => ({ id: x.id, lines: [...x.lines], note: '' }));
const cutOf = s => s.cut || baseCut(s);
const shotOf = (s, id) => FILMS[s.src]?.shots.find(x => x.id === id);
function ensureCut(s) { if (!s.cut) s.cut = baseCut(s); return s.cut; }
// the film changed? (its words, notes, order or shots differ from the film as it is)
const cutChanged = s => !!s.cut && JSON.stringify(s.cut) !== JSON.stringify(baseCut(s));
function filmEditor(s) {
  const F = FILMS[s.src];
  if (!F) return `<div class="fed"><h3>עורך הסרט</h3><video src="../${esc(s.src)}" controls preload="metadata" playsinline></video><p class="note">טוען את השוטים של הסרט…</p></div>`;
  const C = cutOf(s), seg = F.shots.map((x, i) => `<button class="seg" data-seek="${x.at}" data-film="${s.id}" style="flex:${x.dur}" aria-label="שוט ${i + 1}, ${mmss(x.at)}"><span>${i + 1}</span></button>`).join('');
  const list = C.map((c, i) => {
    const x = shotOf(s, c.id), n = x ? F.shots.indexOf(x) + 1 : 0;
    const head = c.isNew ? `<b>שוט חדש</b> <span class="mk new">יתווסף · כשהגרסה תהיה רשמית</span>` : `<b>שוט ${n}</b> · ${mmss(x.at)} · ${x.dur} שניות${c.del ? ' <span class="mk del">יימחק · כשהגרסה תהיה רשמית</span>' : ''}`;
    const lines = (c.lines || []).map((t, j) => `<input type="text" class="ln" data-cut="${s.id}" data-shot="${c.id}" data-i="${j}" value="${esc(t)}" aria-label="מילים על המסך, שורה ${j + 1}">`).join('');
    return `<li class="shot ${c.del ? 'del' : ''} ${c.isNew ? 'new' : ''}" data-shot="${c.id}">
      ${c.isNew || !x ? '<div class="sth ph" aria-hidden="true">＋</div>' : `<button class="sth" data-seek="${x.at}" data-film="${s.id}" aria-label="לנגן משוט ${n}"><img src="films/${x.still}" alt="" loading="lazy" width="160" height="90"><span>▶ ${mmss(x.at)}</span></button>`}
      <div class="sb"><p class="sh">${head}</p>
        ${c.isNew ? '' : `<span class="lab">המילים על המסך</span>${lines || '<p class="note">אין מילים בשוט הזה.</p>'}`}
        <label class="lab" for="sn-${c.id}">${c.isNew ? 'מה רואים בשוט החדש?' : 'מה לשנות בשוט הזה? (תמונה, תנועה, קצב, מילים)'}</label>
        <textarea id="sn-${c.id}" rows="2" data-cut="${s.id}" data-shot="${c.id}" data-k="note" placeholder="${c.isNew ? 'למשל: ת\'ור מצביע על השלט שנכבה, בתקריב' : 'לא חובה'}">${esc(c.note || '')}</textarea></div>
      <div class="side"><button class="ic" data-shotmv="-1" data-film="${s.id}" data-sid="${c.id}" aria-label="שוט מוקדם יותר" ${i ? '' : 'disabled'}>▲</button><button class="ic" data-shotmv="1" data-film="${s.id}" data-sid="${c.id}" aria-label="שוט מאוחר יותר" ${i < C.length - 1 ? '' : 'disabled'}>▼</button>
        <button class="ic ${c.del ? '' : 'warn'}" data-shotdel="${s.id}" data-sid="${c.id}" aria-label="${c.del ? 'להחזיר את השוט' : 'למחוק את השוט'}">${c.del ? '↺' : '✕'}</button></div>
      <button class="addshot" data-shotadd="${s.id}" data-after="${c.id}">＋ שוט חדש כאן</button></li>`;
  }).join('');
  return `<div class="fed" data-film="${s.id}"><h3>עורך הסרט</h3>
    <p class="note">צפו בסרט, לחצו על שוט כדי לקפוץ אליו, ושנו מילים או כתבו מה לשנות. מילים, מחיקת שוטים וסדר חדש: אחרי "שמירה כגרסה חדשה" הסרט נבנה מחדש לבד תוך כמה דקות ומתנגן בגרסה (המחשב של יונתן צריך להיות דלוק). הערות ושוטים חדשים: Claude בונה כשהגרסה תהיה רשמית. בטיוטה מתנגן הסרט הקיים.${s.cut ? ` <button class="lnk" data-cutreset="${s.id}">לבטל את כל השינויים בסרט</button>` : ''}</p>
    <div class="fv"><video id="vid-${s.id}" src="../${esc(s.src)}" controls preload="metadata" playsinline></video>
      <div class="tl" role="group" aria-label="השוטים של הסרט">${seg}<i class="head" aria-hidden="true"></i></div></div>
    <ol class="shots">${list}</ol></div>`;
}
// typing in the film editor: words on screen and notes (no re-render, so the cursor stays)
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!d?.cut) return;
  const f = find(d.cut); if (!f) return;
  if (!focusSnap) { snapshot(); focusSnap = true; }
  const c = ensureCut(f.s).find(x => x.id === d.shot); if (!c) return;
  if (d.k === 'note') c.note = t.value; else c.lines[+d.i] = t.value;
  if (!cutChanged(f.s)) delete f.s.cut;   // typed back to how the film is
  save(); markCard(f);
});
function markCard(f) {
  const el = document.querySelector(`.card[data-id="${CSS.escape(f.s.id)}"]`); if (!el) return;
  const M = marks(f.p)[f.s.id], m = el.querySelector('.mark');
  if (M) { if (m) { m.className = 'mark ' + M[0]; m.textContent = M[1]; } else el.querySelector('.id').insertAdjacentHTML('beforebegin', `<span class="mark ${M[0]}">${M[1]}</span>`); } else m?.remove();
  renderChecks(); renderEdition();
}
function filmClick(b) {
  const d = b.dataset;
  if (d.seek !== undefined) { const v = document.getElementById('vid-' + d.film); if (v) { v.currentTime = +d.seek + 0.05; v.play().catch(() => {}); } return true; }
  if (d.shotmv) { const f = find(d.film); change(() => { const C = ensureCut(f.s), i = C.findIndex(x => x.id === d.sid), j = i + +d.shotmv; [C[i], C[j]] = [C[j], C[i]]; if (!cutChanged(f.s)) delete f.s.cut; }); return true; }
  if (d.shotdel) { const f = find(d.shotdel); change(() => { const C = ensureCut(f.s), i = C.findIndex(x => x.id === d.sid); if (C[i].isNew) C.splice(i, 1); else C[i].del = !C[i].del; if (!cutChanged(f.s)) delete f.s.cut; }); return true; }
  if (d.shotadd) { const f = find(d.shotadd), id = 'new-' + Date.now().toString(36).slice(-5); change(() => { const C = ensureCut(f.s); C.splice(C.findIndex(x => x.id === d.after) + 1, 0, { id, isNew: true, lines: [], note: '' }); }); setTimeout(() => document.getElementById('sn-' + id)?.focus(), 60); return true; }
  if (d.cutreset) { const f = find(d.cutreset); change(() => { delete f.s.cut; }); return true; }
  return false;
}
// the playhead and the shot playing now follow the video
document.addEventListener('timeupdate', e => {
  const v = e.target; if (v.tagName !== 'VIDEO' || !v.id.startsWith('vid-')) return;
  const box = v.closest('.fed'), s = find(v.id.slice(4))?.s, F = s && FILMS[s.src]; if (!box || !F) return;
  box.querySelector('.tl .head').style.insetInlineStart = (100 * v.currentTime / (v.duration || F.len)) + '%';
  const now = [...F.shots].reverse().find(x => v.currentTime >= x.at - 0.01)?.id;
  box.querySelectorAll('.shot').forEach(li => li.classList.toggle('now', li.dataset.shot === now));
  box.querySelectorAll('.tl .seg').forEach((g, i) => g.classList.toggle('now', F.shots[i].id === now));
}, true);

// ---------- the edition bar (Jonatan, 2026-10-29: "I don't see the option to start a new edit, save my version, or play my changes") ----------
// On every view: which board you are editing, and the three things you do with it.
function renderEdition() {
  const c = changes(), any = c.changed + c.new + c.moved + c.del + c.film;
  const from = board.basedOn ? `מגרסה <bdi>v${board.basedOn}</bdi>` : 'מהמשחק הרשמי';
  $('#edition').innerHTML = `<span class="en"><span class="k">עורכים עכשיו:</span> <b>${board.draftName ? esc(board.draftName) : 'לוח בלי שם'}</b> <span class="k">(${from}${any ? ` · ${changeLine(c)} שלא נשמרו` : ''})</span>
      <button class="lnk" data-renv="0">✎ שם</button></span>
    <button class="btn ghost sm" data-newv="0">＋ גרסה חדשה</button>
    <button class="btn ghost sm" id="playAll">▶ לשחק בכל המשחק עם השינויים</button>
    <button class="btn ghost sm" id="dlGame" title="קובץ אחד שמשחקים בו בלי אינטרנט, עם השינויים שלכם">⬇ להוריד את המשחק</button>`;
  setTopH();
}
// the header's height, so the film editor's video can stay pinned just under it
const setTopH = () => document.documentElement.style.setProperty('--toph', document.querySelector('.top').offsetHeight + 'px');
addEventListener('resize', setTopH);

// ---------- the team's comment channel (Jonatan, 2026-11-03: notes go in ONE place, inside the editor, not through him) ----------
// 💬 on every card and "הערה כללית" for the whole game; each comment has a thread where Claude answers, a status
// (open / done in a preview, with its link / waiting for Jonatan) and a line saying who does it (you here, or Claude).
// Comments live on the server (netlify/functions/board.mjs, team only). Claude's replies and every status change come from
// the scheduled Claude check (tools/comments.mjs), so the team never sets a status by hand.
const NKEY = 'rjukan-name';
let comments = [], commentsAt = 0, thread = undefined, cfilt = { st: 'all', doer: 'all', scope: 'all' };
const CST = { open: 'פתוח', done: 'בוצע בגרסת תצוגה', wait: 'ממתין ליונתן' };
const CDOER = { self: 'אתם, כאן בעורך', claude: 'Claude (אתם לא צריכים לעשות כלום)', both: 'חלק אתם, חלק Claude' };
const cFor = on => comments.filter(c => (c.on || null) === (on || null));
const cOpen = () => comments.filter(c => c.status !== 'done').length;
const when2 = iso => new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
// a preview link is a team version of this game, or a Netlify preview of this site; anything else is not shown
const previewHref = p => (p?.v ? `../?v=${+p.v}` : /^https:\/\/[\w-]+--spontaneous-daifuku-fac1fc\.netlify\.app\/Rjukan\/[\w?=&.-]*$/.test(p?.url || '') ? p.url : '');
async function loadComments(force) {
  if (!team || (!force && Date.now() - commentsAt < 15000)) return;
  commentsAt = Date.now();
  try { const r = await fetch('/api/board?op=comments', { headers: { 'x-team': team }, cache: 'no-store' }); if (r.ok) { comments = await r.json(); afterComments(); } } catch {}
}
function afterComments() {
  const n = cOpen(); $('#nCmt').textContent = n || ''; $('#nCmt').hidden = !n;
  document.querySelectorAll('[data-cmt]').forEach(b => { if (!b.dataset.cmt) return; const k = cFor(b.dataset.cmt).length; b.classList.toggle('has', !!k); b.querySelector('i').textContent = k || '+'; });
  if (view === 'comments') renderComments();
  if (thread !== undefined && !$('#sheet').hidden && !document.activeElement?.closest('#sheet textarea, #sheet input')) openThread(thread, true);
}
const bubble = id => { const k = cFor(id).length; return `<button class="cmt ${k ? 'has' : ''}" data-cmt="${id}" aria-label="הערות על המסך הזה">💬 <i>${k || '+'}</i></button>`; };
function oneComment(c) {
  const href = c.status === 'done' ? previewHref(c.preview) : '', claudeSaid = (c.replies || []).some(r => r.claude);
  return `<article class="cm" id="cm-${c.id}">
    <div class="cwho"><span class="av">${esc((c.by || '?')[0])}</span><b>${esc(c.by)}</b> · ${when2(c.at)}</div>
    <p class="ctext">${esc(c.text)}</p>
    ${c.doer ? `<p class="doer ${c.doer}"><b>מי עושה:</b> ${CDOER[c.doer] || ''}${c.how ? '. ' + esc(c.how) : ''}</p>` : ''}
    <div class="stline"><span class="cst ${c.status}">${CST[c.status] || 'פתוח'}</span>${href ? `<a class="lnk" href="${href}" target="_blank" rel="noopener">▶ לשחק בגרסת התצוגה${c.preview?.v ? ' v' + +c.preview.v : ''}</a>` : ''}</div>
    ${(c.replies || []).length ? `<div class="replies">${c.replies.map(r => `<div class="reply"><div class="cwho"><span class="av ${r.claude ? 'cl' : ''}">${r.claude ? 'C' : esc((r.by || '?')[0])}</span><b>${r.claude ? 'Claude' : esc(r.by)}</b> · ${when2(r.at)}</div><p>${esc(r.text)}</p></div>`).join('')}</div>` : ''}
    ${claudeSaid ? '' : '<p class="cwait">Claude עוד לא ענה. הוא עובר על הערות חדשות כמה פעמים ביום, ועונה כאן.</p>'}
    <div class="rbox"><label class="sr" for="cr-${c.id}">תשובה</label><input type="text" id="cr-${c.id}" maxlength="2000" placeholder="תשובה…"><button class="btn ghost sm" data-creply="${c.id}">שליחה</button></div>
  </article>`;
}
function openThread(on, keep) {
  thread = on || null;
  const f = on ? find(on) : null, s = f?.s, cs = cFor(on), name = store.get(NKEY) || '';
  const head = s ? `<h2>💬 הערות על המסך</h2><p class="lead">${esc(TY[kindOf(s)].he)} · ${plain(summary(s)).slice(0, 80)}</p>` : `<h2>💬 הערות כלליות על המשחק</h2><p class="lead">רעיונות שלא שייכים למסך אחד: שמות, ניסוח, סדר, רעיונות חדשים.</p>`;
  const html = `${head}
    ${team ? `${cs.map(oneComment).join('') || '<p class="empty">עוד אין הערות כאן.</p>'}
      <div class="newc"><b>הערה חדשה${s ? ' על המסך הזה' : ' כללית'}</b>
        ${name ? '' : '<label class="lab" for="cName">השם שלך</label><input type="text" id="cName" maxlength="40" placeholder="למשל: ניצן">'}
        <label class="sr" for="cText">ההערה</label><textarea id="cText" rows="3" maxlength="2000" placeholder="מה לשנות, להוסיף או לבדוק? אפשר גם רעיון חופשי."></textarea>
        <div class="acts"><button class="btn" id="cmtSend">שליחה</button><button class="btn ghost" data-close>סגירה</button></div>
        <p class="cwait">Claude יענה כאן, יגיד אם אפשר לעשות את זה לבד בעורך, ואם לא, יבנה את השינוי בגרסת תצוגה. המשחק הרשמי לא משתנה.</p></div>`
    : '<p class="warnbox">הקישור הזה בלי קוד צוות, ולכן אי אפשר לראות או לכתוב הערות. בקשו מיונתן את קישור הצוות.</p><div class="acts"><button class="btn ghost" data-close>סגירה</button></div>'}`;
  if (keep) { const s2 = $('#sheet'), y = s2.scrollTop; s2.innerHTML = `<div class="grab" aria-hidden="true"></div>${html}`; s2.scrollTop = y; } else sheet(html);
}
async function postComment() {
  const t = $('#cText').value.trim(); if (!t) return toast('כתבו קודם מה לשנות');
  if ($('#cName')) { const n = $('#cName').value.trim(); if (!n) return toast('כתבו את השם שלכם, כדי ש־Claude ידע למי לענות'); store.set(NKEY, n); }
  const b = $('#cmtSend'); b.disabled = true; b.textContent = 'שולח…';
  try {
    const r = await fetch('/api/board?op=comment', { method: 'POST', headers: { 'content-type': 'application/json', 'x-team': team }, body: JSON.stringify({ on: thread, part: thread ? find(thread)?.p.n : 0, by: store.get(NKEY), text: t }) });
    if (!r.ok) throw 0;
    comments.push(await r.json()); afterComments(); openThread(thread, true); toast('✓ ההערה נשלחה. Claude יענה כאן');
  } catch { b.disabled = false; b.textContent = 'שליחה'; toast('ההערה לא נשלחה. נסו שוב.', 5000); }
}
async function postReply(id) {
  const inp = document.getElementById('cr-' + id), t = inp?.value.trim(); if (!t) return;
  const by = store.get(NKEY) || 'הצוות';
  try {
    const r = await fetch('/api/board?op=reply', { method: 'POST', headers: { 'content-type': 'application/json', 'x-team': team }, body: JSON.stringify({ id, by, text: t }) });
    if (!r.ok) throw 0;
    const c = await r.json(); comments = comments.map(x => (x.id === id ? c : x)); inp.value = ''; afterComments(); openThread(thread, true);
  } catch { toast('התשובה לא נשלחה. נסו שוב.', 5000); }
}
// the inbox: every comment, with filters
function renderComments() {
  const el = $('#comments');
  if (!team) { el.innerHTML = '<p class="warnbox">הקישור הזה בלי קוד צוות, ולכן אי אפשר לראות הערות. בקשו מיונתן את קישור הצוות.</p>'; return; }
  const list = comments.filter(c => (cfilt.st === 'all' || c.status === cfilt.st)
    && (cfilt.doer === 'all' || (cfilt.doer === 'self' ? ['self', 'both'].includes(c.doer) : ['claude', 'both'].includes(c.doer)))
    && (cfilt.scope === 'all' || (cfilt.scope === 'general' ? !c.on : !!c.on))).slice().reverse();
  const chip = (g, k, label) => `<button class="chip" data-cf="${g}:${k}" aria-pressed="${cfilt[g] === k}">${label}</button>`;
  el.innerHTML = `<div class="chead"><h2>כל ההערות <small>(${comments.length})</small></h2><button class="btn" data-cmt="">💬 הערה כללית על המשחק</button></div>
    <div class="filters"><div class="fgroup"><span>סטטוס</span>${chip('st', 'all', 'הכול')}${chip('st', 'open', 'פתוח')}${chip('st', 'done', 'בוצע בתצוגה')}${chip('st', 'wait', 'ממתין ליונתן')}</div>
      <div class="fgroup"><span>מי עושה</span>${chip('doer', 'all', 'הכול')}${chip('doer', 'self', 'אתם, כאן בעורך')}${chip('doer', 'claude', 'Claude')}</div>
      <div class="fgroup"><span>איפה</span>${chip('scope', 'all', 'הכול')}${chip('scope', 'card', 'על מסך')}${chip('scope', 'general', 'כללי')}</div></div>
    <ul class="clist">${list.map(c => { const f = c.on ? find(c.on) : null; return `<li><button class="crow" data-cgo="${c.id}">
      <span class="where">${f ? esc(TY[kindOf(f.s)].he) : 'כללי'}<small>${f ? `חלק ${f.p.n} · ${c.on}` : 'כל המשחק'}</small></span>
      <span class="txt"><span class="t1">${esc(c.text)}</span><span class="meta">${esc(c.by)} · ${when2(c.at)} · ${(c.replies || []).some(r => r.claude) ? 'Claude ענה' : 'עוד בלי תשובה של Claude'}</span></span>
      <span class="end"><span class="cst ${c.status}">${CST[c.status] || 'פתוח'}</span>${c.doer ? `<span class="who-txt">מי עושה: ${CDOER[c.doer]}</span>` : ''}</span></button></li>`; }).join('') || '<li class="empty">אין הערות שמתאימות לסינון.</li>'}</ul>`;
}
function commentClick(b) {
  const d = b.dataset;
  if (d.cmt !== undefined) { openThread(d.cmt || null); return true; }
  if (b.id === 'cmtSend') { postComment(); return true; }
  if (d.creply) { postReply(d.creply); return true; }
  if (d.cf) { const [g, k] = d.cf.split(':'); cfilt[g] = k; renderComments(); return true; }
  if (d.cgo) { const c = comments.find(x => x.id === d.cgo); if (c) { openThread(c.on); setTimeout(() => document.getElementById('cm-' + c.id)?.scrollIntoView({ block: 'center' }), 60); } return true; }
  return false;
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id?.startsWith('cr-')) postReply(e.target.id.slice(3)); });
loadComments(true); setInterval(() => loadComments(), 60000);
addEventListener('focus', () => loadComments());

// ---------- sheet + toast ----------
function sheet(html) {
  const s = $('#sheet'); s.innerHTML = `<div class="grab" aria-hidden="true"></div>${html}`; s.hidden = false; $('#scrim').hidden = false;
  if (!RM) gsap.fromTo(s, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .3, ease: 'power3.out' });
  s.querySelector('button, textarea, input')?.focus({ preventScroll: true });
}
function closeSheet() { $('#sheet').hidden = true; $('#scrim').hidden = true; render(); }
$('#scrim').onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
let toastT = 0;
function toast(t, ms = 3500) { const e = $('#toast'); e.textContent = t; e.hidden = false; if (!RM) gsap.fromTo(e, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .25 }); clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, ms); }

render();
window.SB = { get board() { return board; }, checks, marks, changes };   // for QA
