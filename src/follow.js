// The board remembers which version of the game each field was copied from (board.from: a short fingerprint per field).
// A field that still matches its fingerprint was never changed by the team, so it follows the game when the game changes.
// Used by the storyboard (to refresh the board) and by the game's ?draft=1 (to take only the team's real changes).
export const fp = v => { const s = JSON.stringify(v) ?? '-'; let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export const OWN = new Set(['id', 'isNew', 'deleted']);
export const PART_KEYS = ['title', 'hook', 'help', 'labels'];
const prints = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, fp(o[k])]));
const stepKeys = s => Object.keys(s).filter(k => !OWN.has(k));
// the fingerprints of the game's content as it is now
export function fromOf(C) {
  return { steps: Object.fromEntries(C.parts.flatMap(p => p.steps.map(s => [s.id, prints(s, stepKeys(s))]))),
    parts: C.parts.map(p => prints(p, PART_KEYS)), ui: prints(C.ui || {}, Object.keys(C.ui || {})) };
}
// the keys of o the team changed, compared with the fingerprints in was (a key the game didn't have counts as undefined)
export function changedKeys(o, base, was, keys) {
  const all = keys || [...new Set([...Object.keys(o), ...Object.keys(base)])].filter(k => !OWN.has(k));
  return all.filter(k => fp(o[k]) !== (was[k] ?? fp(undefined)));
}
