// Team tools: the AMIT review kit ("?" in the corner, or #dev / ?dev=1). Students never see more than the small "?".
// Jump = open any step (the game runs quickly through everything before it, the same ?from= path QA uses).
// Autofill = do the step on screen the way a player would: a task uses its own finishing code, a card gets the right tap.
import { CONTENT, now } from './content.js';

// parts.js sets this while a hands-on task waits (the same function ?from= uses to finish a task)
export const dev = { skip: null };

const vis = el => !!el && !el.hidden && !el.closest('[hidden]') && el.getClientRects().length > 0;
const tap = el => { el.click(); return true; };

export function solveHere() {
  if (dev.skip) { const f = dev.skip; dev.skip = null; f(); return 'task'; }
  const ask = document.querySelector('#ask');
  if (vis(ask)) {
    const go = ask.querySelector('.acts:not([hidden]) .btn'); if (go) return tap(go) && 'next';
    const opts = [...ask.querySelectorAll('.opt:not([disabled])')];
    if (ask.querySelector('.why')) { // "because…" card: try options until the right one opens "המשך"
      for (const o of opts) { o.click(); if (ask.querySelector('.acts:not([hidden])')) { setTimeout(() => ask.querySelector('.acts .btn')?.click(), 400); return 'because'; } }
      return 'because?';
    }
    return opts[0] ? tap(opts[0]) && 'predict' : '';
  }
  for (const sel of ['#dock .btn.primary', '#dock .btn', '#sheet .btn.primary', '#sheet .btn', '.film .btn', '[role=dialog] .btn.primary']) {
    const b = [...document.querySelectorAll(sel)].find(vis); if (b) return tap(b) && 'next';
  }
  return '';
}

export function startDevKit() {
  const DEV = window.DEV; if (!DEV) return;
  window.RV_TITLE = 'השמש של ריוקן'; window.RV_BUILD = 'b' + (document.querySelector('meta[name=rj-build]')?.content || '0');
  const scenes = [];
  for (const p of CONTENT.parts) p.steps.forEach((s, i) => scenes.push({
    code: s.id, title: `חלק ${p.n} · ${i + 1}. ${(s.title || s.text || s.q || s.line || s.type || '').toString().replace(/<[^>]+>/g, '').slice(0, 40)}`,
    go: () => { location.href = location.pathname + '?from=' + encodeURIComponent(s.id) + '#p' + p.n; },
  }));
  DEV.scenes(scenes);
  DEV.fill('here', () => solveHere(), 'המשימה שעל המסך');
  DEV.state(() => ({ step: now.step, task: !!dev.skip }));
}
