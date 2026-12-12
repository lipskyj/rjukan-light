// Round 3 (docs/hub-round3_2026-12-02.md): the dialogue engine from Dialogue rules v3 (Drive: dialogue-rules-v3_planilla_2026-11-30.md).
// Two layers, as in the lab: utility chooses the ACT, then the first matching row of the Lines tab chooses the WORDS.
//   1. hard filters (Filters tab) remove acts first: no weight can ever break a teaching rule (v2 section 2)
//   2. additive points (Factors tab): each row whose condition holds adds its points to one act, scaled by a trait (trait / 50, 50 neutral)
//   3. teaching characters (randomness 0) take the best act, ties by the order of their acts; town characters draw by softmax,
//      seeded per day so a bug can be replayed
//   4. the Lines tab by priority: the first row for that act and speaker whose condition holds; a row equal to the last line is
//      skipped (cooldown) unless it says again=yes; an act with no fitting row gives way to the next act (silence always fits)
// Every chosen line carries its "why". Pure: no DOM, no imports, so tools/dlg-test.mjs runs the Scenarios tab in Node.

const val = v => { v = v.trim(); return v === 'yes' ? true : v === 'no' ? false : v === 'none' ? null : /^-?\d+(\.\d+)?$/.test(v) ? +v : v; };
// a condition in words a designer can read: "ev=hint; step=measure|unplug; helpGiven>=1; !named". Empty or "-" = always.
export function parseCond(s) {
  if (s == null || String(s).trim() === '' || String(s).trim() === '-') return [];
  return String(s).split(';').map(x => x.trim()).filter(Boolean).map(c => {
    let m = c.match(/^(!)?([A-Za-z_][\w.]*)$/);
    if (m) return { k: m[2], op: m[1] ? 'no' : 'yes', src: c };
    m = c.match(/^([A-Za-z_][\w.]*)\s*(>=|<=|!=|=|>|<)\s*(.+)$/);
    if (!m) throw new Error(`bad condition "${c}"`);
    return { k: m[1], op: m[2], vals: m[3].split('|').map(val), src: c };
  });
}
const eq = (x, v) => v === true ? !!x : v === false ? !x : v === null ? x == null : x === v || (typeof x === 'number' && String(x) === String(v));
function holds1(cl, f) {
  const x = f[cl.k];
  switch (cl.op) {
    case 'yes': return !!x;
    case 'no': return !x;
    case '=': return cl.vals.some(v => eq(x, v));
    case '!=': return !cl.vals.some(v => eq(x, v));
    case '>=': return x != null && +x >= cl.vals[0];
    case '<=': return x != null && +x <= cl.vals[0];
    case '>': return x != null && +x > cl.vals[0];
    case '<': return x != null && +x < cl.vals[0];
  }
  return false;
}
export const holds = (cond, f) => cond.every(cl => holds1(cl, f));
export const condKeys = cond => cond.map(c => c.k);

// small seeded random (mulberry32), seeded per character and day
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = s => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
const list = s => Array.isArray(s) ? s : String(s ?? '').split('|').map(x => x.trim()).filter(Boolean);

export function makeEngine(D, { day = 1 } = {}) {
  const chars = new Map(D.characters.rows.map(c => [c.id, { ...c, acts: list(c.acts) }]));
  const who = (row, ch) => { const w = list(row.who || '*'); return w.includes('*') || w.includes(ch.id) || w.includes(ch.role); };
  const factors = D.factors.rows.map(r => ({ ...r, c: parseCond(r.cond) }));
  const filters = D.filters.rows.filter(r => r.cond != null).map(r => ({ ...r, c: parseCond(r.cond), removes: list(r.removes) }));
  const lines = D.lines.rows.map((r, i) => ({ ...r, i, c: parseCond(r.cond), keys: list(r.key) })).sort((a, b) => (a.prio ?? 50) - (b.prio ?? 50) || a.i - b.i);
  const rand = new Map();
  const R = id => { if (!rand.has(id)) rand.set(id, rng(hash(id) ^ (day * 2654435761))); return rand.get(id); };

  function decide(id, facts = {}) {
    const ch = chars.get(id); if (!ch) throw new Error('no character ' + id);
    const f = { ...facts, who: id, role: ch.role };
    const rows = ch.acts.map((act, i) => ({ act, i, pts: 0, parts: [], removed: null }));
    const byAct = new Map(rows.map(r => [r.act, r]));
    for (const fl of filters) if (who(fl, ch) && holds(fl.c, f)) for (const a of fl.removes) { const r = byAct.get(a); if (r && !r.removed) r.removed = fl.id; }
    for (const fa of factors) {
      if (!who(fa, ch) || !holds(fa.c, f)) continue;
      const r = byAct.get(fa.act); if (!r) continue;
      const k = fa.trait ? (ch[fa.trait] ?? 50) / 50 : 1, p = Math.round(fa.pts * k * 10) / 10;
      r.pts += p; r.parts.push({ id: fa.id, pts: p });
    }
    // rank the acts that survived the filters
    let live = rows.filter(r => !r.removed).sort((a, b) => b.pts - a.pts || a.i - b.i);
    if (ch.randomness > 0 && live.length > 1) {                 // town only: softmax with the character's randomness, seeded per day
      const T = Math.max(1, ch.randomness / 4), w = live.map(r => Math.exp((r.pts - live[0].pts) / T)), sum = w.reduce((a, b) => a + b, 0);
      let x = R(id)() * sum, k = 0; while (k < w.length - 1 && (x -= w[k]) > 0) k++;
      live = [live[k], ...live.filter((_, j) => j !== k)];
    }
    const skipped = [];
    for (const r of live) {
      if (r.pts <= 0 && r.act !== 'Stay-silent') continue;       // an act with no reason to play never plays
      for (const L of lines) {
        if (L.act !== r.act || !who(L, ch) || !holds(L.c, f)) continue;
        if (L.keys.length && L.id === facts.lastLine && L.again !== 'yes') { skipped.push({ id: L.id, why: 'cooldown' }); continue; }
        return { who: id, ev: f.ev, act: r.act, line: L, why: L.why, rows, skipped, facts: f };
      }
      skipped.push({ act: r.act, why: 'no line fits' });
    }
    return { who: id, ev: f.ev, act: 'Stay-silent', line: null, why: 'nothing fits: stay silent', rows, skipped, facts: f };
  }
  return { decide, chars, lines, factors, filters };
}

// the start-up check: every condition parses and reads known facts, every act is known, every key exists, every event is on the bus
export function validate(D, { hasKey = () => true, busCodes = null } = {}) {
  const errs = [], facts = new Set(D.facts.rows.map(r => r.id).concat(['who', 'role'])), acts = new Set(D.acts.rows.map(r => r.id));
  const chk = (tab, r, field = 'cond') => { try { for (const c of parseCond(r[field])) if (!facts.has(c.k)) errs.push(`${tab} ${r.id}: unknown fact "${c.k}"`); } catch (e) { errs.push(`${tab} ${r.id}: ${e.message}`); } };
  const ids = new Set();
  for (const [tab, T] of Object.entries(D)) for (const r of T.rows || []) { if (r.id && ['factors', 'lines', 'filters', 'scenarios', 'characters'].includes(tab)) { if (ids.has(tab + r.id)) errs.push(`${tab}: id ${r.id} twice`); ids.add(tab + r.id); } }
  for (const c of D.characters.rows) for (const a of list(c.acts)) if (!acts.has(a)) errs.push(`characters ${c.id}: unknown act ${a}`);
  for (const r of D.factors.rows) { chk('factors', r); if (!acts.has(r.act)) errs.push(`factors ${r.id}: unknown act ${r.act}`); if (typeof r.pts !== 'number') errs.push(`factors ${r.id}: points must be a number`); }
  for (const r of D.filters.rows) { if (r.cond != null) chk('filters', r); for (const a of list(r.removes)) if (!acts.has(a)) errs.push(`filters ${r.id}: unknown act ${a}`); }
  for (const r of D.lines.rows) {
    chk('lines', r); if (!acts.has(r.act)) errs.push(`lines ${r.id}: unknown act ${r.act}`);
    if (!r.why) errs.push(`lines ${r.id}: no why`);
    for (const k of list(r.key)) if (!hasKey(k)) errs.push(`lines ${r.id}: no text for key ${k}`);
    for (const k of list(r.replies)) if (!hasKey('hub.dlg.r.' + k)) errs.push(`lines ${r.id}: no text for reply ${k}`);
  }
  for (const s of D.scenarios.rows) { for (const k of Object.keys(s.facts || {})) if (!facts.has(k)) errs.push(`scenarios ${s.id}: unknown fact "${k}"`); if (s.act && !acts.has(s.act)) errs.push(`scenarios ${s.id}: unknown act ${s.act}`); }
  if (busCodes) for (const e of D.events.rows) if (!busCodes.has(e.id)) errs.push(`events ${e.id}: not in src/data/events.json`);
  return errs;
}

// the Scenarios tab as a test: each situation expects one act and one line
export function runScenarios(D, eng = makeEngine(D)) {
  return D.scenarios.rows.map(s => {
    const d = eng.decide(s.who, { ...s.facts });
    const line = d.line ? d.line.id : '-', ok = d.act === s.act && line === (s.line || '-');
    return { id: s.id, ok, want: `${s.act} / ${s.line || '-'}`, got: `${d.act} / ${line}`, words: s.words };
  });
}
