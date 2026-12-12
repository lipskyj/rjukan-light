// Round 3: the dialogue system in the game. One engine for every person (src/dlg/engine.js), the tabs validated at start, and the
// listeners on the bus: beliefs and deeds become the prediction record per idea (the method guide's main learning measure), every
// line goes to the teacher log with its why. Systems never call each other: the scenes publish, this listens.
// The hidden debug panel (src/dlg/panel.js) opens with ?dlg=1 or Ctrl+Alt+D.
import { makeEngine, validate, holds } from './engine.js';
import { U } from '../content.js';
import { TABS } from './data.js';
import EVENTS from '../data/events.json';

export function makeDialogue({ bus, log, S, hasKey = () => true, day = 1 }) {
  const errors = validate(TABS, { hasKey, busCodes: new Set(EVENTS.events.map(e => e.id)) });
  if (errors.length) console.error('[dlg] the dialogue tabs have errors:\n' + errors.join('\n'));
  const eng = makeEngine(TABS, { day });
  const history = [], last = new Map(), subs = new Set();
  const P = () => (S().pred ||= {});

  const api = {
    TABS, eng, errors, history, holds,
    text: k => { try { return U('open.day.' + k); } catch (e) { return k; } },
    char: id => eng.chars.get(id),
    lastLine: who => last.get(who) || null,
    // choose: the act, then the line; remembers the line for the cooldown, logs it, publishes EVT_LINE
    decide(who, facts) {
      const d = eng.decide(who, { lastLine: last.get(who) || null, ...facts });
      d.t = +(performance.now() / 1000).toFixed(1);
      history.push(d); if (history.length > 40) history.shift();
      if (d.line && d.act !== 'Stay-silent') {
        last.set(who, d.line.id);
        bus?.emit('EVT_LINE', { cause: 'world', who, act: d.act, line: d.line.id, why: d.line.why });
        log?.('dlg_line', { who, ev: d.ev, act: d.act, line: d.line.id });
        if (d.line.help) bus?.emit('EVT_HELP', { cause: 'shown', who, help: d.line.help, line: d.line.id });
      }
      for (const fn of subs) try { fn(d); } catch (e) { console.error(e); }
      return d;
    },
    // a what-if for the debug panel: the same decision with changed facts, nothing remembered or published
    whatIf: (who, facts) => eng.decide(who, facts),
    onDecide: fn => { subs.add(fn); return () => subs.delete(fn); },
    predictions: () => P(),
  };

  // the bus: a stated belief waits for its result; the deed compares them (per idea)
  const open = new Map();
  bus?.on('EVT_BELIEF_STATED', e => { open.set(e.thing, e); });
  bus?.on('EVT_DEED', e => {
    const b = open.get(e.thing); open.delete(e.thing);
    const said = e.said ?? b?.value ?? null, hit = said == null ? null : said === e.saw;
    const p = (P()[e.idea] ||= { n: 0, hit: 0, rows: [] });
    if (said != null) { p.n++; if (hit) p.hit++; }
    p.rows.push({ thing: e.thing, said, saw: e.saw, hit, help: e.help || 'alone' });
    log?.('hub_predict', { idea: e.idea, thing: e.thing, said, saw: e.saw, hit, help: e.help });
  });

  if (typeof location !== 'undefined') {
    const want = /[?&]dlg=1/.test(location.search);
    const openPanel = () => import('./panel.js').then(m => m.openPanel(api));
    if (want) openPanel();
    addEventListener('keydown', e => { if (e.code === 'KeyD' && e.ctrlKey && e.altKey) { e.preventDefault(); openPanel(); } });
  }
  return api;
}
