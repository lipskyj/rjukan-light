// Step 1 (new round, 2026-11-30): the event bus. Systems never call each other for news: they publish here and others listen
// (the cat, the villagers, later the dialogue engine and the teacher log). Pattern copied from the playground kit v2 (src/bus.js):
// publish only when a value changes (flags), the first value of a key is recorded silently, every event carries cause and evidence
// from src/data/events.json. The bus never saves an idea: only the deed logic and gain() in day.js do. A developer log keeps the last
// events (the review kit's panel and the checks read it); the child never sees a code.
import { event as evDef, CAUSES } from './lightdata.js';

export function createBus({ keep = 400 } = {}) {
  const subs = new Map(), log = [], warned = new Set();
  let t0 = typeof performance !== 'undefined' ? performance.now() : 0, muted = 0, seq = 0;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
  const bus = {
    log,
    // listen to one code, or '*' for all; returns a function that stops listening
    on(code, fn) { if (!subs.has(code)) subs.set(code, new Set()); subs.get(code).add(fn); return () => subs.get(code).delete(fn); },
    // listen by tag: fn(e) for every event whose subject or target object carries the tag (a villager listens to what concerns it)
    onTag(tag, fn) { return bus.on('*', e => { if ((e.tags || []).includes(tag) || (e.targetTags || []).includes(tag)) fn(e); }); },
    emit(code, payload = {}) {
      if (muted) return null;
      const def = evDef(code);
      if (!def && !warned.has(code)) { warned.add(code); console.warn(`[bus] ${code} is not in src/data/events.json`); }
      const cause = payload.cause || 'world';
      if (!CAUSES.includes(cause) && !warned.has('cause:' + cause)) { warned.add('cause:' + cause); console.warn(`[bus] cause '${cause}' is not in src/data/events.json causes`); }
      const e = { n: ++seq, code, t: +(now() / 1000).toFixed(2), ...payload, cause, evidence: def ? def.evidence : [] };
      log.push(e); if (log.length > keep) log.splice(0, log.length - keep);
      for (const fn of subs.get(code) || []) try { fn(e); } catch (er) { console.error('[bus] listener for', code, er); }
      for (const fn of subs.get('*') || []) try { fn(e); } catch (er) { console.error('[bus] listener', er); }
      return e;
    },
    // a probe (the checks' landAt, a what-if) changes and restores things: nothing it does is news
    quiet(fn) { muted++; try { return fn(); } finally { muted--; } },
    get muted() { return muted > 0; },
  };
  return bus;
}

// publish only on change. The first value of a key is recorded silently, so loading a world never floods listeners.
export function createFlags(bus) {
  const state = new Map();
  return {
    get: key => state.get(key),
    // any value; emits code with from / to when it changes (payload may be a function of (from, to))
    change(key, value, code, payload = {}) {
      if (bus.muted) return null;
      if (!state.has(key)) { state.set(key, value); return null; }
      const from = state.get(key); if (from === value) return null;
      state.set(key, value);
      const p = typeof payload === 'function' ? payload(from, value) : payload;
      return code ? bus.emit(code, { from, to: value, ...p }) : null;
    },
    // a boolean with an on-code and an off-code
    set(key, value, onCode, offCode, payload = {}) {
      if (bus.muted) return null;
      if (!state.has(key)) { state.set(key, value); return null; }
      if (state.get(key) === value) return null;
      state.set(key, value);
      const code = value ? onCode : offCode; if (!code) return null;
      return bus.emit(code, typeof payload === 'function' ? payload(value) : payload);
    },
    forget(key) { state.delete(key); },
    reset() { state.clear(); },
  };
}
