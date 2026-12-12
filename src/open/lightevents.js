// Step 1 (new round, 2026-11-30): the light watcher. It turns what the light rule answers into events on the bus, only when
// something changes, each with its cause (player, shown, clock, world) and its evidence (src/data/events.json). Listeners (the cat,
// the villagers of the living-square slice, later the dialogue engine and the teacher log) hear these; they never call the systems.
// It saves nothing: no event is a deed; gain() in day.js stays the only door to an idea. It changes nothing on screen.
// Hooks: W.onSun (world.js setSun), W.onMirror (world.js updateMirror), tools.onUpdate (her small mirror and torch), and direct
// calls from the systems that own a happening (the cart in finds.js, the careless beam in more.js, the cat in town.js, a new day).
import { createBus, createFlags } from './bus.js';
import { objOf } from './lightdata.js';
import { sunlit, NUM } from './light-core.js';

export function makeLightEvents({ W, light, places, order }) {
  const bus = createBus(), flags = createFlags(bus);
  let cause = null;                                    // set around a change by its owner (withCause); null = the default per event
  const withCause = (c, fn) => { const k = cause; cause = c; try { return fn(); } finally { cause = k; } };
  const tagsOf = gid => objOf(gid)?.tags || [];
  const O = gid => objOf(gid)?.id || null;
  const mirrorGid = i => 'mirror:' + i;
  const emit = (code, p) => bus.emit(code, p);

  // ---- the sun: news every 5 minutes of game time (a clock sweep is many frames, one piece of news per 5 minutes), and the
  // big mirrors coming into and out of the sun
  W.onSun = W.onSun || [];
  let sunKey = null;
  W.onSun.push((doy, hour) => {
    const c = cause || 'clock', key = doy + '/' + Math.round(hour * 12);
    if (key === sunKey || bus.muted) return; sunKey = key;      // a frame of a clock sweep inside the same 5 minutes: no work, no news
    flags.change('sun', key, 'EVT_SUN_MOVED', { subject: 'OBJ_SUN', tags: tagsOf('sun'), doy, hour: +hour.toFixed(3), cause: c });
    const s = W.sunV;
    (W.mirrors || []).forEach((M, i) => {
      const lit = s.y > 0 && sunlit(M.pos, s, NUM.longThrow.litStep), g = mirrorGid(i);
      flags.set('mirrorLit:' + i, lit, 'EVT_MIRROR_LIT', 'EVT_MIRROR_SHADED', { subject: O(g), tags: tagsOf(g), hour: +hour.toFixed(3), cause: c });
    });
  });

  // ---- the big mirrors: where the light lands (which target, or the open ground), and targets lit by them
  const landOn = hit => {
    if (!hit) return null;
    for (const id of order) { const P = places[id]; if (Math.hypot(hit.x - P.x, hit.z - P.z) < P.r) return 'place:' + id; }
    return 'terrain';
  };
  W.onMirror = W.onMirror || [];
  W.onMirror.push((M, hit) => {
    const i = W.mirrors.indexOf(M); if (i < 0) return;
    const g = mirrorGid(i), src = O(g), c = cause || 'world', to = M.on ? landOn(hit) : null;
    const e = flags.change('land:' + i, to, 'EVT_SPOT_MOVED', (from, now) => ({ subject: src, tags: tagsOf(g), fromObj: O(from), toObj: O(now), targetTags: tagsOf(now), at: hit ? { x: +hit.x.toFixed(2), z: +hit.z.toFixed(2) } : null, cause: c }));
    if (e) light.causeOf[src] = c;
    // every target place: lit by any big mirror now?
    for (const id of order) {
      const pg = 'place:' + id; if (!tagsOf(pg).includes('ETQ_TARGET')) continue;
      const P = places[id], by = W.mirrors.findIndex(N => N.on && N.hit && Math.hypot(N.hit.x - P.x, N.hit.z - P.z) < P.r);
      flags.set('tgt:' + pg + ':big', by >= 0, 'EVT_LIGHT_ON_TARGET', 'EVT_LIGHT_OFF_TARGET', { subject: by >= 0 ? O(mirrorGid(by)) : src, target: O(pg), targetTags: tagsOf(pg), cause: c });
    }
  });

  // ---- her tools: what her small mirror's spot lands on, which targets her light is on, and a light held long enough
  const TOOL = { mirror: 'tool:mirror', torch: 'tool:torch' };
  const thingOf = hit => !hit ? null : hit.what === 'person' ? 'person:' + hit.id : hit.what === 'house' ? (hit.id?.oid || 'buildings') : hit.what === 'terrain' ? 'terrain' : null;
  let litKeys = new Set();
  function onTools(tools) {
    const held = tools.held, st = tools.state, now = held ? (st.litNow || {}) : {};
    const hand = held === 'mirror' ? thingOf(st.hit) : null;
    const e = flags.change('land:hand', hand, 'EVT_SPOT_MOVED', (from, to) => ({ subject: 'OBJ_HAND_MIRROR', tags: tagsOf(TOOL.mirror), fromObj: O(from), toObj: O(to), targetTags: tagsOf(to), cause: 'player' }));
    if (e) light.causeOf.OBJ_HAND_MIRROR = 'player';
    if (held === 'torch' && st.hit) light.causeOf.OBJ_TORCH = 'player';
    const keys = new Set(Object.keys(now));
    for (const k of new Set([...keys, ...litKeys])) {
      const kind = now[k] || null, gid = TOOL[kind] || TOOL.mirror;
      flags.set('tgt:' + k + ':tool', !!kind, 'EVT_LIGHT_ON_TARGET', 'EVT_LIGHT_OFF_TARGET', { subject: kind ? O(gid) : null, target: O(k), targetGame: k, targetTags: tagsOf(k), cause: 'player' });
    }
    litKeys = keys;
  }
  const held = (id, kind) => emit('EVT_LIGHT_HELD', { subject: O(TOOL[kind] || TOOL.mirror), target: O(id), targetGame: id, targetTags: tagsOf(id), cause: 'player' });

  // ---- happenings owned by other systems (they call these; the payload names things by OBJ id)
  const api = {
    bus, flags, withCause, onTools, held,
    // the cart in a big mirror's patch (finds.js): blocked while inside, clear when it leaves
    cart(inPatch, mirrorIndex) { flags.set('cart:inPatch', !!inPatch, 'EVT_BEAM_BLOCKED', 'EVT_BEAM_CLEAR', { subject: 'OBJ_CART', tags: tagsOf('cart'), source: mirrorIndex >= 0 ? O(mirrorGid(mirrorIndex)) : null, cause: 'world' }); },
    // a careless beam landed on someone bothered by light (more.js): the operator on the cable, the neighbour's house
    dazzled(personId, c = 'player') { const g = 'person:' + personId; emit('EVT_DAZZLED', { subject: O(g), tags: tagsOf(g), source: 'OBJ_MIRROR_2', cause: c }); },
    // a creature changed state (town.js: the cat)
    creature(gid, state) { flags.change('creature:' + gid, state, 'EVT_CREATURE_STATE', { subject: O(gid), tags: tagsOf(gid), state, cause: 'world' }); },
    newDay(day) { emit('EVT_NEW_DAY', { day, cause: 'clock' }); },
  };
  return api;
}

// the developer log: ?devlog=1 shows the last events in a corner (codes for the team; a child never opens it)
export function devLog(bus) {
  let on = false; try { on = new URLSearchParams(location.search).get('devlog') === '1'; } catch {}
  if (!on || typeof document === 'undefined') return;
  const el = document.createElement('pre');
  el.id = 'rjDevLog';
  el.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99999;max-width:46vw;max-height:38vh;overflow:hidden;margin:0;padding:6px 8px;background:rgba(10,20,35,.82);color:#cfe7ff;font:11px/1.35 monospace;direction:ltr;text-align:left;border-radius:6px;pointer-events:none;white-space:pre-wrap';
  document.body.append(el);
  const line = e => `${e.t.toFixed(1).padStart(6)}  ${e.code.padEnd(20)} ${String(e.cause).padEnd(6)} ${e.subject || ''}${e.target ? ' > ' + e.target : ''}${e.toObj !== undefined ? ' > ' + (e.toObj || '-') : ''}${e.evidence.length ? '  [' + e.evidence.join(',') + ']' : ''}`;
  bus.on('*', () => { el.textContent = bus.log.slice(-14).map(line).join('\n'); });
}
