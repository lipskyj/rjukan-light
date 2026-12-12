// Step 1 (new round, 2026-11-30): the world's data, loaded once at start and checked. Four files in src/data/: light.json (the light
// rule's numbers), tags.json (ETQ_ rules), objects.json (OBJ_ rows with tags and the game's own id), events.json (EVT_ codes, their
// evidence, the allowed causes). validateData() names the file and the row of every broken reference; the game refuses to start on
// one (a clear error is better than a quiet wrong rule). checkGame() runs after the game has built its things: every row's game id
// must exist in the game. Pure: no THREE, no DOM, so node can test it (tools/test-step1.mjs).
import LIGHT from '../data/light.json';
import TAGS from '../data/tags.json';
import OBJECTS from '../data/objects.json';
import EVENTS from '../data/events.json';

export const DATA = { light: LIGHT, tags: TAGS, objects: OBJECTS, events: EVENTS };

export function validateData(D = DATA) {
  const err = [], tagIds = new Set(), objIds = new Set(), gameIds = new Set(), evIds = new Set();
  const row = (file, i, id) => `src/data/${file} row ${i + 1}${id ? ' (' + id + ')' : ''}`;
  (D.tags.tags || []).forEach((t, i) => {
    if (!/^ETQ_[A-Z_]+$/.test(t.id || '')) err.push(`${row('tags.json', i, t.id)}: the id must look like ETQ_NAME`);
    else if (tagIds.has(t.id)) err.push(`${row('tags.json', i, t.id)}: the id is used twice`);
    tagIds.add(t.id);
  });
  (D.objects.objects || []).forEach((o, i) => {
    if (!/^OBJ_[A-Z0-9_]+$/.test(o.id || '')) err.push(`${row('objects.json', i, o.id)}: the id must look like OBJ_NAME`);
    else if (objIds.has(o.id)) err.push(`${row('objects.json', i, o.id)}: the id is used twice`);
    objIds.add(o.id);
    if (!o.game) err.push(`${row('objects.json', i, o.id)}: 'game' (the game's own id) is missing`);
    else if (gameIds.has(o.game)) err.push(`${row('objects.json', i, o.id)}: game id '${o.game}' is given to two rows`);
    gameIds.add(o.game);
    if (!Array.isArray(o.tags)) err.push(`${row('objects.json', i, o.id)}: 'tags' must be a list`);
    else for (const t of o.tags) if (!tagIds.has(t)) err.push(`${row('objects.json', i, o.id)}: tag ${t} is not in src/data/tags.json`);
    if (o.reflectance != null && !(o.reflectance >= 0 && o.reflectance <= 1)) err.push(`${row('objects.json', i, o.id)}: reflectance must be between 0 and 1`);
    if (o.reflectance != null && !(o.tags || []).includes('ETQ_REFLECTIVE')) err.push(`${row('objects.json', i, o.id)}: has a reflectance but no ETQ_REFLECTIVE tag`);
  });
  const ideas = new Set(D.events.ideas || []);
  (D.events.events || []).forEach((e, i) => {
    if (!/^EVT_[A-Z_]+$/.test(e.id || '')) err.push(`${row('events.json', i, e.id)}: the id must look like EVT_NAME`);
    else if (evIds.has(e.id)) err.push(`${row('events.json', i, e.id)}: the id is used twice`);
    evIds.add(e.id);
    if (!Array.isArray(e.evidence)) err.push(`${row('events.json', i, e.id)}: 'evidence' must be a list`);
    else for (const x of e.evidence) if (!ideas.has(x)) err.push(`${row('events.json', i, e.id)}: evidence '${x}' is not one of the five ideas (${[...ideas].join(', ')})`);
  });
  const L = D.light;
  const num = (path) => { const v = path.split('.').reduce((o, k) => o?.[k], L); if (typeof v !== 'number' || !isFinite(v)) err.push(`src/data/light.json ${path}: a number is required`); };
  ['place.latDeg', 'day.doy', 'sunlit.maxDist', 'sunlit.skyY', 'sunlit.defaultStep', 'longThrow.max', 'longThrow.start', 'longThrow.step', 'longThrow.litStep', 'shortRay.step', 'shortRay.start', 'shortRay.far', 'shortRay.farStep', 'sunOnReach.max', 'sunOnReach.start', 'torch.cone', 'torch.reach', 'mirrorPatch.r', 'mirrorPatch.dy', 'mirrorPatch.blockReach'].forEach(num);
  if (L.day && (L.day.doy < 1 || L.day.doy > 365)) err.push('src/data/light.json day.doy: must be a day of the year (1 to 365)');
  return err;
}

// lookups built once
const OBJ = new Map(), BY_GAME = new Map(), TAG = new Map(), EVT = new Map();
for (const t of TAGS.tags) TAG.set(t.id, t);
for (const o of OBJECTS.objects) { OBJ.set(o.id, o); BY_GAME.set(o.game, o); }
for (const e of EVENTS.events) EVT.set(e.id, e);
export const CAUSES = EVENTS.causes;
// the game's ids for one thing come in a few spellings: a marker on a place is the place
const alias = g => typeof g === 'string' && g.startsWith('marker:') ? 'place:' + g.slice(7) : g;
export const objOf = gameId => BY_GAME.get(alias(gameId)) || null;
export const obj = id => OBJ.get(id) || null;
export const tagRule = id => TAG.get(id) || null;
export const event = id => EVT.get(id) || null;
export const hasTag = (gameId, tag) => !!objOf(gameId)?.tags.includes(tag);
// rules act on tags: does the light rule stop a ray at this thing?
export const blocksLight = gameId => { const o = objOf(gameId); return !!o && o.tags.some(t => TAG.get(t)?.blocks); };
export const withTag = tag => OBJECTS.objects.filter(o => o.tags.includes(tag));

// after the game has built its things: every row's game id must be one the game has (the registry is filled by the systems)
export function checkGame(registered) {
  const err = [];
  OBJECTS.objects.forEach((o, i) => { if (!registered.has(o.game)) err.push(`src/data/objects.json row ${i + 1} (${o.id}): the game has no '${o.game}'`); });
  return err;
}
