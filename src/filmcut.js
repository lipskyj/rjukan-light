// What a film edit in the storyboard asks for (step.cut, from the film editor), compared with the film as it is (films.json).
// Used by the editor (to say what will happen) and by tools/film-worker.mjs (to rebuild the film by itself).
// Rebuilt automatically: changed words on screen, deleted shots, a new shot order.
// Needs Claude: a "what to change" note on a shot, and a new shot (someone has to make its picture and motion).
export function cutPlan(cut, film) {
  const base = film?.shots || [], byId = Object.fromEntries(base.map(s => [s.id, s]));
  const plan = { lines: [], drop: [], order: [], manual: [], auto: false };
  for (const c of cut || []) {
    if (c.isNew) { if ((c.note || '').trim()) plan.manual.push({ shot: c.id, new: true, note: c.note.trim() }); continue; }
    const b = byId[c.id]; if (!b) continue;
    if (c.del) { plan.drop.push(c.id); continue; }
    plan.order.push(c.id);
    (c.lines || []).forEach((t, i) => { if (b.lines[i] !== undefined && t !== b.lines[i]) plan.lines.push({ shot: c.id, i, from: b.lines[i], to: t }); });
    if ((c.note || '').trim()) plan.manual.push({ shot: c.id, note: c.note.trim() });
  }
  const sameOrder = plan.order.join() === base.map(s => s.id).filter(id => !plan.drop.includes(id)).join();
  plan.auto = plan.lines.length > 0 || plan.drop.length > 0 || !sameOrder;
  if (sameOrder) plan.order = [];
  // the fingerprint of what the worker builds: the same edit is never built twice
  plan.key = plan.auto ? JSON.stringify([plan.lines.map(l => [l.shot, l.i, l.to]), plan.drop, plan.order]) : '';
  return plan;
}
// a short, stable id for a plan key (FNV-1a), safe in a URL
export const planHash = k => { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
