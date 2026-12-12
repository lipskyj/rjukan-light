// Square hub round 2: the talk engine (docs/hub-round2_2026-12-01.md, section 2). A person says a line, Ingrid picks one of 2-3
// sentences, the person answers that very sentence; 2-3 turns. A "why" node is retried until right: each wrong sentence gets the
// person's own answer and is struck out; two misses in a row bring the "what did we see?" node first; two first-try hits in a row
// (the level, as in v3 core.js) bring the harder one after it. The talks are data (src/data/hub-talks.json); the texts are content keys.
// The view draws a turn: the café's talk strip inside, the square's card outside (src/hub/cafe.js).
import TALKS from '../data/hub-talks.json';
import { RM } from '../ui.js';

const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const join = (a, b) => [a, b].filter(Boolean).join(' ');

// round 3: a bet or a guess reply is a stated belief: it goes on the bus (EVT_BELIEF_STATED), the journal and the dialogue listen.
const BELIEF = { meet: { thing: 'candle', idea: 'returns' }, predict: { thing: 'candleNumber', idea: 'returns' }, cat: { thing: 'cat', idea: 'returns' } };
export function makeTalk({ h, view, lv, log, bus }) {
  // a plain talk: turns until a reply ends it; done({ end, picks, react }) with every pick by node, and the last answer (the caller shows it)
  function play(id, { lead = '', vars = {}, picks = {}, done = () => {} } = {}) {
    const n = TALKS[id]; if (!n) throw new Error('no talk ' + id);
    if (n.type === 'why') return why(id, { lead, vars, done: first => done({ end: 'why', first, picks, react: '' }) });
    view.show({ id, who: n.who, mood: n.mood, html: join(lead, h(n.say, vars)), lead, line: h(n.say, vars), col: true,
      replies: n.replies.map((r, i) => ({ i, html: h(r.say, vars), kind: r.kind, value: r.value })),
      pick: i => {
        const r = n.replies[i]; picks[id] = r.value; log?.('hub_talk', { id, kind: r.kind, value: r.value });
        if ((r.kind === 'bet' || r.kind === 'guess') && BELIEF[id]) bus?.emit('EVT_BELIEF_STATED', { cause: 'player', who: 'ingrid', ...BELIEF[id], value: r.value, kind: r.kind });
        const react = r.react ? h(r.react, vars) : '';
        if (r.next) play(r.next, { lead: react, vars, picks, done }); else done({ end: r.end, picks, react, value: r.value });
      } });
  }
  // a "why": done(first) once right (first = right at the first try, the level's mark)
  function why(id, { lead = '', vars = {}, done = () => {}, sub = false } = {}) {
    const n = TALKS[id]; let miss = 0, inRow = 0, supUsed = false;
    const tag = n.tag ? `<span class="h-tag">${h(n.tag === 'chal' ? 'hub.chalTag' : 'hub.supTag')}</span>` : '';
    const run = lead2 => view.show({ id, who: n.who, mood: n.mood, kind: 'why', html: join(lead2, tag + h(n.say, vars)), col: true,
      replies: mix(n.replies.map((r, i) => ({ i, html: h(r.say, vars), kind: 'why', ok: !!r.right }))),
      pick: (i, btn) => {
        const r = n.replies[i];
        if (r.right) { view.good(btn); view.feedback(h(r.react, vars), 'ok'); view.lock(); log?.('hub_why', { id, first: miss === 0 }); setTimeout(() => after(miss === 0), RM ? 400 : 1600); return; }
        miss++; inRow++; view.strike(btn); view.feedback(`${h(r.react, vars)} <b>${h('hub.tryAgain')}</b>`, 'no');
        if (inRow >= 2 && n.support && !supUsed) { supUsed = true; inRow = 0; view.lock(); setTimeout(() => why(n.support, { vars, sub: true, done: () => run('') }), RM ? 300 : 1800); }
      } });
    const after = first => {
      if (sub) { done(first); return; }
      lv.push(first);
      if (n.challenge && lv.strong() && !lv.used(n.challenge)) { lv.use(n.challenge); why(n.challenge, { vars, sub: true, done: f2 => { log?.('hub_chal', { id: n.challenge, first: f2 }); done(first); } }); }
      else done(first);
    };
    if (!sub && n.support && lv.weak()) why(n.support, { lead, vars, sub: true, done: () => run('') }); else run(lead);
  }
  return { play, why, TALKS };
}
