// The living square (2026-12-01): its data, checked at start in the style of validateData() (src/open/lightdata.js). Every broken
// reference is named with the file, the list and the row; the square refuses to start on one. Pure: no THREE, no DOM (node tests it).
import LIFE from '../data/life.json';
import TAGS from '../data/tags.json';
import OBJECTS from '../data/objects.json';
import EVENTS from '../data/events.json';

export { LIFE };
export const ACTS = ['warm', 'task', 'company', 'curious'];
export const EFFECTS = ['look', 'news', 'decide', 'shield'];
export const WHENS = ['lit', 'unlit', 'isMe', 'catChase'];

export function validateLife(L = LIFE, D = { tags: TAGS, objects: OBJECTS, events: EVENTS }) {
  const err = [], F = 'src/data/life.json';
  const tagIds = new Set(D.tags.tags.map(t => t.id)), games = new Set(D.objects.objects.map(o => o.game)), evIds = new Set(D.events.events.map(e => e.id));
  const row = (list, i, id) => `${F} ${list} row ${i + 1}${id ? ' (' + id + ')' : ''}`;
  const isXZ = v => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number' && isFinite(n));
  const isNum = v => typeof v === 'number' && isFinite(v);
  const C = L.clock || {};
  for (const k of ['from', 'to', 'step', 'gameMinutesPerSecond', 'walk', 'seed', 'randomness', 'stick']) if (!isNum(C[k])) err.push(`${F} clock.${k}: a number is required`);
  if (isNum(C.from) && isNum(C.to) && !(C.from < C.to)) err.push(`${F} clock: 'from' must come before 'to'`);
  if (!Array.isArray(C.speeds) || !C.speeds.length) err.push(`${F} clock.speeds: a list of speeds is required`);
  const inDay = t => isNum(t) && t >= C.from && t <= C.to;
  // FAC_: one need per action, all four actions present
  const facIds = new Set(), acts = new Set();
  (L.factors || []).forEach((f, i) => {
    if (!/^FAC_[A-Z_]+$/.test(f.id || '')) err.push(`${row('factors', i, f.id)}: the id must look like FAC_NAME`);
    else if (facIds.has(f.id)) err.push(`${row('factors', i, f.id)}: the id is used twice`);
    facIds.add(f.id);
    if (!ACTS.includes(f.act)) err.push(`${row('factors', i, f.id)}: act '${f.act}' is not one of ${ACTS.join(', ')}`);
    else if (acts.has(f.act)) err.push(`${row('factors', i, f.id)}: act '${f.act}' is served by two needs`);
    acts.add(f.act);
    if (!isXZ(f.start) || f.start[0] > f.start[1]) err.push(`${row('factors', i, f.id)}: start must be [low, high]`);
    if (typeof f.why !== 'string') err.push(`${row('factors', i, f.id)}: 'why' (the panel's words) is missing`);
  });
  for (const a of ACTS) if (!acts.has(a)) err.push(`${F} factors: no need serves the action '${a}'`);
  // RUT_: the villagers' routines
  const rutIds = new Set();
  const rut = (list, i, r) => {
    if (!/^RUT_[A-Z_]+$/.test(r.id || '')) err.push(`${row(list, i, r.id)}: the id must look like RUT_NAME`);
    else if (rutIds.has(r.id)) err.push(`${row(list, i, r.id)}: the id is used twice`);
    rutIds.add(r.id);
  };
  (L.routines || []).forEach((r, i) => {
    rut('routines', i, r);
    if (!games.has(r.who)) err.push(`${row('routines', i, r.id)}: '${r.who}' is not a game id in src/data/objects.json`);
    if (!['m', 'f', 'p'].includes(r.g)) err.push(`${row('routines', i, r.id)}: g must be m, f or p`);
    if (!isXZ(r.door)) err.push(`${row('routines', i, r.id)}: door must be [x, z]`);
    if (!Array.isArray(r.out) || !r.out.length) err.push(`${row('routines', i, r.id)}: 'out' (when they are on the square) is missing`);
    else r.out.forEach((w, k) => { if (!isXZ(w) || !inDay(w[0]) || !inDay(w[1]) || w[0] >= w[1]) err.push(`${row('routines', i, r.id)}: out window ${k + 1} must be [from, to] inside the morning`); });
    for (const fid of facIds) if (!isNum(r.traits?.[fid]) || r.traits[fid] < 0 || r.traits[fid] > 100) err.push(`${row('routines', i, r.id)}: trait ${fid} must be 0 to 100`);
    for (const k in r.traits || {}) if (!facIds.has(k)) err.push(`${row('routines', i, r.id)}: trait ${k} is not a need in factors`);
    if (!Array.isArray(r.tasks) || !r.tasks.length) err.push(`${row('routines', i, r.id)}: 'tasks' is missing`);
    else r.tasks.forEach((t, k) => { if (!isXZ(t.at) || !(t.from < t.to) || typeof t.doing !== 'string') err.push(`${row('routines', i, r.id)}: task ${k + 1} needs from < to, at [x, z] and 'doing'`); });
  });
  if ((L.routines || []).length !== new Set((L.routines || []).map(r => r.who)).size) err.push(`${F} routines: one villager has two routines`);
  // the big light's plan, the cat, Ingrid's visit
  const Lt = L.light || {};
  rut('light', 0, Lt);
  (Lt.mirrors || []).forEach((g, k) => { if (!games.has(g)) err.push(`${F} light.mirrors ${k + 1}: '${g}' is not a game id in src/data/objects.json`); });
  if (!(Lt.mirrors || []).length || (Lt.offsets || []).length !== Lt.mirrors.length) err.push(`${F} light: one offset per mirror is required`);
  if (!(Lt.aims || []).length || !Lt.aims.every(a => isXZ(a.at) && a.name)) err.push(`${F} light.aims: each aim needs a name and at [x, z]`);
  const cat = L.cat || {};
  rut('cat', 0, cat);
  if (!games.has(cat.who)) err.push(`${F} cat: '${cat.who}' is not a game id in src/data/objects.json`);
  for (const s of ['curl', 'prowl', 'bask', 'chase']) if (typeof cat.states?.[s] !== 'string') err.push(`${F} cat.states.${s}: the panel's words are missing`);
  if (Object.keys(cat.states || {}).length >= 5) err.push(`${F} cat.states: the cat must have fewer than 5 states`);
  const ing = L.ingrid || {};
  rut('ingrid', 0, ing);
  if (!isXZ(ing.from) || !inDay(ing.from[0]) || !inDay(ing.from[1])) err.push(`${F} ingrid.from: [earliest, latest] inside the morning`);
  // REA_: reactions by tag
  const reaIds = new Set();
  (L.reactions || []).forEach((r, i) => {
    if (!/^REA_[A-Z_]+$/.test(r.id || '')) err.push(`${row('reactions', i, r.id)}: the id must look like REA_NAME`);
    else if (reaIds.has(r.id)) err.push(`${row('reactions', i, r.id)}: the id is used twice`);
    reaIds.add(r.id);
    if (!tagIds.has(r.onTag)) err.push(`${row('reactions', i, r.id)}: onTag ${r.onTag} is not in src/data/tags.json`);
    if (!tagIds.has(r.who)) err.push(`${row('reactions', i, r.id)}: who ${r.who} is not in src/data/tags.json`);
    if (!evIds.has(r.event)) err.push(`${row('reactions', i, r.id)}: event ${r.event} is not in src/data/events.json`);
    if (!EFFECTS.includes(r.effect)) err.push(`${row('reactions', i, r.id)}: effect '${r.effect}' is not one of ${EFFECTS.join(', ')}`);
    if (!WHENS.includes(r.when)) err.push(`${row('reactions', i, r.id)}: when '${r.when}' is not one of ${WHENS.join(', ')}`);
    if (!r.line || !['m', 'f', 'p'].every(k => typeof r.line[k] === 'string')) err.push(`${row('reactions', i, r.id)}: line needs m, f and p`);
  });
  // perceptions: what someone notices by looking (light.patches()), not by an event
  (L.perceptions || []).forEach((r, i) => {
    if (!/^REA_[A-Z_]+$/.test(r.id || '') || reaIds.has(r.id)) err.push(`${row('perceptions', i, r.id)}: the id must look like REA_NAME and be used once`);
    reaIds.add(r.id);
    if (r.from !== 'patches' || r.when !== 'onEntry') err.push(`${row('perceptions', i, r.id)}: only from 'patches' when 'onEntry' is known`);
    if (!tagIds.has(r.who)) err.push(`${row('perceptions', i, r.id)}: who ${r.who} is not in src/data/tags.json`);
    if (!EFFECTS.includes(r.effect)) err.push(`${row('perceptions', i, r.id)}: effect '${r.effect}' is not one of ${EFFECTS.join(', ')}`);
    if (!r.line || !['m', 'f', 'p'].every(k => typeof r.line[k] === 'string')) err.push(`${row('perceptions', i, r.id)}: line needs m, f and p`);
  });
  return err;
}

// the tags of a game id (a villager listens with the tags its row carries)
const BY_GAME = new Map(OBJECTS.objects.map(o => [o.game, o]));
export const tagsOf = game => BY_GAME.get(game)?.tags || [];
export const objIdOf = game => BY_GAME.get(game)?.id || null;
